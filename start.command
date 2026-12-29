#!/bin/sh
cd "$(dirname "$0")" || exit
if ! command -v node >/dev/null; then
  echo "Life needs Node. Get the LTS version from https://nodejs.org, then start this file again."
  exit
fi
node server.mjs
