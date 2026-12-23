#!/usr/bin/env bash
# Download the Ubuntu packages that `playwright install --with-deps <browser>` is about to
# install. Playwright runs apt without any time limit, so one crawling mirror can use up the
# whole job. Here a slow transfer is cut off, resumed, and moved to the runner's fallback mirror.
# Playwright still installs and verifies everything itself. If this step cannot finish, it only
# warns, and Playwright downloads the rest as before.
set -uo pipefail
export LC_ALL=C
case "${1:-}" in
  chromium|webkit) ;;
  *) echo '::error::Usage: prefetch-playwright-deps.sh chromium|webkit' >&2; exit 2 ;;
esac
give_up() {
  echo "::warning::Playwright package prefetch skipped: $1. Playwright will download them without a time limit." >&2
  exit 0
}
cd "$(dirname "${BASH_SOURCE[0]}")/../../../apps/world/tests/browser" || give_up 'browser test directory not found'

apt_options=(-o Acquire::Retries=0 -o Acquire::http::Timeout=20 -o Acquire::https::Timeout=20 -o DPkg::Lock::Timeout=10)
# Same switch as install-fonts-noto-cjk.sh: apt falls back on errors, not on a slow mirror.
mirrors="${APT_MIRRORS_FILE:-/etc/apt/apt-mirrors.txt}"
demote_azure_mirror() {
  [[ -f "$mirrors" ]] && grep -q 'archive\.ubuntu\.com.*priority:2' "$mirrors" || return 0
  sudo sed -i -E '/azure\.archive\.ubuntu\.com/s/priority:1$/priority:9/' "$mirrors"
}
# Neither command changes installed packages, so both are safe to terminate.
bounded_apt() {
  local attempt status
  for attempt in 1 2 3; do
    status=0
    sudo timeout --kill-after=5s 60s apt-get "${apt_options[@]}" "$@" || status=$?
    if (( status != 124 && status != 137 )); then return "$status"; fi
    echo "apt-get timed out (attempt ${attempt} of 3); continuing on the fallback mirror." >&2
    demote_azure_mirror
  done
  return "$status"
}

bounded_apt -o APT::Update::Error-Mode=any update -qq || give_up 'package lists could not be refreshed'
# The dry run exits 1 when packages are missing and lists each one on an indented line.
report="$(npx --no-install playwright install-deps --dry-run "$1" 2>&1)" || :
if [[ "$report" == *'All system dependencies are installed.'* ]]; then
  echo 'Playwright system packages are already installed.'
  exit 0
fi
mapfile -t packages < <(sed -nE 's/^  ([a-z0-9][a-z0-9.+:-]*)$/\1/p' <<< "$report")
(( ${#packages[@]} )) || give_up 'Playwright did not list its packages'
bounded_apt -y --no-install-recommends --download-only install "${packages[@]}" || give_up 'download did not finish'
echo "Playwright system packages downloaded: ${#packages[@]}."
