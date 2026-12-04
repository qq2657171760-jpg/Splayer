import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type AppLanguage = "cn" | "en";

const STORAGE_KEY = "splayer-language";
const originalText = new WeakMap<Node, { source: string; translated: string }>();
const originalAttributes = new WeakMap<Element, Map<string, { source: string; translated: string }>>();

const messages: Record<string, { cn: string; en: string }> = {
  "Mini player": { cn: "迷你播放器", en: "Mini player" },
  "Sift": { cn: "Sift 进程录音", en: "Sift" },
  "Play or pause": { cn: "播放或暂停", en: "Play or pause" },
  "Next track": { cn: "下一首", en: "Next track" },
  "Previous track": { cn: "上一首", en: "Previous track" },
  "Waiting for lyrics": { cn: "等待歌词", en: "Waiting for lyrics" },
  "Unknown artist": { cn: "未知艺术家", en: "Unknown artist" },
  "Spotify download in progress — click to view": { cn: "Spotify 正在下载，点击查看进度", en: "Spotify download in progress — click to view" },
  "Drop your music here": { cn: "将音乐文件拖放到此处", en: "Drop your music here" },
  "Local listening room": { cn: "本地音乐空间", en: "Local listening room" },
  "Open Sift application capture": { cn: "打开 Sift 应用音频采集", en: "Open Sift application capture" },
  "Maximize": { cn: "最大化", en: "Maximize" },
  "Minimize": { cn: "最小化", en: "Minimize" },
  "Seek": { cn: "调整播放进度", en: "Seek" },
  "Pause": { cn: "暂停", en: "Pause" },
  "Play": { cn: "播放", en: "Play" },
  "Next": { cn: "下一首", en: "Next" },
  "Previous": { cn: "上一首", en: "Previous" },
  "Nothing playing": { cn: "当前没有播放内容", en: "Nothing playing" },
  "Return to full player": { cn: "返回完整播放器", en: "Return to full player" },
  "Return to full player (P)": { cn: "返回完整播放器（P）", en: "Return to full player (P)" },
  "Switch to mini player (P)": { cn: "切换到迷你播放器（P）", en: "Switch to mini player (P)" },
  "Full Player": { cn: "完整播放器", en: "Full Player" },
  "Mini Player": { cn: "迷你播放器", en: "Mini Player" },
  "Sift capture": { cn: "Sift 录音", en: "Sift capture" },
  "Settings": { cn: "设置", en: "Settings" },
  "Interface language": { cn: "界面语言", en: "Interface language" },
  "Choose the language used throughout Splayer.": { cn: "选择 Splayer 全局界面显示的语言。", en: "Choose the language used throughout Splayer." },
  "Simplified Chinese": { cn: "简体中文", en: "Simplified Chinese" },
  "English": { cn: "英语", en: "English" },
  "Folders": { cn: "文件夹", en: "Folders" },
  "Downloads": { cn: "下载", en: "Downloads" },
  "Behavior": { cn: "行为", en: "Behavior" },
  "Buttons": { cn: "按键", en: "Buttons" },
  "Backup": { cn: "备份", en: "Backup" },
  "Audio": { cn: "音频", en: "Audio" },
  "Take the tour": { cn: "查看使用引导", en: "Take the tour" },
  "Hide mini player": { cn: "隐藏迷你播放器", en: "Hide mini player" },
  "Show mini player": { cn: "显示迷你播放器", en: "Show mini player" },
  "Music Library Folder": { cn: "音乐库文件夹", en: "Music Library Folder" },
  "The folder where your local music files live.": { cn: "存放本地音乐文件的文件夹。", en: "The folder where your local music files live." },
  "Downloads Folder": { cn: "下载文件夹", en: "Downloads Folder" },
  "Where downloaded YouTube audio files are saved to disk.": { cn: "YouTube 下载的音频文件保存位置。", en: "Where downloaded YouTube audio files are saved to disk." },
  "Videos Folder": { cn: "视频文件夹", en: "Videos Folder" },
  "Where downloaded YouTube video files (MP4) are saved to disk.": { cn: "YouTube 下载的视频文件（MP4）保存位置。", en: "Where downloaded YouTube video files (MP4) are saved to disk." },
  "Backup Folder": { cn: "备份文件夹", en: "Backup Folder" },
  "Where automatic and manual backups are saved.": { cn: "自动和手动备份文件的保存位置。", en: "Where automatic and manual backups are saved." },
  "Reset to defaults (~/Music/Splayer/)": { cn: "恢复默认路径（~/Music/Splayer/）", en: "Reset to defaults (~/Music/Splayer/)" },
  "No folder selected": { cn: "未选择文件夹", en: "No folder selected" },
  "Choose a folder": { cn: "选择文件夹", en: "Choose a folder" },
  "Folder picker is only available in the desktop app": { cn: "文件夹选择器仅在桌面版中可用", en: "Folder picker is only available in the desktop app" },
  "Change": { cn: "更改", en: "Change" },
  "Saved": { cn: "已保存", en: "Saved" },
  "When you click the ✕ button": { cn: "点击 ✕ 关闭按钮时", en: "When you click the ✕ button" },
  "Choose what happens when you close the app window.": { cn: "选择关闭应用窗口时的操作。", en: "Choose what happens when you close the app window." },
  "Minimize to system tray": { cn: "最小化到系统托盘", en: "Minimize to system tray" },
  "The app keeps running in the background and music keeps playing. Click the tray icon to reopen.": { cn: "应用将在后台继续运行并保持播放。点击托盘图标可重新打开。", en: "The app keeps running in the background and music keeps playing. Click the tray icon to reopen." },
  "Close fully": { cn: "完全退出", en: "Close fully" },
  "The app shuts down completely and music stops.": { cn: "完全退出应用并停止播放。", en: "The app shuts down completely and music stops." },
  "This setting only applies in the desktop app.": { cn: "此设置仅适用于桌面版。", en: "This setting only applies in the desktop app." },
  "Export Backup": { cn: "导出备份", en: "Export Backup" },
  "Save all your playlists, settings, themes, and preferences as a single JSON file you can restore later.": { cn: "将播放列表、设置、主题和偏好保存为一个 JSON 文件，以便日后恢复。", en: "Save all your playlists, settings, themes, and preferences as a single JSON file you can restore later." },
  "Exporting…": { cn: "正在导出…", en: "Exporting…" },
  "📤 Export Backup": { cn: "📤 导出备份", en: "📤 Export Backup" },
  "Import Backup": { cn: "导入备份", en: "Import Backup" },
  "Restore from a previously exported Splayer backup file. Your current data will be replaced.": { cn: "从之前导出的 Splayer 备份文件恢复。当前数据将被替换。", en: "Restore from a previously exported Splayer backup file. Your current data will be replaced." },
  "Importing…": { cn: "正在导入…", en: "Importing…" },
  "📥 Import Backup": { cn: "📥 导入备份", en: "📥 Import Backup" },
  "Auto Backup": { cn: "自动备份", en: "Auto Backup" },
  "Automatically save backups to your Downloads folder on a schedule.": { cn: "按计划自动将备份保存到下载文件夹。", en: "Automatically save backups to your Downloads folder on a schedule." },
  "Frequency:": { cn: "备份频率：", en: "Frequency:" },
  "Every 3 days": { cn: "每 3 天", en: "Every 3 days" },
  "Every 7 days": { cn: "每 7 天", en: "Every 7 days" },
  "Every 14 days": { cn: "每 14 天", en: "Every 14 days" },
  "Last backup:": { cn: "上次备份：", en: "Last backup:" },
  "Never": { cn: "从未备份", en: "Never" },
  "⚠️ Set your Downloads folder in the Folders tab for auto backup to work.": { cn: "⚠️ 请先在“文件夹”选项卡设置下载目录，自动备份才能正常工作。", en: "⚠️ Set your Downloads folder in the Folders tab for auto backup to work." },
  "Saving…": { cn: "正在保存…", en: "Saving…" },
  "Back up now": { cn: "立即备份", en: "Back up now" },
  "Start on boot": { cn: "开机启动", en: "Start on boot" },
  "Automatically launch Splayer when you log in.": { cn: "登录系统时自动启动 Splayer。", en: "Automatically launch Splayer when you log in." },
  "Start on boot only works in the desktop app.": { cn: "开机启动仅在桌面版中可用。", en: "Start on boot only works in the desktop app." },
  "OS Media Integration": { cn: "系统媒体集成", en: "OS Media Integration" },
  "Show current track in GNOME / KDE media widget (MPRIS). Responds to media keys from the OS.": { cn: "在 GNOME / KDE 媒体控件中显示当前曲目（MPRIS），并响应系统媒体按键。", en: "Show current track in GNOME / KDE media widget (MPRIS). Responds to media keys from the OS." },
  "Show current track in the Windows media popup (SMTC). Responds to volume-key media controls.": { cn: "在 Windows 媒体弹窗中显示当前曲目（SMTC），并响应系统媒体控制按键。", en: "Show current track in the Windows media popup (SMTC). Responds to volume-key media controls." },
  "Shows track info and responds to OS media keys (MPRIS on Linux, SMTC on Windows).": { cn: "显示曲目信息并响应系统媒体按键（Linux 使用 MPRIS，Windows 使用 SMTC）。", en: "Shows track info and responds to OS media keys (MPRIS on Linux, SMTC on Windows)." },
  "OS media integration only works in the desktop app.": { cn: "系统媒体集成仅在桌面版中可用。", en: "OS media integration only works in the desktop app." },
  "Reset to defaults": { cn: "恢复默认设置", en: "Reset to defaults" },
  "Join our Discord": { cn: "加入 Discord 社区", en: "Join our Discord" },
  "下载记录": { cn: "下载记录", en: "Download history" },
  "应用行为": { cn: "应用行为", en: "App behavior" },
  "系统媒体": { cn: "系统媒体", en: "System media" },
  "使用引导": { cn: "使用引导", en: "Getting started" },
  "播放控制": { cn: "播放控制", en: "Playback controls" },
  "备份与恢复": { cn: "备份与恢复", en: "Backup & restore" },
  "自动音频输出": { cn: "自动音频输出", en: "Automatic audio output" },
  "输出设备能力探测": { cn: "输出设备能力探测", en: "Output device capability check" },
  "读取活动输出端点的共享格式和可用独占 PCM 格式": { cn: "读取当前活动输出设备的共享格式及支持的独占 PCM 格式", en: "Read the active output endpoint's shared format and available exclusive PCM formats" },
  "检测设备": { cn: "检测设备", en: "Detect devices" },
  "探测中…": { cn: "正在探测…", en: "Probing…" },
  "WASAPI 仅支持 Windows 桌面版。": { cn: "WASAPI 仅支持 Windows 桌面版。", en: "WASAPI is only available in the Windows desktop app." },
  "没有检测到 WASAPI 输出设备": { cn: "未检测到 WASAPI 输出设备", en: "No WASAPI output devices were detected" },
  "Windows 没有返回活动的音频输出端点。": { cn: "Windows 未返回活动的音频输出端点。", en: "Windows did not return an active audio output endpoint." },
  "系统共享格式：": { cn: "系统共享格式：", en: "System shared format:" },
  "独占模式探测通过的 PCM 格式": { cn: "独占模式支持的 PCM 格式", en: "PCM formats that passed exclusive-mode probing" },
  "未探测到通用 16 / 24 / 32 位 PCM 格式；播放时将自动回退共享模式。": { cn: "未检测到常见的 16 / 24 / 32 位 PCM 格式；播放时将自动回退到共享模式。", en: "No common 16 / 24 / 32-bit PCM formats were detected; playback will fall back to shared mode." },
  "Sift application capture": { cn: "Sift 应用录音", en: "Sift application capture" },
  "Windows process audio · silence detection · segmented export": { cn: "Windows 进程音频 · 静音检测 · 分段导出", en: "Windows process audio · silence detection · segmented export" },
  "Applications": { cn: "应用程序", en: "Applications" },
  "Capture only the selected process and its child processes. No microphone or system-audio fallback.": { cn: "仅捕获所选进程及其子进程，不录制麦克风，也不会回退为系统总音频。", en: "Capture only the selected process and its child processes. No microphone or system-audio fallback." },
  "Refresh": { cn: "刷新", en: "Refresh" },
  "Audio active": { cn: "正在输出音频", en: "Audio active" },
  "Scanning running applications...": { cn: "正在扫描运行中的应用程序……", en: "Scanning running applications..." },
  "No application processes were found. Select Refresh to retry.": { cn: "未找到可用的应用进程。点击刷新重试。", en: "No application processes were found. Select Refresh to retry." },
  "No application processes found. Select Refresh to retry.": { cn: "未找到可用的应用进程。点击刷新重试。", en: "No application processes found. Select Refresh to retry." },
  "No eligible application processes were found.": { cn: "没有找到可录制的应用进程。", en: "No eligible application processes were found." },
  "Output": { cn: "输出", en: "Output" },
  "PCM24 · 48 kHz · stereo capture. Lossless formats preserve the captured PCM.": { cn: "PCM24 · 48 kHz · 立体声采集。无损格式会保留捕获到的 PCM 数据。", en: "PCM24 · 48 kHz · stereo capture. Lossless formats preserve the captured PCM." },
  "Choose an output folder": { cn: "选择输出文件夹", en: "Choose an output folder" },
  "Browse": { cn: "浏览", en: "Browse" },
  "Format": { cn: "格式", en: "Format" },
  "Bitrate": { cn: "码率", en: "Bitrate" },
  "Silence detection and segmentation": { cn: "静音检测与分段", en: "Silence detection and segmentation" },
  "RMS/hysteresis analysis with adjustable silence windows and edge padding.": { cn: "使用 RMS/滞回检测，可调整静音窗口和片段边缘留白。", en: "RMS/hysteresis analysis with adjustable silence windows and edge padding." },
  "Remove silence between events": { cn: "移除事件之间的静音", en: "Remove silence between events" },
  "Trim leading and trailing silence": { cn: "裁切片段开头和结尾的静音", en: "Trim leading and trailing silence" },
  "Remove brief edge events": { cn: "删除过短的边缘事件", en: "Remove brief edge events" },
  "Export each detected event as a separate file": { cn: "每个检测到的事件分别导出为独立文件", en: "Export each detected event as a separate file" },
  "Threshold (dBFS)": { cn: "检测阈值（dBFS）", en: "Threshold (dBFS)" },
  "Silence timeout (ms)": { cn: "静音分组间隔（毫秒）", en: "Silence timeout (ms)" },
  "Pre-roll (ms)": { cn: "前置留白（毫秒）", en: "Pre-roll (ms)" },
  "Post-roll (ms)": { cn: "后置留白（毫秒）", en: "Post-roll (ms)" },
  "Minimum event (ms)": { cn: "最短事件长度（毫秒）", en: "Minimum event (ms)" },
  "Capture session": { cn: "录音会话", en: "Capture session" },
  "No application selected": { cn: "未选择应用程序", en: "No application selected" },
  "Recording": { cn: "录音中", en: "Recording" },
  "Waiting for sound": { cn: "等待声音", en: "Waiting for sound" },
  "Stopped": { cn: "已停止", en: "Stopped" },
  "Session time": { cn: "会话时长", en: "Session time" },
  "Estimated retained audio": { cn: "预计保留音频", en: "Estimated retained audio" },
  "Input level": { cn: "输入电平", en: "Input level" },
  "Captured": { cn: "已捕获", en: "Captured" },
  "Start capture": { cn: "开始录音", en: "Start capture" },
  "Stop and export": { cn: "停止并导出", en: "Stop and export" },
  "Recover PCM": { cn: "恢复临时 PCM", en: "Recover PCM" },
  "Processing...": { cn: "处理中……", en: "Processing..." },
  "Finalizing recording and encoding output files...": { cn: "正在结束录音并编码输出文件……", en: "Finalizing recording and encoding output files..." },
  "Capture started. Stop to finalize silence trimming and exports.": { cn: "已开始录音。停止后将完成静音裁切并导出文件。", en: "Capture started. Stop to finalize silence trimming and exports." },
  "Recording saved successfully.": { cn: "录音已成功保存。", en: "Recording saved successfully." },
  "No audio passed the current silence detection settings.": { cn: "没有音频片段通过当前静音检测条件。", en: "No audio passed the current silence detection settings." },
  "The source application exited. Finalizing the captured audio.": { cn: "源应用程序已退出，正在完成当前录音。", en: "The source application exited. Finalizing the captured audio." },
  "Recovery export completed. The original PCM recovery source was preserved.": { cn: "恢复导出完成，原始 PCM 恢复文件已保留。", en: "Recovery export completed. The original PCM recovery source was preserved." },
  "Recoverable raw PCM file": { cn: "可恢复的原始 PCM 文件", en: "Recoverable raw PCM file" },
  "Saved recordings": { cn: "已保存的录音", en: "Saved recordings" },
  "Finalized files are written without overwriting an existing destination.": { cn: "完成后的文件不会覆盖已有文件。", en: "Finalized files are written without overwriting an existing destination." },
  "No recordings in this session yet.": { cn: "本次会话尚无录音文件。", en: "No recordings in this session yet." },
  "Capture format": { cn: "采集格式", en: "Capture format" },
  "The process loopback source is requested as 48 kHz, 24-bit stereo PCM. Windows audio routing may resample or remix the selected process before capture.": { cn: "进程回环采集请求使用 48 kHz、24 位、立体声 PCM。Windows 音频路由可能会在采集前对所选进程进行重采样或混音。", en: "The process loopback source is requested as 48 kHz, 24-bit stereo PCM. Windows audio routing may resample or remix the selected process before capture." },
  "Select a valid application process.": { cn: "请选择有效的应用程序进程。", en: "Select a valid application process." },
  "Choose an output folder first.": { cn: "请先选择输出文件夹。", en: "Choose an output folder first." },
  "The Sift service is unavailable in this build.": { cn: "当前版本未包含 Sift 服务。", en: "The Sift service is unavailable in this build." },
  "Sift capture is available in the Windows desktop app only.": { cn: "Sift 应用录音仅支持 Windows 桌面版。", en: "Sift capture is available in the Windows desktop app only." },
  "Could not open the audio file.": { cn: "无法打开音频文件。", en: "Could not open the audio file." },
  "Close": { cn: "关闭", en: "Close" },
  "Open": { cn: "打开", en: "Open" },
  "Show in folder": { cn: "在文件夹中显示", en: "Show in folder" },
  "Select an application first.": { cn: "请先选择应用程序。", en: "Select an application first." },
  "Audio capture": { cn: "应用录音", en: "Audio capture" },
  "Add music": { cn: "添加音乐", en: "Add music" },
  "Add files...": { cn: "添加文件…", en: "Add files..." },
  "Add folder...": { cn: "添加文件夹…", en: "Add folder..." },
  "From YouTube...": { cn: "从 YouTube 添加…", en: "From YouTube..." },
  "From Spotify": { cn: "从 Spotify 添加", en: "From Spotify" },
  "Library": { cn: "音乐库", en: "Library" },
  "Playlists": { cn: "播放列表", en: "Playlists" },
  "Queue": { cn: "播放队列", en: "Queue" },
  "Pods": { cn: "播客", en: "Pods" },
  "Books": { cn: "有声书", en: "Books" },
  "Appearance": { cn: "外观", en: "Appearance" },
  "Shortcuts": { cn: "快捷键", en: "Shortcuts" },
  "Back to library": { cn: "返回音乐库", en: "Back to library" },
  "Download from YouTube": { cn: "从 YouTube 下载", en: "Download from YouTube" },
  "Hide sidebar": { cn: "隐藏侧边栏", en: "Hide sidebar" },
  "Show sidebar": { cn: "显示侧边栏", en: "Show sidebar" },
  "downloading…": { cn: "正在下载…", en: "downloading…" },
  "Choose an absolute output folder.": { cn: "请选择有效的绝对路径输出文件夹。", en: "Choose an absolute output folder." },
  "Unsupported Sift output format.": { cn: "Sift 不支持此输出格式。", en: "Unsupported Sift output format." },
  "Sift service is not installed. Build the Windows desktop package with the .NET 10 SDK.": { cn: "当前安装包未包含 Sift 服务，请使用 .NET 10 SDK 重新构建 Windows 桌面安装包。", en: "Sift service is not installed. Build the Windows desktop package with the .NET 10 SDK." },
  "Invalid audio file path.": { cn: "音频文件路径无效。", en: "Invalid audio file path." },
  "Invalid path.": { cn: "路径无效。", en: "Invalid path." },
  "Select a valid .sift-pcm recovery file.": { cn: "请选择有效的 .sift-pcm 恢复文件。", en: "Select a valid .sift-pcm recovery file." },
  "Sift service exited unexpectedly": { cn: "Sift 服务意外退出", en: "Sift service exited unexpectedly" },
  "Sift request timed out": { cn: "Sift 请求超时", en: "Sift request timed out" },
  "Exit code": { cn: "退出代码", en: "Exit code" },
  "Recovery PCM files were preserved": { cn: "恢复用 PCM 文件已保留", en: "Recovery PCM files were preserved" },
  "Recovery PCM": { cn: "恢复 PCM 文件", en: "Recovery PCM" },
  "Refresh Library": { cn: "刷新音乐库", en: "Refresh Library" },
  "Find Duplicates": { cn: "查找重复曲目", en: "Find Duplicates" },
  "Bulk Tag Editor": { cn: "批量标签编辑器", en: "Bulk Tag Editor" },
  "Add": { cn: "添加", en: "Add" },
  "Cancel": { cn: "取消", en: "Cancel" },
  "No matches": { cn: "没有匹配项", en: "No matches" },
  "Play Next": { cn: "下一首播放", en: "Play Next" },
  "Play After Queue": { cn: "在队列后播放", en: "Play After Queue" },
  "Change cover": { cn: "更换封面", en: "Change cover" },
  "Edit details": { cn: "编辑详情", en: "Edit details" },
  "Remove from library": { cn: "从音乐库移除", en: "Remove from library" },
  "Delete file from disk": { cn: "从磁盘删除文件", en: "Delete file from disk" },
  "Show in Folder": { cn: "在文件夹中显示", en: "Show in Folder" },
  "Add to playlist": { cn: "添加到播放列表", en: "Add to playlist" },
  "New playlist…": { cn: "新建播放列表…", en: "New playlist…" },
  "plays": { cn: "次播放", en: "plays" },
  "Back to Dashboard": { cn: "返回主页", en: "Back to Dashboard" },
  "Album": { cn: "专辑", en: "Album" },
  "Play All": { cn: "全部播放", en: "Play All" },
  "Artist": { cn: "艺术家", en: "Artist" },
  "Add some music to see your dashboard": { cn: "添加一些音乐以显示主页内容", en: "Add some music to see your dashboard" },
  "Device probing failed": { cn: "设备探测失败", en: "Device probing failed" },
  "Automatic audio output": { cn: "自动音频输出", en: "Automatic audio output" },
  "Automatically detect formats on import: local WAV files on Windows prefer WASAPI exclusive output; other formats such as MP3 and FLAC use shared system playback. Fall back to shared playback if the device is unsupported or exclusive mode cannot be opened.": { cn: "导入时自动识别格式：Windows 本地 WAV 优先使用 WASAPI 独占输出；MP3、FLAC 等其他格式使用系统共享播放。设备不支持或独占打开失败时自动回退共享播放。", en: "Automatically detect formats on import: local WAV files on Windows prefer WASAPI exclusive output; other formats such as MP3 and FLAC use shared system playback. Fall back to shared playback if the device is unsupported or exclusive mode cannot be opened." },
  "WAV exclusive output passes through the source sample rate, channel count, and bit depth without resampling or bit-depth conversion, and bypasses app volume, equalizer, reverb, playback speed, and crossfade. Adjust volume using your DAC, headphones, or Windows device hardware controls.": { cn: "WAV 独占输出按源文件采样率、声道数和位深直通，不重采样、不改位深，也不经过应用音量、均衡器、混响、变速或交叉淡化。请使用 DAC / 耳机 / Windows 设备硬件音量调节。", en: "WAV exclusive output passes through the source sample rate, channel count, and bit depth without resampling or bit-depth conversion, and bypasses app volume, equalizer, reverb, playback speed, and crossfade. Adjust volume using your DAC, headphones, or Windows device hardware controls." },
  "Output device capability check": { cn: "输出设备能力探测", en: "Output device capability check" },
  "Read the active output endpoint's shared format and available exclusive PCM formats": { cn: "读取活动输出端点的共享格式和可用独占 PCM 格式", en: "Read the active output endpoint's shared format and available exclusive PCM formats" },
  "Probing…": { cn: "探测中…", en: "Probing…" },
  "Detect devices": { cn: "检测设备", en: "Detect devices" },
  "WASAPI is only available in the Windows desktop app.": { cn: "WASAPI 仅支持 Windows 桌面版。", en: "WASAPI is only available in the Windows desktop app." },
  "No WASAPI output devices were detected": { cn: "没有检测到 WASAPI 输出设备", en: "No WASAPI output devices were detected" },
  "Windows did not return an active audio output endpoint.": { cn: "Windows 没有返回活动的音频输出端点。", en: "Windows did not return an active audio output endpoint." },
  "System shared format:": { cn: "系统共享格式：", en: "System shared format:" },
  "PCM formats that passed exclusive-mode probing": { cn: "独占模式探测通过的 PCM 格式", en: "PCM formats that passed exclusive-mode probing" },
  "No common 16 / 24 / 32-bit PCM formats were detected; playback will automatically fall back to shared mode.": { cn: "未探测到通用 16 / 24 / 32 位 PCM 格式；播放时将自动回退共享模式。", en: "No common 16 / 24 / 32-bit PCM formats were detected; playback will automatically fall back to shared mode." },
  "Download history": { cn: "下载记录", en: "Download history" },
  "App behavior": { cn: "应用行为", en: "App behavior" },
  "System media": { cn: "系统媒体", en: "System media" },
  "Getting started": { cn: "使用引导", en: "Getting started" },
  "Playback controls": { cn: "播放控制", en: "Playback controls" },
  "Backup & restore": { cn: "备份与恢复", en: "Backup & restore" },
};

