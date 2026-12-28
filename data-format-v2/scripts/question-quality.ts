/** Shared intake safeguards. Never infer medical answers or erase charge/decimal notation. */
export type QuestionContent = {
 needsReview?: boolean; reviewReason?: string; type?: string; text?: string; question?: string; options?: string[];
 correctIndex?: number; correctAnswer?: string; modelAnswer?: string | null;
 explanation?: string; keyConcept?: string; pairs?: {premise:string;target:string}[];
 blanks?: string[]; acceptedAnswers?: string[][]; subQuestions?: QuestionContent[];
};
export function normalizeContent(text:string):string {
 return text.normalize('NFC').toLowerCase().replace(/[–−]/g,'-').replace(/’/g,"'")
  .replace(/[“”]/g,'"').replace(/\s+/g,' ').trim().replace(/[.?:;,]+$/,'').trim();
}
export function resolveAnswerIndex(q:Pick<QuestionContent,'correctIndex'|'correctAnswer'>,options:string[]):number {
 const letter=q.correctAnswer?.trim().toUpperCase();
 const fromLetter=letter && /^[A-Z]$/.test(letter)?letter.charCodeAt(0)-65:undefined;
 const index=q.correctIndex??fromLetter;
 if (!Number.isInteger(index)||index===undefined||index<0||index>=options.length)throw new Error('An explicit integer answer index within the option bounds is required.');
 if(letter && (fromLetter===undefined||fromLetter!==index))throw new Error('Answer letter and answer index conflict.');
 return index;
}
export function contentFingerprint(q:QuestionContent):string {
 return fingerprint(q,true);
}
export function questionIdentity(q:QuestionContent):string {
 return fingerprint(q,false);
}
function fingerprint(q:QuestionContent,includeChoiceAnswer:boolean):string {
 const type=q.type??(q.options?.length?'mcq':'essay'),stem=normalizeContent(q.text??q.question??'');
 if(type==='mcq'||type==='truefalse'){
  const options=q.options??(type==='truefalse'?['True','False']:[]);
  const index=resolveAnswerIndex(q,options),values=options.map(normalizeContent);
  const dependent=options.some(v=>/\b(?:both|either|neither|only|options?|choices?|statements?)\s*(?:\(?[a-e]\)?|[1-5])\b|\b[a-e]\s*(?:and|&|\+)\s*[a-e]\b|\b(?:above|below|preceding)\b/i.test(v));
  return JSON.stringify([type,stem,dependent?values:[...values].sort(),includeChoiceAnswer?values[index]:null]);
 }
 if(type==='essay')return JSON.stringify([type,stem,normalizeContent(q.modelAnswer??'')]);
 if(type==='case')return JSON.stringify([type,stem,(q.subQuestions??[]).map(child=>fingerprint(child,includeChoiceAnswer))]);
 if(type==='matching')return JSON.stringify([type,stem,(q.pairs??[]).map(p=>[normalizeContent(p.premise),normalizeContent(p.target)]).sort()]);
 return JSON.stringify([type,stem,q.blanks?.map(normalizeContent),q.acceptedAnswers]);
}
export function questionQualityIssues(q:QuestionContent):string[]{
 const errors:string[]=[];
 const fields=[q.text??q.question??'',q.explanation??'',q.modelAnswer??'',q.keyConcept??'',...(q.options??[]),...(q.blanks??[]),...(q.pairs??[]).flatMap(p=>[p.premise,p.target])];
 for(const text of fields){
  if(typeof text!=='string'){errors.push('Non-text display field.');continue;}
  if(
   /[\u0400-\u04ff\u0e00-\u0eff\u202a-\u202e\ufffd\x00-\x08\x0b\x0c\x0e-\x1f]|\t(?:ext(?:bf|it|rm|sf)?|heta|imes|au)|\r(?:ightarrow|ightleftharpoons|ho)|â€™|â€œ|ï»¿/.test(text) ||
   /\bPULSE\b(?=\s+[A-Z0-9])|Dr\s+Marw[ae]\s+Hamdy|Scanned (?:by|with)|\s[¢¥]\)\s|CamScann|sessss|Ssssuueu|sssusse|BIOCHEMIST[A-Z]{2,}|BIOCHEM(?:ISTRY)?\s+ACADEMY|\bbeh aa\b|IHoinguinal|Liohypogastrie|ner!|raat eee|dene ae|panies of duodenum|naalopens|en aoe|correc se|-—--—--|\b\d{1,2}\s+SM\s+UROGENITAL|\bAllofthe\b|substa"|je aaa\)|dig ng|8ccreta|Restore the original format/.test(text)
  ) errors.push('Corrupt OCR, LaTeX escape, source footer, or directional control in display text.');
  const unescapedDollars=(text.match(/(?<!\\)\$/g)??[]).length;
  if(unescapedDollars%2!==0 && (/\\(?:alpha|beta|gamma|delta|pi|sigma|approx|rightarrow|frac|text|cdot|leq|geq)\b|\$\$/.test(text) || !/\$\d/.test(text))) {
   errors.push('Unbalanced LaTeX/math delimiter ($).');
  }
 }
 if(q.type==='mcq'||q.type==='truefalse'){
  const options=q.options??[];
  const stem=q.text??q.question??'';
  if(options.length<2||options.some(o=>typeof o!=='string'||!o.trim()))errors.push('At least two nonempty options required.');
  if(new Set(options.map(normalizeContent)).size!==options.length)errors.push('Duplicated alternatives.');
  const asksNumeric=/\b(?:how many|number|percent|%|ph\b|specific gravity|osmolar|clearance|gfr|pressure|level|ratio|score|age|years?|weeks?|days?|hours?|minutes?|cm|mm|mg|ml|meq|mmol|grams?|liters?|count|value|how long|how much|weight|temp)\b/i.test(stem);
  for(const opt of options){
   const s=typeof opt==='string'?opt.trim():'';
   if(/^(?:<\.?\s+[A-Za-z]|s,\s)/.test(s))errors.push(`Corrupt option prefix leaked from source/OCR: "${s.slice(0,40)}".`);
   if(!asksNumeric && /^\d{2,4}$/.test(s) && options.length>=3){
    const siblings=options.filter(o=>o!==opt).map(o=>String(o).trim());
    if(siblings.every(sib=>!/\d/.test(sib) && (sib.match(/[a-zA-Z]/g)??[]).length>=6)){
     errors.push(`Suspected stray page-number option "${s}" among text options.`);
    }
   }
  }
  try{resolveAnswerIndex(q,options);}catch(e){errors.push((e as Error).message);}
  if(q.type==='truefalse'&&options.map(normalizeContent).join('|')!=='true|false')errors.push('True/false options must be True then False.');
 }
 for(const child of q.subQuestions??[])errors.push(...questionQualityIssues(child).map(e=>'Child: '+e));
 return errors;
}

