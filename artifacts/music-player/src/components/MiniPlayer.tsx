/**
 * MiniPlayer — compact playback surface.
 * Android uses a draggable floating card; Windows embeds it in the main
 * Splayer window's lower-left corner so it follows the active page and state.
 */
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Maximize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  X,
} from "lucide-react";
import { usePlayer } from "@/lib/player-context";
import { useI18n } from "@/lib/i18n";
import { trackCoverUrl } from "@/lib/types";
import { AlbumCover } from "./AlbumCover";
import { cn } from "@/lib/utils";

const MINI_W = 320;
const MINI_H = 80;
const POS_KEY = "mini-player-pos";

function loadPos(): { x: number; y: number } {
  try {
    const raw = localStorage.getItem(POS_KEY);
    if (raw) {
      const value = JSON.parse(raw);
      if (Number.isFinite(value?.x) && Number.isFinite(value?.y)) return value;
    }
  } catch {}
  return {
    x: 24,
    y: typeof window !== "undefined" ? Math.max(0, window.innerHeight - MINI_H - 24) : 100,
  };
}

function savePos(p: { x: number; y: number }) {
  try { localStorage.setItem(POS_KEY, JSON.stringify(p)); } catch {}
}

export interface MiniPlayerProps {
  onExpand: () => void;
  embedded?: boolean;
  onHide?: () => void;
}

export function MiniPlayer({ onExpand, embedded = false, onHide }: MiniPlayerProps) {
  const { t } = useI18n();
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    togglePlay,
    next,
    prev,
    seek,
  } = usePlayer();

  const [pos, setPos] = useState<{ x: number; y: number }>(loadPos);
  const [dragging, setDragging] = useState(false);
  const [lyricLine, setLyricLine] = useState("");
  const posRef = useRef(pos);
  posRef.current = pos;
  const dragOrigin = useRef<{ mx: number; my: number; px: number; py: number } | null>(null);

  const total = duration || currentTrack?.duration || 0;
  const progress = total > 0 ? Math.min(currentTime / total, 1) : 0;
  const cover = currentTrack ? trackCoverUrl(currentTrack) : undefined;

  // Keep the last synchronized lyric line while the home dashboard is visible.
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

  const onMouseDown = (e: React.MouseEvent) => {
    if (embedded || (e.target as HTMLElement).closest("button,input,[role=slider]")) return;
    e.preventDefault();
    dragOrigin.current = { mx: e.clientX, my: e.clientY, px: pos.x, py: pos.y };
    setDragging(true);
  };

  useEffect(() => {
    if (!dragging || embedded) return;
    const onMove = (e: MouseEvent) => {
      if (!dragOrigin.current) return;
      const dx = e.clientX - dragOrigin.current.mx;
      const dy = e.clientY - dragOrigin.current.my;
      const x = Math.max(0, Math.min(window.innerWidth - MINI_W, dragOrigin.current.px + dx));
      const y = Math.max(0, Math.min(window.innerHeight - MINI_H, dragOrigin.current.py + dy));
      setPos({ x, y });
    };
    const onUp = () => {
      setDragging(false);
      savePos(posRef.current);
      dragOrigin.current = null;
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [dragging, embedded]);

  const onProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!total) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    seek(Math.max(0, Math.min(1, ratio)) * total);
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.94, y: 10 }}
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
      data-testid={embedded ? "embedded-mini-player" : "floating-mini-player"}
      className={embedded ? "pointer-events-auto" : undefined}
      style={embedded ? {
        position: "absolute",
        left: 18,
        bottom: 18,
        width: 356,
        maxWidth: "calc(100% - 36px)",
        zIndex: 40,
        cursor: "default",
        userSelect: "none",
      } : {
        position: "fixed",
        left: pos.x,
        top: pos.y,
        width: MINI_W,
        zIndex: 100,
        cursor: dragging ? "grabbing" : "grab",
        userSelect: "none",
      }}
      onMouseDown={onMouseDown}
    >
      <div className="relative">
        {embedded && (
          <>
            <span aria-hidden className="pointer-events-none absolute -left-2 -bottom-2 h-8 w-8 rounded-bl-md border-b-2 border-l-2 border-primary/80" />
            <span aria-hidden className="pointer-events-none absolute -right-2 -top-2 h-7 w-7 rounded-tr-md border-r-2 border-t-2 border-primary/45" />
          </>
        )}
        <div className={cn(
          "relative rounded-2xl border border-card-border/70 bg-card/95 backdrop-blur-md shadow-2xl overflow-hidden",
          embedded && "ring-1 ring-primary/10",
        )}>
          <div className={cn("flex items-center gap-3 px-3", embedded ? "h-[76px]" : "h-[77px]")}>
            <button
              type="button"
              onClick={onExpand}
              onMouseDown={(e) => e.stopPropagation()}
              className="shrink-0 rounded-lg overflow-hidden hover:ring-2 hover:ring-primary/60 transition-all"
              title={t("Return to full player")}
              aria-label={t("Return to full player")}
            >
              <AlbumCover
                src={cover}
                seed={currentTrack ? currentTrack.title + currentTrack.artist : "mini"}
                size="sm"
              />
            </button>

            <div className="min-w-0 flex-1">
              <p className={cn(
                "text-sm font-medium truncate leading-tight",
                currentTrack ? "text-foreground" : "text-muted-foreground",
              )}>
                {currentTrack?.title ?? t("Nothing playing")}
              </p>
              <p className="text-xs text-muted-foreground truncate mt-0.5">
                {currentTrack?.artist || t("Unknown artist")}
              </p>
              {embedded && (
                <p className="text-[11px] text-primary/85 truncate mt-1" title={lyricLine || t("Waiting for lyrics")}>
                  {lyricLine || t("Waiting for lyrics")}
                </p>
              )}
            </div>

            <div className="flex items-center gap-0.5 shrink-0" onMouseDown={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={prev}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
                aria-label={t("Previous")}
                title={t("Previous")}
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                className="w-8 h-8 mx-0.5 flex items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/85 transition-colors shadow-md"
                aria-label={t(isPlaying ? "Pause" : "Play")}
                title={t(isPlaying ? "Pause" : "Play")}
              >
                {isPlaying
                  ? <Pause className="w-3.5 h-3.5" />
                  : <Play className="w-3.5 h-3.5 translate-x-[1px]" />}
              </button>
              <button
                type="button"
                onClick={next}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
                aria-label={t("Next")}
                title={t("Next")}
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onExpand}
                onMouseDown={(e) => e.stopPropagation()}
                className="w-7 h-7 ml-0.5 flex items-center justify-center rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                aria-label={t("Return to full player")}
                title={t("Return to full player")}
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              {embedded && onHide && (
                <button
                  type="button"
                  onClick={onHide}
                  onMouseDown={(e) => e.stopPropagation()}
                  className="w-7 h-7 ml-0.5 flex items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                  aria-label={t("Hide mini player")}
                  title={t("Hide mini player")}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div
            className="absolute bottom-0 left-0 right-0 h-[3px] bg-muted/30 cursor-pointer group/prog"
            onClick={onProgressClick}
            onMouseDown={(e) => e.stopPropagation()}
            title={t("Seek")}
            role="slider"
            aria-label={t("Seek")}
            aria-valuemin={0}
            aria-valuemax={total || 0}
            aria-valuenow={currentTime}
          >
            <div
              className="h-full bg-primary transition-all duration-150 group-hover/prog:bg-primary/80"
              style={{ width: `${progress * 100}%` }}
            />
          </div>
        </div>
      </div>
    </motion.div>
  );
}
