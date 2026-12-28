// Some source banks use chapter-wide or sparse topic numbers, including zero.
// Keep them stable for saved links, question versions and owner corrections.
type LectureIndex = {
  lectureCount?: number;
  lectureNames?: string[];
  lectureNumbers?: number[];
};

export function lectureNumber(subject: LectureIndex, index: number) {
  return subject.lectureNumbers?.[index] ?? index + 1;
}

export function lectureName(subject: LectureIndex | undefined, number: number) {
  const index = subject?.lectureNumbers?.indexOf(number) ?? number - 1;
  return subject?.lectureNames?.[index];
}

export function hasLecture(subject: LectureIndex, number: number) {
  return Number.isInteger(number) && (subject.lectureNumbers?.includes(number) ??
    (number >= 1 && (!subject.lectureCount || number <= subject.lectureCount)));
}

// Single-topic chapters have always stored syllabus ticks under L1, even when
// their questions use the chapter number. Multi-topic ticks use the source ID.
export function syllabusNumber(subject: LectureIndex, number: number) {
  return subject.lectureCount === 1 ? 1 : number;
}
