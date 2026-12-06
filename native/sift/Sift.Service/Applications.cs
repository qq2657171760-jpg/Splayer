using System.IO;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Media.Imaging;
using NAudio.CoreAudioApi;

namespace Sift.Service;

public sealed record ProcessInfo(int Pid, string Name, string Context, string? IconDataUrl, string Activity);
public sealed record OutputDeviceInfo(string Id, string Name, bool IsDefault);

public static class Applications
{
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct SHFILEINFO
    {
        public IntPtr Icon;
        public int Index;
        public uint Attributes;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string Display;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 80)] public string Type;
    }

    [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr SHGetFileInfo(string path, uint attributes, out SHFILEINFO info, uint size, uint flags);

    [DllImport("user32.dll")]
    private static extern bool DestroyIcon(IntPtr icon);

    public static List<OutputDeviceInfo> ListOutputDevices()
    {
        using var enumerator = new MMDeviceEnumerator();
        var defaultId = "";
        try
        {
            using var defaultDevice = enumerator.GetDefaultAudioEndpoint(DataFlow.Render, Role.Multimedia);
            defaultId = defaultDevice.ID;
        }
        catch { }
        var devices = enumerator.EnumerateAudioEndPoints(DataFlow.Render, DeviceState.Active);
        var result = new List<OutputDeviceInfo>();
        foreach (var device in devices)
        {
            using (device)
                result.Add(new OutputDeviceInfo(device.ID, device.FriendlyName, device.ID == defaultId));
        }
        return result.OrderByDescending(x => x.IsDefault).ThenBy(x => x.Name, StringComparer.CurrentCultureIgnoreCase).ToList();
    }

    public static List<ProcessInfo> List()
    {
        var activeAudio = new Dictionary<int, bool>();
        try
        {
            using var enumerator = new MMDeviceEnumerator();
            var devices = enumerator.EnumerateAudioEndPoints(DataFlow.Render, DeviceState.Active);
            foreach (var device in devices)
            {
                using (device)
                {
                    var sessions = device.AudioSessionManager.Sessions;
                    for (var i = 0; i < sessions.Count; i++)
                    {
                        using var session = sessions[i];
                        var pid = (int)session.GetProcessID;
                        if (pid > 0)
                            activeAudio[pid] = activeAudio.GetValueOrDefault(pid) || session.AudioMeterInformation.MasterPeakValue > 0.0001f;
                    }
                }
            }
        }
        catch
        {
            // Enumeration remains available if a device does not expose audio-session meters.
        }

        var result = new List<ProcessInfo>();
        foreach (var process in Process.GetProcesses())
        {
            using (process)
            {
                try
                {
                    if (process.Id == Environment.ProcessId ||
                        (process.MainWindowHandle == IntPtr.Zero && !activeAudio.ContainsKey(process.Id)))
                        continue;
                    var executable = process.MainModule?.FileName ?? string.Empty;
                    var description = executable.Length > 0
                        ? FileVersionInfo.GetVersionInfo(executable).FileDescription
                        : null;
                    var name = string.IsNullOrWhiteSpace(description) ? process.ProcessName : description;
                    var context = string.IsNullOrWhiteSpace(process.MainWindowTitle) ? process.ProcessName : process.MainWindowTitle;
                    result.Add(new ProcessInfo(
                        process.Id, name, context,
                        executable.Length > 0 ? GetIconDataUrl(executable) : null,
                        activeAudio.GetValueOrDefault(process.Id) ? "● Audio active" : string.Empty));
                }
                catch
                {
                    // Skip access-denied or short-lived processes individually.
                }
            }
        }

        return result.OrderByDescending(x => x.Activity.Length)
            .ThenBy(x => x.Name, StringComparer.CurrentCultureIgnoreCase)
            .ToList();
    }

    private static string? GetIconDataUrl(string executable)
    {
        if (SHGetFileInfo(executable, 0, out var info, (uint)Marshal.SizeOf<SHFILEINFO>(), 0x100 | 1) == IntPtr.Zero || info.Icon == IntPtr.Zero)
            return null;
        try
        {
            var bitmap = Imaging.CreateBitmapSourceFromHIcon(info.Icon, Int32Rect.Empty, BitmapSizeOptions.FromEmptyOptions());
            bitmap.Freeze();
            var encoder = new PngBitmapEncoder();
            encoder.Frames.Add(BitmapFrame.Create(bitmap));
            using var stream = new MemoryStream();
            encoder.Save(stream);
            return "data:image/png;base64," + Convert.ToBase64String(stream.ToArray());
        }
        catch { return null; }
        finally { DestroyIcon(info.Icon); }
    }
}