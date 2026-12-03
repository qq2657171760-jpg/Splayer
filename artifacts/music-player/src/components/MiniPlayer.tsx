/**
 * MiniPlayer — compact playback surface. The Android presentation floats
 * inside the app viewport; Windows uses the embedded lower-left dock.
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
import { trackCoverUrl } from "@/lib/types";
import { AlbumCover } from "./AlbumCover";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";

const MINI_W = 320;
const MINI_H = 80;
const POS_KEY = "mini-player-pos";

function loadPos(): { x: number; y: number } {
  try {
    const raw = localStorage.getItem(POS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {
    x: 24,
    y: typeof window !== "undefined" ? window.innerHeight - MINI_H - 24 : 100,
  };
}

function savePos(p: { x: number; y: number }) {
  try { localStorage.setItem(POS_KEY, JSON.stringify(p)); } catch {}
}

export interface MiniPlayerProps {
  onExpand: () => void;
  /** Render docked inside the Windows Splayer window instead of floating. */
  embedded?: boolean;
}

export function MiniPlayer({ onExpand, embedded = false }: MiniPlayerProps) {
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
  const { t } = useI18n();

  const [pos, setPos] = useState<{ x: number; y: number }>(loadPos);
  const [dragging, setDragging] = useState(false);
  const [lyricLine, setLyricLine] = useState("");

  const posRef = useRef(pos);
  posRef.current = pos;
  const dragOrigin = useRef<{ mx: number; my: number; px: number; py: number } | null>(null);

  const total = duration || currentTrack?.duration || 0;
  const progress = total > 0 ? Math.min(currentTime / total, 1) : 0;
  const cover = currentTrack ? trackCoverUrl(currentTrack) : undefined;

  useEffect(() => {
    const handleLyrics = (event: Event) => {
      const line = (event as CustomEvent<{ line?: string }>).detail?.line;
      setLyricLine(typeof line === "string" ? line : "");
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

  const wrapperStyle: React.CSSProperties = embedded
    ? {
        position: "absolute",
        left: 18,
        bottom: 18,
        width: "min(360px, calc(100% - 36px))",
        zIndex: 40,
        cursor: "default",
        userSelect: "none",
      }
    : {
        position: "fixed",
        left: pos.x,
        top: pos.y,
        width: MINI_W,
        zIndex: 100,
        cursor: dragging ? "grabbing" : "grab",
        userSelect: "none",
      };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.94, y: 10 }}
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
      style={wrapperStyle}
      onMouseDown={onMouseDown}
      className={cn(embedded && "mini-player-embedded")}
    >
      {embedded && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-2 -bottom-2 h-8 w-8 border-l-2 border-b-2 border-primary/80 rounded-bl-sm"
        />
      )}
      <div className="relative overflow-hidden rounded-2xl border border-card-border/70 bg-card/95 shadow-2xl backdrop-blur-xl">
        <div className="flex min-h-[77px] items-center gap-3 px-3 py-2">
          <button
            onClick={onExpand}
            onMouseDown={(e) => e.stopPropagation()}
            className="shrink-0 rounded-lg overflow-hidden hover:ring-2 hover:ring-primary/60 transition-all"
            title={t(embedded ? "Hide mini player" : "Return to full player")}
            aria-label={t(embedded ? "Hide mini player" : "Return to full player")}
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
            {currentTrack?.artist && (
              <p className="text-xs text-muted-foreground truncate mt-0.5">
                {currentTrack.artist}
              </p>
            )}
            {lyricLine && (
              <p className="mt-1 truncate text-[11px] leading-tight text-primary/90" title={lyricLine}>
                {lyricLine}
              </p>
            )}
          </div>

          <div
            className="flex shrink-0 items-center gap-0.5"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button
              onClick={prev}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
              aria-label={t("Previous")}
              title={t("Previous")}
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={togglePlay}
              className="mx-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-colors hover:bg-primary/85"
              aria-label={t(isPlaying ? "Pause" : "Play")}
              title={t(isPlaying ? "Pause" : "Play")}
            >
              {isPlaying
                ? <Pause className="h-3.5 w-3.5" />
                : <Play className="h-3.5 w-3.5 translate-x-[1px]" />}
            </button>
            <button
              onClick={next}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
              aria-label={t("Next")}
              title={t("Next")}
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={onExpand}
              onMouseDown={(e) => e.stopPropagation()}
              className="ml-0.5 flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
              aria-label={t(embedded ? "Hide mini player" : "Return to full player")}
              title={t(embedded ? "Hide mini player" : "Return to full player")}
            >
              {embedded ? <X className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        <div
          className="group/prog absolute bottom-0 left-0 right-0 h-[3px] cursor-pointer bg-muted/30"
          onClick={onProgressClick}
          onMouseDown={(e) => e.stopPropagation()}
          title={t("Seek")}
        >
          <div
            className="h-full bg-primary transition-all duration-150 group-hover/prog:bg-primary/80"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      </div>
    </motion.div>
  );
}
