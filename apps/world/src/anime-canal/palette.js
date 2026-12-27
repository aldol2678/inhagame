// Our own colour table for the canal pilot. Every frame of light is mixed from
// these rows by the height of the sun, so the shared world clock keeps working.
// Colours are sRGB hex; `linear()` converts them for the shaders.

export const linear = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

const row = values => Object.freeze(values);

/** Sun height in degrees is the key; `morning` rows replace evening rows before noon. */
export const ANIME_CANAL_LIGHT_ROWS = Object.freeze({
  night: row({ altitude: -16,
    zenith: '#0b1a45', mid: '#1c3a78', horizon: '#4a6aa6', horizonSun: '#4a6aa6', disc: '#dfe9ff',
    cloudLit: '#a9bfe8', cloudMid: '#40598f', cloudLow: '#24386a',
    wallLit: '#6d84b8', wallShade: '#33487c', leafLit: '#2f5063', leafDark: '#132a44', haze: '#3f5d98',
    key: '#9db8f2', keyStrength: .30, skyFill: '#4c62a0', groundFill: '#33486f', exposure: 1.06,
    stars: 1, lamps: 1, shadow: .55 }),
  dusk: row({ altitude: -4,
    zenith: '#22357c', mid: '#6460a8', horizon: '#e59a94', horizonSun: '#ffb070', disc: '#ffb37a',
    cloudLit: '#f3a08f', cloudMid: '#8a69a6', cloudLow: '#4b4a86',
    wallLit: '#b592b2', wallShade: '#5f5c96', leafLit: '#58625f', leafDark: '#28334f', haze: '#a984ae',
    key: '#ff9f7c', keyStrength: .30, skyFill: '#7f7cba', groundFill: '#66597f', exposure: 1.04,
    stars: .35, lamps: .8, shadow: .35 }),
  sunset: row({ altitude: 6,
    zenith: '#3a62b6', mid: '#b58bc0', horizon: '#ffc79a', horizonSun: '#ffb14e', disc: '#fff0b8',
    cloudLit: '#ffcf9a', cloudMid: '#d98a9c', cloudLow: '#8671ad',
    wallLit: '#ffd3ab', wallShade: '#9b86b4', leafLit: '#a2894e', leafDark: '#4a4a63', haze: '#f3b7a0',
    key: '#ffb469', keyStrength: .84, skyFill: '#9088bb', groundFill: '#87707f', exposure: 1.05,
    stars: 0, lamps: .3, shadow: .85 }),
  golden: row({ altitude: 14,
    zenith: '#2f6cc6', mid: '#8fb4de', horizon: '#ffe2b4', horizonSun: '#ffd27e', disc: '#fff3cc',
    cloudLit: '#fff0d2', cloudMid: '#ddbdc0', cloudLow: '#98a0cb',
    wallLit: '#ffebcb', wallShade: '#a5a4c6', leafLit: '#a7a453', leafDark: '#3f5a55', haze: '#f2d9b8',
    key: '#ffcf8c', keyStrength: .90, skyFill: '#8e9ac4', groundFill: '#8c8577', exposure: 1.05,
    stars: 0, lamps: .08, shadow: .95 }),
  day: row({ altitude: 28,
    zenith: '#1452bd', mid: '#3d8fe6', horizon: '#c4e9f8', horizonSun: '#d8f0f8', disc: '#fff8dd',
    cloudLit: '#fffaf0', cloudMid: '#b7cbec', cloudLow: '#8aa4d6',
    wallLit: '#f4efe5', wallShade: '#7189b8', leafLit: '#8bad55', leafDark: '#2c5f52', haze: '#b8dff4',
    key: '#ffe9bd', keyStrength: .88, skyFill: '#8ca3cf', groundFill: '#8a9280', exposure: 1.05,
    stars: 0, lamps: 0, shadow: 1 })
});