// New intake policy is separate from audits of historical bank content.
const citation = /https?:\/\/|www\.|\b(?:doi|pmid|pubmed|ncbi|et al)\b|\b(?:pp?\.|pages?|chapters?|lecture|slide)\s*\d|\[\d+(?:[\s,–-]+\d+)*\]/i;
const attribution = /\b(?:references?|refs?|sources?|evidence|citations?|attribution)\s*[:&–—-]|\b(?:textbooks?|lecture (?:notes?|slides?|handouts?)|answer keys?|past exams?|ain shams|according to|as per|cited (?:in|from)|adapted from|as (?:noted|stated|described|reported) (?:in|by)|faculty (?:guide|key|notes?|lectures?)|course book|guyton|robbins|ganong|harrison's|gray's anatomy)\b/i;
const template = /\b(?:reference answer above|structured reference answer|structured sub-questions|faculty model answer|scoring rubric|high[- ]yield (?:exam )?pearl|core educational objective|this (?:question|item) (?:tests|assesses|examines|evaluates)|verified (?:finding|fact)|designated incorrect|represents the (?:correct|designated)|governs the tested|established diagnostic feature|recurring examination target|correct answer\s*:|(?:clinical|physiological) (?:mechanism|rationale)\s*:)/i;
const placeholder = /\bplaceholder\b|^(?:flag|ready|see above|pending|to be added|tbd|todo|n\/?a|unknown|none|null|explanation|rationale|not (?:available|provided)|no (?:explanation|rationale)(?: available| provided)?|[-–—.?\s]+)$|(?:review|see|refer to) (?:the )?(?:related )?(?:lecture|material|notes)|needs? (?:manual )?review/i;

export function incomingQuestionIssues(q: QuestionContent): string[] {
  const issues: string[] = [];
  if (q.needsReview) issues.push('needsReview: ' + (q.reviewReason || 'resolve before import.'));
  if (q.acceptedAnswers && q.acceptedAnswers.length !== q.blanks?.length) {
    issues.push('acceptedAnswers length must match blanks.');
  }
  const answers = [q.modelAnswer, ...(q.blanks ?? []), ...(q.acceptedAnswers?.flat() ?? []), ...(q.pairs?.map(p => p.target) ?? [])];
  if (q.type === 'mcq' || q.type === 'truefalse' || (!q.type && q.options?.length)) {
    const options = q.options ?? (q.type === 'truefalse' ? ['True', 'False'] : []);
    try {
      const index = resolveAnswerIndex(q, options);
      answers.push(options[index], String.fromCharCode(65 + index));
    } catch (err) {
      issues.push((err as Error).message);
    }
  }
  for (const field of ['explanation', 'keyConcept'] as const) {
    const value = q[field];
    if (field === 'keyConcept' && value === undefined) continue;
    if (typeof value !== 'string' || !value.trim()) {
      issues.push(field + ' is missing or blank.');
      continue;
    }
    const text = normalizeContent(value.replace(/\*\*|<\/?[a-z][^>]*>/gi, ''));
    const echo = text.replace(/^["'“”]|["'“”]$/g, '')
      .replace(/^(?:the )?(?:correct )?(?:answer|option|choice)(?: is)?[:\s]+/, '')
      .replace(/^(?:option|choice) /, '').replace(/^\(?[a-z][.):–-]\s+/, '')
      .replace(/ is (?:the )?(?:correct|right)(?: answer| option| choice)?$/, '');
    if (citation.test(text) || attribution.test(text)) issues.push(field + ' contains a citation or attribution. Keep evidence in the review ledger.');
    else if (!text || placeholder.test(text)) issues.push(field + ' contains a placeholder.');
    else if (template.test(text)) issues.push(field + ' contains a generic template.');
    else if (/^[a-z]$/i.test(echo)
      || answers.some(a => typeof a === 'string' && normalizeContent(a) === echo)) issues.push(field + ' echoes the answer. Explain why.');
  }
  q.subQuestions?.forEach((child, i) => {
    if (child.type && !['mcq', 'essay', 'fillblank'].includes(child.type)) issues.push('Child ' + (i + 1) + ': invalid type.');
    for (const issue of incomingQuestionIssues(child)) issues.push('Child ' + (i + 1) + ': ' + issue);
  });
  return issues;
}
