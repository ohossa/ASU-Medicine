const legacyTemplate = /\*\*|\b(?:correct answer|faculty model answer|curriculum reference|references?|evidence|citations?|sources?|textbook|high-yield exam pearl|textbook & curriculum citation)\s*[:&]|\bain\s+shams\b|https?:\/\//i;
const filler = /\b(?:this question (?:tests|assesses|examines|evaluates)|this item (?:tests|assesses)|verified (?:finding|fact)|designated incorrect|represents the (?:correct|designated)|governs the tested|established diagnostic feature|high-yield learning outcome|recurring examination target|review the related lecture|according to .*curriculum|under .*curriculum|official textbook guidance|faculty (?:standards|guidelines))\b/i;
const editorialHeading = /^(?:correct answer|faculty model answer|faculty review|references?|evidence|citations?|sources?|core educational objective|high[- ]yield|textbook|curriculum reference|ain shams|alternative choices|distractor)/i;
const mechanism = /\b(?:rationale|mechanism|clinical correlation)\b/i;

/** Show short, item-specific feedback from recognized legacy formats. */
export function urogenitalExplanation(value: string): string {
  const original = value.trim();
  if (!legacyTemplate.test(original)) return filler.test(original) ? '' : original;

  const headings = [...original.matchAll(/\*\*([^*\n]{1,120}):\*\*/g)];
  const rationale = headings.find((heading) =>
    mechanism.test(heading[1]) && !editorialHeading.test(heading[1]),
  );
  const start = rationale ? rationale.index! + rationale[0].length : 0;
  const end = headings.find((heading) => heading.index! >= start && editorialHeading.test(heading[1]))?.index;
  const body = original.slice(start, end)
    .split(/(?:^|\s)(?:curriculum (?:reference|citation)(?: & citation)?|references?|citations?|evidence|sources?|textbook)\s*:\s*|(?:^|\n)\s*ain\s+shams\s+university\b/i, 1)[0]
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  if (legacyTemplate.test(body) || filler.test(body)) return '';
  return body;
}
