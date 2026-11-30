#!/usr/bin/env bash
# Deploys trialkit, journeyman and firststeps, then grades firststeps.
# Usage: ENV_FILE=/path/.env.deployer [REMOTE=...] [CHAINID=...] [SUFFIX=] scripts/deploy.sh
# The env file holds GNOKEY_PASSWORD, GNOKEY_HOME and GNOKEY_NAME; it is never printed.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ENV_FILE:?set ENV_FILE to the deployer env file}"
# shellcheck disable=SC1090
set -a; source "$ENV_FILE"; set +a
REMOTE=${REMOTE:-https://rpc.onyx.testnets.gno.land:443}
CHAINID=${CHAINID:-onyx-1}
GAS_FEE=${GAS_FEE:-10000000ugnot}
ADDR=$(gnokey list --home "$GNOKEY_HOME" | grep " $GNOKEY_NAME " | grep -o 'g1[a-z0-9]\{38\}')
echo "deployer: $ADDR  chain: $CHAINID"

tx() { printf '%s\n' "$GNOKEY_PASSWORD" | gnokey maketx "$@" -gas-fee "$GAS_FEE" -broadcast -chainid "$CHAINID" -remote "$REMOTE" -insecure-password-stdin -home "$GNOKEY_HOME" "$GNOKEY_NAME"; }

addpkg() { # dir pkgpath gas
  echo "== addpkg $2"
  tx addpkg -pkgdir "$1" -pkgpath "$2" -gas-wanted "$3" -max-deposit "${MAX_DEPOSIT:-100000000ugnot}"
}

[ "${SKIP_P:-}" = 1 ] || addpkg gno/p/trialkit "gno.land/p/$ADDR/trialkit" 60000000
[ "${SKIP_R:-}" = 1 ] || addpkg gno/r/journeyman "gno.land/r/$ADDR/journeyman" 80000000
addpkg gno/r/firststeps "gno.land/r/$ADDR/firststeps" 40000000
echo "== call firststeps.Prove"
tx call -pkgpath "gno.land/r/$ADDR/firststeps" -func Prove -gas-wanted 40000000 -max-deposit 10000000ugnot