export function getInitialLanguage(): AppLanguage {
  try {
    return localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "cn";
  } catch {
    return "cn";
  }
}

export function translate(language: AppLanguage, message: string): string {
  return messages[message]?.[language] ?? message;
}

interface I18nContextValue {
  language: AppLanguage;
  setLanguage: (language: AppLanguage) => void;
  t: (message: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>(getInitialLanguage);

  const setLanguage = useCallback((next: AppLanguage) => {
    setLanguageState(next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch {}
    document.documentElement.lang = next === "cn" ? "zh-CN" : "en";
    window.dispatchEvent(new CustomEvent("splayer-language-change", { detail: next }));
  }, []);

  useEffect(() => {
    document.documentElement.lang = language === "cn" ? "zh-CN" : "en";
    const localizeNode = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const current = node.textContent ?? "";
        const previous = originalText.get(node);
        const source = previous && current === previous.translated ? previous.source : current;
        const trimmed = source.trim();
        const translated = language === "cn" ? messages[trimmed]?.cn : undefined;
        if (translated && translated !== trimmed) {
          const leading = source.match(/^\\s*/)?.[0] ?? "";
          const trailing = source.match(/\\s*$/)?.[0] ?? "";
          const next = leading + translated + trailing;
          originalText.set(node, { source, translated: next });
          if (current !== next) node.textContent = next;
        } else if (previous && current === previous.translated && language === "en") {
          originalText.set(node, { source, translated: source });
          if (current !== source) node.textContent = source;
        }
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const element = node as Element;
      let saved = originalAttributes.get(element);
      if (!saved) {
        saved = new Map();
        originalAttributes.set(element, saved);
      }
      for (const attribute of ["title", "placeholder", "aria-label"]) {
        const current = element.getAttribute(attribute);
        if (current === null) continue;
        const previous = saved.get(attribute);
        const source = previous && current === previous.translated ? previous.source : current;
        const translated = language === "cn" ? messages[source]?.cn : undefined;
        if (translated && translated !== source) {
          saved.set(attribute, { source, translated });
          if (current !== translated) element.setAttribute(attribute, translated);
        } else if (previous && current === previous.translated && language === "en") {
          saved.set(attribute, { source, translated: source });
          if (current !== source) element.setAttribute(attribute, source);
        }
      }
      for (const child of Array.from(node.childNodes)) localizeNode(child);
    };
    localizeNode(document.body);
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === "characterData") localizeNode(record.target);
        else record.addedNodes.forEach(localizeNode);
        if (record.type === "attributes") localizeNode(record.target);
      }
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["title", "placeholder", "aria-label"] });
    const handleChange = (event: Event) => {
      const next = (event as CustomEvent<AppLanguage>).detail;
      if (next === "cn" || next === "en") setLanguageState(next);
    };
    window.addEventListener("splayer-language-change", handleChange);
    return () => {
      observer.disconnect();
      window.removeEventListener("splayer-language-change", handleChange);
      "设备探测失败": { cn: "设备探测失败", en: "Device detection failed" },
  "导入时自动识别格式：Windows 本地 WAV 优先使用 WASAPI 独占输出；MP3、FLAC 等其他格式使用系统共享播放。设备不支持或独占打开失败时自动回退共享播放。": { cn: "导入时自动识别格式：Windows 本地 WAV 优先使用 WASAPI 独占输出；MP3、FLAC 等其他格式使用系统共享播放。设备不支持或独占打开失败时自动回退共享播放。", en: "Formats are detected on import. Local WAV files on Windows prefer WASAPI exclusive output; MP3, FLAC and other formats use shared system playback. If exclusive mode is unsupported or fails to open, playback falls back to shared mode." },
  "WAV 独占输出按源文件采样率、声道数和位深直通，不重采样、不改位深，也不经过应用音量、均衡器、混响、变速或交叉淡化。请使用 DAC / 耳机 / Windows 设备硬件音量调节。": { cn: "WAV 独占输出按源文件采样率、声道数和位深直通，不重采样、不改位深，也不经过应用音量、均衡器、混响、变速或交叉淡化。请使用 DAC / 耳机 / Windows 设备硬件音量调节。", en: "WAV exclusive output passes through the source sample rate, channel count and bit depth without resampling or conversion. It bypasses app volume, EQ, reverb, speed and crossfade. Use the hardware volume control on your DAC, headphones or Windows device." },
  "设置": { cn: "设置", en: "Settings" },
  "文件夹": { cn: "文件夹", en: "Folders" },
  "下载": { cn: "下载", en: "Downloads" },
  "行为": { cn: "行为", en: "Behavior" },
  "按键": { cn: "按键", en: "Buttons" },
  "备份": { cn: "备份", en: "Backup" },
  "音频": { cn: "音频", en: "Audio" },
  "WASAPI 仅适用于 Windows 桌面版": { cn: "WASAPI 仅适用于 Windows 桌面版", en: "WASAPI is only available in the Windows desktop app" },
  "WASAPI 原生组件尚未构建；请使用本仓库的 Windows 安装包构建脚本": { cn: "WASAPI 原生组件尚未构建；请使用本仓库的 Windows 安装包构建脚本", en: "The WASAPI native component has not been built. Use this repository's Windows installer build script." },
  "音频设备探测超时": { cn: "音频设备探测超时", en: "Audio device detection timed out" },
  "WASAPI 探测没有返回结果": { cn: "WASAPI 探测没有返回结果", en: "The WASAPI probe returned no result" },
  "无法解析 WASAPI 探测结果": { cn: "无法解析 WASAPI 探测结果", en: "Could not parse the WASAPI probe result" },
  "WASAPI 仅适用于 Windows": { cn: "WASAPI 仅适用于 Windows", en: "WASAPI is only available on Windows" },
  "WASAPI 只接受本地 WAV 文件路径": { cn: "WASAPI 只接受本地 WAV 文件路径", en: "WASAPI only accepts local WAV file paths" },
  "音频文件不存在": { cn: "音频文件不存在", en: "The audio file does not exist" },
  "无法访问 WAV 文件": { cn: "无法访问 WAV 文件", en: "Could not access the WAV file" },
  "WASAPI 原生组件未安装": { cn: "WASAPI 原生组件未安装", en: "The WASAPI native component is not installed" },
  "WASAPI exclusive output unavailable": { cn: "WASAPI 独占输出不可用", en: "WASAPI exclusive output is unavailable" },
  "Switched to shared playback automatically": { cn: "已自动切换到共享播放模式", en: "Automatically switched to shared playback" },
  "WASAPI is only available in the Windows desktop app": { cn: "WASAPI 仅适用于 Windows 桌面版", en: "WASAPI is only available in the Windows desktop app" },
  "The WASAPI native component has not been built. Use this repository's Windows installer build script.": { cn: "WASAPI 原生组件尚未构建；请使用本仓库的 Windows 安装包构建脚本", en: "The WASAPI native component has not been built. Use this repository's Windows installer build script." },
  "Audio device detection timed out": { cn: "音频设备探测超时", en: "Audio device detection timed out" },
  "The WASAPI probe returned no result": { cn: "WASAPI 探测没有返回结果", en: "The WASAPI probe returned no result" },
  "Could not parse the WASAPI probe result": { cn: "无法解析 WASAPI 探测结果", en: "Could not parse the WASAPI probe result" },
  "WASAPI is only available on Windows": { cn: "WASAPI 仅适用于 Windows", en: "WASAPI is only available on Windows" },
  "WASAPI only accepts local WAV file paths": { cn: "WASAPI 只接受本地 WAV 文件路径", en: "WASAPI only accepts local WAV file paths" },
  "The audio file does not exist": { cn: "音频文件不存在", en: "The audio file does not exist" },
  "Could not access the WAV file": { cn: "无法访问 WAV 文件", en: "Could not access the WAV file" },
  "The WASAPI native component is not installed": { cn: "WASAPI 原生组件未安装", en: "The WASAPI native component is not installed" },
};
  }, [language]);

  const value = useMemo<I18nContextValue>(() => ({
    language,
    setLanguage,
    t: (message) => translate(language, message),
  }), [language, setLanguage]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used inside I18nProvider");
  return context;
}
