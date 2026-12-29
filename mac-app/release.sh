#!/bin/bash
# usage: ATELIER_SIGN_IDENTITY="Developer ID Application: … (TEAMID)" ATELIER_NOTARY_PROFILE=<a notarytool profile's name> NODE_DIST=<a folder of the pinned node> mac-app/release.sh [--publish] <the host the whole apps connect to, https://…> <a folder to build into, new or empty>
#        ATELIER_RELEASE_TRIAL=1 NODE_DIST=… mac-app/release.sh <host> <folder>
# The files of a release of the Atelier app, app-<version>, made on a Mac that holds a Developer ID: the app alone
# (atelier-app-<version>.tar.gz) and the whole app for each kind of Mac processor (Atelier-<version>-apple and -intel),
# as the disk image a person opens (.dmg, mac-app/dmg.sh) and as a zip (.zip), the app in both and the disk image itself
# signed by the identity named (mac-app/sign.sh) and notarized by the profile named (mac-app/notarize.sh),
# and the program (atelier-connect-<version>.tgz), which .github/workflows/app.yml publishes too, each file's sha256
# beside it (<file>.sha256) and in the release's notes (notes.md). Where mac-app/update.keys holds a key, the signed list of
# versions too (atelier-app-update; mac-app/README.md). Each whole app's files are there a second time, byte for
# byte, under names no version changes (Atelier-apple.dmg, Atelier-apple.zip and Intel's), so one address always gives the
# latest release's: https://github.com/<owner>/<repository>/releases/latest/download/Atelier-apple.dmg. A release is made not
# latest and marked so by the last line alone, once every file is on it, and never where the latest one is of a later
# version: until then that address gives the release before. It ends by the `gh` lines that make the release where
# there is none and add each file to it, and runs them only with --publish.
#
# A file already on the release is never replaced: with the same bytes it is left there and said, with other bytes nothing
# is published. Everything that can be refused is refused before the first app is built.
#
# NODE_DIST holds arm64/ and x64/, each with the bin/node and LICENSE of Node's own build of the version mac-app/node.pin
# names, unpacked from an archive whose sha256 is the one pinned there.
#
# ATELIER_RELEASE_TRIAL=1 builds the same files to be looked at, never to be published: the identity and the profile may
# be left out (signed ad hoc, not notarized) or be a trial's, and the commit may be one origin does not hold yet. For a
# trial of an app that updates itself, ATELIER_TRIAL_REPOSITORY names a repository of the trial's own, `<owner>/<name>`, that
# its apps look for the list in, and ATELIER_TRIAL_KEY a file for its throwaway key, by its whole path, made where it is not
# there: two trials that name one file believe each other's lists.
set -euo pipefail
refuse() { echo "no release: $1" >&2; exit 1; }
PUBLISH=""
if [ "${1:-}" = --publish ]; then PUBLISH=1; shift; fi
HOST="${1:?name the host the whole apps connect to, https://…}"; OUT="${2:?name a folder to build into, new or empty}"
[ $# -eq 2 ] || refuse "it takes the host and the folder, --publish before them, and nothing else"
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(dirname "$HERE")"
IDENTITY="${ATELIER_SIGN_IDENTITY:-}"; PROFILE="${ATELIER_NOTARY_PROFILE:-}"
case "${ATELIER_RELEASE_TRIAL:-}" in '') TRIAL="" ;; 1) TRIAL=1 ;; *) refuse "ATELIER_RELEASE_TRIAL is 1 or unset, not $ATELIER_RELEASE_TRIAL" ;; esac

# Written one way alone: the apps out there take a newer one only where both name the very same host.
printf '%s' "$HOST" | grep -Eq '^https://[a-z0-9.-]+(:[0-9]+)?$' || refuse "the host is not https:// and a name in small letters, with nothing after it: $HOST"
[ -z "$TRIAL" ] || [ -z "$PUBLISH" ] || refuse "a trial is never published: leave out --publish"
DEVELOPER_ID=""
if printf '%s' "$IDENTITY" | grep -Eq '^Developer ID Application: .+ \([A-Z0-9]{10}\)$'; then DEVELOPER_ID=1; fi
if [ -z "$TRIAL" ]; then
  [ -n "$IDENTITY" ] || refuse "an app other people open is signed: name your \"Developer ID Application: … (TEAMID)\" identity in ATELIER_SIGN_IDENTITY"
  [ -n "$DEVELOPER_ID" ] || refuse "an app other people open is signed with a \"Developer ID Application: … (TEAMID)\" identity, which ATELIER_SIGN_IDENTITY does not name"
  [ -n "$PROFILE" ] || refuse "an app other people open is notarized: name your notarytool profile in ATELIER_NOTARY_PROFILE"
  [ -z "${ATELIER_SIGN_TIMESTAMP:-}" ] || refuse "ATELIER_SIGN_TIMESTAMP is for a trial identity: a release carries Apple's timestamp"
