#!/bin/bash
# usage: mac-app/notarize.sh <Atelier-<version>-<chip>.zip or .dmg, or Atelier.app> <the name of a notarytool keychain profile>
# Has Apple's notary check an app signed with a Developer ID (mac-app/sign.sh), or a signed disk image of one
# (mac-app/dmg.sh), and staples its ticket to it, so Gatekeeper accepts it on a Mac with no network. A zip is sent as it
# is, then the app in it stapled and the zip made again in its place, as build.sh makes it; a disk image is sent and
# stapled as it is; an app is sent zipped and stapled where it is. The credential is a profile
# in the keychain, stored once by its holder with `xcrun notarytool store-credentials <name>` and only named here: no
# Apple ID, password or key is taken, from an argument or from the environment. Any failure once the app was sent prints
# the notary's log for the submission. Ends 0 only once the ticket is stapled and Gatekeeper accepts what was sent.
set -euo pipefail
[ $# -eq 2 ] && [ -n "$2" ] || { echo "usage: mac-app/notarize.sh <Atelier zip, disk image or Atelier.app> <the name of a notarytool keychain profile>" >&2; exit 1; }
GIVEN="$1"; PROFILE="$2"
# What Gatekeeper is asked: whether it lets the app run, or, of a disk image, whether it lets it be opened.
ASKED=(-t exec)
ID=""
fail() {
  echo "not notarized: $1" >&2
  [ -z "$ID" ] || xcrun notarytool log "$ID" --keychain-profile "$PROFILE" >&2 || echo "the notary's log for submission $ID could not be read" >&2
  exit 1
}
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
case "$GIVEN" in
  *.zip)
    [ -f "$GIVEN" ] || fail "there is no file $GIVEN"
    ditto -x -k "$GIVEN" "$WORK/unzipped"
    APPS=("$WORK"/unzipped/*.app)
    [ ${#APPS[@]} -eq 1 ] && [ -d "${APPS[0]}" ] || fail "$GIVEN does not hold one app at its top"
    SIGNED="${APPS[0]}"; SEND="$GIVEN" ;;
  *.dmg)
    [ -f "$GIVEN" ] || fail "there is no file $GIVEN"
    SIGNED="$GIVEN"; SEND="$GIVEN"; ASKED=(-t open --context context:primary-signature) ;;
  *.app)
    [ -d "$GIVEN" ] || fail "there is no app $GIVEN"
    SIGNED="$(cd "$GIVEN" && pwd)"; SEND="$WORK/$(basename "$SIGNED" .app).zip"
    ditto -c -k --keepParent "$SIGNED" "$SEND" ;;
  *) fail "$GIVEN is neither a zip, a disk image nor an app" ;;
esac
codesign --verify --strict --deep "$SIGNED" 2>/dev/null || fail "the signature does not hold: codesign --verify --strict --deep refuses it"

echo "sent to Apple's notary, waiting for its answer: $GIVEN"
xcrun notarytool submit "$SEND" --keychain-profile "$PROFILE" --wait --output-format json >| "$WORK/answer.json" 2>| "$WORK/answer.err" || true
answer() { plutil -extract "$1" raw -o - "$WORK/answer.json" 2>/dev/null || true; }
ID="$(answer id)"; STATUS="$(answer status)"
if [ "$STATUS" != Accepted ]; then
  cat "$WORK/answer.err" "$WORK/answer.json" >&2
  fail "Apple's notary did not accept $GIVEN: ${STATUS:-no answer}$([ -n "$ID" ] && echo ", submission $ID")"
fi

xcrun stapler staple "$SIGNED" >/dev/null || fail "the ticket of submission $ID could not be stapled to $SIGNED"
xcrun stapler validate "$SIGNED" >/dev/null || fail "the ticket stapled to $SIGNED does not validate"
codesign --verify --strict --deep "$SIGNED" 2>/dev/null || fail "the signature does not hold once stapled"
if spctl -a "${ASKED[@]}" -vv "$SIGNED" >| "$WORK/verdict" 2>&1; then ACCEPTED=yes; else ACCEPTED=no; fi
VERDICT="$(grep -v '^origin=' "$WORK/verdict" || true)"
[ "$ACCEPTED" = yes ] || fail "Gatekeeper does not accept $SIGNED: $VERDICT"
case "$GIVEN" in *.zip)
  ditto -c -k --keepParent "$SIGNED" "$WORK/stapled.zip"
  mv -f "$WORK/stapled.zip" "$GIVEN" ;;
esac
echo "notarized and stapled: $GIVEN · submission $ID · Gatekeeper: $(printf '%s' "$VERDICT" | tr '\n' ' ')"
