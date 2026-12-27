import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { FormattedAnswer } from "./FormattedAnswer";

describe("FormattedAnswer inline & structural markdown", () => {
  it("renders bold, italic, nested bold+italic, and ***bold italic*** without raw asterisks", () => {
    const sample =
      "Key agent: ***Treponema pallidum***; smear shows **Gram-negative *intracellular* diplococci** and *(Note: safe in pregnancy)*.";
    const { container } = render(<FormattedAnswer text={sample} />);
    expect(container.textContent).not.toContain("*");
    expect(container.querySelector("strong em")?.textContent).toBe("Treponema pallidum");
    expect(container.querySelectorAll("em").length).toBeGreaterThanOrEqual(3);
  });

  it("renders numbered lists, nested bullets, skips blank lines, and highlights query inside bold/italic", () => {
    const sample = [
      "1. First **primary** item",
      "  • Nested *sub-point*",
      "",
      "| Feature | Value |",
      "| --- | --- |",
      "| Agent | *Trichomonas vaginalis* |",
    ].join("\n");

    const { container } = render(<FormattedAnswer text={sample} query="trichomonas" />);
    expect(container.querySelectorAll("p").length).toBe(0);
    expect(container.textContent).toContain("1.");
    expect(container.querySelector(".pl-6")).toBeTruthy();
    expect(container.querySelector("table")).toBeTruthy();
    expect(container.querySelector("mark")?.textContent?.toLowerCase()).toBe("trichomonas");
  });

  it("does not treat a data row containing dashes as a markdown divider", () => {
    const sample = [
      "| Stage | Range |",
      "| Early | 1---2 days |",
      "| Late | 3–4 days |",
    ].join("\n");
    const { container } = render(<FormattedAnswer text={sample} />);
    expect(container.querySelectorAll("tbody tr").length).toBe(2);
  });
});