fi
[ -z "$PROFILE" ] || [ -n "$DEVELOPER_ID" ] || refuse "only an app signed with a Developer ID is notarized: name one in ATELIER_SIGN_IDENTITY too"
[ ! -e "$OUT" ] || { [ -d "$OUT" ] && [ -z "$(ls -A "$OUT")" ]; } || refuse "$OUT is not an empty folder"

# The tree: every file it is built from is in a commit the published branch holds. node_modules is a link in a worktree
# and a folder in a checkout, and git holds neither.
cd "$ROOT"
[ -z "$(git status --porcelain --untracked-files=all -- . ':(exclude,top)node_modules')" ] || refuse "the tree has changes or files git does not hold: commit or remove them first"
COMMIT="$(git rev-parse HEAD)"
BRANCH="$(sed -nE 's/^ +branches: \[([A-Za-z0-9._/-]+)\]$/\1/p' .github/workflows/app.yml)"
[ -n "$BRANCH" ] || refuse ".github/workflows/app.yml names no one branch it publishes from"
[ -n "$TRIAL" ] || git merge-base --is-ancestor "$COMMIT" "origin/$BRANCH" 2>/dev/null || refuse "this commit is not on origin/$BRANCH as last fetched: push it, git fetch origin, then run this again"
# The repository the release is in, named to every gh line: a checkout may have another remote gh would pick.
REPO="$(bash "$HERE/repository.sh")"
[ -n "$REPO" ] || refuse "origin is not a repository on GitHub"
[ -d "$ROOT/node_modules/ws" ] || refuse "the tree's packages are not installed: $ROOT/node_modules/ws is missing"

# The pinned node, for each kind of Mac processor; the one of this Mac's kind packs the program.
[ -n "${NODE_DIST:-}" ] || refuse "name in NODE_DIST the folder that holds the node mac-app/node.pin names, as arm64/ and x64/"
[ -d "$NODE_DIST" ] || refuse "there is no folder $NODE_DIST (NODE_DIST)"
NODES="$(cd "$NODE_DIST" && pwd)"
NODE_VERSION="$(sed -n 's/^version=//p' "$HERE/node.pin")"
case "$(uname -m)" in arm64) MINE=arm64 ;; *) MINE=x64 ;; esac
for chip in arm64 x64; do
  case $chip in arm64) arch=arm64 ;; x64) arch=x86_64 ;; esac
  node="$NODES/$chip/bin/node"
  [ -x "$node" ] && [ -f "$NODES/$chip/LICENSE" ] || refuse "NODE_DIST holds no $chip/bin/node with $chip/LICENSE"
  [ "$(lipo -archs "$node" 2>/dev/null)" = "$arch" ] || refuse "$node is not a node for $arch alone"
  if [ "$chip" = "$MINE" ] || arch "-$arch" /usr/bin/true 2>/dev/null; then
    got="$("$node" --version 2>/dev/null || true)"
    [ "$got" = "v$NODE_VERSION" ] || refuse "$node is node ${got:-of no version it says}, and mac-app/node.pin names v$NODE_VERSION"
    echo "node for $chip: $got, the version mac-app/node.pin names"
  else echo "node for $chip: its version is not checked, this Mac runs no $arch program"; fi
