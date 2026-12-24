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

# The shortest jobs have 10 minutes, so the whole prefetch may use at most 150 seconds of them.
deadline=$(( SECONDS + ${PREFETCH_BUDGET_SECONDS:-150} ))
# Give the next command at most 60 seconds and never past the deadline (5 seconds are for the kill).
# None of the commands below changes installed packages, so all are safe to terminate.
limit=0
set_limit() {
  limit=$(( deadline - SECONDS - 5 ))
  (( limit <= 60 )) || limit=60
  (( limit >= 5 ))
}

# apt moves to the next mirror on an error, not on a slow one. Lower the Azure mirror's priority,
# but only in the exact list that GitHub's runner image writes, and check the result.
mirrors="${APT_MIRRORS_FILE:-/etc/apt/apt-mirrors.txt}"
azure='http://azure\.archive\.ubuntu\.com/ubuntu/[[:space:]]+priority:'
fallback='https?://archive\.ubuntu\.com/ubuntu/[[:space:]]+priority:2'
use_fallback_mirror() {
  [[ -f "$mirrors" ]] && grep -qE "^${fallback}\$" "$mirrors" || return 1
  if grep -qE "^${azure}1\$" "$mirrors"; then
    sudo sed -i -E "s#^(${azure})1\$#\19#" "$mirrors" || return 1
  fi
  grep -qE "^${azure}9\$" "$mirrors" && ! grep -qE "^${azure}1\$" "$mirrors"
}

apt_options=(-o Acquire::Retries=0 -o Acquire::http::Timeout=20 -o Acquire::https::Timeout=20 -o DPkg::Lock::Timeout=10)
bounded_apt() {
  local attempt status next
  for attempt in 1 2 3; do
    set_limit || return 124
    status=0
    # sudo goes first: an unprivileged timeout could not stop apt running as root.
    sudo timeout --kill-after=5s "${limit}s" apt-get "${apt_options[@]}" "$@" || status=$?
    if (( status != 124 && status != 137 )); then return "$status"; fi
    next='the same mirrors'
    if use_fallback_mirror; then next='the fallback mirror'; fi
    echo "apt-get timed out (attempt ${attempt}); next: ${next}." >&2
  done
  return "$status"
}

bounded_apt -o APT::Update::Error-Mode=any update -qq || give_up 'package lists could not be refreshed'
# The dry run exits 0 when nothing is missing. Otherwise it exits 1 and prints a count followed by
# one indented package per line. Anything else is not a package list.
set_limit || give_up 'no time left'
status=0
report="$(timeout --kill-after=5s "${limit}s" npx --no-install playwright install-deps --dry-run "$1")" || status=$?
if (( status == 0 )) && [[ "$report" == 'All system dependencies are installed.' ]]; then
  echo 'Playwright system packages are already installed.'
  exit 0
fi
[[ "$report" =~ ^Missing\ system\ dependencies\ \(([0-9]+)\):$'\n' ]] && (( status == 1 )) || give_up 'Playwright did not list its packages'
expected="${BASH_REMATCH[1]}"
mapfile -t packages < <(sed -nE '2,$s/^  ([a-z0-9][a-z0-9.+:-]*)$/\1/p' <<< "$report")
(( expected > 0 && ${#packages[@]} == expected && $(wc -l <<< "$report") == expected + 1 )) || give_up 'the package list is incomplete'
bounded_apt -y --no-install-recommends --download-only install "${packages[@]}" || give_up 'download did not finish'
echo "Playwright system packages downloaded: ${#packages[@]}."
