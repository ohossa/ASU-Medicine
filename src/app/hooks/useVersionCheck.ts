import { useEffect, useState, useCallback } from "react";
import localVersion from "../generated/version.json";

export interface AppVersionInfo {
  version: string;
  commit: string;
  buildTime: string;
  timestamp: number;
}

export const CURRENT_BUILD_VERSION: AppVersionInfo = localVersion;

export async function fetchRemoteVersion(): Promise<AppVersionInfo | null> {
  try {
    const res = await fetch(`/version.json?_t=${Date.now()}`, {
      cache: "no-store",
      headers: {
        Pragma: "no-cache",
        "Cache-Control": "no-cache",
      },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export function isNewerVersion(
  remote: AppVersionInfo,
  local: AppVersionInfo = CURRENT_BUILD_VERSION,
): boolean {
  if (!remote || !local) return false;
  // If commit hashes are different (and neither is dev)
  if (
    remote.commit &&
    local.commit &&
    remote.commit !== "dev" &&
    local.commit !== "dev"
  ) {
    return remote.commit !== local.commit;
  }
  // Fallback to build timestamp comparison
  if (remote.timestamp && local.timestamp) {
    return remote.timestamp > local.timestamp;
  }
  return false;
}

export function applyAppUpdate(): void {
  // 1. Dispatch save event for any uncommitted quiz/study progress
  window.dispatchEvent(new CustomEvent("asu:save-before-refresh"));

  // Keep the current worker's assets available to other open tabs.
  window.dispatchEvent(new CustomEvent("asu:apply-update"));

  // A distinct URL bypasses any cached document from an older service worker.
  const url = new URL(window.location.href);
  url.searchParams.set("asu_reload", String(Date.now()));
  window.location.replace(url);
}

const POLL_INTERVAL_MS = 3 * 60 * 1000;

export function useVersionCheck(_options?: { isQuizActive?: boolean }) {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [remoteVersion, setRemoteVersion] = useState<AppVersionInfo | null>(
    null,
  );

  const checkVersion = useCallback(async () => {
    const remote = await fetchRemoteVersion();
    if (remote && isNewerVersion(remote, CURRENT_BUILD_VERSION)) {
      setRemoteVersion(remote);
      // Surface the non-disruptive update notification pill so the user has control
      setUpdateAvailable(true);
    }
  }, []);

  useEffect(() => {
    // 1. Check version in background, deferred by 5s to avoid initial load contention
    const initialTimer = setTimeout(() => {
      void checkVersion();
    }, 5000);

    // 2. Periodic visible-tab check so open idle tabs catch deploys promptly
    const pollTimer = setInterval(() => {
      if (document.visibilityState === "visible") {
        void checkVersion();
      }
    }, POLL_INTERVAL_MS);

    // 3. Check version on window focus and iPad visibility change
    const onFocus = () => checkVersion();
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        checkVersion();
      }
    };

    // 4. Listen to service worker update notification
    const onSwUpdate = () => {
      setUpdateAvailable(true);
    };

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("asu:sw-update-available", onSwUpdate);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(pollTimer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("asu:sw-update-available", onSwUpdate);
    };
  }, [checkVersion]);

  return {
    updateAvailable,
    remoteVersion,
    checkVersion,
    applyUpdate: applyAppUpdate,
  };
}
