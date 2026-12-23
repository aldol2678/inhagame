#!/usr/bin/env bash
# Keep the same Ubuntu package and font face used by the screenshot baseline.
# First try the runner's existing apt index; refresh it only after a download error.
# Bound network stalls independently of the browser job timeout.
set -euo pipefail
export LC_ALL=C
package=fonts-noto-cjk
options=()
case "${1:-}" in
  '') ;;
  --no-install-recommends) options+=(--no-install-recommends);;
  *) echo "::error::Unsupported Korean font install option" >&2; exit 2;;
esac
if (( $# > 1 )); then echo "::error::Unexpected Korean font arguments" >&2; exit 2; fi

installed() {
  [[ "$(dpkg-query -W -f='${Status}' "$package" 2>/dev/null || :)" == 'install ok installed' ]]
}

# fc-match alone may silently return a fallback face. Require a readable file
# from this exact installed package with Korean language and Hangul coverage.
verify() {
  installed || return 1
  local files listed family file
  files="$(dpkg-query -L "$package")" || return 1
  listed="$(fc-list 'Noto Sans CJK KR:lang=ko:charset=ac00-d7a3' -f '%{family}\t%{file}\n')" || return 1
  while IFS=$'\t' read -r family file; do
    if [[ ",$family," == *",Noto Sans CJK KR,"* && -n "$file" && -r "$file" ]] && grep -Fxq -- "$file" <<< "$files"; then
      return 0
    fi
  done <<< "$listed"
  return 1
}

if verify; then
  echo 'Korean glyph coverage verified; existing fonts-noto-cjk package reused.'
  exit 0
fi

apt_options=(-o Acquire::Retries=0 -o Acquire::http::Timeout=20 -o Acquire::https::Timeout=20 -o DPkg::Lock::Timeout=10)
if installed; then options+=(--reinstall); fi
download() {
  # Download-only is safe to terminate; do not kill dpkg mid-install.
  sudo timeout --kill-after=5s 60s apt-get "${apt_options[@]}" -y --download-only "${options[@]}" install "$package"
}
# GitHub's runner image lists the Azure Ubuntu mirror first and archive.ubuntu.com as its
# fallback, but apt only falls back on errors, not on a crawling mirror. Put Azure last once
# it has timed out. Packages stay signed, and without that list this does nothing.
mirrors="${APT_MIRRORS_FILE:-/etc/apt/apt-mirrors.txt}"
demote_azure_mirror() {
  [[ -f "$mirrors" ]] && grep -q 'archive\.ubuntu\.com.*priority:2' "$mirrors" || return 0
  sudo sed -i -E '/azure\.archive\.ubuntu\.com/s/priority:1$/priority:9/' "$mirrors"
}
# A cut-off download resumes where it stopped. Any other error may be stale metadata:
# refresh it once, and treat a second one as final.
max_downloads=8
refreshed=false
for (( attempt = 1; ; attempt++ )); do
  status=0
  download || status=$?
  if (( status == 0 )); then break; fi
  timed_out=false
  if (( status == 124 || status == 137 )); then timed_out=true; fi
  if (( attempt >= max_downloads )) || [[ "$timed_out" == false && "$refreshed" == true ]]; then
    echo "::error::Korean glyph setup failed: fonts-noto-cjk download failed after ${attempt} attempts (exit ${status})." >&2
    exit 1
  fi
  if [[ "$timed_out" == true ]]; then
    echo "Korean font download incomplete after ${attempt} attempts; reconnecting to resume." >&2
    demote_azure_mirror
    continue
  fi
  echo 'Korean font download failed; refreshing signed apt metadata for one retry.' >&2
  if ! sudo timeout --kill-after=5s 45s apt-get "${apt_options[@]}" -o APT::Update::Error-Mode=any update -qq; then
    echo '::error::Korean glyph setup failed: apt metadata refresh failed or timed out.' >&2
    exit 1
  fi
  refreshed=true
done
# Packages are already downloaded. No further network access is allowed here.
if ! sudo apt-get "${apt_options[@]}" -y --no-download "${options[@]}" install "$package"; then
  echo '::error::Korean glyph setup failed: fonts-noto-cjk installation failed.' >&2
  exit 1
fi
if ! verify; then
  echo '::error::Korean glyph setup failed: installed Noto Sans CJK KR Hangul coverage not found.' >&2
  exit 1
fi
echo 'Korean glyph coverage verified after fonts-noto-cjk installation.'
