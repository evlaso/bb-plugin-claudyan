import {
  definePluginApp,
  useBbNavigate,
  useRealtime,
  useRpc,
} from "@get-bb/plugin-sdk/app";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import type { ClaudyanRpcContract } from "./server";
import {
  ACCENT_PRESETS,
  CHAT_FONT_SIZE_OPTIONS,
  DEFAULT_SETTINGS,
  HEX_COLOR_RE,
  isDefaultSettings,
  isLightHex,
  mixHex,
  normalizeHex,
  normalizeSettings,
  relativeLuminance,
  resolveAccentColors,
  type AccentPresetId,
  type ChatFontSize,
  type ClaudyanSettings,
  type HoverAccent,
  type ProviderLogosMode,
} from "./shared";

const STYLE_ELEMENT_ID = "claudyan-settings-overrides";
const REALTIME_CHANNEL = "settings";

// Shared client store so the overlay applier and settings card stay in instant sync
let cachedSettings: ClaudyanSettings = DEFAULT_SETTINGS;
let hasLoadedOnce = false;
const storeListeners = new Set<(next: ClaudyanSettings) => void>();

function setSharedSettings(next: ClaudyanSettings) {
  cachedSettings = next;
  hasLoadedOnce = true;
  for (const listener of storeListeners) {
    listener(next);
  }
}

function useClaudyanSettings() {
  const rpc = useRpc<ClaudyanRpcContract>();
  const [settings, setSettings] = useState<ClaudyanSettings>(cachedSettings);
  const [isLoading, setIsLoading] = useState(!hasLoadedOnce);

  useEffect(() => {
    const listener = (next: ClaudyanSettings) => setSettings(next);
    storeListeners.add(listener);
    if (hasLoadedOnce) {
      setSettings(cachedSettings);
      setIsLoading(false);
    }

    let cancelled = false;
    rpc
      .call("getSettings", null)
      .then((res) => {
        if (cancelled) return;
        setSharedSettings(normalizeSettings(res));
        setIsLoading(false);
      })
      .catch(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
      storeListeners.delete(listener);
    };
  }, [rpc]);

  useRealtime(REALTIME_CHANNEL, (payload) => {
    if (payload && typeof payload === "object") {
      setSharedSettings(
        normalizeSettings(payload as Record<string, string | number | boolean>),
      );
    }
  });

  const update = useCallback(
    async (patch: Partial<ClaudyanSettings>) => {
      const optimistic = normalizeSettings({ ...cachedSettings, ...patch });
      setSharedSettings(optimistic);
      const saved = await rpc.call("updateSettings", patch);
      setSharedSettings(normalizeSettings(saved));
    },
    [rpc],
  );

  const reset = useCallback(async () => {
    setSharedSettings(DEFAULT_SETTINGS);
    const saved = await rpc.call("resetSettings", null);
    setSharedSettings(normalizeSettings(saved));
  }, [rpc]);

  return { settings, isLoading, update, reset };
}

function detectClaudyanThemeActive(): boolean {
  if (typeof document === "undefined") return false;
  return (
    getComputedStyle(document.documentElement)
      .getPropertyValue("--cc-l")
      .trim() === "32px"
  );
}

function detectDarkMode(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.classList.contains("dark");
}

function useThemeEnvironment(): { isClaudyan: boolean; isDark: boolean } {
  const [env, setEnv] = useState(() => ({
    isClaudyan: detectClaudyanThemeActive(),
    isDark: detectDarkMode(),
  }));

  useEffect(() => {
    let rafId = 0;

    const sync = () => {
      rafId = 0;
      const nextClaudyan = detectClaudyanThemeActive();
      const nextDark = detectDarkMode();
      setEnv((prev) =>
        prev.isClaudyan === nextClaudyan && prev.isDark === nextDark
          ? prev
          : { isClaudyan: nextClaudyan, isDark: nextDark },
      );
    };

    const scheduleSync = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(sync);
    };

    const headObserver = new MutationObserver((mutations) => {
      const onlyOwnStyle = mutations.every((mutation) => {
        const nodes = [...mutation.addedNodes, ...mutation.removedNodes];
        return (
          nodes.length > 0 &&
          nodes.every(
            (node) =>
              node instanceof HTMLElement && node.id === STYLE_ELEMENT_ID,
          )
        );
      });
      if (!onlyOwnStyle) scheduleSync();
    });

    const htmlObserver = new MutationObserver(scheduleSync);

    headObserver.observe(document.head, { childList: true });
    htmlObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme"],
    });

    sync();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      headObserver.disconnect();
      htmlObserver.disconnect();
    };
  }, []);

  return env;
}

