import { lectureNumber } from '../../../shared/lecture';
import type { SubjectData } from "../types";
export function studyTopics(subject: SubjectData) {
  if (!subject.lectureNames?.length)
    return [
      { name: subject.name, lecture: undefined, questions: subject.questions },
    ];
  return subject.lectureNames
    .map((name, i) => ({
      name,
      lecture: lectureNumber(subject, i),
      questions: subject.questions.filter((q) => (q.lecture ?? 1) === lectureNumber(subject, i)),
    }))
    .filter((t) => t.questions.length);
}
