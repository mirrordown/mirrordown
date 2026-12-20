// The color math the stylesheet's constants were solved with (the prototype's generator, gen-5b.mjs): oklch and CIE Lab to sRGB as browsers convert them, and APCA-W3 0.1.9's lightness contrast. Colors are sRGB channels from 0 to 1, outside that range when out of gamut.

type Vector = [number, number, number];

const multiply = (matrix: readonly Vector[], vector: Vector): Vector => {
  const [x, y, z] = vector;
  const row = (at: number): number => {
    const [a, b, c] = matrix[at] ?? [0, 0, 0];
    return a * x + b * y + c * z;
  };
  return [row(0), row(1), row(2)];
};

const TO_XYZ: Vector[] = [
  [0.41239079926595934, 0.357584339383878, 0.1804807884018343],
  [0.21263900587151027, 0.715168678767756, 0.07219231536073371],
  [0.01933081871559182, 0.11919477979462598, 0.9505321522496607]
];
const FROM_XYZ: Vector[] = [
  [3.2409699419045226, -1.537383177570094, -0.4986107602930034],
  [-0.9692436362808796, 1.8759675015077202, 0.04155505740717559],
  [0.05563007969699366, -0.20397695888897652, 1.0569715142428786]
];
const TO_D50: Vector[] = [
  [1.0479298208405488, 0.022946793341019088, -0.05019222954313557],
  [0.029627815688159344, 0.990434484573249, -0.01707382502938514],
  [-0.009243058152591178, 0.015055144896577895, 0.7518742899580008]
];
const FROM_D50: Vector[] = [
  [0.9554734527042182, -0.023098536874261423, 0.0632593086610217],
  [-0.028369706963208136, 1.0099954580058226, 0.021041398966943008],
  [0.012314001688319899, -0.020507696433477912, 1.3303659366080753]
];
const WHITE: Vector = [0.3457 / 0.3585, 1, (1 - 0.3457 - 0.3585) / 0.3585];
const EPSILON = 216 / 24_389;
const KAPPA = 24_389 / 27;

const linear = (value: number): number =>
  Math.abs(value) <= 0.04045
    ? value / 12.92
    : Math.sign(value) * ((Math.abs(value) + 0.055) / 1.055) ** 2.4;
const gamma = (value: number): number =>
  Math.abs(value) <= 0.0031308
    ? 12.92 * value
    : Math.sign(value) * (1.055 * Math.abs(value) ** (1 / 2.4) - 0.055);
const map = (
  vector: Vector,
  each: (value: number, at: number) => number
): Vector => [each(vector[0], 0), each(vector[1], 1), each(vector[2], 2)];

/** An oklch color as sRGB, unclamped. */
export const oklch = (L: number, C: number, hue: number): Vector => {
  const a = C * Math.cos((hue * Math.PI) / 180);
  const b = C * Math.sin((hue * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return map(
    [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
    ],
    gamma
  );
};

const toLab = (rgb: Vector): Vector => {
  const [x, y, z] = map(
    multiply(TO_D50, multiply(TO_XYZ, map(rgb, linear))),
    (value, at) => {
      const scaled = value / WHITE[at];
      return scaled > EPSILON ? Math.cbrt(scaled) : (KAPPA * scaled + 16) / 116;
    }
  );
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};

const fromLab = ([L, a, b]: Vector): Vector => {
  const y = (L + 16) / 116;
  const x = a / 500 + y;
  const z = y - b / 200;
  const xyz = map(
    [
      x ** 3 > EPSILON ? x ** 3 : (116 * x - 16) / KAPPA,
      L > KAPPA * EPSILON ? y ** 3 : L / KAPPA,
      z ** 3 > EPSILON ? z ** 3 : (116 * z - 16) / KAPPA
    ],
    (value, at) => value * WHITE[at]
  );
  return map(multiply(FROM_XYZ, multiply(FROM_D50, xyz)), gamma);
};

/** `lch(from oklch(from <token> soft chroma hue) star c h)`: the hue and chroma read at an oklch lightness, then given a CIE lightness. */
export const made = (
  soft: number,
  chroma: number,
  hue: number,
  star: number
): Vector => {
  const [, a, b] = toLab(oklch(soft, chroma, hue));
  return fromLab([star, a, b]);
};

/** Inside sRGB, with the generator's tolerance for rounding. */
export const inGamut = (rgb: Vector): boolean =>
  rgb.every((value) => value >= -0.0005 && value <= 1.0005);

const luminance = (rgb: Vector): number => {
  const weights = [0.2126729, 0.7151522, 0.072175];
  const y = rgb.reduce(
    (sum, value, at) =>
      sum + Math.max(0, Math.min(1, value)) ** 2.4 * (weights[at] ?? 0),
    0
  );
  // APCA's soft clamp for near-black: its exponent is 1.414 as published, not √2.
  // oxlint-disable-next-line oxc/approx-constant
  return y < 0.022 ? y + (0.022 - y) ** 1.414 : y;
};

/** APCA-W3 0.1.9: the lightness contrast (Lc) of text on a background, signed (negative for light text on dark). */
export const apca = (text: Vector, background: Vector): number => {
  const t = luminance(text);
  const b = luminance(background);
  if (Math.abs(b - t) < 0.0005) return 0;
  if (b > t) {
    const contrast = (b ** 0.56 - t ** 0.57) * 1.14;
    return contrast < 0.1 ? 0 : (contrast - 0.027) * 100;
  }
  const contrast = (b ** 0.65 - t ** 0.62) * 1.14;
  return contrast > -0.1 ? 0 : (contrast + 0.027) * 100;
};
