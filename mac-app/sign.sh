#!/bin/bash
# usage: ATELIER_SIGN_IDENTITY=<an identity's name> [ATELIER_SIGN_KEYCHAIN=<a keychain file>] [ATELIER_SIGN_TIMESTAMP=none] mac-app/sign.sh <Atelier.app or a disk image of it, .dmg>
# Signs a built app with the identity named (for an app other people open, a "Developer ID Application: … (TEAMID)"
# one), from the inside out and never with --deep: every Mach-O file inside it first, each with mac-app/<its file
# name>.entitlements and the identifier <the app's identifier>.<its file name>, then the app with
# mac-app/<its program's name>.entitlements and its own identifier, all under the hardened runtime and with Apple's
# secure timestamp. A Mach-O inside with no entitlements file of its name, or a bundle nested inside, stops it before
# anything is signed: nothing is signed that was not named here. Then it checks what it signed and fails loudly where
# anything does not hold. The identity is named to codesign, which finds it in the keychains (in ATELIER_SIGN_KEYCHAIN
# alone where that names a keychain file); this script never reads it. ATELIER_SIGN_TIMESTAMP=none signs with no
# timestamp, for a trial identity on a Mac with no network: Apple's notary refuses an app signed so. A disk image
# (mac-app/dmg.sh) is signed whole, with no entitlements and no hardened runtime, which are for code that runs.
set -euo pipefail
APP="${1:?name the app to sign}"; IDENTITY="${ATELIER_SIGN_IDENTITY:?name the identity to sign with in ATELIER_SIGN_IDENTITY}"
HERE="$(cd "$(dirname "$0")" && pwd)"
case "${ATELIER_SIGN_TIMESTAMP:-}" in '') STAMP=--timestamp ;; none) STAMP=--timestamp=none ;; *) echo "ATELIER_SIGN_TIMESTAMP is none or unset, not ${ATELIER_SIGN_TIMESTAMP}"; exit 1 ;; esac
SIGN=(codesign --force --sign "$IDENTITY" "$STAMP")
[ -z "${ATELIER_SIGN_KEYCHAIN:-}" ] || SIGN+=(--keychain "$ATELIER_SIGN_KEYCHAIN")
fail() { echo "the signature does not hold: $1" >&2; exit 1; }
team() { codesign -dv "$1" 2>&1 | sed -n 's/^TeamIdentifier=//p'; }
TEAMID="$(printf '%s' "$IDENTITY" | sed -nE 's/^Developer ID Application: .* \(([A-Z0-9]{10})\)$/\1/p')"
case "$APP" in *.dmg)
  "${SIGN[@]}" "$APP" 2>&1 | sed '/replacing existing signature/d'
  codesign --verify --strict "$APP" 2>/dev/null || fail "codesign --verify --strict refuses $APP"
  [ -z "$TEAMID" ] || [ "$(team "$APP")" = "$TEAMID" ] || fail "$APP is not signed by team $TEAMID"
  echo "signed: $APP"
  exit 0 ;;
esac
SIGN+=(--options runtime)
APP="$(cd "$APP" && pwd)"
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
info() { /usr/libexec/PlistBuddy -c "Print :$1" "$APP/Contents/Info.plist"; }
ID="$(info CFBundleIdentifier)"; MAIN="$APP/Contents/MacOS/$(info CFBundleExecutable)"
entitlements() { local f="$HERE/$(basename "$1").entitlements"; [ -f "$f" ] || fail "nothing names the entitlements of $1 ($f is missing)"; echo "$f"; }

nested="$(find "$APP/Contents" -mindepth 1 -type d \( -name '*.app' -o -name '*.framework' -o -name '*.bundle' -o -name '*.xpc' -o -name '*.appex' -o -name '*.plugin' \) -print -quit)"
[ -z "$nested" ] || fail "a bundle is nested inside the app, which this script does not sign: $nested"
INNER=()
while IFS= read -r -d '' f; do
  case "$(file -b "$f")" in Mach-O*) INNER+=("$f") ;; esac
done < <(find "$APP/Contents" -type f ! -path "$MAIN" -print0)
for f in ${INNER[@]+"${INNER[@]}"} "$MAIN"; do entitlements "$f" >/dev/null; done

for f in ${INNER[@]+"${INNER[@]}"}; do
  "${SIGN[@]}" --identifier "$ID.$(basename "$f")" --entitlements "$(entitlements "$f")" "$f" 2>&1 | sed '/replacing existing signature/d'
done
"${SIGN[@]}" --identifier "$ID" --entitlements "$(entitlements "$MAIN")" "$APP" 2>&1 | sed '/replacing existing signature/d'

codesign --verify --strict --deep -vv "$APP" >/dev/null 2>&1 || { codesign --verify --strict --deep -vv "$APP" 2>&1 | sed 's/^/  /'; fail "codesign --verify --strict --deep refuses it"; }
asJson() { plutil -convert json -o - "$1" 2>/dev/null || echo '{}'; }
held() {
  local item="$1" code="$2" ents="$3" got
  printf '%s\n' "$(codesign -dv "$item" 2>&1)" | grep -Eq '^CodeDirectory .*flags=0x[0-9a-f]+\([^)]*runtime' || fail "$code is not under the hardened runtime"
  codesign -d --entitlements :- "$item" 2>/dev/null >| "$WORK/got.plist" || true
  got="$(asJson "$WORK/got.plist")"
  [ "$got" = "$(asJson "$ents")" ] || fail "$code holds other entitlements than $ents: $got"
  [ "$(team "$item")" = "$(team "$APP")" ] || fail "$code is signed by another team than the app"
}
for f in ${INNER[@]+"${INNER[@]}"}; do held "$f" "$f" "$(entitlements "$f")"; done
held "$APP" "the app" "$(entitlements "$MAIN")"
DR="$(codesign -d -r- "$APP" 2>&1 | sed -n 's/^designated => //p')"
case "$DR" in *"identifier \"$ID\""*) ;; *) fail "its designated requirement does not name $ID: $DR" ;; esac
if [ -n "$TEAMID" ]; then
  printf '%s' "$DR" | grep -Eq "anchor apple generic.*certificate leaf\[subject\.OU\] = \"?$TEAMID\"?" || fail "its designated requirement is not Apple's for team $TEAMID: $DR"
fi
# Gatekeeper's verdict, without the line that names the identity's holder. A Developer ID app is accepted once notarized
# (mac-app/notarize.sh) and rejected as unnotarized before: any other verdict means the identity is not Apple's.
VERDICT="$(spctl -a -t exec -vv "$APP" 2>&1 | grep -v '^origin=' || true)"
if [ -n "$TEAMID" ]; then
  printf '%s\n' "$VERDICT" | grep -Eq '^source=.*Developer ID' || fail "Gatekeeper does not take it for a Developer ID app: $VERDICT"
fi
echo "signed inside out: $(( ${#INNER[@]} )) inside, then the app · hardened runtime · $([ "$STAMP" = --timestamp ] && echo "Apple's timestamp" || echo "no timestamp")"
echo "designated requirement: $DR"
echo "Gatekeeper: $(printf '%s' "$VERDICT" | tr '\n' ' ')"
