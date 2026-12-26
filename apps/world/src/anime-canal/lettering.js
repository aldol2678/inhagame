// Letters as strokes, for words painted on the road. Hangul is put together from
// its parts, so any word can be written; every letter fills a box 1 wide and 1
// high, y up. The shapes are our own, drawn with a few straight strokes.

const ROUND = Array.from({ length: 9 }, (_, k) => [.5 + Math.sin(k * Math.PI / 4) * .5, .5 + Math.cos(k * Math.PI / 4) * .5]);
const LINE = (...points) => points;
const BOX = LINE([0, 0], [0, 1], [1, 1], [1, 0], [0, 0]), PRONGS = [LINE([0, 1], [0, 0], [1, 0], [1, 1]), LINE([0, .5], [1, .5])];
const LEGS = [LINE([.5, 1], [0, 0]), LINE([.4, .62], [1, 0])], C = LINE([1, 1], [0, 1], [0, 0], [1, 0]);

const CONSONANTS = {
  ㄱ: [LINE([0, 1], [1, 1], [.86, 0])], ㄴ: [LINE([0, 1], [0, 0], [1, 0])], ㄷ: [C], ㄹ: [LINE([0, 1], [1, 1], [1, .52], [0, .52], [0, 0], [1, 0])],
  ㅁ: [BOX], ㅂ: PRONGS, ㅅ: LEGS, ㅇ: [ROUND], ㅈ: [LINE([0, 1], [1, 1]), ...LEGS], ㅊ: [LINE([.3, 1.2], [.7, 1.2]), LINE([0, .9], [1, .9]), LINE([.5, .9], [0, 0]), LINE([.4, .56], [1, 0])],
  ㅋ: [LINE([0, 1], [1, 1], [.86, 0]), LINE([0, .5], [.9, .5])], ㅌ: [C, LINE([0, .5], [1, .5])], ㅍ: [LINE([0, 1], [1, 1]), LINE([.28, 1], [.28, 0]), LINE([.72, 1], [.72, 0]), LINE([0, 0], [1, 0])],
  ㅎ: [LINE([.3, 1.16], [.7, 1.16]), LINE([0, .84], [1, .84]), ROUND.map(([x, y]) => [.18 + x * .64, y * .64])]
};
const VOWELS = {
  ㅏ: [LINE([.2, 1], [.2, 0]), LINE([.2, .5], [1, .5])], ㅐ: [LINE([.1, 1], [.1, 0]), LINE([.1, .5], [.9, .5]), LINE([.9, 1], [.9, 0])], ㅓ: [LINE([.8, 1], [.8, 0]), LINE([0, .5], [.8, .5])],
  ㅑ: [LINE([.2, 1], [.2, 0]), LINE([.2, .66], [1, .66]), LINE([.2, .34], [1, .34])], ㅕ: [LINE([.8, 1], [.8, 0]), LINE([0, .66], [.8, .66]), LINE([0, .34], [.8, .34])],
  ㅣ: [LINE([.4, 1], [.4, 0])], ㅗ: [LINE([0, 0], [1, 0]), LINE([.5, 0], [.5, 1])], ㅛ: [LINE([0, 0], [1, 0]), LINE([.3, 0], [.3, 1]), LINE([.7, 0], [.7, 1])],
  ㅜ: [LINE([0, 1], [1, 1]), LINE([.5, 1], [.5, 0])], ㅠ: [LINE([0, 1], [1, 1]), LINE([.3, 1], [.3, 0]), LINE([.7, 1], [.7, 0])],
  ㅝ: [LINE([0, .36], [.66, .36]), LINE([.33, .36], [.33, 0]), LINE([.9, 1], [.9, 0]), LINE([.62, .16], [.9, .16])], ㅡ: [LINE([0, .5], [1, .5])]
};
const FIRST = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'], MIDDLE = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'], LAST = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];

