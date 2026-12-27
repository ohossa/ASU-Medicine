import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { FormattedAnswer } from "./FormattedAnswer";

describe("FormattedAnswer inline italics & bold", () => {
  it("renders *italic*, **bold**, nested bold+italic, and ***bold italic*** without raw asterisks", () => {
    const sample = [
      "Agent: ***Treponema pallidum*** and ***Actinomyces***.",
      "Smear: **Gram-negative *intracellular* diplococci**; *(divides into **deep** + **superficial**)*.",
      "*(from external oblique aponeurosis)*, **widest (~4 mm)**, and *Trichomonas vaginalis*.",
    ].join("\n");

    const { container } = render(<FormattedAnswer text={sample} />);
    expect(container.textContent).not.toContain("*");

    const boldItalics = Array.from(container.querySelectorAll("strong > em")).map((el) => el.textContent);
    expect(boldItalics).toEqual(["Treponema pallidum", "Actinomyces", "intracellular"]);

    expect(container.querySelector("em strong")?.textContent).toBe("deep");
    expect(container.textContent).toContain("(from external oblique aponeurosis), widest (~4 mm),");
  });

  it("keeps non-italic OCR, math, and bullet asterisks literal", () => {
    const samples = [
      "unsafe Rh-positive (O*, A*, B*) donor type",
      "The 1st rib and the 10*, 11th, and 12* ribs",
      "Winter's Formula: P_CO2 = 1.5 * [HCO3-] + 8",
      "  * Lamina rara interna",
      "Lecture Quiz * Which feature characterizes Leydig cells?",
    ];

    for (const sample of samples) {
      const { container } = render(<FormattedAnswer text={sample} />);
      expect(container.querySelector("em")).toBeNull();
      expect(container.querySelector("strong")).toBeNull();
      expect(container.textContent).toContain("*");
    }
  });

  it("preserves original highlight and bold classes inside italic table cells", () => {
    const sample = [
      "| Feature | Value |",
      "| --- | --- |",
      "| Agent | *Trichomonas vaginalis* |",
      "| Key | **Gold standard** |",
    ].join("\n");

    const { container } = render(<FormattedAnswer text={sample} query="trichomonas" />);
    const mark = container.querySelector("em mark");
    expect(mark?.textContent).toBe("Trichomonas");
    expect(mark?.className).toContain("bg-amber-500/25");
    expect(mark?.className).toContain("text-amber-700");

    const strong = container.querySelector("strong");
    expect(strong?.textContent).toBe("Gold standard");
    expect(strong?.className).toContain("font-bold");
    expect(strong?.className).toContain("text-gray-900");
  });
});
