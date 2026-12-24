import {studentCampusGroundHeight} from '../student-center-runtime.js';
import { OBSTACLES, WORLD_BOUNDS } from "../campus-layout.js";
import { ownGroundHeight, roadviewGroundHeight } from "../roadview-layout.js";
import { PLAYER_ORIGIN_Y, WALK_SHAPE } from "../player-dimensions.js";
import { canOccupy } from "../world-collision.js";
import { getPlaceZoneAt } from "../place-zone-registry.js";
import { BIRYONG_REALM_MOVEMENT_SPACE } from "../biryong/biryong-realm-world-adapter.js";
import { getBiryongRealmPlaceZone } from "../biryong/biryong-village-layout.js";
import { WORLD_REGION_ID, isWorldRegionId } from "../regions/world-region-registry.js";

export const WORLD_RESUME_STORAGE_PREFIX = "inhagame-world-resume-v1";
export const WORLD_RESUME_SCOPE_GUEST = "guest";
// Historical export name now points at the default guest key so existing P0.4
// assertions keep checking the live write target. The unscoped prefix is never a live key.
export const WORLD_RESUME_STORAGE_KEY = `${WORLD_RESUME_STORAGE_PREFIX}:${WORLD_RESUME_SCOPE_GUEST}`;
export const WORLD_RESUME_VERSION = 2;
export const WORLD_RESUME_LEGACY_VERSION = 1;
export const WORLD_RESUME_SAVE_INTERVAL_MS = 2000;

const finite = (value) => Number.isFinite(value) ? value : null;
const inBounds = ({ x, z }, bounds = WORLD_BOUNDS) =>
  x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;

function recordRegion(raw) {
  if (raw?.version === WORLD_RESUME_LEGACY_VERSION) return WORLD_REGION_ID.CAMPUS;
  return isWorldRegionId(raw?.regionId) ? raw.regionId : null;
}

export function normalizeResumeScope(scope) {
  const cleaned = String(scope ?? "").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 96);
  return cleaned || WORLD_RESUME_SCOPE_GUEST;
}

export function worldResumeStorageKey(scope = WORLD_RESUME_SCOPE_GUEST) {
  return `${WORLD_RESUME_STORAGE_PREFIX}:${normalizeResumeScope(scope)}`;
}

function discardLegacyUnscoped(storage) {
  // Unscoped v1 keys have no owner. Never adopt them into guest or an account.
  try { storage?.removeItem?.(WORLD_RESUME_STORAGE_PREFIX); } catch { /* ignore quota / private mode */ }
}

export function validateResumeRecord(raw, options = {}) {
  if (!raw || ![WORLD_RESUME_LEGACY_VERSION, WORLD_RESUME_VERSION].includes(raw.version)) {
    return { state: "INVALID", record: null };
  }
  const regionId = recordRegion(raw);
  if (!regionId || (options.expectedRegionId != null && regionId !== options.expectedRegionId)) {
    return { state: "INVALID", record: null };
  }
  const regional = regionId === WORLD_REGION_ID.BIRYONG_REALM;
  const {
    getZone = regional ? getBiryongRealmPlaceZone : getPlaceZoneAt,
    canOccupyPosition = regional
      ? position => canOccupy(position, WALK_SHAPE, BIRYONG_REALM_MOVEMENT_SPACE.obstacles)
      : position => canOccupy(position, WALK_SHAPE, OBSTACLES),
    groundHeight = regional ? BIRYONG_REALM_MOVEMENT_SPACE.groundHeight : ownGroundHeight,
    bounds = regional ? BIRYONG_REALM_MOVEMENT_SPACE.bounds : WORLD_BOUNDS
  } = options;

  const x = finite(raw.x), z = finite(raw.z), storedY = finite(raw.y);
  const yawDeg = finite(raw.yawDeg) ?? 0;
  const cameraYaw = finite(raw.cameraYaw) ?? 0;
  const savedAt = finite(raw.savedAt);
  if ([x, z, storedY, savedAt].some(value => value === null) || savedAt <= 0) return { state: "INVALID", record: null };
  if (!inBounds({ x, z }, bounds)) return { state: "INVALID", record: null };

  const studentGround = groundHeight===ownGroundHeight ? studentCampusGroundHeight(x,z,storedY-PLAYER_ORIGIN_Y) : null;
  // Restore only real source slabs/treads, never an arbitrary saved airborne altitude.
  if(studentGround>0&&Math.abs(storedY-PLAYER_ORIGIN_Y-studentGround)>1e-6)return {state:'INVALID',record:null};
  const y = PLAYER_ORIGIN_Y + (studentGround ?? groundHeight(x, z));
  if (!Number.isFinite(y) || Math.abs(storedY - y) > 0.35) return { state: "INVALID", record: null };
  const position = { x, y, z };
  if (!canOccupyPosition(position)) return { state: "INVALID", record: null };
  const zone = getZone(position);
  if (!zone?.id) return { state: "INVALID", record: null };

  return {
    state: "VALID",
    record: Object.freeze({
      version: WORLD_RESUME_VERSION,
      regionId,
      x, y, z, yawDeg, cameraYaw, savedAt,
      zoneId: zone.id,
      displayName: zone.displayName ?? "캠퍼스"
    })
  };
}

function browserStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export function readWorldResume(storage = null, options = {}) {
  storage ??= browserStorage();
  const scope = normalizeResumeScope(options.scope ?? WORLD_RESUME_SCOPE_GUEST);
  discardLegacyUnscoped(storage);
  if (!storage?.getItem) return { state: "MISSING", record: null };
  let raw;
  try {
    const value = storage.getItem(worldResumeStorageKey(scope));
    if (!value) return { state: "MISSING", record: null };
    raw = JSON.parse(value);
  } catch {
    return { state: "INVALID", record: null };
  }
  return validateResumeRecord(raw, options);
}

export function createWorldResumeStore({
  storage = null,
  clock = { now: () => Date.now() },
  saveIntervalMs = WORLD_RESUME_SAVE_INTERVAL_MS,
  scope = WORLD_RESUME_SCOPE_GUEST
} = {}) {
  storage ??= browserStorage();
  let currentScope = normalizeResumeScope(scope);
  let lastWriteAt = 0;
  discardLegacyUnscoped(storage);

  const key = () => worldResumeStorageKey(currentScope);

  const maybeSave = ({
    position,
    yawDeg = 0,
    cameraYaw = 0,
    place = null,
    grounded = false,
    mounted = false,
    insideRoom = false,
    enabled = true,
    transitioning = false,
    inCombat = false,
    regionId = WORLD_REGION_ID.CAMPUS
  } = {}) => {
    if (!enabled || !grounded || mounted || insideRoom || transitioning || inCombat || !position || !place?.id) return false;
    if (!isWorldRegionId(regionId)) return false;
    const now = Number(clock.now());
    if (!Number.isFinite(now) || now <= 0 || now - lastWriteAt < saveIntervalMs) return false;

    // A visit resumes on the campus' own ground and among its own walls. Where a look of the
    // campus has raised the ground, the height below it is what the next visit can use.
    const { x, z } = position;
    const raisedBy = regionId === WORLD_REGION_ID.CAMPUS ? roadviewGroundHeight(x, z) - ownGroundHeight(x, z) : 0;
    const candidate = {
      version: WORLD_RESUME_VERSION,
      regionId,
      x, y: position.y - raisedBy, z,
      yawDeg, cameraYaw, savedAt: now,
      zoneId: place.id, displayName: place.displayName
    };
    const checked = validateResumeRecord(candidate);
    if (checked.state !== "VALID") return false;
    try {
      storage?.setItem?.(key(), JSON.stringify(checked.record));
      discardLegacyUnscoped(storage);
      lastWriteAt = now;
      return true;
    } catch {
      return false;
    }
  };

  return {
    get scope() { return currentScope; },
    setScope(nextScope) {
      const next = normalizeResumeScope(nextScope);
      if (next === currentScope) return { changed: false, scope: currentScope };
      currentScope = next;
      lastWriteAt = 0;
      discardLegacyUnscoped(storage);
      return { changed: true, scope: currentScope };
    },
    read: () => readWorldResume(storage, { scope: currentScope }),
    maybeSave,
    clear() { try { storage?.removeItem?.(key()); } catch {} },
    get lastWriteAt() { return lastWriteAt; }
  };
}
