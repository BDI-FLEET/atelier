#!/bin/bash
# usage: mac-app/repository.sh
# The repository on GitHub this checkout's origin is, as <owner>/<repository>; nothing where it is none.
git -C "$(dirname "$0")" remote get-url origin 2>/dev/null | sed -nE 's#^(https://([^/@]+@)?github\.com/|git@github\.com:)([^/]+/[^/]+)$#\3#p' | sed 's/\.git$//'
