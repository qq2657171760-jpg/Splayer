# Splayer Windows Widgets

This is a real Windows 11 Widgets Board provider, not an Electron always-on-top window.

## Requirements

- Windows 11 22H2 (build 22621) or later.
- Windows App SDK 2.5.1 runtime components are packaged self-contained.
- .NET 10 SDK and Windows 10/11 SDK for building.
- Developer mode enabled for sideloading a locally signed MSIX package.

## Build

From `artifacts/music-player` in PowerShell:

```powershell
.windows-widgetuild-widgets.ps1
```

The script publishes the out-of-process COM provider, stages the package manifest and icon, creates `resources/widgets/SplayerWidgets.msix`, signs it with a local development certificate, and exports `SplayerWidgets.cer`.

The development certificate is not a production publisher certificate. For public distribution, sign the MSIX with a publisher certificate whose subject matches the package manifest Publisher value, or distribute the provider through Microsoft Store.

## Install and pin

Run the following from an elevated or current-user PowerShell session where sideloading is allowed:

```powershell
.windows-widgetinstall-widget.ps1
```

Then press **Win+W**, open the widget picker, find **Splayer**, and add it. Windows does not allow Splayer to silently pin itself or force-open the Widgets Board.

## Current widget scope

The first provider version displays the current title, artist and play state, with Previous, Play/Pause, Next and Open Splayer actions. Full lyric scrolling and arbitrary seek dragging remain in the Splayer app because Windows widgets use Adaptive Cards and a restricted action model.

The provider reads `%APPDATA%\Splayer\widgets\state.json` and sends controls to the running player through the local `SplayerWidgetControl` named pipe. If the player is not running, it attempts to launch the executable recorded in the state file.

## Validation

CI can compile and package the provider, but actual picker registration, pinning, resizing, host authentication behavior, action invocation and unpin lifecycle must be verified on a Windows 11 desktop with Widgets Board enabled.
