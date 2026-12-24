// Additive World browser path contract. The original suite JSON remains a frozen
// safety baseline; both standalone and grouped dispatchers inherit these paths.
const MAIN = 'apps/world/src/main.js';
const WORLD = 'apps/world/';
export function compositionPaths(config) {
  if (!Array.isArray(config?.files)) throw Error('World TS files list missing');
  const modules = config.files.filter(file => file !== 'type-contract.ts');
  if (!modules.length || new Set(modules).size !== modules.length ||
      !modules.every(file => typeof file === 'string' && /^\.\.\/src\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.ts$/.test(file))) {
    throw Error('Unexpected World TS module register');
  }
  return modules.flatMap(file => {
    const ts = WORLD + file.slice(3);
    return [ts, ts.replace(/\.ts$/, '.js')];
  });
}
// Reviewed M30 final manifest. Keep the complete intended coverage before TS lands
// and during intermediate slices. Future additions must explicitly extend this list,
// regenerate workflow paths, and pass the Public contract test.
export const PLANNED_WORLD_TS = Object.freeze([
  '../src/navigation/route-solver.ts',
  '../src/navigation/navigation-state.ts',
  '../src/navigation/player-auto-move.ts',
  '../src/navigation/navigation-hud.ts',
  '../src/navigation/auto-move-hud.ts',
  '../src/navigation/world-auto-move.ts',
  '../src/navigation/world-map-navigation.ts',
  '../src/life/world-daily-clients.ts',
  '../src/life/world-life-panels.ts',
  '../src/life/world-fishing-bindings.ts',
  '../src/rooms/world-room-session-bindings.ts',
  '../src/rooms/world-housing-panels.ts',
  '../src/rooms/world-region-bindings.ts',
  '../src/rooms/world-furniture-scene-bindings.ts',
  '../src/runtime/world-frame-stages.ts',
  '../src/boot/world-startup-modes.ts',
  '../src/boot/world-boot-bindings.ts',
  '../src/inventory/world-commerce-panel-bindings.ts',
  '../src/social/world-social-panels.ts',
  '../src/runtime/world-debug-status.ts',
  '../src/runtime/world-frame-readbacks.ts',
  '../src/world-scale.ts',
  '../src/environment/world-environment-scene.ts',
  '../src/photo/world-photo-bindings.ts',
  '../src/runtime/world-npc-startup.ts',
  '../src/online/world-online-bindings.ts',
  '../src/audio/world-audio-bindings.ts',
  '../src/quest/world-quest-ui-bindings.ts',
  '../src/boot/world-asset-canary.ts',
  '../src/input/world-interaction-bindings.ts',
  '../src/lobby/world-lobby-bindings.ts',
  '../src/progression/world-reward-presentation.ts',
  '../src/rooms/world-room-functions.ts',
  '../src/runtime/world-campus-ambient.ts',
  '../src/runtime/world-frame-orchestrator.ts',
  '../src/rooms/world-region-scenes.ts',
  '../src/navigation/world-map-composition.ts',
]);
export const TYPED_WORLD_PATHS = Object.freeze(compositionPaths({files:PLANNED_WORLD_TS}));
// Registry changes affect dispatch even if the new source file is not already
// present in old workflow YAML. The Public check rejects stale generated lists.
export const COMPOSITION_REGISTER_PATH = 'apps/world/typescript/tsconfig.json';

// Audit of actual browser commands (including dynamic life-housing matrix),
// following local literal imports. The other seven suites do not load harness.
// Existing SHARED_PATHS (harness.mjs + lockfiles) remains unchanged.
export const HARNESS_SUITES = Object.freeze([
  'backgate-shopfront', 'backgate-restoration', 'jeongseok-interior', 'north-landmark', 'north-walkway',
  'housing', 'life-housing', 'life-skill-tree-recovery', 'room-transition-recovery',
  'phone', 'photo-mode', 'campus-terrain', 'campus-visual-parity', 'full-map-readability',
  'mounted-photo-maps', 'student-center-campus', 'biryong-main-control', 'biryong-map-guidance',
  'npc-c04-living', 'npc-shop-routing', 'shop-panel-focus', 'asset-runtime', 'character-model',
  'combat-input', 'cooking-candidate', 'graphics-integration', 'hall-library-candidate',
  'player-activity-audio', 'quest-journal-controls', 'runtime-diagnostics', 'ui-icons-runtime',
  'world-boot-recovery', 'world-stability'
]);
export const HARNESS_PATHS = Object.freeze([
  'apps/world/tests/browser/harness.mjs',
  'apps/world/tests/browser/harness-source.mjs',
  'apps/world/tests/browser/housing-sofa-cancellation-policy.mjs',
  'apps/world/src/rooms/furniture-visual-assets.js',
  'apps/world/src/rooms/character-furniture-assets.js'
]);
// Changes to group routing infrastructure and its source contract must wake groups.
// Only the 11 guard-reading legacy workflows additionally inherit these first two.
export const CONTRACT_INFRA_PATHS = Object.freeze([
  '.github/ci/suite-contract.*',
  '.github/ci/world-path-contract*',
  '.github/ci/sync-world-paths.mjs'
]);

