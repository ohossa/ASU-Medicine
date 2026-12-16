import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  isNewerVersion,
  fetchRemoteVersion,
  applyAppUpdate,
} from "../../app/hooks/useVersionCheck";
import type { AppVersionInfo } from "../../app/hooks/useVersionCheck";

describe("Version Invalidation & Auto-Update Engine", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("isNewerVersion comparison logic", () => {
    it("detects a newer version by git commit hash mismatch", () => {
      const local: AppVersionInfo = {
        version: "0.0.1",
        commit: "a1b2c3d",
        buildTime: "2026-10-29T00:00:00Z",
        timestamp: 1000,
      };
      const remote: AppVersionInfo = {
        version: "0.0.1",
        commit: "e4f5g6h",
        buildTime: "2026-10-29T01:00:00Z",
        timestamp: 2000,
      };

      expect(isNewerVersion(remote, local)).toBe(true);
    });

    it("returns false when commit hashes are identical", () => {
      const local: AppVersionInfo = {
        version: "0.0.1",
        commit: "a1b2c3d",
        buildTime: "2026-10-29T00:00:00Z",
        timestamp: 1000,
      };
      const remote: AppVersionInfo = {
        version: "0.0.1",
        commit: "a1b2c3d",
        buildTime: "2026-10-29T00:00:00Z",
        timestamp: 1000,
      };

      expect(isNewerVersion(remote, local)).toBe(false);
    });

    it("falls back to build timestamp when commits are 'dev'", () => {
      const local: AppVersionInfo = {
        version: "0.0.1",
        commit: "dev",
        buildTime: "2026-10-29T00:00:00Z",
        timestamp: 1000,
      };
      const newerRemote: AppVersionInfo = {
        version: "0.0.1",
        commit: "dev",
        buildTime: "2026-10-29T02:00:00Z",
        timestamp: 2000,
      };
      const olderRemote: AppVersionInfo = {
        version: "0.0.1",
        commit: "dev",
        buildTime: "2026-10-28T00:00:00Z",
        timestamp: 500,
      };

      expect(isNewerVersion(newerRemote, local)).toBe(true);
      expect(isNewerVersion(olderRemote, local)).toBe(false);
    });
  });

  describe("fetchRemoteVersion HTTP poller", () => {
    it("successfully retrieves and parses remote version.json", async () => {
      const mockVersion: AppVersionInfo = {
        version: "0.0.1",
        commit: "fresh99",
        buildTime: "2026-10-29T05:00:00Z",
        timestamp: 5000,
      };

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => mockVersion,
        }),
      );

      const result = await fetchRemoteVersion();
      expect(result).toEqual(mockVersion);
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining("/version.json?_t="),
        expect.objectContaining({ cache: "no-store" }),
      );
    });

    it("returns null gracefully on HTTP error status", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 404,
        }),
      );

      const result = await fetchRemoteVersion();
      expect(result).toBeNull();
    });

    it("returns null gracefully on network failure", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockRejectedValue(new Error("Network offline")),
      );

      const result = await fetchRemoteVersion();
      expect(result).toBeNull();
    });
  });

  describe("applyAppUpdate execution", () => {
    it("saves progress before refreshing the exact study URL and leaves shared assets intact", () => {
      const replace = vi.fn();
      const deleted = vi.fn();
      vi.stubGlobal("caches", { delete: deleted });
      const originalReplace = window.location.replace;
      const originalUrl = window.location.href;
      Object.defineProperty(window.location, "replace", { value: replace, configurable: true });
      history.replaceState(null, "", "/year-3/mug-3/mcq?question=MUG3-CH101-ANAT-0029#practice");
      const save = vi.fn();
      const apply = vi.fn();
      window.addEventListener("asu:save-before-refresh", save);
      window.addEventListener("asu:apply-update", apply);
      try {
        applyAppUpdate();

        expect(save).toHaveBeenCalledOnce();
        expect(apply).toHaveBeenCalledOnce();
        expect(replace).toHaveBeenCalledOnce();
        expect(save.mock.invocationCallOrder[0]).toBeLessThan(replace.mock.invocationCallOrder[0]);
        const target = replace.mock.calls[0][0] as URL;
        expect(target.pathname).toBe("/year-3/mug-3/mcq");
        expect(target.searchParams.get("question")).toBe("MUG3-CH101-ANAT-0029");
        expect(target.searchParams.get("asu_reload")).toMatch(/^\d+$/);
        expect(target.hash).toBe("#practice");
        expect(deleted).not.toHaveBeenCalled();
      } finally {
        window.removeEventListener("asu:save-before-refresh", save);
        window.removeEventListener("asu:apply-update", apply);
        Object.defineProperty(window.location, "replace", { value: originalReplace, configurable: true });
        history.replaceState(null, "", originalUrl);
      }
    });
  });
});
