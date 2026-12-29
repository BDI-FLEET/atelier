#!/bin/bash
# usage: [NODE_BINARY=<a whole node> NODE_LICENSE=<its licence> [ZIP_FOR=apple|intel]] [ATELIER_SIGN_IDENTITY=<an identity's name>] mac-app/build.sh <the host the app connects to, with its scheme> <the folder the app is built into>
# Builds Atelier.app for this Mac's kind of processor: the app's own program compiled, the package a person's own computer
# runs atelier from (connect-package.js) unpacked inside it, the node that runs this script carried beside it where it can
# be, signed for this Mac alone (ad hoc), or, where ATELIER_SIGN_IDENTITY names an identity, by that identity under the
# hardened runtime (mac-app/sign.sh), its self-check and its node checked again once signed. Notarizing is
# mac-app/notarize.sh's; a release, mac-app/release.sh's.
set -euo pipefail
HOST="${1?name the host, with its scheme, or an empty word for an app whose installer names it}"; OUT="${2:?name the folder to build into}"
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(dirname "$HERE")"
[ -n "${SHELL_ONLY:-}" ] || [ -d "$ROOT/node_modules/ws" ] || { echo "the tree's packages are not installed: $ROOT/node_modules/ws is missing"; exit 1; }
APP="$OUT/Atelier.app"; RES="$APP/Contents/Resources"
rm -rf "$APP"; mkdir -p "$APP/Contents/MacOS" "$RES/program"
# SHELL_ONLY=1 builds the app alone, with no program, no node and no host inside: an installer places those beside it and
# tells the app where they are (its defaults `program`, `node`, `host`). Its archive is written beside it, but for an app
# signed by the identity named, archived by mac-app/release.sh once it is notarized.
if [ -z "${SHELL_ONLY:-}" ]; then
PACK="$(mktemp -d)"
( cd "$ROOT" && node connect-package.js "$PACK" >/dev/null )
tar -xzf "$PACK"/*.tgz -C "$RES/program" --strip-components 1
rm -rf "$PACK"
else rmdir "$RES/program"; fi
# The app's own program for both kinds of Mac processor, as one file.
BIN="$(mktemp -d)"
# The team of the Developer ID named, which the app holds its own signature to before it opens her Keychain (Store.swift):
# none for any other identity, whose app keeps nothing there.
TEAM="$(printf '%s' "${ATELIER_SIGN_IDENTITY:-}" | sed -nE 's/^Developer ID Application: .* \(([A-Z0-9]{10})\)$/\1/p')"
# The digest of the program carried, none for the app alone, and what node runs first: both built into the app's own
# program, so the bytes it gives node are held to what was built, not to a file beside them.
DIGEST=""
[ -n "${SHELL_ONLY:-}" ] || DIGEST="$(cd "$ROOT" && node --input-type=module -e 'process.stdout.write((await import("./connect-program.js")).treeDigest(process.argv[1]))' "$RES/program")"
# Where this repository's docs are read, for the app's own links: the repository on GitHub this checkout comes from, else the
# one package.json names, on the branch the app is published from, as mac-app/release.sh reads both.
REPO="$({ git -C "$ROOT" remote get-url origin 2>/dev/null || true; node -p 'require(process.argv[1]).repository.url.replace(/^git\+/, "")' "$ROOT/package.json"; } | sed -nE 's#^(https://([^/@]+@)?github\.com/|git@github\.com:)([^/]+/[^/]+)$#\3#p' | sed -n '1s/\.git$//;1p')"
[ -n "$REPO" ] || { echo "neither origin nor package.json names a repository on GitHub, where the app's docs are read"; exit 1; }
BRANCH="$(sed -nE 's/^ +branches: \[([A-Za-z0-9._/-]+)\]$/\1/p' "$ROOT/.github/workflows/app.yml")"
DOCS="https://github.com/$REPO/blob/${BRANCH:-HEAD}/docs"
# The keys whose word the app takes on a newer Atelier (update.keys, or a trial's own file that ATELIER_UPDATE_KEYS names),
# the repository it looks in, and the kind of Mac processor it is for (Sources/AppUpdate.swift); and whether it is a trial's
# (ATELIER_RELEASE_TRIAL=1, as release.sh has it), which alone may look in a repository of its own (ATELIER_TRIAL_REPOSITORY)
# and put a newer app in its place (Sources/Updater.swift).
KEYS_FILE="${ATELIER_UPDATE_KEYS:-$HERE/update.keys}"; [ -f "$KEYS_FILE" ] || { echo "there is no $KEYS_FILE to read the update keys from"; exit 1; }
KEYS="$(grep -Ev '^(#|$)' "$KEYS_FILE" || true)"
[ -z "$KEYS" ] || ! printf '%s\n' "$KEYS" | grep -Ev '^(enclave|spare) [A-Za-z0-9+/]+=*$' >/dev/null || { echo "a line of $KEYS_FILE is no update key"; exit 1; }
TRIAL=false; LOOKS_IN="$(bash "$HERE/repository.sh")"
if [ "${ATELIER_RELEASE_TRIAL:-}" = 1 ]; then TRIAL=true; LOOKS_IN="${ATELIER_TRIAL_REPOSITORY:-$LOOKS_IN}"
elif [ -n "${ATELIER_TRIAL_REPOSITORY:-}" ]; then echo "ATELIER_TRIAL_REPOSITORY is a trial's own"; exit 1; fi
case "$LOOKS_IN" in *[!A-Za-z0-9._/-]*) echo "that is no repository on GitHub: $LOOKS_IN"; exit 1 ;; esac
{ echo "let updateTrialBuiltIn = $TRIAL"; echo "let teamBuiltFor = \"$TEAM\""; echo "let programBuiltIn = \"$DIGEST\""; echo "let docsBuiltFor = \"$DOCS\""; echo "let updateKindBuiltFor = \"${ZIP_FOR:-}\""; echo "let updateRepository = \"$LOOKS_IN\""
echo 'let updateKeysBuiltIn = """'; echo "$KEYS"; echo '"""'; echo 'let nodeStart = #"""'; cat "$HERE/node-start.cjs"; echo '"""#'; } >| "$BIN/Built.swift"
for arch in arm64 x86_64; do swiftc -O -target "$arch-apple-macos13.0" -o "$BIN/$arch" "$HERE"/Sources/*.swift "$BIN/Built.swift"; done
lipo -create -output "$APP/Contents/MacOS/Atelier" "$BIN/arm64" "$BIN/x86_64"
rm -rf "$BIN"
# The app's own rules, checked in a folder of the system's temporary one, with the node named.
OWN_NODE="$(node -e 'process.stdout.write(require("fs").realpathSync(process.execPath))')"
checked() { ATELIER_APP_CHECK=1 ATELIER_APP_CHECK_HOSTS="$HERE/host-folders.json" ATELIER_APP_CHECK_NODE="$1" "$APP/Contents/MacOS/Atelier"; }
checked "$OWN_NODE" || { echo "the app's self-check failed"; exit 1; }
# A node that is one whole file is carried inside the app. One that loads its own library from beside it, as a package
# manager's does, cannot be carried alone: the app is then told where it is on this Mac, and runs on this Mac only.
NODE_KEY=""
if [ -z "${SHELL_ONLY:-}" ]; then
# NODE_BINARY names a whole node to carry (the one file `bin/node` of an official build for the Mac's processor), with
# NODE_LICENSE its licence beside it: the app then runs on a Mac that has no node of its own.
NODE="${NODE_BINARY:-$OWN_NODE}"
if otool -L "$NODE" | grep -q "libnode"; then NODE_KEY="  <key>AtelierNode</key><string>$NODE</string>"; else cp "$NODE" "$RES/node"; chmod 755 "$RES/node"; fi
[ -z "$NODE_KEY" ] || [ -z "${ATELIER_SIGN_IDENTITY:-}" ] || { echo "a signed app carries its own node, and $NODE loads its library from beside it: name a whole node in NODE_BINARY"; exit 1; }
# ZIP_FOR names the kind of Mac processor the carried node is built for (apple: Apple's chip, intel: Intel's), checked
# against the node itself, and has the whole app zipped by that name.
if [ -n "${ZIP_FOR:-}" ]; then
  case "$ZIP_FOR" in apple) ARCH=arm64 ;; intel) ARCH=x86_64 ;; *) echo "ZIP_FOR is apple or intel, not $ZIP_FOR"; exit 1 ;; esac
  [ -f "$RES/node" ] && [ "$(lipo -archs "$RES/node")" = "$ARCH" ] || { echo "the node carried is not one whole node for $ARCH alone: $NODE"; exit 1; }
fi
fi
if [ -n "${NODE_LICENSE:-}" ]; then cp "$NODE_LICENSE" "$RES/node-LICENSE"; fi
# The app's icon in every size the system asks for, from icon.png, the picture of its one drawing (icon.svg) at 1024
# points, kept beside it so a build needs no program that draws.
ICONS="$(mktemp -d)/Atelier.iconset"; mkdir -p "$ICONS"
for size in 16 32 128 256 512; do
  sips -z $size $size "$HERE/icon.png" --out "$ICONS/icon_${size}x${size}.png" >/dev/null
  sips -z $((size * 2)) $((size * 2)) "$HERE/icon.png" --out "$ICONS/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns -o "$RES/Atelier.icns" "$ICONS"
rm -rf "$(dirname "$ICONS")"
# What macOS says beside its own question, as the reason Atelier gives, where a command her agent runs reaches for something
# macOS asks about: another app, the devices around this Mac, what it can hear and see, her own things, and each kind of
# folder where Full Disk Access is not given. macOS refuses what has no text here, or ends the command that asked. The
# calendar, the reminders and the photos have a text for each question macOS can ask about them: macOS 13 reads the short
# names, macOS 14 and later the ones for full access, and the ones for adding alone.
reason() { printf '  <key>NS%sUsageDescription</key><string>Your agent works on this Mac through Atelier%s</string>\n' "$1" "$2"; }
asks() { reason "$1" ", and a command it runs needs $2."; }
REASONS="$(asks AppleEvents "to ask this app to do something"; reason LocalNetwork ". This lets it reach devices on your network, like speakers, printers or a TV."
asks Microphone "the microphone"; asks Camera "the camera"; asks BluetoothAlways "Bluetooth"; asks Contacts "your contacts"
for key in Calendars CalendarsFullAccess CalendarsWriteOnlyAccess; do asks "$key" "your calendar"; done
for key in Reminders RemindersFullAccess; do asks "$key" "your reminders"; done
for key in PhotoLibrary PhotoLibraryAdd; do asks "$key" "your photos"; done
for folder in DesktopFolder DocumentsFolder DownloadsFolder RemovableVolumes NetworkVolumes; do asks "$folder" "the files there"; done)"
VERSION="$(node -e 'process.stdout.write(require(process.argv[1]).version)' "$ROOT/package.json")"
cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Atelier</string>
  <key>CFBundleDisplayName</key><string>Atelier</string>
  <key>CFBundleIdentifier</key><string>cloud.atelier.connect</string>
  <key>CFBundleExecutable</key><string>Atelier</string>
  <key>CFBundleIconFile</key><string>Atelier</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>$VERSION</string>
  <key>CFBundleVersion</key><string>$VERSION</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <key>LSUIElement</key><true/>
  <key>AtelierHost</key><string>$HOST</string>
$REASONS
  <key>NSBonjourServices</key><array><string>_atelier-check._tcp</string></array>
$NODE_KEY
</dict></plist>
PLIST
if [ -z "${ATELIER_SIGN_IDENTITY:-}" ]; then
codesign --force --deep --sign - "$APP" >/dev/null 2>&1
else
bash "$HERE/sign.sh" "$APP"
# The signed node runs the program the app gives it, and a file outside the app, where this Mac can run a program of the
# node's kind of processor.
runs_here() { local a; for a in $(lipo -archs "$1"); do arch -"$a" /usr/bin/true 2>/dev/null && return 0; done; return 1; }
SIGNED_NODE="$OWN_NODE"; if [ -f "$RES/node" ] && runs_here "$RES/node"; then SIGNED_NODE="$RES/node"; fi
checked "$SIGNED_NODE" || { echo "the signed app's self-check failed"; exit 1; }
if [ -f "$RES/node" ] && runs_here "$RES/node"; then "$RES/node" "$HERE/node-check.mjs" || { echo "the signed app's node did not run a program from outside the app"; exit 1; }
elif [ -f "$RES/node" ]; then echo "node-check: not run, this Mac runs no $(lipo -archs "$RES/node") program"; fi
fi
if [ -n "${ZIP_FOR:-}" ] && [ -z "${SHELL_ONLY:-}" ]; then ditto -c -k --keepParent "$APP" "$OUT/Atelier-$VERSION-$ZIP_FOR.zip"; echo "zipped: $OUT/Atelier-$VERSION-$ZIP_FOR.zip"; fi
if [ -n "${SHELL_ONLY:-}" ] && [ -z "${ATELIER_SIGN_IDENTITY:-}" ]; then tar --no-xattrs --no-mac-metadata -czf "$OUT/atelier-app-$VERSION.tar.gz" -C "$OUT" Atelier.app; echo "archive: $OUT/atelier-app-$VERSION.tar.gz · sha256 $(shasum -a 256 "$OUT/atelier-app-$VERSION.tar.gz" | cut -d" " -f1)"; fi
echo "built: $APP · atelier $VERSION · host $HOST · $(du -sh "$APP" | cut -f1) · signed $([ -n "${ATELIER_SIGN_IDENTITY:-}" ] && echo "by the identity named" || echo "ad hoc") · $([ -n "${SHELL_ONLY:-}" ] && echo "the app alone" || { [ -n "$NODE_KEY" ] && echo "node of this Mac, not carried" || echo "node carried"; })"
