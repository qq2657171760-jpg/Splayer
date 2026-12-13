
import { Minus, Mic2, Settings, Square, X } from "lucide-react";
import { platformAPI } from "@/lib/platform-api";
import { useI18n } from "@/lib/i18n";

export function TitleBar() {
  const api = platformAPI;
  const { t } = useI18n();
  return (
    <div
      className="fixed top-0 left-0 right-0 h-9 flex items-center justify-between px-3 z-50 select-none"
      style={{ WebkitAppRegion: "drag", background: "transparent" } as React.CSSProperties}
    >
      <span className="flex-1" aria-hidden />
      <div
        className="flex items-center gap-0.5"
        style={{ WebkitAppRegion: "no-drag" } as React.CSSProperties}
      >
        <button
          data-testid="button-open-settings"
          onClick={() => window.dispatchEvent(new CustomEvent("splayer-open-settings"))}
          title={t("Settings")}
          aria-label={t("Settings")}
          className="w-8 h-7 flex items-center justify-center rounded hover:bg-white/10 transition-colors text-foreground/50 hover:text-foreground"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>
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
        <button
          onClick={() => api?.minimizeWindow?.()}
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
