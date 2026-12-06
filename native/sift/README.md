# Sift capture engine integrated with Splayer

This directory contains the original Sift.Core process-loopback capture, silence-detection
and export engine, hosted by a small JSON-lines sidecar process that is controlled by the
Splayer Electron main process. The original standalone WPF window is not launched.

Pinned upstream source: `qq2657171760-jpg/Sift`
Pinned upstream commit: `ec7c773bd7debe19caa46fb99844bd71c11ab016`

## Included capabilities

- Windows process-tree WASAPI loopback capture for a selected application and its child processes.
- Optional system-output WASAPI loopback capture from a user-selected active render device (all applications mixed to that device).
- No microphone capture; process mode remains isolated to the selected process tree and never silently falls back to system-wide capture.
- Bounded capture queue, overflow/discontinuity detection and recoverable raw PCM spool.
- PCM24, 48 kHz, stereo capture with RMS/hysteresis silence detection.
- Adjustable threshold and silence grouping timeout.
- Independent leading/trailing edge trimming, short edge-event filtering, and configurable pre/post-roll.
- One combined file or one file per detected event.
- FLAC, WAV/RF64, MP3 and OGG export with selectable lossy bitrates.
- Live input level, session duration, retained-duration estimate and source-process-exit finalization.
- Recovery export from the raw `.sift-pcm` file and JSON metadata sidecar without deleting the recovery source.

The Sift v0.2 upstream project does not implement pause/resume capture or a searchable recording
history. The embedded workspace keeps the source feature set intact rather than presenting those
as existing capabilities.

## Windows build

The Splayer Windows package uses `scripts/build-sift.ps1` to stage the codec payload from the
pinned upstream archive and publish the sidecar self-contained for `win-x64`. Build requires
the .NET 10 SDK. Third-party codec licensing and provenance are retained in
`THIRD-PARTY-NOTICES.md` and the codec licence directory staged during the build.
