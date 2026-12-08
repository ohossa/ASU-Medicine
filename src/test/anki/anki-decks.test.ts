import { describe, it, expect } from "vitest";
import {
  resolveDirectDownloadUrl,
  getModuleDeckGroups,
  getTotalAvailableDecksCount,
  getAnkiCommunityUrl,
  getFullYearDeck,
  getSemesterDeck,
  getYearSemesterDecks,
  ANKI_WHATSAPP_GROUP_URL,
} from "../../app/data/ankiDecks";

describe("Anki Deck Catalog & Link Engine", () => {
  describe("community url", () => {
    it("returns official WhatsApp community group URL", () => {
      expect(ANKI_WHATSAPP_GROUP_URL).toContain("chat.whatsapp.com/Jc9rZktSszkIf2lfzCcL94");
      expect(getAnkiCommunityUrl()).toBe(ANKI_WHATSAPP_GROUP_URL);
    });
  });
  describe("resolveDirectDownloadUrl", () => {
    it("converts Google Drive share link into 1-tap direct export download URL", () => {
      const gdriveShareUrl =
        "https://drive.google.com/file/d/1XyZ9_aBcDeFgHiJkLmNoPqRsTuVwXyZ/view?usp=sharing";
      const directUrl = resolveDirectDownloadUrl(gdriveShareUrl);
      expect(directUrl).toBe(
        "https://drive.google.com/uc?export=download&id=1XyZ9_aBcDeFgHiJkLmNoPqRsTuVwXyZ",
      );
    });

    it("converts Google Drive open?id= link into 1-tap direct download URL", () => {
      const gdriveOpenUrl =
        "https://drive.google.com/open?id=1234567890abcdef_XYZ";
      const directUrl = resolveDirectDownloadUrl(gdriveOpenUrl);
      expect(directUrl).toBe(
        "https://drive.google.com/uc?export=download&id=1234567890abcdef_XYZ",
      );
    });

    it("converts GitHub blob link into raw usercontent CDN URL", () => {
      const githubBlobUrl =
        "https://github.com/omarhossa/ASU-Medical-Portal/blob/main/decks/MGL-3.apkg";
      const directUrl = resolveDirectDownloadUrl(githubBlobUrl);
      expect(directUrl).toBe(
        "https://raw.githubusercontent.com/omarhossa/ASU-Medical-Portal/main/decks/MGL-3.apkg",
      );
    });

    it("preserves GitHub release direct asset download URLs", () => {
      const githubReleaseUrl =
        "https://github.com/omarhossa/ASU-Medical-Portal/releases/download/v1.0.0/GIT_Part_1.apkg";
      const directUrl = resolveDirectDownloadUrl(githubReleaseUrl);
      expect(directUrl).toBe(githubReleaseUrl);
    });

    it("handles empty or whitespace strings gracefully", () => {
      expect(resolveDirectDownloadUrl("")).toBe("");
      expect(resolveDirectDownloadUrl("   ")).toBe("");
      expect(resolveDirectDownloadUrl(undefined)).toBe("");
    });
  });

  describe("getModuleDeckGroups", () => {
    it("returns correct modules for Year 3 Semester 1 including MGL-3 with available decks", () => {
      const groups = getModuleDeckGroups(3, 1);
      expect(groups.length).toBeGreaterThan(0);

      const mgl3Group = groups.find((g) => g.module.code === "MGL-3");
      expect(mgl3Group).toBeDefined();
      expect(mgl3Group?.decks.length).toBe(2);
      expect(mgl3Group?.decks[0].isAvailable).toBe(true);
      expect(mgl3Group?.decks[0].part).toBe(1);
      expect(mgl3Group?.decks[1].isAvailable).toBe(true);
      expect(mgl3Group?.decks[1].part).toBe(2);
    });

    it("provides pending deck placeholders for modules without uploaded decks", () => {
      const groups = getModuleDeckGroups(1, 1);
      expect(groups.length).toBeGreaterThan(0);
      const pendingModule = groups.find((g) => g.module.code === "IAE-1");
      expect(pendingModule).toBeDefined();
      expect(pendingModule?.decks[0].isAvailable).toBe(false);
    });
  });

  describe("getFullYearDeck", () => {
    it("returns Year 1 complete flashcards deck with permanent GitHub Release download link", () => {
      const deck1 = getFullYearDeck(1);
      expect(deck1).toBeDefined();
      expect(deck1?.isAvailable).toBe(true);
      expect(deck1?.provider).toBe("github");
      expect(deck1?.downloadUrl).toBe(
        "https://github.com/ohossa/ASU-Medicine/releases/download/v1.0.0-anki/Year.1.Anki.apkg",
      );
      expect(resolveDirectDownloadUrl(deck1?.downloadUrl)).toBe(
        "https://github.com/ohossa/ASU-Medicine/releases/download/v1.0.0-anki/Year.1.Anki.apkg",
      );
    });

    it("returns Year 2 complete flashcards deck with permanent GitHub Release download link", () => {
      const deck2 = getFullYearDeck(2);
      expect(deck2).toBeDefined();
      expect(deck2?.isAvailable).toBe(true);
      expect(deck2?.provider).toBe("github");
      expect(deck2?.downloadUrl).toBe(
        "https://github.com/ohossa/ASU-Medicine/releases/download/v1.0.0-anki/Year.2.apkg",
      );
      expect(resolveDirectDownloadUrl(deck2?.downloadUrl)).toBe(
        "https://github.com/ohossa/ASU-Medicine/releases/download/v1.0.0-anki/Year.2.apkg",
      );
    });

    it("returns undefined for years without full-year master bundle", () => {
      expect(getFullYearDeck(4)).toBeUndefined();
    });
  });

  describe("getSemesterDeck & getYearSemesterDecks", () => {
    it("returns Year 1 Semester 1 and Semester 2 GitHub Release decks", () => {
      const y1Sem1 = getSemesterDeck(1, 1);
      const y1Sem2 = getSemesterDeck(1, 2);
      expect(y1Sem1?.isAvailable).toBe(true);
      expect(y1Sem1?.downloadUrl).toBe(
        "https://github.com/ohossa/ASU-Medicine/releases/download/v1.0.0-anki/Y1.Semester.1.apkg",
      );
      expect(y1Sem2?.isAvailable).toBe(true);
      expect(y1Sem2?.downloadUrl).toBe(
        "https://github.com/ohossa/ASU-Medicine/releases/download/v1.0.0-anki/Y1.Semester.2.apkg",
      );
      expect(getYearSemesterDecks(1)).toHaveLength(2);
    });

    it("returns Year 2 Semester 1 and Semester 2 GitHub Release decks", () => {
      const y2Sem1 = getSemesterDeck(2, 1);
      const y2Sem2 = getSemesterDeck(2, 2);
      expect(y2Sem1?.isAvailable).toBe(true);
      expect(y2Sem1?.downloadUrl).toBe(
        "https://github.com/ohossa/ASU-Medicine/releases/download/v1.0.0-anki/Y2.Semester.1.apkg",
      );
      expect(y2Sem2?.isAvailable).toBe(true);
      expect(y2Sem2?.downloadUrl).toBe(
        "https://github.com/ohossa/ASU-Medicine/releases/download/v1.0.0-anki/Y2.Semester.2.apkg",
      );
      expect(getYearSemesterDecks(2)).toHaveLength(2);
    });

    it("returns empty list for years without consolidated semester decks", () => {
      expect(getYearSemesterDecks(4)).toEqual([]);
      expect(getSemesterDeck(4, 1)).toBeUndefined();
    });
  });

  describe("getTotalAvailableDecksCount", () => {
    it("reports at least 8 available decks (Year 1 & 2 full bundles + 4 semester decks + MGL-3 parts 1 & 2)", () => {
      const count = getTotalAvailableDecksCount();
      expect(count).toBeGreaterThanOrEqual(8);
    });
  });
});