function buildBrightAccentContrastCss(scope: string): string {
  return `
${scope} [data-promptbox-send-menu],
${scope} [data-promptbox-send-menu] [data-icon-root],
${scope} [data-promptbox-submit-group] > button[aria-label="Stop run"],
${scope} [data-promptbox-submit-group] button[data-promptbox-submit-action]:not([data-promptbox-send-menu] *),
${scope} [data-promptbox-voice-controls] button:is([aria-label="Send voice input"], [aria-label="Transcribing and sending"]),
${scope} [data-question-form] fieldset button[aria-pressed="true"] > span:first-child {
  color: #191919;
}
${scope} [data-promptbox-send-menu] button {
  color: #191919 !important;
}
${scope} [data-promptbox-send-menu] button[aria-label="Send options"]:not([aria-hidden="true"]) {
  border-left-color: rgba(0, 0, 0, 0.22);
}
${scope} button[role="switch"] > span[data-state="checked"] {
  background: #191919;
}`;
}

function buildOverrideCss(settings: ClaudyanSettings): string {
  const blocks: string[] = [];
  const { light, dark } = resolveAccentColors(settings);
  const accentChanged = settings.accentPreset !== "blue";
  const matchHover = settings.hoverAccent === "accent";

  if (accentChanged || matchHover) {
    const lightLum = relativeLuminance(light);
    const lightIsBright = isLightHex(light);
    const darkIsBright = isLightHex(dark);

    const lightHover =
      lightLum < 0.06
        ? mixHex(light, "#ffffff", 0.18)
        : mixHex(light, "#000000", 0.14);
    const lightActive =
      lightLum < 0.06
        ? mixHex(light, "#ffffff", 0.28)
        : mixHex(light, "#000000", 0.24);

    const darkHover = darkIsBright
      ? mixHex(dark, "#000000", 0.12)
      : mixHex(dark, "#ffffff", 0.14);
    const darkActive = darkIsBright
      ? mixHex(dark, "#000000", 0.22)
      : mixHex(dark, "#ffffff", 0.24);

    const lightSwitchHover =
      lightLum < 0.06
        ? "color-mix(in oklab, var(--cc-send) 84%, #ffffff)"
        : "color-mix(in oklab, var(--cc-send) 88%, #000000)";
    const darkSwitchHover = darkIsBright
      ? "color-mix(in oklab, var(--cc-send) 86%, #000000)"
      : "color-mix(in oklab, var(--cc-send) 86%, #ffffff)";

    const lightVars: string[] = [];
    const darkVars: string[] = [];

    if (accentChanged) {
      lightVars.push(
        `  --cc-send: ${light};`,
        `  --cc-switch-on-hover: ${lightSwitchHover};`,
      );
      darkVars.push(
        `  --cc-send: ${dark};`,
        `  --cc-switch-on-hover: ${darkSwitchHover};`,
        `  --cc-new: var(--cc-send);`,
      );
    }

    if (matchHover) {
      lightVars.push(
        `  --cc-send-hover: ${lightHover};`,
        `  --cc-send-active: ${lightActive};`,
        `  --cc-link-hover: ${light};`,
        `  --cc-link-active: ${lightHover};`,
      );
      darkVars.push(
        `  --cc-send-hover: ${darkHover};`,
        `  --cc-send-active: ${darkActive};`,
        `  --cc-link-hover: ${dark};`,
        `  --cc-link-active: ${darkHover};`,
      );
    }

    if (lightVars.length > 0) {
      blocks.push(`:root,\n.light {\n${lightVars.join("\n")}\n}`);
    }
    if (darkVars.length > 0) {
      blocks.push(`.dark {\n${darkVars.join("\n")}\n}`);
    }

    if (accentChanged && lightIsBright) {
      blocks.push(buildBrightAccentContrastCss(":root:not(.dark)"));
    }
    if (accentChanged && darkIsBright) {
      blocks.push(buildBrightAccentContrastCss(".dark"));
    }
  }

  if (settings.providerLogos !== "color") {
    const provTone =
      settings.providerLogos === "muted"
        ? "var(--subtle-foreground)"
        : "var(--cc-icon)";
    blocks.push(`:root,
.light,
.dark {
  --cc-prov-claude-code: ${provTone};
  --cc-prov-codex: ${provTone};
  --cc-prov-acp-antigravity: ${provTone};
  --cc-prov-acp-grok: ${provTone};
  --cc-prov-pi: ${provTone};
  --cc-prov-acp-opencode: ${provTone};
  --cc-prov-acp-omp: ${provTone};
  --cc-prov-acp-hermes-agent: ${provTone};
  --cc-prov-acp-fx: ${provTone};
}`);
  }

  if (settings.chatFontSize !== "16") {
    blocks.push(`[data-message-column] [data-markdown-preview],
[data-message-column]:not([data-message-column="assistant"]) .bg-surface-recessed,
[data-message-column]:not([data-message-column="assistant"]) [data-markdown-preview],
[data-promptbox-editor-scroll],
[data-promptbox-editor-scroll] :is([contenteditable="true"], textarea, .ProseMirror) {
  font-size: ${settings.chatFontSize}px;
}`);
  }

  return blocks.join("\n\n");
}

