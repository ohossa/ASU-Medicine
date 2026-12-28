import { hasLecture, lectureNumber } from '../../../shared/lecture';
import type {ChapterData,Question,SubjectData,QuizAnswer} from '../types';
import type {QuizResult} from '../utils/storage';
import {checkAnswerCorrect} from '../utils/quiz';
export interface PracticeTopic {key:string;title:string;subjectName:string;questions:Question[];subjectIndex?:number;lectureNum?:number}
export interface TopicScore {key:string;title:string;subjectName:string;correct:number;total:number;pct:number}
export function practiceTopics(chapter:ChapterData,moduleCode=''):PracticeTopic[]{
 return chapter.subjects.flatMap((subject,index)=>{
 const group=(title:string,questions:Question[],suffix:string)=>({key:JSON.stringify([moduleCode,chapter.id,index,suffix]),title,subjectName:subject.name,questions,subjectIndex:index,lectureNum:suffix==='subject'?subject.lectureNum:suffix==='other'?undefined:Number(suffix)});
 if(subject.lectureNum!==undefined || !subject.lectureNames?.length)return [group(subject.name,subject.questions,'subject')];
 const topics=subject.lectureNames.map((title,i)=>{
  const number=lectureNumber(subject,i);
  return group(title,subject.questions.filter(q=>q.lecture===number),String(number));
 });
 const extra=subject.questions.filter(q=>!hasLecture(subject,q.lecture));
 if(extra.length)topics.push(group(subject.name+' · Other questions',extra,'other'));
 return topics;
 });
}
export function selectedPractice(chapter:ChapterData,topics:PracticeTopic[],ids:Set<string>){
 const seen=new Set<string>();
 const questions=topics.flatMap(topic=>topic.questions.flatMap(q=>{
 const id=String(q.id);if(!ids.has(id)||seen.has(id))return [];seen.add(id);
 return [{...q,practiceTopic:{key:topic.key,title:topic.title,subjectName:topic.subjectName}}];
 }));
 const count=new Set(questions.map(q=>q.practiceTopic!.key)).size;
 // Compact, deterministic fingerprint; resume also verifies the complete saved ID set.
 const signature=JSON.stringify(questions.map(q=>String(q.id)).sort());
 let hash=0xcbf29ce484222325n;for(const char of signature){hash=BigInt.asUintN(64,(hash^BigInt(char.codePointAt(0)!))*0x100000001b3n);}
 const sessionKey='custom:'+questions.length+':'+hash.toString(16);
 const onlyTopic=count===1?topics.find(t=>t.key===questions[0].practiceTopic!.key):undefined;
 const source=onlyTopic?chapter.subjects[onlyTopic.subjectIndex??chapter.subjects.findIndex(s=>s.name===onlyTopic.subjectName)]:undefined;
 const subject:SubjectData={id:source?.id??chapter.accentColor,name:count===1?questions[0].practiceTopic!.title:`Custom practice · ${count} topics`,sessionKey,iconName:source?.iconName??'ListChecks',lectures:'Selected topics',lectureCount:count,questions};
 return {subject,questions};
}
export function questionScore(q:Question,answer:unknown){
 if((q.type==='case'||q.type==='casestudy')&&q.subQuestions?.length){
 const values=answer && typeof answer==='object'?answer as Record<string,unknown>:{};
 return {correct:q.subQuestions.filter(s=>checkAnswerCorrect(s,values[s.id])).length,total:q.subQuestions.length};
 }
 return {correct:checkAnswerCorrect(q,answer)?1:0,total:1};
}
export function topicScores(questions:Question[],answers:Record<number,QuizAnswer>):TopicScore[]{
 const groups=new Map<string,TopicScore>();
 questions.forEach((q,i)=>{if(!q.practiceTopic)return;const t=q.practiceTopic;
 const score=groups.get(t.key)??{...t,correct:0,total:0,pct:0};const part=questionScore(q,answers[i]);score.correct+=part.correct;score.total+=part.total;score.pct=Math.round(score.correct/score.total*100);groups.set(t.key,score);
 });return [...groups.values()];
}
export function resumeCustomPractice(chapter:ChapterData,saved:{subjectName:string;questionIds?:(string|number)[]},moduleCode=''){
 if(!saved.subjectName.startsWith('custom:')||!saved.questionIds?.length)return null;
 const run=selectedPractice(chapter,practiceTopics(chapter,moduleCode),new Set(saved.questionIds.map(String)));
 const byId=new Map(run.questions.map(q=>[String(q.id),q]));
 if(byId.size!==saved.questionIds.length||run.subject.sessionKey!==saved.subjectName)return null;
 return {...run,questions:saved.questionIds.map(id=>byId.get(String(id))!)};
}