// Scope the new shared installer to suites whose reviewed setup requires Korean glyphs.
// The seven group workflows already accept the shared action directory.
export const KOREAN_FONT_INSTALLER_PATH = '.github/actions/setup-world-browser/install-fonts-noto-cjk.sh';
export const KOREAN_FONT_SUITES = Object.freeze([
  'jeongseok-interior', 'life-housing', 'life-skill-tree-recovery',
  'room-transition-recovery', 'wardrobe-inventory-retry', 'phone', 'photo-mode',
  'campus-visual-parity', 'full-map-readability', 'mounted-photo-maps',
  'biryong-cloud-sync', 'biryong-map-guidance', 'npc-c04-living', 'asset-runtime',
  'collection-book', 'combat-input', 'cooking-candidate', 'daily-panel-focus',
  'graphics-integration', 'guestbook-load-retry', 'ui-icons-runtime',
  'world-boot-recovery', 'world-stability'
]);
// Same rule for the suites that install a Playwright browser with its Ubuntu packages.
// The others use the runner's own browser.
export const PLAYWRIGHT_DEPS_PATH = '.github/actions/setup-world-browser/prefetch-playwright-deps.sh';
export const PLAYWRIGHT_DEPS_SUITES = Object.freeze([
  'north-walkway', 'housing', 'life-housing', 'life-skill-tree-recovery',
  'wardrobe-inventory-retry', 'photo-mode', 'biryong-cloud-sync', 'npc-shop-routing',
  'shop-panel-focus', 'asset-runtime', 'character-model', 'collection-book',
  'cooking-candidate', 'daily-panel-focus', 'graphics-integration', 'guestbook-load-retry',
  'player-activity-audio', 'quest-journal-controls', 'runtime-diagnostics',
  'world-boot-recovery', 'world-main2-recovery', 'world-population-bfcache'
]);
// The recorded look of Main Hall and Jeongseok is the gate for changes that reach them, so
// everything its pages load must start it: the building page (with the whole campus chunk
// renderer) and the music editor preview. hall-library-hosted.test.mjs follows the imports
// of both and fails when a loaded file is missing here.
export const LANDMARK_LOOK_PATHS = Object.freeze([
  'apps/world/src/*.js',
  'apps/world/src/activity/*.js',
  'apps/world/src/audio/**',
  'apps/world/src/biryong/biryong-geometry.js',
  'apps/world/src/biryong/biryong-layout.js',
  'apps/world/src/campus-props/**',
  'apps/world/src/editor/main-gate-production.js',
  'apps/world/src/environment/pond-weather-policy.js',
  'apps/world/src/events/zombie-university-2026/event-route.js',
  'apps/world/src/events/zombie-university-2026/minigame-room-layout.js',
  'apps/world/src/guestbook/guestbook-world.js',
  'apps/world/src/jeongseok/**',
  'apps/world/src/mounts/**',
  'apps/world/src/music-editor/**',
  'apps/world/src/preview/**',
  'apps/world/src/rooms/*-layout.js',
  'apps/world/src/rooms/room-registry.js',
  'apps/world/src/shop/dorm-shop-vendor.js',
  'apps/world/src/transit/backgate-transit-*.js',
  'apps/world/editor/music/**',
  'apps/world/data/editor/main-gate.world.json',
  'apps/world/data/reality/*.json',
  'apps/world/data/reality/evidence/roads/*.json',
  'apps/world/tests/browser/package*.json',
  'apps/world/src/biryong/biryong-entry-policy.js'
]);
export function inheritedSuitePaths(suite, original) {
  const more = [];
  if (original.includes(MAIN)) more.push(...TYPED_WORLD_PATHS, COMPOSITION_REGISTER_PATH);
  if (HARNESS_SUITES.includes(suite)) more.push(...HARNESS_PATHS);
  // Path is already in both the legacy and grouped suite contract for fast-scope
  // guard readers. Others do not execute the standalone scope classifier.
  if (original.includes('.github/ci/phone-surface-scope*.mjs')) {
    more.push(...CONTRACT_INFRA_PATHS.slice(0, 2));
  }
  if (suite === 'hall-library-candidate') more.push(...LANDMARK_LOOK_PATHS);
  if (KOREAN_FONT_SUITES.includes(suite)) more.push(KOREAN_FONT_INSTALLER_PATH);
  if (PLAYWRIGHT_DEPS_SUITES.includes(suite)) more.push(PLAYWRIGHT_DEPS_PATH);
  if (['biryong-main-control','biryong-map-guidance','graphics-integration'].includes(suite)) more.push('apps/world/tests/browser/biryong-entry-qa-fixture.mjs');
  // The extracted commerce binding owns modal and preview focus; release-only
  // shop transports must not silently skip the grouped or legacy shop gate.
  if (['npc-shop-routing', 'shop-panel-focus'].includes(suite)) more.push(
    'apps/world/src/inventory/world-commerce-panel-bindings.ts',
    'apps/world/src/inventory/world-commerce-panel-bindings.js',
    'apps/world/release/cloudflare-live/overrides/src/shop/**',
    'apps/world/release/cloudflare-live/campus.patch'
  );
  return [...new Set([...original, ...more])];
}
