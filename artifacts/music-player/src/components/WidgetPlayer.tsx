import { useEffect, useState } from "react";
import { Maximize2, Music2, Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { usePlayer } from "@/lib/player-context";
import { useI18n } from "@/lib/i18n";
import { trackCoverUrl } from "@/lib/types";
import { cn } from "@/lib/utils";

interface WidgetPlayerProps {
  onExpand: () => void;
  onHide: () => void;
}

export function WidgetPlayer({ onExpand, onHide }: WidgetPlayerProps) {
  const { t } = useI18n();
  const { currentTrack, isPlaying, currentTime, duration, togglePlay, next, prev, seek } = usePlayer();
  const [lyricLine, setLyricLine] = useState("");
  const total = duration || currentTrack?.duration || 0;
  const progress = total > 0 ? Math.min(currentTime / total, 1) : 0;
  const cover = currentTrack ? trackCoverUrl(currentTrack) : undefined;

  useEffect(() => {
    const currentLine = (window as Window & { __splayerCurrentLyricLine?: string }).__splayerCurrentLyricLine;
    if (typeof currentLine === "string") setLyricLine(currentLine);
    const handleLyrics = (event: Event) => {
      const line = (event as CustomEvent<{ line?: string }>).detail?.line;
      setLyricLine(typeof line === "string" ? line.trim() : "");
    };
    window.addEventListener("splayer-lyrics-line", handleLyrics);
    return () => window.removeEventListener("splayer-lyrics-line", handleLyrics);
  }, []);

  const seekFromPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!total) return;
    const rect = event.currentTarget.getBoundingClientRect();
    seek(Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)) * total);
  };

  return (
    <div
      data-testid="docked-widget-player"
      className="relative flex h-[112px] w-[360px] max-w-full shrink-0 items-center overflow-hidden rounded-[14px] border border-white/10 bg-[#0b0b12]/95 shadow-xl backdrop-blur-2xl"
      style={{ userSelect: "none" }}
    >
      <div className="ml-3 flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/[0.07]">
        {cover ? <img src={cover} alt="" className="h-full w-full object-cover" /> : <Music2 className="h-6 w-6 text-white/25" />}
      </div>

      <div className="min-w-0 flex-1 px-2">
        {currentTrack ? (
          <>
            <p className="truncate text-xs font-semibold leading-snug text-white/90">{currentTrack.title}</p>
            <p className="mt-0.5 truncate text-[10.5px] leading-snug text-white/50">{currentTrack.artist || t("Unknown artist")}</p>
            <p className={cn("mt-[7px] min-h-[15px] truncate text-[11px] font-medium leading-snug", lyricLine ? "text-white/85" : "text-white/35 font-normal")}>
              {lyricLine || t("Waiting for lyrics")}
            </p>
          </>
        ) : (
          <p className="text-[11px] text-white/35">{t("Nothing playing")}</p>
        )}
      </div>

      <div className="mr-2 flex shrink-0 items-center gap-px">
        <button type="button" onClick={prev} className="flex h-7 w-7 items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white" aria-label={t("Previous")} title={t("Previous")}>
          <SkipBack className="h-[15px] w-[15px]" />
        </button>
        <button type="button" onClick={togglePlay} className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.11] text-white/90 hover:bg-white/20" aria-label={t(isPlaying ? "Pause" : "Play")} title={t(isPlaying ? "Pause" : "Play")}>
          {isPlaying ? <Pause className="h-[15px] w-[15px]" /> : <Play className="h-[15px] w-[15px]" />}
        </button>
        <button type="button" onClick={next} className="flex h-7 w-7 items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white" aria-label={t("Next")} title={t("Next")}>
          <SkipForward className="h-[15px] w-[15px]" />
        </button>
        <button type="button" onClick={onExpand} className="ml-0.5 flex h-7 w-7 items-center justify-center rounded-full text-white/50 hover:bg-primary/15 hover:text-primary" aria-label={t("Return to full player")} title={t("Return to full player")}>
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <button type="button" onClick={onHide} className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full text-white/25 hover:bg-red-500/70 hover:text-white" aria-label={t("Hide mini player")} title={t("Hide mini player")}>
        <X className="h-2 w-2" />
      </button>

      <div
        className="absolute bottom-0 left-0 right-0 h-[3px] cursor-pointer bg-white/10"
        onPointerDown={seekFromPointer}
        role="slider"
        aria-label={t("Seek")}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={currentTime}
        tabIndex={0}
      >
        <div className="h-full rounded-r bg-[#5b9cf6] transition-[width] duration-150" style={{ width: `${progress * 100}%` }} />
      </div>
    </div>
  );
}