function ClaudyanStyleApplier() {
  const { settings } = useClaudyanSettings();
  const { isClaudyan } = useThemeEnvironment();

  useEffect(() => {
    const existing = document.getElementById(STYLE_ELEMENT_ID);

    if (!isClaudyan || isDefaultSettings(settings)) {
      existing?.remove();
      return;
    }

    const css = buildOverrideCss(settings);
    if (!css) {
      existing?.remove();
      return;
    }

    let styleEl = existing as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = STYLE_ELEMENT_ID;
      document.head.appendChild(styleEl);
    } else if (document.head.lastElementChild !== styleEl) {
      document.head.appendChild(styleEl);
    }

    if (styleEl.textContent !== css) {
      styleEl.textContent = css;
    }
  }, [
    isClaudyan,
    settings.accentPreset,
    settings.customAccent,
    settings.hoverAccent,
    settings.providerLogos,
    settings.chatFontSize,
  ]);

  useEffect(() => {
    return () => {
      document.getElementById(STYLE_ELEMENT_ID)?.remove();
    };
  }, []);

  return null;
}

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

function SegmentedControl<T extends string>({
  ariaLabel,
  value,
  options,
  isClaudyan,
  onChange,
}: {
  ariaLabel: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  isClaudyan: boolean;
  onChange: (next: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      style={{
        display: "inline-flex",
        alignItems: "center",
        height: 32,
        padding: 2,
        gap: 2,
        borderRadius: 8,
        background: isClaudyan
          ? "var(--cc-input-bg)"
          : "var(--muted, rgba(127, 127, 127, 0.12))",
        flexShrink: 0,
      }}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            style={{
              height: 28,
              padding: "0 11px",
              border: "none",
              borderRadius: 6,
              background: active
                ? isClaudyan
                  ? "var(--cc-seg-thumb)"
                  : "var(--background)"
                : "transparent",
              boxShadow: active
                ? isClaudyan
                  ? "var(--cc-seg-ring)"
                  : "0 1px 2px rgba(0, 0, 0, 0.12)"
                : "none",
              color: active
                ? "var(--foreground)"
                : "var(--subtle-foreground, var(--muted-foreground))",
              fontSize: 13,
              fontWeight: 500,
              cursor: "pointer",
              whiteSpace: "nowrap",
              transition: "background-color 100ms ease, color 100ms ease",
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function SelectDropdown<T extends string>({
  ariaLabel,
  value,
  options,
  isClaudyan,
  onChange,
}: {
  ariaLabel: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  isClaudyan: boolean;
  onChange: (next: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [hoveredOpt, setHoveredOpt] = useState<T | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const currentLabel =
    options.find((opt) => opt.value === value)?.label ?? value;

  return (
    <div
      ref={containerRef}
      style={{ position: "relative", flexShrink: 0 }}
    >
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          height: 32,
          padding: "0 8px",
          marginRight: -8,
          border: "none",
          borderRadius: 8,
          background:
            open || hovered ? "var(--state-hover)" : "transparent",
          color: "var(--foreground)",
          fontSize: 14,
          lineHeight: "20px",
          fontWeight: 400,
          cursor: "pointer",
          whiteSpace: "nowrap",
          transition: "background-color 100ms ease",
        }}
      >
        <span>{currentLabel}</span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          style={{
            color: "var(--subtle-foreground, var(--muted-foreground))",
            transform: open ? "rotate(180deg)" : "none",
            transition: "transform 120ms ease",
          }}
        >
          <path
            d="M4 6L8 10L12 6"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            right: -8,
            minWidth: 100,
            padding: 4,
            borderRadius: 10,
            border: `1px solid ${isClaudyan ? "var(--cc-sep)" : "var(--border)"}`,
            background: "var(--popover, var(--background))",
            boxShadow: isClaudyan
              ? "var(--cc-pop-shadow)"
              : "0 8px 24px rgba(0, 0, 0, 0.16)",
            zIndex: 50,
            display: "flex",
            flexDirection: "column",
            gap: 1,
          }}
        >
          {options.map((opt) => {
            const active = opt.value === value;
            const isHover = hoveredOpt === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onMouseEnter={() => setHoveredOpt(opt.value)}
                onMouseLeave={() => setHoveredOpt(null)}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  width: "100%",
                  height: 30,
                  padding: "0 10px",
                  border: "none",
                  borderRadius: 6,
                  background: isHover ? "var(--state-hover)" : "transparent",
                  color: "var(--foreground)",
                  fontSize: 13,
                  lineHeight: "18px",
                  fontWeight: active ? 500 : 400,
                  textAlign: "left",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                <span>{opt.label}</span>
                {active && (
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M3.5 8.5L6.5 11.5L12.5 4.5"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ClaudyanSettingsSection() {
  const { settings, isLoading, update, reset } = useClaudyanSettings();
  const navigate = useBbNavigate();
  const { isClaudyan, isDark } = useThemeEnvironment();

  const [sendHovered, setSendHovered] = useState(false);
  const [linkHovered, setLinkHovered] = useState(false);
  const [resetHovered, setResetHovered] = useState(false);
  const customCommitTimer = useRef<number | null>(null);
  const [hexInput, setHexInput] = useState<string>(
    settings.customAccent || "#d97757",
  );

  useEffect(() => {
    if (settings.customAccent) {
      setHexInput(settings.customAccent);
    }
  }, [settings.customAccent]);

  useEffect(() => {
    return () => {
      if (customCommitTimer.current !== null) {
        window.clearTimeout(customCommitTimer.current);
      }
    };
  }, []);

  const activeColors = resolveAccentColors(settings);
  const activeHex = isDark ? activeColors.dark : activeColors.light;
  const activeIsBright = isLightHex(activeHex);
  const activeFg = activeIsBright ? "#191919" : "#ffffff";

  const hoverHex = (() => {
    if (settings.hoverAccent === "green") {
      return isDark ? "#00c873" : "#00dc00";
    }
    if (isDark) {
      return activeIsBright
        ? mixHex(activeHex, "#000000", 0.12)
        : mixHex(activeHex, "#ffffff", 0.14);
    }
    return relativeLuminance(activeHex) < 0.06
      ? mixHex(activeHex, "#ffffff", 0.18)
      : mixHex(activeHex, "#000000", 0.14);
  })();

  const linkHoverHex =
    settings.hoverAccent === "green"
      ? isDark
        ? "#00c873"
        : "#00dc00"
      : activeHex;

  const isDefault = isDefaultSettings(settings);

  function selectPreset(presetId: AccentPresetId) {
    void update({ accentPreset: presetId });
  }

  function commitCustomHex(hex: string) {
    const normalized = normalizeHex(hex);
    if (!normalized) return;
    setHexInput(normalized);
    if (customCommitTimer.current !== null) {
      window.clearTimeout(customCommitTimer.current);
    }
    customCommitTimer.current = window.setTimeout(() => {
      customCommitTimer.current = null;
      void update({
        accentPreset: "custom",
        customAccent: normalized,
      });
    }, 90);
  }

  function handleHexTextChange(raw: string) {
    const cleaned = raw.startsWith("#") ? raw : raw ? `#${raw}` : "";
    setHexInput(cleaned);
    if (HEX_COLOR_RE.test(cleaned)) {
      void update({
        accentPreset: "custom",
        customAccent: cleaned.toLowerCase(),
      });
    }
  }

  const activePresetMeta = ACCENT_PRESETS.find(
    (preset) => preset.id === settings.accentPreset,
  );
  const activeLabel =
    settings.accentPreset === "custom"
      ? "Custom"
      : activePresetMeta?.label ?? "Blue";

  const surfaceBg = isClaudyan
    ? "var(--cc-input-bg)"
    : "var(--muted, rgba(127, 127, 127, 0.08))";
  const borderHairline = isClaudyan
    ? "var(--cc-settings-sep)"
    : "var(--border, rgba(127, 127, 127, 0.2))";
  const ringOffset = isClaudyan ? "var(--canvas)" : "var(--background)";
  const subtleColor = "var(--subtle-foreground, var(--muted-foreground))";

  const rowStyle: CSSProperties = {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    padding: "14px 16px",
  };

  const titleStyle: CSSProperties = {
    fontSize: 14,
    lineHeight: "20px",
    fontWeight: 500,
    color: "var(--foreground)",
  };

  const descStyle: CSSProperties = {
    fontSize: 12,
    lineHeight: "18px",
    color: subtleColor,
    marginTop: 2,
  };

  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        gap: 12,
        opacity: isLoading ? 0.65 : 1,
      }}
    >
      {!isDefault && (
        <button
          type="button"
          onClick={() => void reset()}
          onMouseEnter={() => setResetHovered(true)}
          onMouseLeave={() => setResetHovered(false)}
          style={{
            position: "absolute",
            top: -36,
            right: -8,
            height: 24,
            padding: "0 8px",
            borderRadius: 6,
            border: "none",
            background: resetHovered ? "var(--state-hover)" : "transparent",
            color: resetHovered ? "var(--foreground)" : subtleColor,
            fontSize: 12,
            lineHeight: "16px",
            fontWeight: 500,
            cursor: "pointer",
            transition: "background-color 100ms ease, color 100ms ease",
          }}
        >
          Reset defaults
        </button>
      )}
      {!isClaudyan && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: "10px 14px",
            borderRadius: 10,
            background: surfaceBg,
            fontSize: 13,
            lineHeight: "18px",
            color: subtleColor,
          }}
        >
          <span>
            Claudyan theme is not active right now. Switch to Claudyan in
            Appearance to see live changes.
          </span>
          <button
            type="button"
            onClick={() =>
              navigate.experimental_toSettings({ section: "appearance" })
            }
            style={{
              flexShrink: 0,
              height: 28,
              padding: "0 10px",
              borderRadius: 7,
              border: `1px solid ${borderHairline}`,
              background: "transparent",
              color: "var(--foreground)",
              fontSize: 12,
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            Appearance
          </button>
        </div>
      )}

      {/* Single unified settings card */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          border: `1px solid ${borderHairline}`,
          borderRadius: 12,
        }}
      >
        {/* Row 1: Accent color swatches */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            padding: "14px 16px 16px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div>
              <div style={titleStyle}>Accent color</div>
              <div style={descStyle}>
                Send button, active switches, focus rings, and resize handle.
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexShrink: 0,
                paddingTop: 2,
              }}
            >
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 500,
                  color: "var(--foreground)",
                }}
              >
                {activeLabel}
              </span>
              <span
                style={{
                  fontSize: 12,
                  fontFamily: "var(--font-mono)",
                  color: subtleColor,
                }}
              >
                {activeHex}
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div
              role="radiogroup"
              aria-label="Claudyan accent color presets"
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 10,
              }}
            >
              {ACCENT_PRESETS.map((preset) => {
                const swatchHex = isDark ? preset.dark : preset.light;
                const selected = settings.accentPreset === preset.id;

                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={preset.label}
                    title={preset.label}
                    onClick={() => selectPreset(preset.id)}
                    style={{
                      position: "relative",
                      width: 28,
                      height: 28,
                      padding: 0,
                      borderRadius: 9999,
                      border: "none",
                      background: swatchHex,
                      cursor: "pointer",
                      boxShadow: selected
                        ? `0 0 0 2px ${ringOffset}, 0 0 0 4px ${swatchHex}`
                        : "inset 0 0 0 1px rgba(127, 127, 127, 0.2)",
                      transition: "box-shadow 120ms ease",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {selected && (
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 16 16"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M3.5 8.5L6.5 11.5L12.5 4.5"
                          stroke={isLightHex(swatchHex) ? "#191919" : "#ffffff"}
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </button>
                );
              })}

              {/* Custom color picker swatch */}
              <label
                title="Custom hex color"
                style={{
                  position: "relative",
                  width: 28,
                  height: 28,
                  borderRadius: 9999,
                  cursor: "pointer",
                  background:
                    settings.accentPreset === "custom"
                      ? normalizeHex(settings.customAccent) || hexInput
                      : "conic-gradient(from 0deg, #ef4444, #f59e0b, #10b981, #3b82f6, #8b5cf6, #ec4899, #ef4444)",
                  boxShadow:
                    settings.accentPreset === "custom"
                      ? `0 0 0 2px ${ringOffset}, 0 0 0 4px ${normalizeHex(settings.customAccent) || hexInput}`
                      : "inset 0 0 0 1px rgba(127, 127, 127, 0.22)",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                }}
              >
                <input
                  type="color"
                  aria-label="Pick custom accent color"
                  value={normalizeHex(settings.customAccent) || "#d97757"}
                  onChange={(event) => commitCustomHex(event.target.value)}
                  style={{
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    minHeight: 0,
                    padding: 0,
                    margin: 0,
                    opacity: 0,
                    cursor: "pointer",
                    border: "none",
                  }}
                />
                {settings.accentPreset === "custom" ? (
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                    style={{ pointerEvents: "none" }}
                  >
                    <path
                      d="M3.5 8.5L6.5 11.5L12.5 4.5"
                      stroke={
                        isLightHex(
                          normalizeHex(settings.customAccent) || "#d97757",
                        )
                          ? "#191919"
                          : "#ffffff"
                      }
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <span
                    aria-hidden="true"
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: 9999,
                      background: ringOffset,
                      pointerEvents: "none",
                    }}
                  />
                )}
              </label>

              {/* Inline hex input appears only when Custom is active */}
              {settings.accentPreset === "custom" && (
                <input
                  type="text"
                  aria-label="Custom accent hex"
                  value={hexInput}
                  maxLength={7}
                  spellCheck={false}
                  placeholder="#d97757"
                  onChange={(event) => handleHexTextChange(event.target.value)}
                  style={{
                    width: 88,
                    height: 28,
                    minHeight: 28,
                    padding: "0 8px",
                    borderRadius: 7,
                    border: "none",
                    background: surfaceBg,
                    color: "var(--foreground)",
                    fontFamily: "var(--font-mono)",
                    fontSize: 12,
                  }}
                />
              )}
            </div>
          </div>
        </div>

        {/* Row 2: Hover & active accent */}
        <div style={{ ...rowStyle, borderTop: `1px solid ${borderHairline}` }}>
          <div style={{ minWidth: 0, flex: "1 1 220px" }}>
            <div style={titleStyle}>Hover & active accent</div>
            <div style={descStyle}>
              Highlight color for links, mention pills, and Send button hover.
            </div>
          </div>
          <SegmentedControl<HoverAccent>
            ariaLabel="Hover and active accent"
            value={settings.hoverAccent}
            isClaudyan={isClaudyan}
            options={[
              { value: "green", label: "Green" },
              { value: "accent", label: "Match accent" },
            ]}
            onChange={(next) => void update({ hoverAccent: next })}
          />
        </div>

        {/* Row 3: Provider logos */}
        <div style={{ ...rowStyle, borderTop: `1px solid ${borderHairline}` }}>
          <div style={{ minWidth: 0, flex: "1 1 220px" }}>
            <div style={titleStyle}>Provider logos</div>
            <div style={descStyle}>
              Color style for provider icons in the sidebar and model picker.
            </div>
          </div>
          <SegmentedControl<ProviderLogosMode>
            ariaLabel="Provider logos"
            value={settings.providerLogos}
            isClaudyan={isClaudyan}
            options={[
              { value: "color", label: "Color" },
              { value: "mono", label: "Mono" },
              { value: "muted", label: "Muted" },
            ]}
            onChange={(next) => void update({ providerLogos: next })}
          />
        </div>

        {/* Row 4: Chat text size */}
        <div style={{ ...rowStyle, borderTop: `1px solid ${borderHairline}` }}>
          <div style={{ minWidth: 0, flex: "1 1 220px" }}>
            <div style={titleStyle}>Chat text size</div>
            <div style={descStyle}>
              Base font size for messages and user bubbles.
            </div>
          </div>
          <SelectDropdown<ChatFontSize>
            ariaLabel="Chat text size"
            value={settings.chatFontSize}
            isClaudyan={isClaudyan}
            options={CHAT_FONT_SIZE_OPTIONS.map((size) => ({
              value: size,
              label: `${size}px`,
            }))}
            onChange={(next) => void update({ chatFontSize: next })}
          />
        </div>

        {/* Row 5: Live preview footer */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 10,
            padding: "14px 16px",
            borderTop: `1px solid ${borderHairline}`,
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 14,
              padding: "10px 14px",
              borderRadius: 10,
              background: surfaceBg,
            }}
          >
            <span
              style={{
                fontSize: Number(settings.chatFontSize),
                lineHeight: 1.4,
                color: "var(--foreground)",
              }}
            >
              Chat text preview ({settings.chatFontSize}px) ·{" "}
              <span
                onMouseEnter={() => setLinkHovered(true)}
                onMouseLeave={() => setLinkHovered(false)}
                style={{
                  textDecoration: "underline",
                  textUnderlineOffset: "3px",
                  textDecorationColor: linkHovered
                    ? linkHoverHex
                    : "color-mix(in oklab, currentColor 38%, transparent)",
                  color: linkHovered ? linkHoverHex : "var(--foreground)",
                  cursor: "pointer",
                  transition: "color 100ms ease, text-decoration-color 100ms ease",
                }}
              >
                hover link
              </span>
            </span>

            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span
                aria-hidden="true"
                style={{
                  width: 36,
                  height: 20,
                  padding: 2,
                  borderRadius: 9999,
                  background: activeHex,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "flex-end",
                  boxSizing: "border-box",
                }}
              >
                <span
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: 9999,
                    background: activeFg,
                    boxShadow: "0 1px 2px rgba(0, 0, 0, 0.22)",
                  }}
                />
              </span>

              <span
                aria-hidden="true"
                onMouseEnter={() => setSendHovered(true)}
                onMouseLeave={() => setSendHovered(false)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  background: sendHovered ? hoverHex : activeHex,
                  color: activeFg,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  transition: "background-color 100ms ease",
                }}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="1.1 -0.6 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M21.0477 3.05293C18.8697 0.707363 2.48648 6.4532 2.50001 8.551C2.51535 10.9299 8.89809 11.6617 10.6672 12.1581C11.7311 12.4565 12.016 12.7625 12.2613 13.8781C13.3723 18.9305 13.9301 21.4435 15.2014 21.4996C17.2278 21.5892 23.1733 5.342 21.0477 3.05293Z"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M11.5 12.5L15 9"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default definePluginApp((app) => {
  app.slots.experimental_appOverlay({
    id: "claudyan-style-applier",
    component: ClaudyanStyleApplier,
  });

  app.slots.settingsSection({
    id: "claudyan-appearance",
    component: ClaudyanSettingsSection,
  });
});
