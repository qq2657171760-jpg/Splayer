/**
 * Desktop platform bridge.
 * Splayer is distributed as a native Electron desktop application.
 */

export type PlatformName = "electron" | "web";

export const currentPlatform: PlatformName =
  typeof window !== "undefined" && window.electronAPI ? "electron" : "web";

/** Shared API alias retained for existing UI modules. */
export const platformAPI: Window["electronAPI"] =
  typeof window !== "undefined" ? window.electronAPI : undefined;

/** Desktop file paths are already usable by the Electron renderer. */
export function convertFileUri(uri: string): string {
  return uri;
}