const DIGITS = {
  0: [[[.5, 1], [.22, .9], [.1, .5], [.22, .1], [.5, 0], [.78, .1], [.9, .5], [.78, .9], [.5, 1]]], 1: [[[.28, .8], [.55, 1], [.55, 0]]],
  2: [[[.12, .76], [.26, .96], [.52, 1], [.78, .92], [.86, .7], [.72, .46], [.1, 0], [.9, 0]]], 3: [[[.12, .92], [.5, 1], [.84, .82], [.7, .56], [.4, .52], [.74, .46], [.9, .24], [.6, 0], [.1, .08]]],
  4: [[[.68, 0], [.68, 1], [.08, .3], [.94, .3]]], 6: [[[.14, .34], [.4, .58], [.74, .52], [.88, .28], [.68, .04], [.38, .02], [.16, .18], [.14, .5], [.3, .86], [.64, 1]]],
  9: [[[.86, .66], [.6, .42], [.26, .48], [.12, .72], [.32, .96], [.62, .98], [.84, .82], [.86, .5], [.7, .14], [.36, 0]]]
};

// The capitals of INHA UNIVERSITY, for the wall at the main gate, and those on the court of 하이테크센터.
const CAPITALS = {
  A: [LINE([0, 0], [.5, 1], [1, 0]), LINE([.2, .34], [.8, .34])], E: [LINE([.92, 1], [.08, 1], [.08, 0], [.95, 0]), LINE([.08, .52], [.78, .52])], H: [LINE([.06, 1], [.06, 0]), LINE([.94, 1], [.94, 0]), LINE([.06, .5], [.94, .5])],
  C: [LINE([.94, .8], [.7, 1], [.3, 1], [.06, .76], [.06, .24], [.3, 0], [.7, 0], [.94, .2])], L: [LINE([.1, 1], [.1, 0], [.9, 0])],
  I: [LINE([.5, 1], [.5, 0])], N: [LINE([.06, 0], [.06, 1], [.94, 0], [.94, 1])], R: [LINE([.08, 0], [.08, 1], [.62, 1], [.88, .86], [.88, .64], [.62, .5], [.08, .5]), LINE([.52, .5], [.96, 0])],
  S: [LINE([.9, .84], [.66, 1], [.34, 1], [.1, .84], [.1, .66], [.3, .54], [.7, .46], [.9, .34], [.9, .16], [.66, 0], [.34, 0], [.08, .16])], T: [LINE([0, 1], [1, 1]), LINE([.5, 1], [.5, 0])],
  U: [LINE([.06, 1], [.06, .24], [.28, 0], [.72, 0], [.94, .24], [.94, 1])], V: [LINE([0, 1], [.5, 0], [1, 1])], Y: [LINE([0, 1], [.5, .48], [1, 1]), LINE([.5, .48], [.5, 0])]
};

/** Where the parts of a letter lie: [x, y, width, height] of the first consonant, the vowel and the last consonant. */
const FRAMES = {
  side: [[0, .1, .56, .74], [.68, 0, .32, 1]], sideLast: [[0, .5, .56, .42], [.68, .42, .32, .58], [.18, 0, .72, .3]],
  under: [[.16, .52, .68, .38], [0, 0, 1, .36]], underLast: [[.18, .68, .64, .26], [0, .4, 1, .18], [.18, 0, .64, .26]],
  bothLast: [[.06, .64, .5, .32], [0, .34, 1, .66], [.18, 0, .74, .26]]
};

const placed = (strokes, [x, y, w, h]) => strokes.map(stroke => stroke.map(([a, b]) => [x + a * w, y + b * h]));

/** The strokes of one letter or digit; an unknown sign is an error, so no word loses a part unseen. */
export function strokesOf(sign) {
  if (DIGITS[sign]) return DIGITS[sign];
  const code = sign.codePointAt(0) - 0xac00, first = FIRST[Math.floor(code / 588)], vowel = MIDDLE[Math.floor(code % 588 / 28)], last = LAST[code % 28];
  if (!CONSONANTS[first] || !VOWELS[vowel] || (last ? !CONSONANTS[last] : vowel === 'ㅝ')) throw Error(`No strokes for ${sign}`);
  const [a, b, c] = FRAMES[`${vowel === 'ㅝ' ? 'both' : 'ㅗㅛㅜㅠㅡ'.includes(vowel) ? 'under' : 'side'}${last ? 'Last' : ''}`] ?? [];
  return [...placed(CONSONANTS[first], a), ...placed(VOWELS[vowel], b), ...(last ? placed(CONSONANTS[last], c) : [])];
}

/** The same for what is cut into a wall or painted on a court, where the capitals are known too. No road has them. */
export const engravedStrokes = sign => CAPITALS[sign] ?? strokesOf(sign);
