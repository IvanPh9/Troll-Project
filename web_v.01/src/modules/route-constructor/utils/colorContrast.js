export const MIN_ROUTE_COLOR_CONTRAST_ON_WHITE = 2.1;

function parseCssColorToRgba(colorStr) {
  if (!colorStr || typeof colorStr !== 'string') return null;
  const trimmed = colorStr.trim();

  const hexMatch = trimmed.match(/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
  if (hexMatch) {
    let h = hexMatch[1];
    if (h.length === 3 || h.length === 4) {
      h = h.split('').map(ch => ch + ch).join('');
    }
    const r = parseInt(h.slice(0, 2), 16) / 255;
    const g = parseInt(h.slice(2, 4), 16) / 255;
    const b = parseInt(h.slice(4, 6), 16) / 255;
    const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, a };
  }

  const rgbMatch = trimmed.match(/^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)(?:\s*,\s*(\d+(?:\.\d+)?))?\s*\)$/i);
  if (rgbMatch) {
    const r = Math.max(0, Math.min(255, Number(rgbMatch[1]))) / 255;
    const g = Math.max(0, Math.min(255, Number(rgbMatch[2]))) / 255;
    const b = Math.max(0, Math.min(255, Number(rgbMatch[3]))) / 255;
    const a = rgbMatch[4] !== undefined ? Math.max(0, Math.min(1, Number(rgbMatch[4]))) : 1;
    return { r, g, b, a };
  }

  return null;
}

/**
 * Returns WCAG 2.1 contrast ratio of `colorStr` against pure white (#FFFFFF), in range [1, 21].
 */
export function getContrastRatioOnWhite(colorStr) {
  const rgba = parseCssColorToRgba(colorStr);
  if (!rgba) return 1;

  // Composite over pure white (#FFFFFF) if alpha < 1
  const r = rgba.r * rgba.a + (1 - rgba.a);
  const g = rgba.g * rgba.a + (1 - rgba.a);
  const b = rgba.b * rgba.a + (1 - rgba.a);

  const toLinear = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return 1.05 / (luminance + 0.05);
}

export function isColorUnreadableOnWhite(colorStr, minContrast = MIN_ROUTE_COLOR_CONTRAST_ON_WHITE) {
  return getContrastRatioOnWhite(colorStr) < minContrast;
}