done
echo "the nodes' sha256 were checked when $NODES was made, not here"
export PATH="$NODES/$MINE/bin:$PATH"
VERSION="$(node -e 'process.stdout.write(require(process.argv[1]).version)' "$ROOT/package.json")"
case "$VERSION" in *[!0-9.]* | '') refuse "package.json's version is not three numbers: $VERSION" ;; esac
TAG="app-$VERSION"; ALONE="atelier-app-$VERSION.tar.gz"; PROGRAM="atelier-connect-$VERSION.tgz"
whole() { echo "Atelier-$VERSION-$1.$2"; }
lasting() { echo "Atelier-$1.$2"; }
KINDS=(apple intel); ENDINGS=(dmg zip); WHOLE=(); LASTING=()
for kind in "${KINDS[@]}"; do for ending in "${ENDINGS[@]}"; do WHOLE+=("$(whole $kind $ending)"); LASTING+=("$(lasting $kind $ending)"); done; done
FILES=("$ALONE" "$PROGRAM" "${WHOLE[@]}")

WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
sha() { shasum -a 256 "$1" | cut -d' ' -f1; }
# The later of two versions.
later() { printf '%s\n' "$1" "$2" | sort -t. -k1,1n -k2,2n -k3,3n | tail -1; }

# The key that signs the list of versions: this Mac's update key, or the spare whose file ATELIER_UPDATE_SPARE names. A trial
# signs by a throwaway key of its own, which the apps it builds hold in place of the real ones. With no key in
# mac-app/update.keys a release writes no list, its app never updates itself, and only ATELIER_RELEASE_NO_UPDATER=1 has it made. UPDATES_FROM is the oldest app that may update to this one by itself: 0.0.0
# is every one.
LIST=atelier-app-update; UPDATES_FROM=0.0.0; SIGNS=""; SPARE="${ATELIER_UPDATE_SPARE:-}"
[ -z "${ATELIER_UPDATE_KEYS:-}" ] || refuse "ATELIER_UPDATE_KEYS is a trial's own, which makes it itself: an app is built with mac-app/update.keys"
[ -n "$TRIAL" ] || [ -z "${ATELIER_TRIAL_REPOSITORY:-}${ATELIER_TRIAL_KEY:-}" ] || refuse "ATELIER_TRIAL_REPOSITORY and ATELIER_TRIAL_KEY are a trial's own"
if [ -n "$TRIAL" ]; then
  SIGNS=1; SPARE="$WORK/update-key"; export ATELIER_UPDATE_KEYS="$WORK/update.keys"; : >| "$ATELIER_UPDATE_KEYS"
  if [ -n "${ATELIER_TRIAL_KEY:-}" ]; then
    case "$ATELIER_TRIAL_KEY" in /*) ;; *) refuse "ATELIER_TRIAL_KEY names a file by its whole path" ;; esac
    SPARE="$ATELIER_TRIAL_KEY"; ATELIER_UPDATE_KEYS="$SPARE.half"
    [ -f "$SPARE" ] && [ -f "$ATELIER_UPDATE_KEYS" ] || : >| "$ATELIER_UPDATE_KEYS"
  fi
  [ -f "$SPARE" ] || bash "$HERE/update.sh" spare "$SPARE" >/dev/null || refuse "the trial's own update key could not be made"
  bash "$HERE/update.sh" ready --spare "$SPARE" >/dev/null || refuse "the trial's own update key can not sign: name a file that is not there yet"
  echo "a trial: the list of versions is signed by a throwaway key, the only one the trial's apps believe"
elif grep -Evq '^(#|$)' "$HERE/update.keys"; then
  [ -z "${ATELIER_RELEASE_NO_UPDATER:-}" ] || refuse "ATELIER_RELEASE_NO_UPDATER is for a release with no update key, and mac-app/update.keys holds one"
  SIGNS=1
  bash "$HERE/update.sh" ready ${SPARE:+--spare "$SPARE"} || refuse "the list of versions can not be signed here, and the apps of mac-app/update.keys look for one"
  grep -q '^spare ' "$HERE/update.keys" || echo "mac-app/update.keys holds no spare key: were this Mac lost, no installed app could be updated by itself again"
else
  NEVER="mac-app/update.keys holds no key, so this app will never update itself: whoever installs it installs the next one by hand too"
  [ "${ATELIER_RELEASE_NO_UPDATER:-}" = 1 ] || refuse "$NEVER. Make the key first (mac-app/README.md), or give ATELIER_RELEASE_NO_UPDATER=1 to release it so"
  echo "$NEVER"
fi
if [ -n "$SIGNS" ]; then
  [ "$UPDATES_FROM" != "$VERSION" ] && [ "$(later "$UPDATES_FROM" "$VERSION")" = "$VERSION" ] || refuse "no app older than $VERSION may update to it: UPDATES_FROM is $UPDATES_FROM"
  LASTING+=("$LIST")
fi
# What GitHub has of the release now: ON_IT its files' names, one a line, empty where there is no release; anything but an
# answer or "release not found" is refused.
look() {
  if gh release view "$TAG" -R "$REPO" --json targetCommitish,assets --jq '.targetCommitish, .assets[].name' >| "$WORK/release" 2>| "$WORK/release.err"; then
    MADE_AT="$(sed -n 1p "$WORK/release")"; ON_IT="$(sed 1d "$WORK/release")"
  else
    grep -q "release not found" "$WORK/release.err" || refuse "whether GitHub has the release $TAG could not be told: $(cat "$WORK/release.err")"
    MADE_AT=""; ON_IT=""
  fi
}
# Whether this version may be marked latest: 1 and one sentence where the release marked so now is of a later version of the
# app; anything but an answer or "release not found" is refused.
may_be_latest() {
  local now=""
  if gh release view -R "$REPO" --json tagName --jq .tagName >| "$WORK/latest" 2>| "$WORK/latest.err"; then now="$(cat "$WORK/latest")"
  else grep -q "release not found" "$WORK/latest.err" || refuse "which release GitHub marks latest could not be told: $(cat "$WORK/latest.err")"; fi
  printf '%s' "$now" | grep -Eq '^app-[0-9]+\.[0-9]+\.[0-9]+$' || return 0
  [ "$(later "${now#app-}" "$VERSION")" = "$VERSION" ] && return 0
  echo "$TAG is not marked latest: $now, a later version, is, and the lasting addresses stay with it"
  return 1
}
on_it() { printf '%s\n' "$ON_IT" | grep -Fxq "$1"; }
# Whether the release still takes the file at $1: 0 where it holds none of its name, 1 where it holds the same bytes, and
# refused where it holds others.
takes() {
  local name was mine; name="$(basename "$1")"
  on_it "$name" || return 0
  rm -rf "$WORK/published"
  gh release download "$TAG" -R "$REPO" -p "$name" -D "$WORK/published" >/dev/null || refuse "$name is on the release $TAG and could not be fetched to be compared"
  was="$(sha "$WORK/published/$name")"; mine="$(sha "$1")"
  [ "$was" = "$mine" ] || refuse "$name is on the release $TAG already with other bytes, and a published file is never replaced: its sha256 there is $was, here $mine. Publish under a new version"
  return 1
}

look
mkdir "$WORK/program"
node connect-package.js "$WORK/program" >/dev/null
mv "$WORK/program/atelier-connect.tgz" "$WORK/$PROGRAM"
( cd "$WORK" && shasum -a 256 "$PROGRAM" >| "$PROGRAM.sha256" )
if takes "$WORK/$PROGRAM"; then echo "the program: not on the release $TAG yet · sha256 $(sha "$WORK/$PROGRAM")"
else echo "the program: the same bytes as on the release $TAG · sha256 $(sha "$WORK/$PROGRAM")"; fi
takes "$WORK/$PROGRAM.sha256" || true
# A signature carries its time, so an app signed again never has the bytes of the one published.
for f in "$ALONE" "${WHOLE[@]}"; do
  ! on_it "$f" && ! on_it "$f.sha256" || refuse "$f or its sha256 is on the release $TAG already, and an app signed again has other bytes: add what the release lacks from the folder that app was built in, by the lines printed then, or publish under a new version"
done
for f in "${LASTING[@]}"; do
  ! on_it "$f" || refuse "$f is on the release $TAG already, and an app signed again has other bytes: publish under a new version"
done

mkdir -p "$OUT"; OUT="$(cd "$OUT" && pwd)"
mv "$WORK/$PROGRAM" "$OUT/"
notarize() { [ -z "$PROFILE" ] || bash "$HERE/notarize.sh" "$1" "$PROFILE"; }
# The app alone: the notary takes no tar.gz, so the app itself is sent zipped and stapled, and the archive made of it then,
# without the Mac's extended attributes, which a tar elsewhere unpacks as files the app's seal does not know.
SHELL_ONLY=1 bash "$HERE/build.sh" "" "$WORK/alone"
notarize "$WORK/alone/Atelier.app"
tar --no-xattrs --no-mac-metadata -czf "$OUT/$ALONE" -C "$WORK/alone" Atelier.app
mkdir "$WORK/unpacked"; tar -xzf "$OUT/$ALONE" -C "$WORK/unpacked"
codesign --verify --strict --deep "$WORK/unpacked/Atelier.app" 2>/dev/null || refuse "the app unpacked from $ALONE does not hold its signature"
[ -z "$PROFILE" ] || xcrun stapler validate "$WORK/unpacked/Atelier.app" >/dev/null || refuse "the app unpacked from $ALONE does not hold the notary's ticket"
for chip in arm64 x64; do
  case $chip in arm64) kind=apple ;; x64) kind=intel ;; esac
  NODE_BINARY="$NODES/$chip/bin/node" NODE_LICENSE="$NODES/$chip/LICENSE" ZIP_FOR=$kind bash "$HERE/build.sh" "$HOST" "$WORK/$kind"
  ZIP="$WORK/$kind/$(whole $kind zip)"; DMG="$WORK/$kind/$(whole $kind dmg)"
  notarize "$ZIP"
  # The disk image holds the app out of the zip, the notary's ticket on it, so it opens with no network once dragged out.
  ditto -x -k "$ZIP" "$WORK/$kind/zipped"
  bash "$HERE/dmg.sh" "$WORK/$kind/zipped/Atelier.app" "$DMG"
  notarize "$DMG"
  for ending in "${ENDINGS[@]}"; do
    mv "$WORK/$kind/$(whole $kind $ending)" "$OUT/"
    cp "$OUT/$(whole $kind $ending)" "$OUT/$(lasting $kind $ending)"
    cmp -s "$OUT/$(whole $kind $ending)" "$OUT/$(lasting $kind $ending)" || refuse "$(lasting $kind $ending) is not a whole copy of $(whole $kind $ending)"
  done
done

# The list of versions, of the apps as they are published: signed, then held by each of those apps to its own rules
# (Sources/AppUpdate.swift), or there is no release.
of_app() { plutil -extract "$1" raw -o - "$WORK/apple/Atelier.app/Contents/Info.plist"; }
of_file() { printf '{ "file": "%s", "bytes": %d, "sha256": "%s" }' "$(whole "$1" zip)" "$(wc -c < "$OUT/$(whole "$1" zip)")" "$(sha "$OUT/$(whole "$1" zip)")"; }
if [ -n "$SIGNS" ]; then
  cat >| "$WORK/$LIST" <<JSON
{
  "what": "$LIST",
  "identifier": "$(of_app CFBundleIdentifier)",
  "host": "$(of_app AtelierHost)",
  "version": "$VERSION",
  "leastMacOS": "$(of_app LSMinimumSystemVersion)",
  "updatesFrom": "$UPDATES_FROM",
  "apple": $(of_file apple),
  "intel": $(of_file intel)
}
JSON
  [ -n "$SPARE" ] || echo "macOS now asks for your finger, or this Mac's password, to sign the list of versions for $VERSION"
  until bash "$HERE/update.sh" sign "$WORK/$LIST" "$OUT/$LIST" ${SPARE:+--spare "$SPARE"}; do
    [ -t 0 ] && read -r -p "The apps are built and wait. Return asks again, Ctrl-C gives this release up: " || refuse "the list of versions was not signed"
  done
  for kind in apple intel; do
    mkdir "$WORK/$kind-published"; ditto -x -k "$OUT/$(whole $kind zip)" "$WORK/$kind-published"
    # The app takes its own file from that list as an installed one would: unpacked, plain, notarized, taken by Gatekeeper, for
    # this host. Only a trial signed without a notary leaves the last two out.
    ATELIER_APP_CHECK_UPDATE="$OUT/$LIST" ATELIER_APP_CHECK_UNNOTARIZED="$([ -n "$PROFILE" ] || echo 1)" "$WORK/$kind-published/Atelier.app/Contents/MacOS/Atelier" || refuse "the apps out there would not update to the app of $(whole $kind zip) by the list of versions written for it"
    case $kind in apple) arch=arm64 ;; intel) arch=x86_64 ;; esac
    if arch "-$arch" /usr/bin/true 2>/dev/null; then
      [ "$(env -i ATELIER_APP_STARTS=1 "$WORK/$kind-published/Atelier.app/Contents/MacOS/Atelier" starts "$VERSION")" = "starts $VERSION" ] || refuse "the app of $(whole $kind zip) does not start for itself alone, and one that updates to it would put itself back"
    else echo "whether the app of $(whole $kind zip) starts is not checked: this Mac runs no $arch program"; fi
  done
fi

cd "$OUT"
if [ -n "$PROFILE" ]; then SIGNED="signed with a Developer ID and notarized by Apple"
elif [ -n "$IDENTITY" ]; then SIGNED="signed by the identity named, not notarized"
else SIGNED="signed ad hoc, not notarized"; fi
{ echo "The Atelier app for a Mac, $VERSION${TRIAL:+, a trial never to be published}, $SIGNED, built from $COMMIT. Each file's sha256:"; echo; } >| notes.md
for f in "${FILES[@]}"; do
  shasum -a 256 "$f" >| "$f.sha256"
  echo "    $(sha "$f")  $f" >> notes.md
done
for f in "${LASTING[@]}"; do echo "    $(sha "$f")  $f" >> notes.md; done
{ echo; echo "Each file with no version in its name${SIGNS:+, but $LIST, the signed list of versions,} equals the one of its kind that has it, byte for byte: $(lasting apple dmg) is $(whole apple dmg)."; } >> notes.md
say_files() {
  echo; echo "$TAG, $SIGNED, in $OUT:"
  for f in "${FILES[@]}" "${LASTING[@]}"; do echo "  $(sha "$f")  $f"; done
}
if [ -n "$TRIAL" ]; then
  say_files; echo; echo "A TRIAL: none of these files may be published${ATELIER_TRIAL_REPOSITORY:+, but on a release $TAG of $ATELIER_TRIAL_REPOSITORY}."
  exit 0
fi

# The lines, by what the release holds now: it may have been made while the apps were built.
look
[ -z "$MADE_AT" ] || [ "$MADE_AT" = "$COMMIT" ] || echo "the release $TAG was made at $MADE_AT; these apps are built from $COMMIT"
LINES="$WORK/lines.sh"
line() { local word out=""; for word in "$@"; do out="$out$(printf '%q' "$word") "; done; echo "${out% }"; }
echo "$(line gh release view "$TAG" -R "$REPO") >/dev/null 2>&1 || $(line gh release create "$TAG" -R "$REPO" --latest=false --target "$COMMIT" --title "Atelier app $VERSION" --notes-file "$OUT/notes.md")" >| "$LINES"
UPLOADS=()
for f in "${FILES[@]}"; do UPLOADS+=("$f" "$f.sha256"); done
for one in "${UPLOADS[@]}" "${LASTING[@]}"; do
  if takes "$OUT/$one"; then line gh release upload "$TAG" -R "$REPO" "$OUT/$one" >> "$LINES"
  else echo "$one is on the release $TAG already with the same bytes: left as it is"; fi
done
line gh release edit "$TAG" -R "$REPO" --notes-file "$OUT/notes.md" >> "$LINES"
echo
MARK=""
if may_be_latest; then MARK="$(line gh release edit "$TAG" -R "$REPO" --latest)"; fi

echo
if [ -n "$PUBLISH" ]; then echo "publishing $TAG by these lines; where one fails, run it and those after it again (gh replaces no file):"
else echo "Nothing is published. To publish $TAG, run these lines, in order (gh replaces no file):"; fi
echo; { cat "$LINES"; [ -z "$MARK" ] || echo "$MARK"; } | sed 's/^/  /'
if [ -n "$PUBLISH" ]; then
  echo; bash -euo pipefail "$LINES" || refuse "a line failed, so $TAG is not marked latest and the lasting addresses give the release before: run that line and those after it again"
  if [ -n "$MARK" ] && may_be_latest; then bash -c "$MARK" || refuse "every file is on $TAG, but it was not marked latest, so the lasting addresses give the release before: run the last line again"; fi
  echo "published: $TAG"
elif [ -n "$MARK" ]; then
  echo; echo "Run the last line only once every file is on the release: it marks $TAG latest, and until then https://github.com/$REPO/releases/latest/download/$(lasting apple dmg) and the others like it (${LASTING[*]:1}) give the release before."
fi
say_files
echo
echo "The core pins, at version $VERSION:"
echo "  parts.portal.macApp.sha256                    $(sha "$ALONE")  $ALONE"
echo "  parts.supervisor.machine.program.sha256       $(sha "$PROGRAM")  $PROGRAM"
