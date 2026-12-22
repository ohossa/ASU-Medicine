import {applyPublishedEdits,sha256} from '../lib/publishedEdits';

export interface LearningRawBank {
 meta?:{moduleCode?:string};
 chapters?:Array<{id?:number;subjects?:Array<{id:string;questions:object[]}>}>;
 [key:string]:unknown;
}

/** Overlay application replaces arrays/objects; retain the untouched canonical objects. */
export function captureLearningSourceBank(bank:LearningRawBank):LearningRawBank {
 return {...bank,chapters:bank.chapters?.map(chapter=>({...chapter,subjects:chapter.subjects?.map(subject=>({...subject,questions:[...subject.questions]}))}))};
}

/** The learning API hashes full canonical JSON, not the runtime assessment revision. */
export async function resolveLearningQuestionVersions(source:LearningRawBank,moduleCode:string,chapterId:number,edits:unknown[]):Promise<Map<string,string>> {
 const result=new Map<string,string>();
 if(source.comingSoon||source.meta?.moduleCode!==moduleCode)return result;
 const bank=captureLearningSourceBank(source);
 // Resolve the same canonical question payload the learning API grades.
 await applyPublishedEdits({[moduleCode]:{v2Raw:bank}},edits,undefined,false);
 const chapter=bank.chapters?.find(chapter=>chapter.id===chapterId);
 for(const subject of chapter?.subjects??[])for(const value of subject.questions){
  const question=value as Record<string,unknown>;
  result.set(String(question.id),await sha256(question));
 }
 return result;
}
