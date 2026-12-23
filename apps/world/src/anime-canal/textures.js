import * as pc from 'playcanvas';

// The four data textures painted by scripts/bake-anime-canal-textures.py.
const FILES = Object.freeze({
  clouds: { file: 'clouds.webp', mipmaps: true, u: 'REPEAT', v: 'CLAMP_TO_EDGE' },
  skyline: { file: 'skyline.webp', mipmaps: true, u: 'REPEAT', v: 'CLAMP_TO_EDGE' },
  brush: { file: 'brush.webp', mipmaps: true, u: 'CLAMP_TO_EDGE', v: 'CLAMP_TO_EDGE' },
  paint: { file: 'paint.webp', mipmaps: true, u: 'REPEAT', v: 'REPEAT' }
});

export const animeCanalTextureUrl = file => new URL(`../../assets/anime-canal/${file}`, import.meta.url).href;

/** Downloads and decodes the pictures. Nothing is given to the graphics chip yet. */
export async function fetchAnimeCanalPictures({ fetchImpl = globalThis.fetch.bind(globalThis) } = {}) {
  return Object.fromEntries(await Promise.all(Object.entries(FILES).map(async ([name, { file }]) => {
    const response = await fetchImpl(animeCanalTextureUrl(file));
    if (!response.ok) throw new Error(`Anime canal texture ${file}: HTTP ${response.status}`);
    // The channels are data. Browser colour management or premultiplied alpha
    // would change them, so both are switched off.
    return [name, await createImageBitmap(await response.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })];
  })));
}

export function createAnimeCanalTextures(device, pictures) {
  const textures = Object.fromEntries(Object.entries(FILES).map(([name, { mipmaps, u, v }]) => {
    const { width, height } = pictures[name], texture = new pc.Texture(device, {
      name: `anime-canal-${name}`, width, height, format: pc.PIXELFORMAT_RGBA8, mipmaps,
      minFilter: mipmaps ? pc.FILTER_LINEAR_MIPMAP_LINEAR : pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR,
      addressU: pc[`ADDRESS_${u}`], addressV: pc[`ADDRESS_${v}`]
    });
    texture.setSource(pictures[name]);
    return [name, texture];
  }));
  return { ...textures, destroy() { for (const texture of Object.values(textures)) texture.destroy(); } };
}