export const ANIME_CANAL_MORNING_ROWS = Object.freeze({
  dusk: row({ altitude: -4,
    zenith: '#28499a', mid: '#7f8fcb', horizon: '#ffc4b0', horizonSun: '#ffd08e', disc: '#ffd9a0',
    cloudLit: '#ffc9b4', cloudMid: '#9a8fc4', cloudLow: '#59609e',
    wallLit: '#c9b2cc', wallShade: '#6f76ae', leafLit: '#5f7468', leafDark: '#2c4056', haze: '#c9adc6',
    key: '#ffc09a', keyStrength: .34, skyFill: '#868dc2', groundFill: '#696b86', exposure: 1.04,
    stars: .25, lamps: .6, shadow: .4 }),
  sunset: row({ altitude: 6,
    zenith: '#3f7ccc', mid: '#a3bfe4', horizon: '#ffe0c4', horizonSun: '#ffdf9c', disc: '#fff3cc',
    cloudLit: '#ffeada', cloudMid: '#c9b9d6', cloudLow: '#8f9ccd',
    wallLit: '#ffe6cd', wallShade: '#a3a8cd', leafLit: '#93a262', leafDark: '#3d5b5c', haze: '#f0d6cb',
    key: '#ffd9a6', keyStrength: .82, skyFill: '#929ec9', groundFill: '#86867f', exposure: 1.05,
    stars: 0, lamps: .2, shadow: .85 })
});

/** Flat rows used under a closed sky. */
export const ANIME_CANAL_OVERCAST = Object.freeze({
  day: row({ zenith: '#8fa6c2', horizon: '#d5e0e8', cloud: '#eef2f4', cloudLow: '#9fb1c6', haze: '#cddae4', key: '#e9f0f6', fill: '#a3b4cf' }),
  night: row({ zenith: '#17264c', horizon: '#3c5384', cloud: '#4c6394', cloudLow: '#22345f', haze: '#354c7d', key: '#8ea6d8', fill: '#4d679f' })
});

/** Surface colours. Paving, brick, courts and the like bring their own (ground-kinds.js). */
export const ANIME_CANAL_SURFACES = Object.freeze({
  grassSun: '#cdcf5e', grassMid: '#a3b352', grassDeep: '#6f9a55', grassDry: '#dcc06c', turf: '#6fae58',
  curb: '#c9c1b1',
  rim: '#2e9be0', rimWorn: '#62b9e6', rimWall: '#1d62c6',
  waterFloor: '#868c4c', waterFloorDeep: '#4a6a42', waterPaint: '#38bfd2',
  pondLight: '#b6ae49', pondDeep: '#737829',
  pineMid: '#376a3e', pineDeep: '#163d3d', bark: '#80604c',
  hedgeSun: '#a5b549', hedgeDeep: '#4d7a36', petal: '#ffd52e', petalDeep: '#f2a51c',
  lampMetal: '#f0eee6', lampGlow: '#ffd08a', gloss: '#c3e4f5', snow: '#f3f7ff', snowShade: '#b9cbec'
});

/** Sunlit colour of every kind of leaf; the shaders mix the middle and shaded tones from it. */
export const ANIME_CANAL_LEAVES = Object.freeze({
  pine: '#7e9c46', gold: '#f4c82b', lemon: '#e4d352', amber: '#df9c39', bronze: '#bd7c33', olive: '#a9a648', leaf: '#86a944', lime: '#b7c750',
  rust: '#b4633a', crimson: '#c6402e', wine: '#96383a', coral: '#e07a3e', shrub: '#6c9440', moss: '#92ad49', sage: '#a3b368', dusk: '#5f8a55',
  granite: '#d6d0c0', slate: '#b9b6aa',                    // boulders
  umber: '#9d6f45',                                        // redwoods and planes when they have turned brown
  rubble: '#97907f'                                        // smaller stones, weathered
});

/** Paint of parked cars. */
export const ANIME_CANAL_CARS = Object.freeze({
  white: '#f3f3ee', silver: '#cdd3d8', grey: '#8f98a2', black: '#474d5a', navy: '#47618f', sky: '#93bcd8', red: '#c9483c', cream: '#ddd2b8', green: '#6f9488', orange: '#dd8a45'
});
