// Code128 Subset B encoder — produces a bar/space width pattern (in units)
// matching standard Code128 proportions, sufficient for alphanumeric codes
// (letters, digits, punctuation in the ASCII 32-127 range).

const CODE128B_PATTERNS = [
  "212222","222122","222221","121223","121322","131222","122213","122312",
  "132212","221213","221312","231212","112232","122132","122231","113222",
  "123122","123221","223211","221132","221231","213212","223112","312131",
  "311222","321122","321221","312212","322112","322211","212123","212321",
  "232121","111323","131123","131321","112313","132113","132311","211313",
  "231113","231311","112133","112331","132131","113123","113321","133121",
  "313121","211331","231131","213113","213311","213131","311123","311321",
  "331121","312113","312311","332111","314111","221411","431111","111224",
  "111422","121124","121421","141122","141221","112214","112412","122114",
  "122411","142112","142211","241211","221114","413111","241112","134111",
  "111242","121142","121241","114212","124112","124211","411212","421112",
  "421211","212141","214121","412121","111143","111341","131141","114113",
  "114311","411113","411311","113141","114131","311141","411131","211412",
  "211214","211232","2331112"
];

const START_B = 104;
const STOP = 106;

function charToCode128BValue(ch) {
  const code = ch.charCodeAt(0);
  if (code < 32 || code > 127) {
    throw new Error(`Character "${ch}" (code ${code}) is not supported by Code128 Subset B`);
  }
  return code - 32;
}

// Returns an array of unit widths, alternating bar/space, starting with a bar.
function encodeCode128B(text) {
  if (!text || text.length === 0) {
    throw new Error("Cannot encode an empty code");
  }

  const values = [START_B];
  for (const ch of text) {
    values.push(charToCode128BValue(ch));
  }

  let checksum = values[0];
  for (let i = 1; i < values.length; i++) {
    checksum += values[i] * i;
  }
  values.push(checksum % 103);
  values.push(STOP);

  const widths = [];
  for (const value of values) {
    const pattern = CODE128B_PATTERNS[value];
    for (const digit of pattern) {
      widths.push(parseInt(digit, 10));
    }
  }
  return widths;
}

window.Code128 = { encode: encodeCode128B };