export function selectedMultiChapterPractice(
  chapters: ChapterData[],
  selectedIds: Set<string>,
  moduleCode = '',
  language = 'en'
): { virtualChapter: ChapterData; subject: SubjectData; questions: Question[] } {
  const isAr = language === 'ar';
  const allTopics = chapters.flatMap(ch => practiceTopics(ch, moduleCode));
  const seen = new Set<string>();
  const questions = allTopics.flatMap(topic =>
    topic.questions.flatMap(q => {
      const id = String(q.id);
      if (!selectedIds.has(id) || seen.has(id)) return [];
      seen.add(id);
      return [{ ...q, practiceTopic: { key: topic.key, title: topic.title, subjectName: topic.subjectName } }];
    })
  );

  const topicCount = new Set(questions.map(q => q.practiceTopic!.key)).size;
  const signature = JSON.stringify(questions.map(q => String(q.id)).sort());
  let hash = 0xcbf29ce484222325n;
  for (const char of signature) {
    hash = BigInt.asUintN(64, (hash ^ BigInt(char.codePointAt(0)!)) * 0x100000001b3n);
  }
  const sessionKey = 'custom:' + questions.length + ':' + hash.toString(16);

  const selectedChapters = chapters.filter(ch =>
    ch.subjects.some(s => s.questions.some(q => seen.has(String(q.id))))
  );

  const primaryAccent = selectedChapters[0]?.accentColor ?? 'clinical';
  const virtualChapter: ChapterData = {
    id: 0,
    title: isAr ? 'تدريب مخصص عبر الفصول' : 'Multi-Chapter Custom Practice',
    subtitle:
      selectedChapters.length === 1
        ? selectedChapters[0].title
        : isAr
        ? `${topicCount} موضوعات عبر ${selectedChapters.length} فصول`
        : `${topicCount} topics across ${selectedChapters.length} chapters`,
    emoji: '🎯',
    page: 1,
    lectureRange: isAr ? 'فصول متعددة' : 'Multiple Chapters',
    accentColor: primaryAccent,
    subjects: selectedChapters.flatMap(c => c.subjects),
  };

  const subjectName =
    topicCount === 1
      ? questions[0].practiceTopic!.title
      : isAr
      ? `تدريب مخصص · ${topicCount} موضوعات`
      : `Custom practice · ${topicCount} topics`;

  const subject: SubjectData = {
    id: primaryAccent,
    name: subjectName,
    sessionKey,
    iconName: 'ListChecks',
    lectures: isAr ? 'موضوعات مختارة' : 'Selected topics',
    lectureCount: topicCount,
    questions,
  };

  return { virtualChapter, subject, questions };
}

export function resumeMultiChapterPractice(
  chapters: ChapterData[],
  saved: { subjectName: string; questionIds?: (string | number)[] },
  moduleCode = '',
  language = 'en'
) {
  if (!saved.subjectName.startsWith('custom:') || !saved.questionIds?.length) return null;
  const run = selectedMultiChapterPractice(chapters, new Set(saved.questionIds.map(String)), moduleCode, language);
  const byId = new Map(run.questions.map(q => [String(q.id), q]));
  if (byId.size !== saved.questionIds.length || run.subject.sessionKey !== saved.subjectName) return null;
  return { ...run, questions: saved.questionIds.map(id => byId.get(String(id))!) };
}
export function latestTopicResult(history:QuizResult[],chapterId:number,title:string,moduleCode?:string,topicKey?:string,allowLegacy=true){
 for(const result of history){
 if(result.chapterId!==chapterId||(moduleCode&&result.moduleCode!==moduleCode))continue;
 const direct=result.topicResults?.find(t=>topicKey?t.key===topicKey:t.title===title);
 if(direct)return {...direct,elapsedSeconds:result.elapsedSeconds,isCustom:true};
 // Keyed topic results belong to a specific subject, even when titles coincide.
 if(topicKey&&result.topicResults?.length)continue;
 if(!allowLegacy)continue;
 const parts=result.topicResults?.filter(t=>t.subjectName===title);
 if(parts?.length){const correct=parts.reduce((n,t)=>n+t.correct,0),total=parts.reduce((n,t)=>n+t.total,0);return {correct,total,pct:Math.round(correct/total*100),elapsedSeconds:result.elapsedSeconds,isCustom:true};}
 if(result.subjectName===title)return result;
 }return null;
}
