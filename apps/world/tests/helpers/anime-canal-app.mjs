import './use-vendored-playcanvas.mjs';
import { Element, fakeDocument } from './inkyung-daily-environment.mjs';

/** A canvas that takes every drawing command and draws nothing; the campus writes its street signs on one. */
const pen = new Proxy({}, { get: (own, key) => own[key] ?? (key === 'measureText' ? text => ({ width: [...text].length * 40 }) : () => {}), set: () => true });

/** The pinned engine on its null device: real entities, materials and buffers, no pixels. */
export async function nullApp() {
  globalThis.window ??= new Element('window');
  globalThis.document ??= fakeDocument();
  for (const name of ['HTMLImageElement', 'HTMLVideoElement', 'HTMLCanvasElement', 'ImageBitmap']) globalThis[name] ??= class {};
  Element.prototype.getContext ??= () => pen;
  const pc = await import('playcanvas'), canvas = new Element('canvas');
  canvas.width = 800; canvas.height = 600;
  return { pc, app: new pc.Application(canvas, { graphicsDevice: new pc.NullGraphicsDevice(canvas) }) };
}
