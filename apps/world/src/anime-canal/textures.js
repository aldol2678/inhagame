import * as pc from 'playcanvas';

// The four data textures painted by scripts/bake-anime-canal-textures.py.
const FILES = Object.freeze({
  clouds: { file: 'clouds.webp', mipmaps: true, u: 'REPEAT', v: 'CLAMP_TO_EDGE' },
  skyline: { file: 'skyline.webp', mipmaps: true, u: 'REPEAT', v: 'CLAMP_TO_EDGE' },
  brush: { file: 'brush.webp', mipmaps: true, u: 'CLAMP_TO_EDGE', v: 'CLAMP_TO_EDGE' },
  paint: { file: 'paint.webp', mipmaps: true, u: 'REPEAT', v: 'REPEAT' }
});

export const animeCanalTextureUrl = file => new URL(`../../assets/anime-canal/${file}`, import.meta.url).href;

/** Frees decoded pictures; closing one twice does no harm. */
export const closePictures = pictures => { for (const picture of Object.values(pictures)) picture.close?.(); };

/** Downloads and decodes the pictures: all of them, or none. Nothing is given to the graphics chip yet. */
export async function fetchAnimeCanalPictures({ fetchImpl = globalThis.fetch.bind(globalThis) } = {}) {
  const answers = await Promise.allSettled(Object.entries(FILES).map(async ([name, { file }]) => {
    const response = await fetchImpl(animeCanalTextureUrl(file));
    if (!response.ok) throw new Error(`Anime canal texture ${file}: HTTP ${response.status}`);
    // The channels are data. Browser colour management or premultiplied alpha
    // would change them, so both are switched off.
    return [name, await createImageBitmap(await response.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })];
  }));
  const pictures = Object.fromEntries(answers.filter(({ status }) => status === 'fulfilled').map(({ value }) => value)), failed = answers.find(({ status }) => status === 'rejected');
  if (!failed) return pictures;
  closePictures(pictures);                       // decoded pictures hold memory until they are closed
  throw failed.reason;
}

/** Hands the pictures to the graphics chip, one per step. From here on they belong to the textures. */
export function* animeCanalTextureSteps(device, pictures) {
  const textures = {}, destroy = () => { for (const texture of Object.values(textures)) texture.destroy(); closePictures(pictures); };
  let whole = false;
  try {
    for (const [name, { mipmaps, u, v }] of Object.entries(FILES)) {
      const { width, height } = pictures[name], texture = textures[name] = new pc.Texture(device, {
        name: `anime-canal-${name}`, width, height, format: pc.PIXELFORMAT_RGBA8, mipmaps,
        minFilter: mipmaps ? pc.FILTER_LINEAR_MIPMAP_LINEAR : pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR,
        addressU: pc[`ADDRESS_${u}`], addressV: pc[`ADDRESS_${v}`]
      });
      texture.setSource(pictures[name]);
      yield;
    }
    whole = true;
    return { ...textures, destroy };
  } finally { if (!whole) destroy(); }
}
