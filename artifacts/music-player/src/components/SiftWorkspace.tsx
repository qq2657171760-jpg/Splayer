import { useCallback, useEffect, useRef, useState } from "react";
import { FolderOpen, RefreshCw, Mic, Square, FileAudio, RotateCcw, ExternalLink, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { platformAPI } from "@/lib/platform-api";
import { useI18n } from "@/lib/i18n";

type CaptureFormat = "FLAC" | "WAV" | "MP3" | "OGG";
type AppItem = { pid: number; name: string; context: string; iconDataUrl?: string | null; activity: string };
type OutputDevice = { id: string; name: string; isDefault: boolean };
type CaptureResult = { path: string; frames: number; seconds: number; bytes: number };
type CaptureStatus = {
  recording: boolean; seconds: number; capturedSeconds: number; savedSeconds: number;
  levelDb: number; active: boolean; sourceExited: boolean; error?: string | null; recoveryPath?: string | null;
};
type DetectionOptions = {
  skipSilence: boolean; trimEdges: boolean; removeBriefEdges: boolean; separateFiles: boolean;
  thresholdDb: number; silenceMs: number; preRollMs: number; postRollMs: number; minimumMs: number;
};

const DEFAULT_OPTIONS: DetectionOptions = {
  skipSilence: true, trimEdges: true, removeBriefEdges: false, separateFiles: false,
  thresholdDb: -45, silenceMs: 1500, preRollMs: 200, postRollMs: 200, minimumMs: 80,
};
const SETTINGS_KEY = "splayer-sift-settings-v1";

function formatClock(value: number) {
  const seconds = Math.max(0, Math.floor(value || 0));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  return hours > 0
    ? [hours, minutes, rest].map((n) => String(n).padStart(2, "0")).join(":")
    : [minutes, rest].map((n) => String(n).padStart(2, "0")).join(":");
}
function formatBytes(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "0 MB";
  return value >= 1024 ** 3 ? (value / 1024 ** 3).toFixed(2) + " GB" : (value / 1024 ** 2).toFixed(2) + " MB";
}

function localizeSiftError(message: string, t: (value: string) => string): string {
  const timeout = message.match(/^Sift request timed out:\s*(.*)$/);
  if (timeout) return t("Sift request timed out") + ": " + timeout[1];
  const exited = message.match(/^Sift service exited \(code (\d+)\)\. Recovery PCM sidecars are preserved\.?$/);
  if (exited) return t("Sift service exited unexpectedly") + " (" + t("Exit code") + " " + exited[1] + "; " + t("Recovery PCM files were preserved") + ")";
  const recovery = message.match(/^(.*?) \(Recovery PCM: (.+)\)$/);
  if (recovery) return localizeSiftError(recovery[1], t) + " (" + t("Recovery PCM") + ": " + recovery[2] + ")";
  return t(message);
}
function loadSettings(): { folder: string; format: CaptureFormat; bitrateKbps: number; options: DetectionOptions } {
  try {
    const value = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null");
    return {
      folder: typeof value?.folder === "string" ? value.folder : "",
      format: ["FLAC", "WAV", "MP3", "OGG"].includes(value?.format) ? value.format : "FLAC",
      bitrateKbps: [96, 128, 160, 192, 256, 320].includes(value?.bitrateKbps) ? value.bitrateKbps : 192,
      options: { ...DEFAULT_OPTIONS, ...(value?.options || {}) },
    };
  } catch {
    return { folder: "", format: "FLAC", bitrateKbps: 192, options: DEFAULT_OPTIONS };
  }
}

export function SiftWorkspace({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const saved = useRef(loadSettings());
  const [apps, setApps] = useState<AppItem[]>([]);
  const [outputDevices, setOutputDevices] = useState<OutputDevice[]>([]);
  const [captureMode, setCaptureMode] = useState<"process" | "system">("process");
  const [selectedPid, setSelectedPid] = useState<number | null>(null);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [folder, setFolder] = useState(saved.current.folder);
  const [format, setFormat] = useState<CaptureFormat>(saved.current.format);
  const [bitrateKbps, setBitrateKbps] = useState(saved.current.bitrateKbps);
  const [options, setOptions] = useState<DetectionOptions>(saved.current.options);
  const [status, setStatus] = useState<CaptureStatus | null>(null);
  const [results, setResults] = useState<CaptureResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [loadingApps, setLoadingApps] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [recoveryPath, setRecoveryPath] = useState<string | null>(null);
  const autoStopRef = useRef(false);

  const recording = Boolean(status?.recording);
  const lossy = format === "MP3" || format === "OGG";
  const selectedApp = apps.find((item) => item.pid === selectedPid) ?? null;
  const level = Math.max(0, Math.min(100, ((status?.levelDb ?? -100) + 70) / 70 * 100));

  useEffect(() => {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ folder, format, bitrateKbps, options })); } catch {}
  }, [folder, format, bitrateKbps, options]);

  const refreshApps = useCallback(async () => {
    if (platformAPI?.platform !== "win32" || !platformAPI?.siftList) {
      setError(t("Sift capture is available in the Windows desktop app only."));
      return;
    }
    setLoadingApps(true);
    setError("");
    try {
      const result = await platformAPI.siftList();
      const foundApps = result.apps || [];
      const foundDevices = result.outputDevices || [];
      setApps(foundApps);
      setOutputDevices(foundDevices);
      setSelectedPid((current) => foundApps.some((app) => app.pid === current) ? current : foundApps[0]?.pid ?? null);
      setSelectedDeviceId((current) => foundDevices.some((device) => device.id === current)
        ? current
        : foundDevices.find((device) => device.isDefault)?.id ?? foundDevices[0]?.id ?? "");
      if (captureMode === "process" && !foundApps.length) setNotice(t("No eligible application processes were found."));
      else if (captureMode === "system" && !foundDevices.length) setNotice(t("No active system output devices were found."));
    } catch (e) {
      setError(localizeSiftError(e instanceof Error ? e.message : String(e), t));
    } finally {
      setLoadingApps(false);
    }
  }, [captureMode, t]);

  const loadStatus = useCallback(async () => {
    if (!platformAPI?.siftStatus) return;
    try {
      const value = await platformAPI.siftStatus();
      setStatus(value);
      if (value.recoveryPath) setRecoveryPath(value.recoveryPath);
      if (value.error) setError(localizeSiftError(value.error, t));
      if ((value.sourceExited || value.error) && value.recording && !autoStopRef.current) {
        autoStopRef.current = true;
        setNotice(t("The source application exited. Finalizing the captured audio."));
        try {
          const stopped = await platformAPI.siftStop?.();
          if (stopped?.results?.length) setResults(stopped.results);
          setStatus({ ...value, recording: false });
        } catch (e) {
          setError(localizeSiftError(e instanceof Error ? e.message : String(e), t));
        }
      }
    } catch (e) {
      if (recording) setError(localizeSiftError(e instanceof Error ? e.message : String(e), t));
    }
  }, [recording, t]);

  useEffect(() => {
    void refreshApps();
    void loadStatus();
  }, [refreshApps, loadStatus]);

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => { void loadStatus(); }, 750);
    return () => window.clearInterval(timer);
  }, [recording, loadStatus]);

  const chooseFolder = async () => {
    try {
      const selected = await platformAPI?.showFolderDialog?.();
      if (selected) setFolder(selected);
    } catch (e) {
      setError(localizeSiftError(e instanceof Error ? e.message : String(e), t));
    }
  };

  const updateOption = <K extends keyof DetectionOptions>(key: K, value: DetectionOptions[K]) => {
    setOptions((previous) => ({ ...previous, [key]: value }));
  };

  const startCapture = async () => {
    if (captureMode === "process" && !selectedPid) { setError(t("Select an application first.")); return; }
    if (captureMode === "system" && !selectedDeviceId) { setError(t("Select an active system output device first.")); return; }
    if (!folder.trim()) { setError(t("Choose an output folder first.")); return; }
    if (!platformAPI?.siftStart) { setError(t("The Sift service is unavailable in this build.")); return; }
    setBusy(true); setError(""); setNotice(""); setResults([]); setRecoveryPath(null); autoStopRef.current = false;
    try {
      await platformAPI.siftStart({
        captureMode,
        ...(captureMode === "process" ? { pid: selectedPid! } : { deviceId: selectedDeviceId }),
        folder, format, bitrateKbps, options
      });
      setStatus({ recording: true, seconds: 0, capturedSeconds: 0, savedSeconds: 0, levelDb: -100, active: false, sourceExited: false });
      setNotice(t("Capture started. Stop to finalize silence trimming and exports."));
    } catch (e) {
      const failure = e as Error & { recoveryPath?: string };
      setError(localizeSiftError(failure.message || String(e), t));
      if (failure.recoveryPath) setRecoveryPath(failure.recoveryPath);
    } finally {
      setBusy(false);
    }
  };

  const stopCapture = async () => {
    if (!platformAPI?.siftStop || busy) return;
    setBusy(true); setError(""); setNotice(t("Finalizing recording and encoding output files..."));
    try {
      const value = await platformAPI.siftStop();
      setStatus({ recording: false, seconds: 0, capturedSeconds: 0, savedSeconds: 0, levelDb: -100, active: false, sourceExited: Boolean(value.sourceExited) });
      setResults(value.results || []);
      setNotice(value.results?.length ? t("Recording saved successfully.") : t("No audio passed the current silence detection settings."));
      autoStopRef.current = false;
    } catch (e) {
      const failure = e as Error & { recoveryPath?: string };
      setError(localizeSiftError(failure.message || String(e), t));
      if (failure.recoveryPath) setRecoveryPath(failure.recoveryPath);
      await loadStatus();
    } finally {
      setBusy(false);
    }
  };

  const recoverPcm = async () => {
    if (!platformAPI?.siftChooseRecoveryFile || !platformAPI?.siftRecover) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const rawPath = await platformAPI.siftChooseRecoveryFile();
      if (!rawPath) return;
      const result = await platformAPI.siftRecover({ rawPath, format, bitrateKbps });
      setResults((current) => [...current, { path: result.path, frames: 0, seconds: result.seconds, bytes: result.bytes }]);
      setNotice(t("Recovery export completed. The original PCM recovery source was preserved."));
      setRecoveryPath(rawPath);
    } catch (e) {
      setError(localizeSiftError(e instanceof Error ? e.message : String(e), t));
    } finally {
      setBusy(false);
    }
  };

  const openFile = async (filePath: string) => {
    try {
      const result = await platformAPI?.siftOpenFile?.(filePath);
      if (result && !result.success) setError(result.error ? localizeSiftError(result.error, t) : t("Could not open the audio file."));
    } catch (e) { setError(localizeSiftError(e instanceof Error ? e.message : String(e), t)); }
  };
  const showFile = async (filePath: string) => {
    try { await platformAPI?.siftShowInFolder?.(filePath); }
    catch (e) { setError(localizeSiftError(e instanceof Error ? e.message : String(e), t)); }
  };

  return (
    <div className="fixed inset-0 z-[120] bg-background/95 backdrop-blur-xl flex flex-col">
      <div className="h-14 shrink-0 flex items-center justify-between border-b border-border px-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-primary/15 text-primary flex items-center justify-center"><Mic className="w-5 h-5" /></div>
          <div className="min-w-0"><h1 className="font-semibold text-foreground">{t("Sift application capture")}</h1><p className="text-xs text-muted-foreground">{t("Windows process audio · silence detection · segmented export")}</p></div>
        </div>
        <Button size="sm" variant="outline" onClick={onClose} disabled={recording || busy}>{t("Close")}</Button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-6">
        <div className="max-w-5xl mx-auto grid grid-cols-1 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,.85fr)] gap-5">
          <section className="space-y-4 min-w-0">
            <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div><h2 className="font-semibold">{t("Capture source")}</h2><p className="text-xs text-muted-foreground mt-1">{captureMode === "process" ? t("Capture only the selected process and its child processes.") : t("Capture all audio rendered by the selected Windows output device. This is system loopback, not microphone input.")}</p></div>
                <Button size="sm" variant="outline" onClick={() => void refreshApps()} disabled={loadingApps || recording}><RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loadingApps ? "animate-spin" : ""}`} />{t("Refresh")}</Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-xs text-muted-foreground space-y-1.5">{t("Capture mode")}
                  <select value={captureMode} disabled={recording} onChange={(e) => { setCaptureMode(e.target.value as "process" | "system"); setError(""); setNotice(""); }} className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground">
                    <option value="process">{t("Application process")}</option>
                    <option value="system">{t("System output loopback")}</option>
                  </select>
                </label>
                {captureMode === "system" && <label className="text-xs text-muted-foreground space-y-1.5">{t("Output device")}
                  <select value={selectedDeviceId} disabled={recording} onChange={(e) => setSelectedDeviceId(e.target.value)} className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground">
                    {outputDevices.map((device) => <option key={device.id} value={device.id}>{device.name}{device.isDefault ? " · " + t("Default") : ""}</option>)}
                  </select>
                </label>}
              </div>
              {captureMode === "process" ? <div className="max-h-72 overflow-y-auto space-y-1 pr-1">
                {apps.map((app) => (
                  <button key={app.pid} disabled={recording} onClick={() => setSelectedPid(app.pid)}
                    className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left border transition-colors ${selectedPid === app.pid ? "border-primary/60 bg-primary/10" : "border-transparent hover:bg-muted/60"} ${recording ? "opacity-80" : ""}`}>
                    {app.iconDataUrl ? <img src={app.iconDataUrl} className="w-8 h-8 object-contain rounded-md" /> : <div className="w-8 h-8 bg-muted rounded-md flex items-center justify-center"><FileAudio className="w-4 h-4 text-muted-foreground" /></div>}
                    <div className="min-w-0 flex-1"><div className="text-sm font-medium truncate">{app.name}</div><div className="text-xs text-muted-foreground truncate">{app.context} · PID {app.pid}</div></div>
                    {app.activity && <span className="text-[10px] text-emerald-500 whitespace-nowrap">{t("Audio active")}</span>}
                    {selectedPid === app.pid && <span className="w-2 h-2 rounded-full bg-primary shrink-0" />}
                  </button>
                ))}
                {!apps.length && <div className="py-8 text-center text-sm text-muted-foreground">{loadingApps ? t("Scanning running applications...") : t("No application processes found. Select Refresh to retry.")}</div>}
              </div> : <div className="rounded-xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground">
                {outputDevices.length
                  ? t("System loopback records the mixed output from every application routed to this device.")
                  : t("No active render devices are available. Connect or enable a Windows output device, then refresh.")}
              </div>}
            </div>

            <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
              <div><h2 className="font-semibold">{t("Output")}</h2><p className="text-xs text-muted-foreground mt-1">{t("PCM24 · 48 kHz · stereo capture. Lossless formats preserve the captured PCM.")}</p></div>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input value={folder} readOnly placeholder={t("Choose an output folder")} className="font-mono text-xs" />
                <Button variant="outline" onClick={() => void chooseFolder()} disabled={recording}><FolderOpen className="w-4 h-4 mr-2" />{t("Browse")}</Button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs text-muted-foreground space-y-1.5">{t("Format")}
                  <select value={format} disabled={recording} onChange={(e) => setFormat(e.target.value as CaptureFormat)} className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground">
                    {(["FLAC", "WAV", "MP3", "OGG"] as CaptureFormat[]).map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                </label>
                <label className="text-xs text-muted-foreground space-y-1.5">{t("Bitrate")}
                  <select value={bitrateKbps} disabled={recording || !lossy} onChange={(e) => setBitrateKbps(Number(e.target.value))} className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground disabled:opacity-50">
                    {[96, 128, 160, 192, 256, 320].map((item) => <option key={item} value={item}>{item} kbps</option>)}
                  </select>
                </label>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
              <div><h2 className="font-semibold">{t("Silence detection and segmentation")}</h2><p className="text-xs text-muted-foreground mt-1">{t("RMS/hysteresis analysis with adjustable silence windows and edge padding.")}</p></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {([
                  ["skipSilence", "Remove silence between events"],
                  ["trimEdges", "Trim leading and trailing silence"],
                  ["removeBriefEdges", "Remove brief edge events"],
                  ["separateFiles", "Export each detected event as a separate file"],
                ] as const).map(([key, label]) => (
                  <label key={key} className="flex gap-2 items-start text-sm"><input type="checkbox" disabled={recording} checked={options[key]} onChange={(e) => updateOption(key, e.target.checked)} className="mt-1 accent-primary" /><span>{t(label)}</span></label>
                ))}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {([
                  ["thresholdDb", "Threshold (dBFS)", -80, -10, 1],
                  ["silenceMs", "Silence timeout (ms)", 200, 10000, 50],
                  ["preRollMs", "Pre-roll (ms)", 0, 1000, 10],
                  ["postRollMs", "Post-roll (ms)", 0, 2000, 10],
                  ["minimumMs", "Minimum event (ms)", 0, 1000, 10],
                ] as const).map(([key, label, min, max, step]) => (
                  <label key={key} className="text-xs text-muted-foreground space-y-1.5">{t(label)}
                    <Input type="number" min={min} max={max} step={step} disabled={recording} value={options[key]} onChange={(e) => updateOption(key, Number(e.target.value))} />
                  </label>
                ))}
              </div>
            </div>
          </section>

          <section className="space-y-4 min-w-0">
            <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
              <div className="flex items-center justify-between"><div><h2 className="font-semibold">{t("Capture session")}</h2><p className="text-xs text-muted-foreground mt-1">{captureMode === "system" ? (outputDevices.find((device) => device.id === selectedDeviceId)?.name || t("System output loopback")) : (selectedApp ? selectedApp.name : t("No application selected"))}</p></div><span className={`text-xs px-2.5 py-1 rounded-full ${recording ? "bg-emerald-500/15 text-emerald-500" : "bg-muted text-muted-foreground"}`}>{recording ? (status?.active ? t("Recording") : t("Waiting for sound")) : t("Stopped")}</span></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-muted/50 p-3"><div className="text-xs text-muted-foreground">{t("Session time")}</div><div className="text-2xl font-mono mt-1 tabular-nums">{formatClock(status?.seconds || 0)}</div></div>
                <div className="rounded-xl bg-muted/50 p-3"><div className="text-xs text-muted-foreground">{t("Estimated retained audio")}</div><div className="text-2xl font-mono mt-1 tabular-nums">{formatClock(status?.savedSeconds || 0)}</div></div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-xs text-muted-foreground"><span>{t("Input level")}</span><span>{recording ? `${(status?.levelDb ?? -100).toFixed(1)} dBFS` : "−∞ dBFS"}</span></div>
                <div className="h-3 rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary transition-[width] duration-150" style={{ width: `${recording ? level : 0}%` }} /></div>
                <div className="flex justify-between text-[11px] text-muted-foreground"><span>{t("Captured")}: {formatClock(status?.capturedSeconds || 0)}</span><span>{t("Saved")}: {formatClock(status?.savedSeconds || 0)}</span></div>
              </div>
              <div className="flex gap-2">
                {!recording ? <Button className="flex-1" onClick={() => void startCapture()} disabled={busy || platformAPI?.platform !== "win32"}><Mic className="w-4 h-4 mr-2" />{t("Start capture")}</Button>
                  : <Button className="flex-1" variant="destructive" onClick={() => void stopCapture()} disabled={busy}><Square className="w-4 h-4 mr-2" />{t("Stop and export")}</Button>}
                <Button variant="outline" onClick={() => void recoverPcm()} disabled={busy || recording}><RotateCcw className="w-4 h-4 mr-2" />{t("Recover PCM")}</Button>
              </div>
              {busy && <div className="text-xs text-muted-foreground animate-pulse">{t("Processing...")}</div>}
              {notice && <p className="text-xs text-emerald-500">{notice}</p>}
              {error && <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive flex gap-2"><AlertTriangle className="w-4 h-4 shrink-0" /><span>{error}</span></div>}
              {recoveryPath && <div className="rounded-lg bg-muted/50 p-3 space-y-2"><p className="text-xs text-muted-foreground">{t("Recoverable raw PCM file")}</p><p className="text-xs font-mono break-all">{recoveryPath}</p><Button size="sm" variant="outline" onClick={() => void showFile(recoveryPath)}>{t("Show in folder")}</Button></div>}
            </div>

            <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
              <div><h2 className="font-semibold">{t("Saved recordings")}</h2><p className="text-xs text-muted-foreground mt-1">{t("Finalized files are written without overwriting an existing destination.")}</p></div>
              {!results.length ? <p className="py-5 text-sm text-center text-muted-foreground">{t("No recordings in this session yet.")}</p> : results.map((result) => (
                <div key={result.path} className="rounded-xl bg-muted/40 p-3 space-y-2">
                  <div className="flex items-center gap-2 min-w-0"><FileAudio className="w-4 h-4 text-primary shrink-0" /><span className="text-sm font-medium truncate">{result.path.split(/[\\/]/).pop()}</span></div>
                  <div className="text-xs text-muted-foreground">{formatClock(result.seconds)} · {formatBytes(result.bytes)}</div>
                  <div className="flex gap-2"><Button size="sm" onClick={() => void openFile(result.path)}><ExternalLink className="w-3.5 h-3.5 mr-1.5" />{t("Open")}</Button><Button size="sm" variant="outline" onClick={() => void showFile(result.path)}>{t("Show in folder")}</Button></div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-border/70 p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground mb-1">{t("Capture format")}</p>
              {t("The process loopback source is requested as 48 kHz, 24-bit stereo PCM. Windows audio routing may resample or remix the selected process before capture.")}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
