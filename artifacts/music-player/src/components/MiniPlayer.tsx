/**
 * MiniPlayer — Android-only compact playback surface.
 * Windows uses the native Electron desktop widget instead of this React component.
 */
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Maximize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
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
}

export function MiniPlayer({ onExpand }: MiniPlayerProps) {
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
  const posRef = useRef(pos);
  posRef.current = pos;
  const dragOrigin = useRef<{ mx: number; my: number; px: number; py: number } | null>(null);

  const total = duration || currentTrack?.duration || 0;
  const progress = total > 0 ? Math.min(currentTime / total, 1) : 0;
  const cover = currentTrack ? trackCoverUrl(currentTrack) : undefined;

  const onMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button,input,[role=slider]")) return;
    e.preventDefault();
    dragOrigin.current = { mx: e.clientX, my: e.clientY, px: pos.x, py: pos.y };
    setDragging(true);
  };

  useEffect(() => {
    if (!dragging) return;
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
  }, [dragging]);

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
      data-testid="android-floating-mini-player"
      style={{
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
        <div className={cn(
          "relative rounded-2xl border border-card-border/70 bg-card/95 backdrop-blur-md shadow-2xl overflow-hidden",
        )}>
          <div className="flex items-center gap-3 px-3 h-[77px]">
            <div className="shrink-0 rounded-lg overflow-hidden">
              <AlbumCover
                src={cover}
                seed={currentTrack ? currentTrack.title + currentTrack.artist : "mini"}
                size="sm"
              />
            </div>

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
