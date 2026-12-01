#!/bin/sh
set -eu
cd "$(dirname "$0")"
# Vercel sets NODE_ENV=production; the pinned build-only Recast package is a devDependency.
npm ci --prefix tests/recast-runtime --include=dev --ignore-scripts --no-audit --no-fund
npm run build:artifact --prefix tests/recast-runtime

# Source-controlled Annyongi owns both static paths; fail the build on optimizer fallback.
npm ci --prefix ../../tools/world-assets --ignore-scripts --no-audit --no-fund
node ../../tools/world-assets/optimize-world-assets.mjs --strict
node assets/check_characters.mjs

# Bind the in-game diagnostic report to this deployed source build (no runtime request).
node scripts/generate-arcade-pages.mjs
node scripts/write-runtime-build-id.mjs

# This temporary branch is for the dedicated Pages QA project only. Its existing
# copy step expects the legacy dual-model guard and normalizes it back to player-only.
# Keep the source and all other builds on the current deferred-dragon path.
case "${CF_PAGES_BRANCH:-}|${CF_PAGES_URL:-}" in
  'ion/campus-contact-shadow-bake-preview|https://'*.inha-world-playcanvas-qa.pages.dev)
    node - <<'NODE'
const fs = require('node:fs');
const path = 'src/main.js';
const source = fs.readFileSync(path, 'utf8');
const current = 'if (character.modelState !== "glb") {';
const expectedByQa = 'if (character.modelState !== "glb" || character.dragonModelState !== "glb") {';
if (source.split(current).length !== 2 || source.includes(expectedByQa)) {
  throw Error('Unexpected campus model guard; update the QA build adapter');
}
fs.writeFileSync(path, source.replace(current, expectedByQa));
NODE
    ;;
esac
