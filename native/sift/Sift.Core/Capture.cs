using System.Threading.Channels;
using NAudio.Wave;
using NAudio.CoreAudioApi;

namespace Sift.Core;

public sealed class Capture : IAsyncDisposable
{
    readonly Channel<byte[]> queue = Channel.CreateBounded<byte[]>(new BoundedChannelOptions(256)
    {
        SingleReader = true, SingleWriter = true, FullMode = BoundedChannelFullMode.Wait
    });
    readonly TaskCompletionSource stopped = new(TaskCreationOptions.RunContinuationsAsynchronously);
    WasapiRecorder? recorder;
    MMDevice? loopbackDevice;
    volatile Exception? failure;

    public WaveFormat Format => recorder!.WaveFormat;
    public ChannelReader<byte[]> Packets => queue.Reader;
    public Exception? Failure => failure;

    public static async Task<Capture> Open(uint? pid, string? deviceId = null)
    {
        if (!OperatingSystem.IsWindowsVersionAtLeast(10, 0, 22000))
            throw new PlatformNotSupportedException("Sift requires Windows 11 (build 22000) or later.");
        if (pid is 0) throw new ArgumentOutOfRangeException(nameof(pid));

        var capture = new Capture();
        try
        {
            var builder = new WasapiRecorderBuilder()
                .WithFormat(new WaveFormat(48000, 24, 2))
                .WithBufferLength(40)
                .WithMmcssThreadPriority();

            if (pid.HasValue)
            {
                if (!string.IsNullOrWhiteSpace(deviceId))
                    throw new ArgumentException("A render device cannot be selected for process-specific capture.");
                builder.WithProcessLoopback(pid.Value);
            }
            else
            {
                using var enumerator = new MMDeviceEnumerator();
                capture.loopbackDevice = string.IsNullOrWhiteSpace(deviceId)
                    ? enumerator.GetDefaultAudioEndpoint(DataFlow.Render, Role.Multimedia)
                    : enumerator.GetDevice(deviceId);
                if (capture.loopbackDevice.State != DeviceState.Active)
                    throw new InvalidOperationException("The selected system output device is not active.");
                builder.WithDevice(capture.loopbackDevice).WithLoopbackCapture();
            }

            capture.recorder = await builder.BuildAsync();
            if (capture.Format.SampleRate != 48000 || capture.Format.Channels != 2 ||
                capture.Format.BitsPerSample != 24 || capture.Format.Encoding != WaveFormatEncoding.Pcm)
                throw new NotSupportedException("Windows did not provide PCM24 stereo 48 kHz capture.");

            capture.recorder.DataAvailable += (data, flags, position, qpc) =>
            {
                if (capture.failure != null) return;
                if ((flags & AudioClientBufferFlags.DataDiscontinuity) != 0 && position != 0)
                    capture.failure = new IOException("Windows reported an audio discontinuity. Partial capture was preserved.");
                else if (!capture.queue.Writer.TryWrite(data.ToArray()))
                    capture.failure = new IOException("The capture buffer is full because storage cannot keep up. Partial capture was preserved.");
                if (capture.failure != null) capture.queue.Writer.TryComplete();
            };
            capture.recorder.RecordingStopped += (_, e) =>
            {
                capture.failure ??= e.Exception;
                capture.queue.Writer.TryComplete();
                capture.stopped.TrySetResult();
            };
            return capture;
        }
        catch
        {
            await capture.DisposeAsync();
            throw;
        }
    }

    public void Start() => recorder!.StartRecording();

    public async Task Stop()
    {
        recorder!.StopRecording();
        await stopped.Task.WaitAsync(TimeSpan.FromSeconds(10));
    }

    public async ValueTask DisposeAsync()
    {
        if (recorder != null)
        {
            await recorder.DisposeAsync();
            recorder = null;
        }
        loopbackDevice?.Dispose();
        loopbackDevice = null;
        queue.Writer.TryComplete();
    }
}
