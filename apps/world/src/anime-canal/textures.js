import * as pc from 'playcanvas';

// The four data textures painted by scripts/bake-anime-canal-textures.py.
const FILES = Object.freeze({
  clouds: { file: 'clouds.webp', mipmaps: true, u: 'REPEAT', v: 'CLAMP_TO_EDGE' },
  skyline: { file: 'skyline.webp', mipmaps: true, u: 'REPEAT', v: 'CLAMP_TO_EDGE' },
  brush: { file: 'brush.webp', mipmaps: true, u: 'CLAMP_TO_EDGE', v: 'CLAMP_TO_EDGE' },
  paint: { file: 'paint.webp', mipmaps: true, u: 'REPEAT', v: 'REPEAT' }
});

export const animeCanalTextureUrl = file => new URL(`../../assets/anime-canal/${file}`, import.meta.url).href;

async function loadOne(device, name, { file, mipmaps, u, v }, fetchImpl) {
  const response = await fetchImpl(animeCanalTextureUrl(file));
  if (!response.ok) throw new Error(`Anime canal texture ${file}: HTTP ${response.status}`);
  // The channels are data. Browser colour management or premultiplied alpha
  // would change them, so both are switched off.
  const bitmap = await createImageBitmap(await response.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const texture = new pc.Texture(device, {
    name: `anime-canal-${name}`, width: bitmap.width, height: bitmap.height, format: pc.PIXELFORMAT_RGBA8, mipmaps,
    minFilter: mipmaps ? pc.FILTER_LINEAR_MIPMAP_LINEAR : pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR,
    addressU: pc[`ADDRESS_${u}`], addressV: pc[`ADDRESS_${v}`]
  });
  texture.setSource(bitmap);
  return texture;
}

export async function loadAnimeCanalTextures(device, { fetchImpl = globalThis.fetch.bind(globalThis) } = {}) {
  const names = Object.keys(FILES);
  const results = await Promise.allSettled(names.map(name => loadOne(device, name, FILES[name], fetchImpl)));
  const failed = results.find(result => result.status === 'rejected');
  if (failed) {
    for (const result of results) if (result.status === 'fulfilled') result.value.destroy();
    throw failed.reason;
  }
  const textures = Object.fromEntries(names.map((name, i) => [name, results[i].value]));
  return { ...textures, destroy() { for (const name of names) textures[name].destroy(); } };
}
