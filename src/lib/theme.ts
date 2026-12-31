import type { AppThemeSettings } from "./types";

export const DEFAULT_THEME_COLOR = "#0f6a4f";
export const DEFAULT_FONT_FAMILY = "Anek Bangla";

export const DEFAULT_APP_SETTINGS: AppThemeSettings = {
  theme_color: DEFAULT_THEME_COLOR,
  font_family: DEFAULT_FONT_FAMILY,
  font_url: "",
  available_fonts: [],
};

export const THEME_PRESETS = [
  { name: "Emerald", hex: "#0f6a4f" },
  { name: "Royal Blue", hex: "#1d4ed8" },
  { name: "Slate Teal", hex: "#0f766e" },
  { name: "Deep Indigo", hex: "#3730a3" },
  { name: "Forest", hex: "#166534" },
  { name: "Burgundy", hex: "#9f1239" },
  { name: "Graphite", hex: "#334155" },
  { name: "Amber Ochre", hex: "#b45309" },
];

export const BUILTIN_FONTS = [
  { name: "Anek Bangla", label: "Anek Bangla (Default)" },
  { name: "Noto Sans Bengali", label: "Noto Sans Bengali" },
  { name: "Plus Jakarta Sans", label: "Plus Jakarta Sans" },
];

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("")
  );
}

export function deriveThemePalette(hex: string) {
  const validHex = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : DEFAULT_THEME_COLOR;
  const rgb = hexToRgb(validHex) ?? { r: 15, g: 106, b: 79 };
  const hover = rgbToHex(rgb.r * 0.78, rgb.g * 0.78, rgb.b * 0.78);
  const text = rgbToHex(rgb.r * 0.8, rgb.g * 0.8, rgb.b * 0.8);
  const soft = rgbToHex(
    rgb.r * 0.1 + 255 * 0.9,
    rgb.g * 0.1 + 255 * 0.9,
    rgb.b * 0.1 + 255 * 0.9
  );
  const softBorder = rgbToHex(
    rgb.r * 0.28 + 255 * 0.72,
    rgb.g * 0.28 + 255 * 0.72,
    rgb.b * 0.28 + 255 * 0.72
  );
  return {
    brand: validHex,
    hover,
    soft,
    text,
    softBorder,
    ring: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.16)`,
  };
}

const FONT_STYLE_TAG_ID = "hisabdesk-custom-font-face";

export function sanitizeFontFamilyName(name: string): string {
  return name.replace(/[^a-zA-Z0-9\s\-_]/g, "").trim() || DEFAULT_FONT_FAMILY;
}

export function applyThemeToDocument(settings: AppThemeSettings) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const palette = deriveThemePalette(settings.theme_color);

  root.style.setProperty("--brand", palette.brand);
  root.style.setProperty("--brand-hover", palette.hover);
  root.style.setProperty("--brand-soft", palette.soft);
  root.style.setProperty("--brand-text", palette.text);
  root.style.setProperty("--brand-border", palette.softBorder);
  root.style.setProperty("--brand-ring", palette.ring);

  // Sync theme-color meta tag for PWA chrome
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", palette.brand);
  }

  // Handle custom uploaded woff2 font
  const safeFamily = sanitizeFontFamilyName(settings.font_family);
  const existing = document.getElementById(FONT_STYLE_TAG_ID);
  if (settings.font_url && /^https?:\/\//i.test(settings.font_url)) {
    const styleEl = existing ?? document.createElement("style");
    styleEl.id = FONT_STYLE_TAG_ID;
    const escapedUrl = settings.font_url.replace(/["'\\()]/g, "");
    styleEl.textContent = `@font-face { font-family: "${safeFamily}"; src: url("${escapedUrl}") format("woff2"); font-weight: 100 900; font-style: normal; font-display: swap; }`;
    if (!existing) document.head.appendChild(styleEl);
  } else if (existing) {
    existing.remove();
  }

  const stack =
    safeFamily === "Anek Bangla"
      ? `var(--font-anek-bangla), var(--font-noto-bengali), system-ui, sans-serif`
      : safeFamily === "Noto Sans Bengali"
        ? `var(--font-noto-bengali), var(--font-anek-bangla), system-ui, sans-serif`
        : safeFamily === "Plus Jakarta Sans"
          ? `var(--font-plus-jakarta), var(--font-anek-bangla), system-ui, sans-serif`
          : `"${safeFamily}", var(--font-anek-bangla), system-ui, sans-serif`;

  root.style.setProperty("--font-active", stack);
  document.body.style.fontFamily = stack;
}
