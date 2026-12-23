import './use-vendored-playcanvas.mjs';
import { Element, fakeDocument } from './inkyung-daily-environment.mjs';

/** The pinned engine on its null device: real entities, materials and buffers, no pixels. */
export async function nullApp() {
  globalThis.window ??= new Element('window');
  globalThis.document ??= fakeDocument();
  for (const name of ['HTMLImageElement', 'HTMLVideoElement', 'HTMLCanvasElement', 'ImageBitmap']) globalThis[name] ??= class {};
  const pc = await import('playcanvas'), canvas = new Element('canvas');
  canvas.width = 800; canvas.height = 600;
  return { pc, app: new pc.Application(canvas, { graphicsDevice: new pc.NullGraphicsDevice(canvas) }) };
}
