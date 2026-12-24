#!/bin/bash
# usage: [ATELIER_SIGN_IDENTITY=<an identity's name>] mac-app/dmg.sh <Atelier.app> <the disk image to write, .dmg>
# Makes the disk image a person opens to install the app: the app as it is given, its signature and its notary's ticket
# with it, beside a link to the Applications folder she drags it onto. Signed by the identity named (mac-app/sign.sh, whose
# other settings it takes too), or not at all where none is. Then it opens the image read-only, out of the Finder's sight,
# and fails where the app in it is not the one given, byte for byte. Notarizing the image is mac-app/notarize.sh's.
set -euo pipefail
APP="${1:?name the app the disk image holds}"; DMG="${2:?name the disk image to write}"
HERE="$(cd "$(dirname "$0")" && pwd)"
fail() { echo "no disk image: $1" >&2; exit 1; }
[ -d "$APP" ] || fail "there is no app $APP"
case "$DMG" in *.dmg) ;; *) fail "$DMG does not end in .dmg" ;; esac
NAME="$(basename "$APP")"
WORK="$(mktemp -d)"; OPENED="$WORK/opened"
close() { [ ! -d "$OPENED/$NAME" ] || hdiutil detach "$OPENED" -quiet || hdiutil detach "$OPENED" -force -quiet; }
trap 'close; rm -rf "$WORK"' EXIT

mkdir "$WORK/holds" "$OPENED"
ditto "$APP" "$WORK/holds/$NAME"
ln -s /Applications "$WORK/holds/Applications"
hdiutil create -quiet -volname "$(basename "$APP" .app)" -srcfolder "$WORK/holds" -fs APFS -format ULFO "$DMG" || fail "hdiutil could not make $DMG"
[ -z "${ATELIER_SIGN_IDENTITY:-}" ] || bash "$HERE/sign.sh" "$DMG"

hdiutil verify -quiet "$DMG" || fail "hdiutil does not find $DMG whole"
hdiutil attach -quiet -readonly -nobrowse -noautoopen -mountpoint "$OPENED" "$DMG" || fail "$DMG could not be opened"
diff -r "$APP" "$OPENED/$NAME" >/dev/null || fail "the app in $DMG is not the one given"
codesign --verify --strict --deep "$OPENED/$NAME" 2>/dev/null || fail "the app in $DMG does not hold its signature"
[ "$(readlink "$OPENED/Applications")" = /Applications ] || fail "$DMG holds no link to the Applications folder"
close
echo "disk image: $DMG · $(du -h "$DMG" | cut -f1 | tr -d ' ')"
