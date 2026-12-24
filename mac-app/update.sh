#!/bin/bash
# usage: mac-app/update.sh new                               makes the update key in this Mac's Secure Enclave, once
#        mac-app/update.sh spare <file>                      makes the spare key in a file that is not there yet, for a stick or paper
#        mac-app/update.sh ready [--spare <file>]            says whether a list can be signed here, asking nothing
#        mac-app/update.sh sign <list> <signed> [--spare <file>]   signs a list of versions (mac-app/release.sh runs it)
# The tool that makes the keys (update-key.swift) and signs by them (update-sign.swift), compiled for this one run with what
# the app itself reads a list by (Sources/UpdateKeys.swift). ATELIER_UPDATE_KEYS names a trial's own file of public halves
# in place of mac-app/update.keys.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
printf '%s\n' 'import Foundation' 'exit(UpdateTool(enclave: EnclaveHolder(), keys: CommandLine.arguments[1], tree: CommandLine.arguments[2]).run(Array(CommandLine.arguments.dropFirst(3))))' >| "$WORK/main.swift"
swiftc -o "$WORK/atelier-update" "$HERE/update-key.swift" "$HERE/update-sign.swift" "$HERE/Sources/UpdateKeys.swift" "$WORK/main.swift"
"$WORK/atelier-update" "${ATELIER_UPDATE_KEYS:-$HERE/update.keys}" "$(dirname "$HERE")" "$@"
