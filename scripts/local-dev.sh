#!/usr/bin/env bash
# Safe, incremental local launcher for bratietokone.fyi.
set -Eeuo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

mode="${1:-start}"
if (( $# > 0 )); then shift; fi
if (( $# > 0 )); then
  echo "Unexpected arguments. Run: npm run local -- help" >&2
  exit 2
fi

usage() {
  cat <<'HELP'
Usage:
  npm run local             Start Astro + TinaCMS (default)
  npm run local -- astro    Start Astro only (faster)
  npm run local -- update   Fast-forward main from GitHub and start Astro + TinaCMS
  npm run local -- check    Validate Tina, AstroWind widget coverage, and build
  npm run local -- help     Show these commands

Local edits are never reset or stashed automatically.
HELP
}

case "$mode" in
  start|astro|update|check) ;;
  help|-h|--help) usage; exit 0 ;;
  *) usage >&2; exit 2 ;;
esac

update_repository() {
  if [[ "$(git branch --show-current)" != 'main' ]]; then
    echo "Update requires branch 'main'. Switch branches manually first." >&2
    exit 1
  fi
  if ! git diff --quiet || ! git diff --cached --quiet; then
    echo 'Tracked local edits found. Commit or stash them before updating.' >&2
    echo 'Nothing has been changed by this launcher.' >&2
    exit 1
  fi
  echo '[local] Fetching origin/main (fast-forward only)...'
  git fetch origin main
  git merge --ff-only --no-overwrite-ignore origin/main
}

activate_node() {
  local node_version
  node_version="$(tr -d '[:space:]' < .nvmrc)"
  local nvm_script="${NVM_DIR:-$HOME/.nvm}/nvm.sh"
  if [[ -s "$nvm_script" ]]; then
    # nvm is a shell function; source it in this subprocess only.
    # Some nvm releases do not support Bash nounset during initialization.
    set +u
    # shellcheck source=/dev/null
    source "$nvm_script"
    if ! nvm use "$node_version" >/dev/null 2>&1; then
      echo "[local] Installing Node.js $node_version..."
      nvm install "$node_version"
      nvm use "$node_version" >/dev/null
    fi
    set -u
  fi

  if ! command -v node >/dev/null 2>&1 || ! node -e '
    const [major, minor, patch] = process.versions.node.split(".").map(Number);
    process.exit(major > 22 || (major === 22 && (minor > 23 || (minor === 23 && patch >= 4))) ? 0 : 1);
  '; then
    echo 'Node.js >=22.23.4 is required. Install it with: nvm install 22.23.4' >&2
    exit 1
  fi
  if ! command -v npm >/dev/null 2>&1; then
    echo 'npm is required but was not found.' >&2
    exit 1
  fi
}

ensure_dependencies() {
  local stamp='node_modules/.package-lock.json'
  if [[ ! -x node_modules/.bin/astro || ! -x node_modules/.bin/tinacms || ! -f "$stamp" || package.json -nt "$stamp" || .nvmrc -nt "$stamp" ]] ||
     { [[ -f package-lock.json ]] && [[ package-lock.json -nt "$stamp" ]]; }; then
    echo '[local] Installing/updating dependencies...'
    npm install --no-audit --no-fund
  else
    echo '[local] Dependencies unchanged; reusing node_modules.'
  fi
}

if [[ "$mode" == update ]]; then
  update_repository
fi
activate_node
ensure_dependencies

case "$mode" in
  start|update)
    exec npm run dev
    ;;
  astro)
    exec npm run dev:astro
    ;;
  check)
    npm run tina:check
    npm run astrowind:check
    # npm run build already performs astro check before astro build.
    npm run build
    ;;
esac
