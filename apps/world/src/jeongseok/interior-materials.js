// JSL-B/C · cached interior materials shared by the lobby, B1 rooms and the other floors.
import * as pc from "playcanvas";
import { surface } from "../campus-render-kit.js";

const glowCache = new Map();
export function glow(hex, intensity = 1) {
  const key = `${hex}:${intensity}`;
  if (glowCache.has(key)) return glowCache.get(key);
  const n = parseInt(hex.slice(1), 16);
  const c = new pc.Color((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255);
  const m = new pc.StandardMaterial();
  m.name = `jeongseok-glow:${key}`;
  m.diffuse = c; m.emissive = c; m.emissiveIntensity = intensity; m.update();
  glowCache.set(key, m);
  return m;
}
const glassCache = new Map();
export function glass(hex, opacity = 0.35) {
  const key = `${hex}:${opacity}`;
  if (glassCache.has(key)) return glassCache.get(key);
  const n = parseInt(hex.slice(1), 16);
  const m = new pc.StandardMaterial();
  m.name = `jeongseok-glass:${key}`;
  m.diffuse = new pc.Color((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255);
  m.specular = new pc.Color(0.6, 0.7, 0.78); m.gloss = 0.85;
  m.emissive = m.diffuse.clone(); m.emissiveIntensity = 0.18;
  m.opacity = opacity; m.blendType = pc.BLEND_NORMAL; m.depthWrite = false; m.cull = pc.CULLFACE_NONE;
  m.update();
  glassCache.set(key, m);
  return m;
}
let polishedTile = null;
export function polished() {
  if (polishedTile) return polishedTile;
  polishedTile = new pc.StandardMaterial();
  polishedTile.name = "jeongseok-polished-grey-tile";
  polishedTile.diffuse = new pc.Color(0.80, 0.81, 0.82);
  polishedTile.specular = new pc.Color(0.3, 0.31, 0.32); polishedTile.gloss = 0.66;
  polishedTile.update();
  return polishedTile;
}

export const M = {
  wallLight: () => surface("#e4e2d8", "concrete"),
  column: () => surface("#a7aaa2", "concrete"),
  ceiling: () => surface("#f0eee4", "concrete"),
  metal: () => surface("#a6aaa0", "metal"),
  darkMetal: () => surface("#505b5b", "metal"),
  steel: () => surface("#727674", "metal"),
  wood: () => surface("#93765e", "wood"),
  lightWood: () => surface("#c9a77c", "wood"),
  darkWood: () => surface("#6c5942", "wood"),
  white: () => surface("#f4f3ee", "paint"),
  laminate: () => surface("#e6e1d6", "paint"),
  chair: () => surface("#55616c", "neutral"),
  mesh: () => surface("#2f3335", "rubber"),
  soil: () => surface("#4a3b2c", "ground"),
  planter: () => surface("#7d8280", "concrete"),
  foliage: () => surface("#527745", "foliage"),
  foliageLight: () => surface("#65894b", "foliage"),
  navy: () => surface("#1f2f4f", "paint"),
  carpet: () => surface("#3d4863", "neutral"),
  darkCeiling: () => surface("#2b2f33", "paint"),
  fabric: () => surface("#5f7d6e", "neutral"),
  sign: () => surface("#2b3a4a", "paint")
};
