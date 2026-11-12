export type WorldType = "sun" | "earth" | "moon";

export interface ColorHsl {
  h: number;
  s: number;
  l: number;
}

/**
 * Converts blackbody temperature in Kelvin to RGB.
 * Valid range: 2000K (Red Giant) to 12000K (Blue-White).
 */
export function kelvinToRgb(kelvin: number): { r: number; g: number; b: number } {
  const temp = Math.max(2000, Math.min(12000, kelvin)) / 100;
  let red = 0;
  let green = 0;
  let blue = 0;

  // Calculate Red
  if (temp <= 66) {
    red = 255;
  } else {
    red = temp - 60;
    red = 329.698727446 * Math.pow(red, -0.1332047592);
    red = Math.max(0, Math.min(255, red));
  }

  // Calculate Green
  if (temp <= 66) {
    green = temp;
    green = 99.4708025861 * Math.log(green) - 161.1195681661;
    green = Math.max(0, Math.min(255, green));
  } else {
    green = temp - 60;
    green = 288.1221695283 * Math.pow(green, -0.0755148492);
    green = Math.max(0, Math.min(255, green));
  }

  // Calculate Blue
  if (temp >= 66) {
    blue = 255;
  } else if (temp <= 19) {
    blue = 0;
  } else {
    blue = temp - 10;
    blue = 138.5177312231 * Math.log(blue) - 305.0447927307;
    blue = Math.max(0, Math.min(255, blue));
  }

  return { r: Math.round(red), g: Math.round(green), b: Math.round(blue) };
}

/**
 * Converts RGB [0..255] to HSL [0..360, 0..100, 0..100].
 */
export function rgbToHsl(r: number, g: number, b: number): ColorHsl {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h = Math.round(h * 60);
  }

  return { h, s: Math.round(s * 100), l: Math.round(l * 100) };
}

/**
 * Applies the world theme to document.documentElement.
 * When world is "sun", dynamically derives accent, soft accent, and glow from sunKelvin.
 */
export function applyWorldTheme(world: WorldType, sunKelvin: number = 5778): string {
  if (typeof document === "undefined") return "#06b6d4";

  const root = document.documentElement;
  root.dataset.world = world;

  let currentAccent = "#06b6d4";

  if (world === "sun") {
    const rgb = kelvinToRgb(sunKelvin);
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);

    // Keep saturation and lightness calibrated for WCAG AA readability (> 4.5:1 on dark background)
    const tunedSat = Math.max(75, Math.min(95, hsl.s));
    const tunedLight = Math.max(52, Math.min(68, hsl.l));

    const accent = `hsl(${hsl.h}, ${tunedSat}%, ${tunedLight}%)`;
    const accentSoft = `hsla(${hsl.h}, ${tunedSat}%, ${tunedLight}%, 0.22)`;
    const glow = `hsla(${hsl.h}, ${tunedSat}%, 50%, 0.55)`;
    const panelBg = `hsla(${hsl.h}, 45%, 8%, 0.78)`;
    const panelBorder = `hsla(${hsl.h}, 80%, ${tunedLight}%, 0.32)`;
    const textDim = `hsl(${hsl.h}, 60%, 78%)`;

    root.style.setProperty("--accent", accent);
    root.style.setProperty("--accent-soft", accentSoft);
    root.style.setProperty("--glow", glow);
    root.style.setProperty("--panel-bg", panelBg);
    root.style.setProperty("--panel-border", panelBorder);
    root.style.setProperty("--text-dim", textDim);

    currentAccent = accent;
  } else {
    // Clear inline overrides so stylesheet rules take full effect
    root.style.removeProperty("--accent");
    root.style.removeProperty("--accent-soft");
    root.style.removeProperty("--glow");
    root.style.removeProperty("--panel-bg");
    root.style.removeProperty("--panel-border");
    root.style.removeProperty("--text-dim");

    if (world === "earth") {
      currentAccent = "#2278d8"; // Blue Marble ocean blue
    } else {
      currentAccent = "#06b6d4";
    }
  }

  // Update browser theme-color meta tag
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.setAttribute("name", "theme-color");
    document.head.appendChild(meta);
  }
  meta.setAttribute("content", currentAccent);

  return currentAccent;
}

