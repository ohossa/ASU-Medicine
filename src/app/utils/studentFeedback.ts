import type { Question } from '../types';
import { urogenitalExplanation } from './urogenitalExplanation.ts';

type FeedbackSource = Pick<Question, 'id' | 'text' | 'options' | 'correctIndex' | 'explanation' | 'keyConcept' | 'modelAnswer' | 'contentVersion'>;

const anatomyPlaceholder = /^The correct answer is .+\. The remaining options (?:do not fit the same anatomical relationship or classification|describe the normal anatomy correctly)\.?$/i;
const sourceOnly = /^(?:Ain Shams|(?:Official|Verified) .*?(?:model answer|verified from)|(?:The )?Model answer \(from the iNerd book\)|This is a long-answer anatomy question)/i;
const answerOnly = /(?:indicated as correct by the source answer key|based on the source material|established fact stated in the source material|best matches the stem, and the other options are incorrect distractors|this is the option that does not fit the stem \(the exception)/i;

function withoutAnswerLabel(value: string, answer?: string): string {
  const text = value
    .replace(/^The correct answer is \([A-F]\) because ([a-z]+)\b/, (_, word: string) => word[0].toUpperCase() + word.slice(1))
    .replace(/^(?:\*\*Why it is correct:\*\*|The correct answer is [A-E]\.|The correct answer is "[^"]+"\.)\s*/i, '');
  const option = answer?.trim().replace(/\.+$/, '');
  if (!option) return text;
  const body = text.replace(/^(?:The correct answer is:? |Correct answer: |Official pharmacology answer: )(?:[A-F]: +|\([a-f]\) )?/i, '');
  if (!body.startsWith(option)) return text;
  const rest = body.slice(option.length).trim();
  if (/^\.*$/.test(rest)) return '';
  // Strip an exact answer echo only, never the beginning of a longer medical term.
  return body !== value && /^\.+\s/.test(rest)
    ? rest.replace(/^\.+\s+/, '') : text;
}

function feedbackText(value: string, answer?: string): string {
  if (!value || sourceOnly.test(value) || anatomyPlaceholder.test(value) || answerOnly.test(value)) return '';
  if (/^The correct answer is [A-F]: .+\. This question (?:covers|addresses) /.test(value)
    && answer && !value.replace(/^The correct answer is [A-F]: +/, '').startsWith(answer)) return '';
  if (/^The remaining options \(.+ all correctly describe this topic, which is exactly why|^Judging this statement true or false requires checking the specific mechanism/.test(value)) return '';
  if (value.startsWith('The source answer key did not provide a single confirmed option for this question. For the question')) {
    return 'No single answer was confirmed for this question.';
  }
  if (/^Integrated case \(.+\) with \d+ structured sub-questions\.?$/i.test(value.trim())) return '';
  const text = withoutAnswerLabel(value, answer)
    .replace(/^(?:(?:Formative assessment|Past Exam \d{4}) — )?(?:High-yield .+ recall|Exam rubric|Part \S+).+against the (?:reference answer above|structured reference answer)\.?\s*$/i, '')
    .split(/\n\s*Key Points:\s*\n/i, 1)[0]
    .replace(/^(?:Clinical(?: Examination| & (?:Examination|Pharmacological))?|Embryological|Medical Verification|Case) Rationale:\s*/i, '')
    .replace(/^Clinical Case Assessment & Management: /, '')
    .replace(/^This is a scientifically and clinically (?:TRUE|FALSE) statement\. /, '')
    .replace(/^This question (?:asks:|concerns) .*? Key point: /, '')
    .replace(/^The defining point is “(.+)” It directly answers .+ and marks the boundary between this concept and closely related alternatives\.$/, '$1')
    .replace(/^This essay tests the core points of .*? A strong answer should include: /, '')
    .replace(/^According to the module department textbook \(Page \d+, Part \d+\), /, 'In this question, ')
    .replace(/^University atlas identifies parotid as /, 'The parotid is ')
    .replace(/^Opened university atlas identifies parotid serous secretion\.$/, 'The parotid gland produces a serous secretion.')
    .replace(/, verified in university atlas\.|\. Distinguishing alternatives: .*opened glomerular TEM atlas\./, '.')
    .replace(/\. The cited National Research Council chapter specifically identifies .+$/, '.')
    .replace('The course chapter highlights lactate, glycerol and glutamine.', 'Examples include lactate, glycerol and glutamine.')
    .replace('many textbook series', 'many reported series')
    .replace('a textbook negative feedback loop', 'a negative feedback loop')
    .replace('the classic textbook pathogen tested in medical curricula', 'the classic pathogen in this question')
    .replace(/, (?:per answer key|based on the answer key pattern) [A-E][a-e], .*$/, '.')
    .replace(/(?:^|\s+)Verified from (?:Ain Shams|Dr\.|Part \d+).*/i, '')
    .replace(/\s+(?:The remaining bullets in the model answer add expected supporting details|Use this principle to structure a complete answer|For full credit, organize the response|The correct choice here, “.*?the remaining options describe a different structure|The other options \([A-E, ]+\) are incorrect based on established anatomical|This option best satisfies the specific relationship or exception).*/, '')
    .replace(/^This question (?:addresses|covers) (?:bone histology and pathology|cartilage histology and pathology|musculoskeletal pharmacology|neuromuscular blocking agents)\. /, '')
    .trim();
  if (/^(?:The correct answer is [A-F]: \.|[A-F]\.|True\.|False\.)$/i.test(text)) return '';
  if (/^This question covers musculoskeletal pathology including|^This statement is [TF]\.$|^The item tests general virology|^The tested fact is a discriminator|^The clinical or mechanistic clue points to host-microb/i.test(text)) return '';
  if (/^(?:This essay tests the core points|Identify the normal mechanism first|Link the molecule or|The relevant anatomy or embryology belongs to|Musculoskeletal & skin parasitology\.|Evaluates collagen biochemistry)/i.test(text)) return '';
  if (/\b(?:This is a negative-form item|The item depends on identifying medically important bacteria|This mycology item tests|The stem is testing bacterial physiology)\b/i.test(text)) return '';
  return urogenitalExplanation(text);
}

/** Presentation only. Reports, owner edits and history keep the original question. */
export function studentFeedback(question: FeedbackSource) {
  const answer = question.options?.[question.correctIndex ?? -1];
  const raw = question.explanation ?? '';
  const repeatsModel = question.modelAnswer && /^(?:The reasoning connects “.*” to “.*” That sequence is the mechanism|A complete response must include the distinct points represented by)/.test(raw);
  let explanation = repeatsModel ? '' : feedbackText(raw, answer);
  let keyConcept = feedbackText(question.keyConcept ?? '');

  // IAE-1-SRC-0346 and MUG3-CH1-ANAT-0890 distinguish the floor from the pelvic walls.
  if (question.id === 'IAE-1-SRC-0379' && question.text === 'The major part of the pelvic floor is formed by:'
    && answer === 'Levator ani' && !explanation
    && (anatomyPlaceholder.test(raw) || raw.includes('**Levator ani** is the verified finding for this assessment.'))) {
    explanation = 'Levator ani forms most of the pelvic floor, with a smaller contribution from coccygeus. Obturator internus and piriformis line the pelvic walls.';
  }

  // Only these exact historical versions need a shorter concept or an ambiguity warning.
  if (question.id === 'IAE-1-SRC-0680' && keyConcept && raw.startsWith('**Correct Answer:')
    && question.contentVersion === '88a32922486a4ec67acf09d87d82036d19168c1395d5aa4e2fff326ecd05bd9e') {
    explanation = keyConcept;
  }
  if (question.id === 'MEM2-CH1-PHYS-0057' && raw.includes("So maybe trick? Let's check:")
    && question.contentVersion === '0b5ae96be0bcb8080d091addfe1122cadc9b3bdd5c4921e5360d8142ad6cc884') {
    explanation = 'The comparison between children and adults is ambiguous. The recorded answer needs review.';
  }

  if (question.id === 'MUG3-CH301-PHAR-9425' && question.text === 'Which adverse effect of combined oral contraceptives is classically attributed to estrogen in older pharmacology texts?'
    && answer === 'Small, transient increase in breast cancer risk'
    && raw === 'Older pharmacology textbooks attribute a slight, transient increase in breast cancer risk with combined oral contraceptives (COCs) to estrogen-driven breast epithelial proliferation. Contemporary cohort studies (Mørch et al., NEJM 2017; Fitzpatrick et al., PLOS Med 2023) show a similar ~20–30% relative risk increase across both combined and progestogen-only contraceptives, though absolute excess risk in young women is very low and balanced by lasting reductions in ovarian, endometrial, and colorectal cancer risk. Evidence linking progestins directly to clinical depression is mixed. Rifampicin reduces COC efficacy via CYP3A4 induction, and COCs suppress FSH and ovulation.') {
    explanation = 'The classic explanation links estrogen to breast epithelial proliferation. A similar small increase in breast cancer risk is seen with current or recent progestogen-only use, so the association is not specific to estrogen.';
  }
  if (question.id === 'MUG3-CH301-PARA-9002' && question.text === 'According to the ASU Urogenital Module textbook, which factor predisposes to symptomatic Trichomonas vaginalis infection?'
    && answer === 'Oral contraceptive pills'
    && raw === 'Unlike protective Lactobacillus flora, acidic vaginal pH, male circumcision (~48% lower risk in female partners in the Rakai RCT), or abstinence, older textbooks list oral contraceptive pills (OCPs) as a predisposing factor for symptomatic trichomoniasis. However, modern CDC/StatPearls evidence does not recognize OCPs as an independent risk factor once sexual behavior and condom use are controlled for.') {
    explanation = 'The answer reflects a historical association. Oral contraceptive pills have not been established as an independent risk factor for trichomoniasis.';
  }

  const echo = ' The correct answer is: ' + answer;
  if (answer && explanation.endsWith(echo)) explanation = explanation.slice(0, -echo.length);
  if (/^Match each premise by the specific relationship tested|is the exception here — the other listed options| high-yield: .* → |: in negative stems, identify the exception|; answer per source key\.$/.test(keyConcept)) keyConcept = '';
  const concept = keyConcept.replace(/[.?:]+$/, '');
  if ([answer, question.text, explanation].some(text => text?.replace(/[.?:]+$/, '') === concept)) keyConcept = '';
  return { explanation, keyConcept };
}
