using Microsoft.Windows.Widgets;
using Microsoft.Windows.Widgets.Providers;
using System.Collections.Concurrent;
using System.Diagnostics;
using System.IO.Pipes;
using System.Text.Json;

namespace Splayer.WindowsWidget;

internal sealed class WidgetProvider : IWidgetProvider
{
    private static readonly ConcurrentDictionary<string, string> Widgets = new();
    private static readonly ManualResetEventSlim NoWidgets = new(false);
    private static readonly string StatePath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
        "AppData", "Roaming", "Splayer", "widgets", "state.json");
    private static readonly Timer RefreshTimer = new(_ => RefreshAll(), null, TimeSpan.FromSeconds(1), TimeSpan.FromSeconds(2));

    public WidgetProvider()
    {
        try
        {
            foreach (var info in WidgetManager.GetDefault().GetWidgetInfos())
                Widgets[info.WidgetContext.Id] = info.WidgetContext.DefinitionId;
        }
        catch (Exception ex)
        {
            Trace.TraceError($"Unable to restore widget registrations: {ex}");
        }
        if (!Widgets.IsEmpty)
            RefreshAll();
    }

    public void CreateWidget(WidgetContext widgetContext)
    {
        Widgets[widgetContext.Id] = widgetContext.DefinitionId;
        NoWidgets.Reset();
        Update(widgetContext.Id);
    }

    public void DeleteWidget(string widgetId, string customState)
    {
        Widgets.TryRemove(widgetId, out _);
        if (Widgets.IsEmpty)
            NoWidgets.Set();
    }

    public void OnActionInvoked(WidgetActionInvokedArgs args)
    {
        var verb = args.Verb;
        if (verb is "previous" or "toggle" or "next" or "open")
            _ = SendActionAsync(verb);
    }

    public void OnWidgetContextChanged(WidgetContextChangedArgs args)
    {
        Widgets[args.WidgetContext.Id] = args.WidgetContext.DefinitionId;
        Update(args.WidgetContext.Id);
    }

    public void Activate(WidgetContext widgetContext)
    {
        Widgets[widgetContext.Id] = widgetContext.DefinitionId;
        Update(widgetContext.Id);
    }

    public void Deactivate(string widgetId) { }

    public static void RunUntilNoWidgets()
    {
        NoWidgets.Wait();
        Thread.Sleep(1500);
    }

    private static void RefreshAll()
    {
        foreach (var id in Widgets.Keys)
            Update(id);
    }

    private static void Update(string widgetId)
    {
        try
        {
            var state = ReadState();
            var isChinese = state.Language == "cn";
            var template = """
            {
              "$schema": "http://adaptivecards.io/schemas/adaptive-card.json",
              "type": "AdaptiveCard",
              "version": "1.5",
              "body": [
                { "type": "TextBlock", "text": "Splayer", "weight": "Bolder", "size": "Small", "isSubtle": true },
                { "type": "TextBlock", "text": "${title}", "weight": "Bolder", "size": "Medium", "maxLines": 2, "wrap": true },
                { "type": "TextBlock", "text": "${artist}", "size": "Small", "isSubtle": true, "maxLines": 1, "wrap": true },
                { "type": "TextBlock", "text": "${lyrics}", "size": "Medium", "maxLines": 2, "wrap": true },
                { "type": "TextBlock", "text": "${status}", "size": "Small", "isSubtle": true },
                { "type": "TextBlock", "text": "${progressText}", "size": "Small", "isSubtle": true }
              ],
              "actions": [
                { "type": "Action.Execute", "title": "${previousLabel}", "verb": "previous", "$when": "${$host.isUserContextAuthenticated}" },
                { "type": "Action.Execute", "title": "${playLabel}", "verb": "toggle", "$when": "${$host.isUserContextAuthenticated}" },
                { "type": "Action.Execute", "title": "${nextLabel}", "verb": "next", "$when": "${$host.isUserContextAuthenticated}" },
                { "type": "Action.OpenUrl", "title": "${openLabel}", "url": "splayer://open" }
              ]
            }
            """;
            var data = JsonSerializer.Serialize(new
            {
                title = state.Title ?? (isChinese ? "暂无播放" : "Nothing playing"),
                artist = string.IsNullOrWhiteSpace(state.Artist) ? (isChinese ? "未知艺术家" : "Splayer") : state.Artist,
                lyrics = string.IsNullOrWhiteSpace(state.LyricLine) ? (isChinese ? "暂无歌词" : "No lyrics available") : state.LyricLine,
                status = state.IsPlaying
                    ? (isChinese ? "正在播放" : "Playing")
                    : (isChinese ? "已暂停" : "Paused"),
                previousLabel = isChinese ? "上一首" : "Previous",
                playLabel = state.IsPlaying ? (isChinese ? "暂停" : "Pause") : (isChinese ? "播放" : "Play"),
                nextLabel = isChinese ? "下一首" : "Next",
                openLabel = isChinese ? "打开 Splayer" : "Open Splayer",
                progressText = FormatProgress(state)
            });
            var request = new WidgetUpdateRequestOptions(widgetId)
            {
                Template = template,
                Data = data,
                CustomState = ""
            };
            WidgetManager.GetDefault().UpdateWidget(request);
        }
        catch (Exception ex)
        {
            Trace.TraceError($"Widget update failed for {widgetId}: {ex}");
        }
    }

    private static string FormatProgress(PlayerState state)
    {
        var position = Math.Max(0, state.Position);
        if (state.IsPlaying && state.SentAt > 0)
            position += Math.Max(0, DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() - state.SentAt) / 1000d;
        if (state.Duration > 0)
            position = Math.Min(position, state.Duration);
        return $"{FormatTime(position)} / {FormatTime(state.Duration)}";
    }

    private static string FormatTime(double seconds)
    {
        var total = (int)Math.Max(0, seconds);
        return $"{total / 60}:{total % 60:00}";
    }

    private static PlayerState ReadState()
    {
        try
        {
            if (File.Exists(StatePath))
                return JsonSerializer.Deserialize<PlayerState>(
                    File.ReadAllText(StatePath),
                    new JsonSerializerOptions { PropertyNameCaseInsensitive = true }) ?? new PlayerState();
        }
        catch (Exception ex)
        {
            Trace.TraceError($"Unable to read player state: {ex.Message}");
        }
        return new PlayerState();
    }

    private static async Task SendActionAsync(string action)
    {
        try
        {
            if (await TrySendActionAsync(action, 150))
                return;

            var state = ReadState();
            if (!string.IsNullOrWhiteSpace(state.AppExecutable) && File.Exists(state.AppExecutable))
                Process.Start(new ProcessStartInfo(state.AppExecutable) { UseShellExecute = true });

            for (var attempt = 0; attempt < 20; attempt++)
            {
                if (await TrySendActionAsync(action, 500))
                    return;
                await Task.Delay(300);
            }
        }
        catch (Exception ex)
        {
            Trace.TraceError($"Unable to forward widget action: {ex}");
        }
    }

    private static async Task<bool> TrySendActionAsync(string action, int timeoutMs)
    {
        try
        {
            using var pipe = new NamedPipeClientStream(".", "SplayerWidgetControl", PipeDirection.Out);
            await pipe.ConnectAsync(timeoutMs);
            await using var writer = new StreamWriter(pipe);
            await writer.WriteLineAsync(JsonSerializer.Serialize(new { action }));
            await writer.FlushAsync();
            return true;
        }
        catch (TimeoutException) { return false; }
        catch (IOException) { return false; }
    }

    private sealed class PlayerState
    {
        public string? Title { get; set; }
        public string? Artist { get; set; }
        public string? LyricLine { get; set; }
        public bool IsPlaying { get; set; }
        public double Position { get; set; }
        public double Duration { get; set; }
        public long SentAt { get; set; }
        public string? Language { get; set; }
        public string? AppExecutable { get; set; }
    }
}
