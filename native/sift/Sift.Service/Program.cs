using System.IO;
using System.Text;
using System.Text.Json;
using Sift.Core;

namespace Sift.Service;

internal static class Program
{
    private static Session? _session;
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    private static async Task Main()
    {
        Console.InputEncoding = new UTF8Encoding(false);
        Console.OutputEncoding = new UTF8Encoding(false);

        string? line;
        while ((line = Console.ReadLine()) is not null)
        {
            var requestId = 0;
            try
            {
                using var document = JsonDocument.Parse(line);
                var root = document.RootElement;
                if (root.TryGetProperty("id", out var idValue) && idValue.TryGetInt32(out var id))
                    requestId = id;

                var command = RequiredString(root, "command");
                var data = await Dispatch(command, root);
                Write(new { id = requestId, ok = true, data });
                if (command == "shutdown")
                    break;
            }
            catch (ServiceException ex)
            {
                Write(new { id = requestId, ok = false, error = ex.Message, recoveryPath = ex.RecoveryPath });
            }
            catch (Exception ex)
            {
                Write(new { id = requestId, ok = false, error = ex.Message, recoveryPath = _session?.RecoveryPath });
            }
        }

        await Shutdown();
    }

    private static async Task<object?> Dispatch(string command, JsonElement root)
    {
        switch (command)
        {
            case "list":
                return new
                {
                    apps = await Task.Run(Applications.List),
                    outputDevices = await Task.Run(Applications.ListOutputDevices)
                };

            case "start":
            {
                if (_session is not null)
                    throw new InvalidOperationException("A Sift capture session is already active.");

                var captureMode = OptionalString(root, "captureMode", "process");
                if (captureMode is not ("process" or "system"))
                    throw new ArgumentException("Invalid Sift capture mode.");
                int? pid = captureMode == "process" ? RequiredInt(root, "pid") : null;
                var deviceId = OptionalString(root, "deviceId", "");
                var folder = Path.GetFullPath(RequiredString(root, "folder"));
                Directory.CreateDirectory(folder);

                var format = OptionalString(root, "format", "FLAC").ToUpperInvariant();
                var bitrate = OptionalInt(root, "bitrateKbps", 192);
                var options = ReadOptions(root);
                options.Validate();

                _session = await Session.Start(pid, deviceId, options, folder, format, bitrate);
                return Status();
            }

            case "status":
                return Status();

            case "stop":
            {
                var current = _session;
                if (current is null)
                    return new { recording = false, results = Array.Empty<object>() };

                _session = null;
                try
                {
                    var results = await current.Stop();
                    return new
                    {
                        recording = false,
                        results = results.Select(result => new
                        {
                            path = result.Path,
                            frames = result.Frames,
                            seconds = result.Frames / 48000.0,
                            bytes = new FileInfo(result.Path).Length
                        }).ToArray(),
                        sourceExited = current.SourceExited
                    };
                }
                catch (Exception ex)
                {
                    throw new ServiceException(ex.Message, current.RecoveryPath);
                }
                finally
                {
                    await current.DisposeAsync();
                }
            }

            case "recover":
                return await Recover(root);

            case "shutdown":
                await Shutdown();
                return new { stopped = true };

            default:
                throw new InvalidOperationException("Unknown Sift service command.");
        }
    }

    private static object Status()
    {
        var current = _session;
        if (current is null)
        {
            return new
            {
                recording = false,
                seconds = 0.0,
                capturedSeconds = 0.0,
                savedSeconds = 0.0,
                levelDb = -100.0,
                active = false,
                sourceExited = false,
                error = (string?)null,
                recoveryPath = (string?)null
            };
        }

        return new
        {
            recording = true,
            seconds = current.Seconds,
            capturedSeconds = current.CapturedSeconds,
            savedSeconds = current.SavedSeconds,
            levelDb = current.LevelDb,
            active = current.Active,
            sourceExited = current.SourceExited,
            error = current.Error?.Message,
            recoveryPath = current.RecoveryPath
        };
    }

    private static Options ReadOptions(JsonElement root)
    {
        if (!root.TryGetProperty("options", out var options) || options.ValueKind != JsonValueKind.Object)
            return new Options();

        return new Options
        {
            SkipSilence = OptionalBool(options, "skipSilence", true),
            TrimEdges = OptionalBool(options, "trimEdges", true),
            RemoveBriefEdges = OptionalBool(options, "removeBriefEdges", false),
            SeparateFiles = OptionalBool(options, "separateFiles", false),
            ThresholdDb = OptionalDouble(options, "thresholdDb", -45),
            SilenceMs = OptionalInt(options, "silenceMs", 1500),
            PreRollMs = OptionalInt(options, "preRollMs", 200),
            PostRollMs = OptionalInt(options, "postRollMs", 200),
            MinimumMs = OptionalInt(options, "minimumMs", 80)
        };
    }

