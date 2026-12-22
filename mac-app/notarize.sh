#!/bin/bash
# usage: mac-app/notarize.sh <Atelier-<version>-<chip>.zip or Atelier.app> <the name of a notarytool keychain profile>
# Has Apple's notary check an app signed with a Developer ID (mac-app/sign.sh) and staples its ticket to the app, so
# Gatekeeper accepts it on a Mac with no network. A zip is sent as it is, then the app in it stapled and the zip made
# again in its place, as build.sh makes it; an app is sent zipped and stapled where it is. The credential is a profile
# in the keychain, stored once by its holder with `xcrun notarytool store-credentials <name>` and only named here: no
# Apple ID, password or key is taken, from an argument or from the environment. Where the notary does not accept the app
# its log for the submission is printed. Ends 0 only once the ticket is stapled and Gatekeeper accepts the app as notarized.
set -euo pipefail
[ $# -eq 2 ] && [ -n "$2" ] || { echo "usage: mac-app/notarize.sh <Atelier zip or Atelier.app> <the name of a notarytool keychain profile>" >&2; exit 1; }
GIVEN="$1"; PROFILE="$2"
fail() { echo "not notarized: $1" >&2; exit 1; }
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
case "$GIVEN" in
  *.zip)
    [ -f "$GIVEN" ] || fail "there is no file $GIVEN"
    ditto -x -k "$GIVEN" "$WORK/unzipped"
    APPS=("$WORK"/unzipped/*.app)
    [ ${#APPS[@]} -eq 1 ] && [ -d "${APPS[0]}" ] || fail "$GIVEN does not hold one app at its top"
    APP="${APPS[0]}"; SEND="$GIVEN" ;;
  *.app)
    [ -d "$GIVEN" ] || fail "there is no app $GIVEN"
    APP="$(cd "$GIVEN" && pwd)"; SEND="$WORK/$(basename "$APP" .app).zip"
    ditto -c -k --keepParent "$APP" "$SEND" ;;
  *) fail "$GIVEN is neither a zip nor an app" ;;
esac
codesign --verify --strict --deep "$APP" 2>/dev/null || fail "the app's signature does not hold: codesign --verify --strict --deep refuses it"

echo "sent to Apple's notary, waiting for its answer: $GIVEN"
xcrun notarytool submit "$SEND" --keychain-profile "$PROFILE" --wait --output-format json >| "$WORK/answer.json" 2>| "$WORK/answer.err" || true
answer() { plutil -extract "$1" raw -o - "$WORK/answer.json" 2>/dev/null || true; }
ID="$(answer id)"; STATUS="$(answer status)"
if [ "$STATUS" != Accepted ]; then
  echo "Apple's notary did not accept $GIVEN: ${STATUS:-no answer}$([ -n "$ID" ] && echo ", submission $ID")" >&2
  cat "$WORK/answer.err" "$WORK/answer.json" >&2
  [ -z "$ID" ] || xcrun notarytool log "$ID" --keychain-profile "$PROFILE" >&2 || echo "the notary's log for $ID could not be read" >&2
  exit 1
fi

xcrun stapler staple "$APP" >/dev/null || fail "the ticket of submission $ID could not be stapled to the app"
xcrun stapler validate "$APP" >/dev/null || fail "the ticket stapled to the app does not validate"
codesign --verify --strict --deep "$APP" 2>/dev/null || fail "the app's signature does not hold once stapled"
VERDICT="$(spctl -a -t exec -vv "$APP" 2>&1 | grep -v '^origin=' || true)"
printf '%s\n' "$VERDICT" | grep -q '^source=Notarized Developer ID$' || fail "Gatekeeper does not accept it as notarized: $VERDICT"
if [ "$SEND" = "$GIVEN" ]; then
  ditto -c -k --keepParent "$APP" "$WORK/stapled.zip"
  mv -f "$WORK/stapled.zip" "$GIVEN"
fi
echo "notarized and stapled: $GIVEN · submission $ID · Gatekeeper: $(printf '%s' "$VERDICT" | tr '\n' ' ')"
