export const DEFAULT_ACCENT_COLOR = "#80B74D";

const HEX_3_RE = /^#?([0-9a-f]{3})$/i;
const HEX_6_RE = /^#?([0-9a-f]{6})$/i;

export function normalizeHexColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  const m6 = trimmed.match(HEX_6_RE);
  if (m6) return `#${m6[1].toUpperCase()}`;
  const m3 = trimmed.match(HEX_3_RE);
  if (m3) {
    const [r, g, b] = m3[1].toUpperCase();
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return null;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    "#" +
    [r, g, b]
      .map((v) => clampByte(v).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

function relativeLuminance(hex: string): number {
  const toLinear = (channel: number) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(lumA: number, lumB: number): number {
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return rgbToHex(
    r1 + (r2 - r1) * weightB,
    g1 + (g2 - g1) * weightB,
    b1 + (b2 - b1) * weightB,
  );
}

const DARK_INK = "#111111";
const LIGHT_INK = "#EEEEEE";
const DARK_INK_LUM = relativeLuminance(DARK_INK);
const LIGHT_INK_LUM = relativeLuminance(LIGHT_INK);

export interface AccentPalette {
  accent: string;
  hover: string;
  ink: string;
}

export function computeAccentPalette(
  inputHex: string,
  isDark = true,
): AccentPalette {
  const accent = normalizeHexColor(inputHex) || DEFAULT_ACCENT_COLOR;
  const lum = relativeLuminance(accent);

  const ink =
    contrastRatio(lum, DARK_INK_LUM) >= contrastRatio(lum, LIGHT_INK_LUM)
      ? DARK_INK
      : LIGHT_INK;

  let hover: string;
  if (lum > 0.85) {
    hover = mixHex(accent, "#000000", 0.12);
  } else if (lum < 0.08) {
    hover = mixHex(accent, "#FFFFFF", 0.16);
  } else if (isDark) {
    hover = mixHex(accent, "#FFFFFF", 0.12);
  } else {
    hover = mixHex(accent, "#000000", 0.12);
  }

  return { accent, hover, ink };
}
