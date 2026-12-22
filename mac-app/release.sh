#!/bin/bash
# usage: [ATELIER_SIGN_IDENTITY="Developer ID Application: … (TEAMID)" [ATELIER_NOTARY_PROFILE=<a notarytool profile's name>]] mac-app/release.sh <the host the whole apps connect to, https://…> <a folder to build into, new or empty>
# A release of the Atelier app made on a Mac that holds a Developer ID: the files .github/workflows/app.yml publishes,
# built here, signed by the identity named (mac-app/sign.sh) and notarized by the profile named (mac-app/notarize.sh):
# the app alone (atelier-app-<version>.tar.gz), the program (atelier-connect-<version>.tgz) packed by the node
# mac-app/node.pin names, and the whole app for each kind of Mac processor (Atelier-<version>-apple.zip, -intel.zip)
# carrying that node, each file's sha256 beside it (<file>.sha256) and in the release's notes (notes.md). It prints the
# `gh release create` line that publishes them and runs none of it. Before it builds anything it refuses a tree with a
# change or a file git does not hold, a commit the published branch does not hold (the branch app.yml builds on, as last
# fetched from origin), a version whose tag is here or whose release is on GitHub, since a published file is never
# replaced, and a folder that holds anything.
set -euo pipefail
HOST="${1:?name the host the whole apps connect to, https://…}"; OUT="${2:?name a folder to build into, new or empty}"
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(dirname "$HERE")"
refuse() { echo "no release: $1" >&2; exit 1; }
cd "$ROOT"

case "$HOST" in https://*) ;; *) refuse "the host is not an https address: $HOST" ;; esac
[ -z "${ATELIER_SIGN_TIMESTAMP:-}" ] || refuse "ATELIER_SIGN_TIMESTAMP is for a trial identity: a release carries Apple's timestamp"
if [ -n "${ATELIER_SIGN_IDENTITY:-}" ]; then
  printf '%s' "$ATELIER_SIGN_IDENTITY" | grep -Eq '^Developer ID Application: .+ \([A-Z0-9]{10}\)$' || refuse "an app other people open is signed with a \"Developer ID Application: … (TEAMID)\" identity, which ATELIER_SIGN_IDENTITY does not name"
fi
[ -z "${ATELIER_NOTARY_PROFILE:-}" ] || [ -n "${ATELIER_SIGN_IDENTITY:-}" ] || refuse "only an app signed with a Developer ID is notarized: name ATELIER_SIGN_IDENTITY too"
[ -z "$(git status --porcelain --untracked-files=all)" ] || refuse "the tree has changes or files git does not hold: commit or remove them first"
BRANCH="$(sed -nE 's/^ +branches: \[([A-Za-z0-9._/-]+)\]$/\1/p' .github/workflows/app.yml)"
[ -n "$BRANCH" ] || refuse ".github/workflows/app.yml names no one branch it builds on"
git merge-base --is-ancestor HEAD "origin/$BRANCH" 2>/dev/null || refuse "this commit is not on origin/$BRANCH as last fetched: push it, git fetch origin, then run this again"
VERSION="$(node -e 'process.stdout.write(require(process.argv[1]).version)' "$ROOT/package.json")"
case "$VERSION" in *[!0-9.]* | '') refuse "package.json's version is not three numbers: $VERSION" ;; esac
TAG="app-$VERSION"
! git rev-parse -q --verify "refs/tags/$TAG" >/dev/null || refuse "the tag $TAG is here already: a published version's files are never replaced, so publish under a new version"
if seen="$(gh release view "$TAG" --json tagName 2>&1)"; then refuse "GitHub has the release $TAG already: its files are never replaced, so publish under a new version"; fi
case "$seen" in *"release not found"*) ;; *) refuse "whether GitHub has the release $TAG could not be told: $seen" ;; esac
[ ! -e "$OUT" ] || [ -z "$(ls -A "$OUT")" ] || refuse "$OUT holds files already"
[ -d "$ROOT/node_modules/ws" ] || refuse "the tree's packages are not installed: $ROOT/node_modules/ws is missing"
mkdir -p "$OUT"; OUT="$(cd "$OUT" && pwd)"
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT

pinned() { sed -n "s/^$1=//p" "$HERE/node.pin"; }
NODE_VERSION="$(pinned version)"
for chip in arm64 x64; do
  build="node-v$NODE_VERSION-darwin-$chip"
  curl -q -fsS --proto =https -o "$WORK/$build.tar.gz" "https://nodejs.org/dist/v$NODE_VERSION/$build.tar.gz"
  got="$(shasum -a 256 "$WORK/$build.tar.gz" | cut -d' ' -f1)"
  [ "$got" = "$(pinned "$chip")" ] || refuse "Node's $build.tar.gz is not the one mac-app/node.pin names: its sha256 is $got"
  mkdir "$WORK/$chip"; tar -xzf "$WORK/$build.tar.gz" -C "$WORK/$chip" --strip-components 1
done
case "$(uname -m)" in arm64) here=arm64 ;; *) here=x64 ;; esac
export PATH="$WORK/$here/bin:$PATH"
notarize() { [ -z "${ATELIER_NOTARY_PROFILE:-}" ] || bash "$HERE/notarize.sh" "$1" "$ATELIER_NOTARY_PROFILE"; }

SHELL_ONLY=1 bash "$HERE/build.sh" "" "$WORK/alone"
notarize "$WORK/alone/Atelier.app"
tar -czf "$OUT/atelier-app-$VERSION.tar.gz" -C "$WORK/alone" Atelier.app

mkdir "$WORK/program"
node connect-package.js "$WORK/program" >/dev/null
mv "$WORK/program/atelier-connect.tgz" "$OUT/atelier-connect-$VERSION.tgz"

for chip in arm64 x64; do
  case $chip in arm64) kind=apple ;; x64) kind=intel ;; esac
  NODE_BINARY="$WORK/$chip/bin/node" NODE_LICENSE="$WORK/$chip/LICENSE" ZIP_FOR=$kind bash "$HERE/build.sh" "$HOST" "$WORK/$kind"
  notarize "$WORK/$kind/Atelier-$VERSION-$kind.zip"
  mv "$WORK/$kind/Atelier-$VERSION-$kind.zip" "$OUT/"
done

cd "$OUT"
FILES=("atelier-app-$VERSION.tar.gz" "atelier-connect-$VERSION.tgz" "Atelier-$VERSION-apple.zip" "Atelier-$VERSION-intel.zip")
SIGNED="$([ -n "${ATELIER_NOTARY_PROFILE:-}" ] && echo "signed with a Developer ID and notarized by Apple" || { [ -n "${ATELIER_SIGN_IDENTITY:-}" ] && echo "signed with a Developer ID, not notarized" || echo "signed ad hoc"; })"
{ echo "The Atelier app for a Mac, $VERSION, $SIGNED. Each file's sha256:"; echo; } >| notes.md
UPLOADS=()
for f in "${FILES[@]}"; do
  shasum -a 256 "$f" >| "$f.sha256"
  echo "    $(cut -d' ' -f1 "$f.sha256")  $f" >> notes.md
  UPLOADS+=("$f" "$f.sha256")
done
echo
echo "built $TAG, $SIGNED, in $OUT. Nothing is published. To publish it, run:"
echo
echo "  cd $(printf '%q' "$OUT") && gh release create $TAG --target $(git -C "$ROOT" rev-parse HEAD) --title \"Atelier app $VERSION\" --notes-file notes.md ${UPLOADS[*]}"
