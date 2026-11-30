#!/usr/bin/env bash
# Offline test run: builds the gno toolchain at the version Onyx runs (once,
# into .tools/) and runs unit tests, filetests and lint. No keys, no network
# calls to any chain.
set -euo pipefail
cd "$(dirname "$0")/.."
GNO_VERSION=${GNO_VERSION:-v1.8.0-rc.1}
TOOLS="$PWD/.tools"
GNO="$TOOLS/bin/gno"
if ! command -v gno >/dev/null 2>&1 || [ -n "${FORCE_TOOLS:-}" ]; then
  if [ ! -x "$GNO" ]; then
    echo "building gno $GNO_VERSION into .tools/ (one time)"
    mkdir -p "$TOOLS"
    [ -d "$TOOLS/gno" ] || git clone -q --depth 1 --branch "$GNO_VERSION" https://github.com/gnolang/gno.git "$TOOLS/gno"
    (cd "$TOOLS/gno" && GOBIN="$TOOLS/bin" go install ./gnovm/cmd/gno)
  fi
else
  GNO=$(command -v gno)
fi
cd gno
"$GNO" test ./...
"$GNO" lint ./...
echo "all tests passed"
