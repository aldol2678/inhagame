import { CAR_DATA } from './car-data.js';
import { ANIME_CANAL_CARS } from './palette.js';

// Cars that stand in the bays, along the streets and below the houses of the look.
// They are made up: no real car, plate or owner is shown. Nothing here draws, so
// the collision and the tests can read it too.

/** Length, width and height in campus units; `shape` names the body that is drawn. */
export const CAR_KINDS = Object.freeze([
  { name: 'sedan', shape: 'sedan', long: 2.34, wide: .92, high: .72 },
  { name: 'suv', shape: 'suv', long: 2.3, wide: .95, high: .85 },
  { name: 'small', shape: 'suv', long: 1.8, wide: .8, high: .76 },
  { name: 'truck', shape: 'truck', long: 2.5, wide: .87, high: .98 },
  { name: 'coach', shape: 'coach', long: 5.8, wide: 1.25, high: 1.62 }
].map(Object.freeze));
export const CAR_COLOURS = Object.freeze(Object.keys(ANIME_CANAL_CARS));

const BYTES = 8, TURN = 2 * Math.PI / 65536;
/** Eight bytes for each car: place, turn, kind and colour. */
export function packCars(cars) {
  const data = new DataView(new ArrayBuffer(cars.length * BYTES));
  cars.forEach(({ x, z, yaw, kind, colour }, i) => {
    const at = i * BYTES;
    data.setInt16(at, Math.round(x * 64)); data.setInt16(at + 2, Math.round(z * 64)); data.setUint16(at + 4, Math.round(yaw / TURN) & 65535);
    data.setUint8(at + 6, CAR_KINDS.findIndex(({ name }) => name === kind)); data.setUint8(at + 7, CAR_COLOURS.indexOf(colour));
  });
  return new Uint8Array(data.buffer);
}
export function unpackCars(bytes) {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return Array.from({ length: bytes.byteLength / BYTES }, (_, i) => {
    const at = i * BYTES;
    return { x: data.getInt16(at) / 64, z: data.getInt16(at + 2) / 64, yaw: data.getUint16(at + 4) * TURN, kind: CAR_KINDS[data.getUint8(at + 6)].name, colour: CAR_COLOURS[data.getUint8(at + 7)] };
  });
}
export const parkedCars = () => unpackCars(Uint8Array.from(atob(CAR_DATA), letter => letter.charCodeAt(0)));

const kinds = new Map(CAR_KINDS.map(kind => [kind.name, kind]));
export const kindOf = ({ kind }) => kinds.get(kind);
/** The four corners of a car on the ground, `rim` further out. */
export function footOf(car, rim = 0) {
  const { long, wide } = kindOf(car), [c, s] = [Math.cos(car.yaw), Math.sin(car.yaw)], [a, b] = [long / 2 + rim, wide / 2 + rim];
  return [[a, b], [-a, b], [-a, -b], [a, -b]].map(([u, v]) => ({ x: car.x + c * u - s * v, z: car.z + s * u + c * v }));
}
/** Nobody walks through a parked car. */
export const carSolids = () => parkedCars().map((car, i) => ({ id: `car_${i}`, polygon: footOf(car, -.03), minY: 0, maxY: kindOf(car).high }));
