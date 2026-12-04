import { useEffect, useState } from "react";
import { Minus, Mic2, PictureInPicture2, Square, X } from "lucide-react";
import { platformAPI } from "@/lib/platform-api";
import { useI18n } from "@/lib/i18n";

export function TitleBar() {
  const api = platformAPI;
  const { t } = useI18n();
  const [widgetOpen, setWidgetOpen] = useState(false);

  useEffect(() => {
    if (api?.platform === "win32") return;
    const unsub = api?.onMiniWidgetVisibility?.((d) => setWidgetOpen(d.visible));
    return () => unsub?.();
  }, [api]);

  useEffect(() => {
    const handleVisibility = (event: Event) => {
      const visible = (event as CustomEvent<{ visible?: boolean }>).detail?.visible;
      if (typeof visible === "boolean") setWidgetOpen(visible);
    };
    window.addEventListener("splayer-mini-player-visibility", handleVisibility);
    return () => window.removeEventListener("splayer-mini-player-visibility", handleVisibility);
  }, []);

  const toggleMiniPlayer = () => {
    if (api?.platform === "win32") {
      const visible = !widgetOpen;
      setWidgetOpen(visible);
      window.dispatchEvent(new CustomEvent("splayer-mini-player-toggle", {
        detail: { visible },
      }));
      return;
    }
    api?.toggleMiniWidget?.();
  };

  return (
    <div
      className="fixed top-0 left-0 right-0 h-9 flex items-center justify-between px-3 z-50 select-none"
      style={{ WebkitAppRegion: "drag", background: "transparent" } as React.CSSProperties}
    >
      <span className="text-xs font-medium text-foreground/50">
        Splayer <span className="text-foreground/30">v0.1.0 · {__BUILD_DATE__}</span>
      </span>
      <div
        className="flex items-center gap-0.5"
        style={{ WebkitAppRegion: "no-drag" } as React.CSSProperties}
      >
        {api?.platform === "win32" && (
          <button
            data-testid="button-sift-capture"
            onClick={() => window.dispatchEvent(new CustomEvent("splayer-open-sift"))}
            title={t("Open Sift application capture")}
            aria-label={t("Open Sift application capture")}
            className="h-7 px-2 flex items-center gap-1.5 rounded border border-primary/25 bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
          >
            <Mic2 className="w-3.5 h-3.5" />
            <span className="text-[11px] font-medium">{t("Sift capture")}</span>
          </button>
        )}
        {api?.platform !== "win32" && (
          <button
            data-testid="button-mini-player"
            onClick={toggleMiniPlayer}
            title={t(widgetOpen ? "Hide mini player" : "Show mini player")}
            aria-label={t(widgetOpen ? "Hide mini player" : "Show mini player")}
            className={`w-8 h-7 flex items-center justify-center rounded hover:bg-white/10 transition-colors ${widgetOpen ? "text-primary" : "text-foreground/50 hover:text-foreground"}`}
          >
            <PictureInPicture2 className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          onClick={() => { window.dispatchEvent(new Event("splayer-window-minimize")); api?.minimizeWindow?.(); }}
          className="w-8 h-7 flex items-center justify-center rounded hover:bg-white/10 transition-colors text-foreground/50 hover:text-foreground"
          aria-label={t("Minimize")}
          title={t("Minimize")}
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => api?.maximizeWindow?.()}
          className="w-8 h-7 flex items-center justify-center rounded hover:bg-white/10 transition-colors text-foreground/50 hover:text-foreground"
          aria-label={t("Maximize")}
          title={t("Maximize")}
        >
          <Square className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => api?.closeWindow?.()}
          className="w-8 h-7 flex items-center justify-center rounded hover:bg-red-500/80 transition-colors text-foreground/50 hover:text-white"
          aria-label={t("Close")}
          title={t("Close")}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
