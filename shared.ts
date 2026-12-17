export const ACCENT_PRESETS = [
  { id: "blue", label: "Blue", light: "#0064f0", dark: "#0082ff" },
  { id: "monochrome", label: "Monochrome", light: "#1a1a1a", dark: "#ececec" },
  { id: "orange", label: "Orange", light: "#d97757", dark: "#e07b58" },
  { id: "green", label: "Green", light: "#00a859", dark: "#00c46a" },
  { id: "purple", label: "Purple", light: "#6c3cff", dark: "#8c66ff" },
  { id: "pink", label: "Pink", light: "#e11d62", dark: "#ff3b7f" },
] as const;

export type NamedAccentPresetId = (typeof ACCENT_PRESETS)[number]["id"];
export type AccentPresetId = NamedAccentPresetId | "custom";

export const ACCENT_PRESET_IDS: AccentPresetId[] = [
  ...ACCENT_PRESETS.map((preset) => preset.id),
  "custom",
];

export const HOVER_ACCENT_OPTIONS = ["green", "accent"] as const;
export type HoverAccent = (typeof HOVER_ACCENT_OPTIONS)[number];

export const PROVIDER_LOGOS_OPTIONS = ["color", "mono", "muted"] as const;
export type ProviderLogosMode = (typeof PROVIDER_LOGOS_OPTIONS)[number];

export const CHAT_FONT_SIZE_OPTIONS = [
  "12",
  "13",
  "14",
  "15",
  "16",
  "17",
  "18",
  "19",
  "20",
] as const;
export type ChatFontSize = (typeof CHAT_FONT_SIZE_OPTIONS)[number];

export const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export interface ClaudyanSettings {
  accentPreset: AccentPresetId;
  customAccent: string;
  hoverAccent: HoverAccent;
  providerLogos: ProviderLogosMode;
  chatFontSize: ChatFontSize;
}

export const DEFAULT_SETTINGS: ClaudyanSettings = {
  accentPreset: "blue",
  customAccent: "",
  hoverAccent: "green",
  providerLogos: "color",
  chatFontSize: "16",
};

export function normalizeHex(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toLowerCase() : "";
}

export function normalizeSettings(
  raw: Record<string, string | number | boolean> | undefined,
): ClaudyanSettings {
  if (!raw) return DEFAULT_SETTINGS;

  const legacyPresetMap: Record<string, AccentPresetId> = {
    terracotta: "orange",
    claude: "orange",
    emerald: "green",
    violet: "purple",
    amber: "pink",
    rose: "pink",
  };

  const rawPreset =
    typeof raw.accentPreset === "string" && raw.accentPreset in legacyPresetMap
      ? legacyPresetMap[raw.accentPreset]
      : raw.accentPreset;

  const accentPreset =
    typeof rawPreset === "string" &&
    (ACCENT_PRESET_IDS as readonly string[]).includes(rawPreset)
      ? (rawPreset as AccentPresetId)
      : DEFAULT_SETTINGS.accentPreset;

  const customAccent = normalizeHex(raw.customAccent);

  const hoverAccent =
    typeof raw.hoverAccent === "string" &&
    (HOVER_ACCENT_OPTIONS as readonly string[]).includes(raw.hoverAccent)
      ? (raw.hoverAccent as HoverAccent)
      : DEFAULT_SETTINGS.hoverAccent;

  const providerLogos: ProviderLogosMode =
    typeof raw.providerLogos === "string" &&
    (PROVIDER_LOGOS_OPTIONS as readonly string[]).includes(raw.providerLogos)
      ? (raw.providerLogos as ProviderLogosMode)
      : raw.monochromeProviderLogos === true
        ? "mono"
        : DEFAULT_SETTINGS.providerLogos;

  const chatFontSize =
    typeof raw.chatFontSize === "string" &&
    (CHAT_FONT_SIZE_OPTIONS as readonly string[]).includes(raw.chatFontSize)
      ? (raw.chatFontSize as ChatFontSize)
      : DEFAULT_SETTINGS.chatFontSize;

  return {
    accentPreset,
    customAccent,
    hoverAccent,
    providerLogos,
    chatFontSize,
  };
}

export function isDefaultSettings(settings: ClaudyanSettings): boolean {
  return (
    settings.accentPreset === DEFAULT_SETTINGS.accentPreset &&
    settings.hoverAccent === DEFAULT_SETTINGS.hoverAccent &&
    settings.providerLogos === DEFAULT_SETTINGS.providerLogos &&
    settings.chatFontSize === DEFAULT_SETTINGS.chatFontSize
  );
}

export function resolveAccentColors(settings: ClaudyanSettings): {
  light: string;
  dark: string;
} {
  if (settings.accentPreset === "custom") {
    const hex = normalizeHex(settings.customAccent);
    if (hex) return { light: hex, dark: hex };
  }
  const preset = ACCENT_PRESETS.find((item) => item.id === settings.accentPreset);
  if (preset) return { light: preset.light, dark: preset.dark };
  return { light: ACCENT_PRESETS[0].light, dark: ACCENT_PRESETS[0].dark };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function isLightHex(hex: string): boolean {
  return relativeLuminance(hex) > 0.48;
}

export function mixHex(baseHex: string, targetHex: string, weight: number): string {
  const [r1, g1, b1] = hexToRgb(baseHex);
  const [r2, g2, b2] = hexToRgb(targetHex);
  const inv = 1 - weight;
  return rgbToHex(r1 * inv + r2 * weight, g1 * inv + g2 * weight, b1 * inv + b2 * weight);
}