    private static async Task<object> Recover(JsonElement root)
    {
        var raw = Path.GetFullPath(RequiredString(root, "rawPath"));
        if (!raw.EndsWith(".sift-pcm", StringComparison.OrdinalIgnoreCase) || !File.Exists(raw))
            throw new FileNotFoundException("Select a Sift .sift-pcm recovery file.");

        var metadataPath = raw + ".json";
        if (!File.Exists(metadataPath))
            throw new InvalidDataException("The recovery metadata sidecar is missing; the source PCM was not modified.");

        using (var metadata = JsonDocument.Parse(await File.ReadAllTextAsync(metadataPath)))
        {
            var value = metadata.RootElement;
            if (ReadInt(value, "SampleRate") != 48000 ||
                ReadInt(value, "Bits") != 24 ||
                ReadInt(value, "Channels") != 2)
            {
                throw new InvalidDataException("The recovery file is not the supported PCM24 / 48 kHz / stereo format.");
            }
        }

        var info = new FileInfo(raw);
        if (info.Length == 0 || info.Length % 6 != 0)
            throw new InvalidDataException("The recovery PCM file is empty or ends with an incomplete audio frame.");

        var frames = info.Length / 6;
        var format = OptionalString(root, "format", "WAV").ToUpperInvariant();
        var bitrate = OptionalInt(root, "bitrateKbps", 192);
        AudioOutput.Validate(format, bitrate);
        if (format == "MP3")
            AudioOutput.CheckMp3Support(bitrate);

        var output = OptionalString(root, "outputPath", "");
        if (string.IsNullOrWhiteSpace(output))
        {
            var folder = Path.GetDirectoryName(raw) ?? Environment.CurrentDirectory;
            output = Path.Combine(folder,
                Path.GetFileNameWithoutExtension(raw) + "_recovered." + format.ToLowerInvariant());
        }
        output = Path.GetFullPath(output);
        if (File.Exists(output))
            throw new IOException("The recovery destination already exists; choose a new file name.");

        var ranges = new[] { new AudioRange(0, frames) };
        if (format is "MP3" or "OGG")
        {
            var partial = output + ".partial";
            try
            {
                AudioOutput.Encode(raw, partial, ranges, format, bitrate);
                File.Move(partial, output);
            }
            finally
            {
                try { if (File.Exists(partial)) File.Delete(partial); } catch { }
            }
        }
        else if (format == "WAV")
        {
            Export.WriteWave(raw, output, ranges);
        }
        else
        {
            var work = output + ".work.wav";
            var partial = output + ".partial";
            try
            {
                Export.WriteWave(raw, work, ranges);
                await Export.EncodeFlac(work, partial);
                File.Move(partial, output);
            }
            finally
            {
                try { if (File.Exists(work)) File.Delete(work); } catch { }
                try { if (File.Exists(partial)) File.Delete(partial); } catch { }
            }
        }

        return new
        {
            path = output,
            frames,
            seconds = frames / 48000.0,
            bytes = new FileInfo(output).Length,
            recoverySourcePreserved = true
        };
    }

    private static int ReadInt(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) && value.TryGetInt32(out var number) ? number : 0;

    private static string RequiredString(JsonElement root, string property)
    {
        var value = OptionalString(root, property, "");
        if (string.IsNullOrWhiteSpace(value))
            throw new ArgumentException("Missing " + property + ".");
        return value;
    }

    private static string OptionalString(JsonElement root, string property, string fallback) =>
        root.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString() ?? fallback
            : fallback;

    private static int RequiredInt(JsonElement root, string property)
    {
        if (!root.TryGetProperty(property, out var value) ||
            !value.TryGetInt32(out var number) || number <= 0)
        {
            throw new ArgumentException("Invalid " + property + ".");
        }
        return number;
    }

    private static int OptionalInt(JsonElement root, string property, int fallback) =>
        root.TryGetProperty(property, out var value) && value.TryGetInt32(out var number)
            ? number : fallback;

    private static double OptionalDouble(JsonElement root, string property, double fallback) =>
        root.TryGetProperty(property, out var value) && value.TryGetDouble(out var number)
            ? number : fallback;

    private static bool OptionalBool(JsonElement root, string property, bool fallback) =>
        root.TryGetProperty(property, out var value) &&
        (value.ValueKind is JsonValueKind.True or JsonValueKind.False)
            ? value.GetBoolean() : fallback;

    private static void Write(object value)
    {
        Console.WriteLine(JsonSerializer.Serialize(value, JsonOptions));
        Console.Out.Flush();
    }

    private static async Task Shutdown()
    {
        var current = _session;
        _session = null;
        if (current is null)
            return;

        try
        {
            await current.Stop();
        }
        catch
        {
            // The raw PCM and JSON metadata remain available for recovery.
        }
        finally
        {
            await current.DisposeAsync();
        }
    }

    private sealed class ServiceException(string message, string recoveryPath) : Exception(message)
    {
        public string RecoveryPath { get; } = recoveryPath;
    }
}
