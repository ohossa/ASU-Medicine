import { useState, useEffect, useCallback, useMemo, useRef, useLayoutEffect } from 'react';
import { checkAnswerCorrect } from '../utils/quiz';
import type { Question, QuizAnswer } from '../types';
import { asEssayAnswer, asFillBlankAnswer, asMatchingAnswer, asCaseAnswer, normalizeQuizAnswers } from '../types';

export interface QuizSession {
  questions: Question[];
  answers: Record<number, QuizAnswer>;
  elapsedSeconds: number;
  flaggedQuestions: Set<number>;
}

export function isAnswered(q: Question, a: unknown): boolean {
  if (a === undefined || a === null) return false;
  switch (q.type) {
    case 'essay':
      return typeof a === 'object'
        ? asEssayAnswer(a)?.selfGrade !== undefined
        : typeof a === 'string' && a.trim().length > 0;
    case 'fillblank':
      return asFillBlankAnswer(a)?.submitted === true;
    case 'matching':
      return asMatchingAnswer(a)?.submitted === true;
    case 'case':
    case 'casestudy': {
      if (!Array.isArray(q.subQuestions) || q.subQuestions.length === 0) return false;
      const ansObj = asCaseAnswer(a);
      if (!ansObj) return false;
      return q.subQuestions.every((sq) => {
        const subA = ansObj[sq.id];
        if (subA === undefined || subA === null) return false;
        if (sq.type === 'mcq') return typeof subA === 'number';
        if (sq.type === 'fillblank') return asFillBlankAnswer(subA)?.submitted === true;
        if (sq.type === 'essay') return asEssayAnswer(subA)?.selfGrade !== undefined;
        return true;
      });
    }
    default:
      return true;
  }
}

function getAnswerState(
  q: Question,
  ans: unknown
): 'unanswered' | 'answered' | 'submitted' | 'correct' | 'incorrect' {
  if (ans === undefined || ans === null) return 'unanswered';

  if (q.type === 'fillblank') {
    const blank = asFillBlankAnswer(ans);
    if (!blank) return 'unanswered';
    const hasInputs = blank.inputs.some((s) => s.trim().length > 0);
    if (!hasInputs) return 'unanswered';
    if (!blank.submitted) return 'answered';
    return checkAnswerCorrect(q, ans) ? 'correct' : 'incorrect';
  }

  if (q.type === 'matching') {
    const matching = asMatchingAnswer(ans);
    if (!matching) return 'unanswered';
    if (!matching.submitted) return 'answered';
    return checkAnswerCorrect(q, ans) ? 'correct' : 'incorrect';
  }

  if (!isAnswered(q, ans)) return 'unanswered';
  if (checkAnswerCorrect(q, ans)) return 'correct';

  if (q.type === 'essay') {
    if (asEssayAnswer(ans)?.selfGrade === 'incorrect') return 'incorrect';
    return 'submitted';
  }

  if (q.type === 'case') {
    const subs = q.subQuestions ?? [];
    const caseAnswer = asCaseAnswer(ans) ?? {};
    if (!subs.length) return 'submitted';
    const hasAny = subs.some((sq) => caseAnswer[sq.id] !== undefined);
    if (!hasAny) return 'submitted';
    const allDone = subs.every((sq) => {
      if (caseAnswer[sq.id] === undefined) return false;
      if (sq.type === 'essay') return asEssayAnswer(caseAnswer[sq.id])?.selfGrade !== undefined;
      if (sq.type === 'fillblank') return asFillBlankAnswer(caseAnswer[sq.id])?.submitted === true;
      return true;
    });
    if (!allDone) return 'submitted';
    return 'correct';
  }

  return 'incorrect';
}

function getDefaultEstimatedSeconds(q: Question): number {
  switch (q.type) {
    case 'mcq':
    case 'truefalse':
      return 60;
    case 'matching':
    case 'fillblank':
      return 120;
    case 'essay':
      return 300;
    case 'case':
      return 600;
    default:
      return 60;
  }
}

export function useQuizEngine(params: {
  questions: Question[];
  onFinish: (session: QuizSession) => void;
  timerMode?: 'off' | 'practice';
  targetQuestionCount?: number;
  initialAnswers?: Record<number, unknown>;
  initialCurrent?: number;
  initialElapsedSeconds?: number;
  initialFlagged?: number[];
  initialFinished?: boolean;
  initialConfirmFinish?: boolean;
  initialShowGrid?: boolean;
  initialShowShortcuts?: boolean;
}) {
  const {
    questions, onFinish, timerMode = 'practice',
    initialAnswers, initialCurrent = 0, initialElapsedSeconds = 0,
    initialFlagged, initialFinished = false, initialConfirmFinish = false,
    initialShowGrid = false, initialShowShortcuts = false,
  } = params;

  const [current, setCurrent] = useState(() => {
    if (initialCurrent < 0 || initialCurrent >= questions.length) {
      return Math.max(0, questions.length - 1);
    }
    return initialCurrent;
  });
  const [answers, setAnswers] = useState<Record<number, QuizAnswer>>(() => normalizeQuizAnswers(questions, initialAnswers));
  const [flagged, setFlagged] = useState<Set<number>>(() => new Set(initialFlagged ?? []));
  const [elapsedSeconds, setElapsedSeconds] = useState(initialElapsedSeconds);
  const [finished, setFinished] = useState(initialFinished);
  const [confirmFinish, setConfirmFinish] = useState(initialConfirmFinish);
  const [showGrid, setShowGrid] = useState(initialShowGrid);
  const [showShortcuts, setShowShortcuts] = useState(initialShowShortcuts);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());

  const answersRef = useRef<Record<number, QuizAnswer>>(answers);
  useLayoutEffect(() => { answersRef.current = answers; }, [answers]);

  const currentQuestion = questions[current] ?? questions[0];
  const total = questions.length;

  /* Timer */
  useEffect(() => {
    if (timerMode === 'off' || showGrid || showShortcuts) return;
    const id = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [timerMode, showGrid, showShortcuts]);

  /* Matching init on navigate */
  useEffect(() => {
    const q = questions[current];
    if (!q) return;
    if (q.type === 'matching' && answersRef.current[current] === undefined && q.pairs) {
      const scrambled = [...q.pairs].map((p) => p.target).sort(() => Math.random() - 0.5);
      setAnswers((prev) => ({
        ...prev,
        [current]: { scrambled, matches: {}, submitted: false },
      }));
    }
  }, [current, questions]);

  const totalEstimatedSeconds = useMemo(() => {
    return questions.reduce((sum, q) => {
      const explicit = q.estimatedTimeSeconds;
      if (typeof explicit === 'number') return sum + explicit;
      return sum + getDefaultEstimatedSeconds(q);
    }, 0);
  }, [questions]);

  const timerUrgency = useMemo<'normal' | 'warning' | 'critical'>(() => {
    if (totalEstimatedSeconds <= 0) return 'normal';
    const ratio = elapsedSeconds / totalEstimatedSeconds;
    if (ratio > 0.85) return 'critical';
    if (ratio > 0.60) return 'warning';
    return 'normal';
  }, [elapsedSeconds, totalEstimatedSeconds]);

  const progress = total > 0 ? (current + 1) / total : 0;

  const answeredCount = useMemo(() => {
    return questions.reduce((n, q, i) => n + (isAnswered(q, answers[i]) ? 1 : 0), 0);
  }, [questions, answers]);

  const score = useMemo(() => {
    return questions.reduce((n, q, i) => n + (checkAnswerCorrect(q, answers[i]) ? 1 : 0), 0);
  }, [questions, answers]);

  const answerState = useMemo(() => {
    return getAnswerState(currentQuestion, answers[current]);
  }, [currentQuestion, answers, current]);

  const blankInputs = useMemo(() => {
    const q = currentQuestion;
    const ans = answers[current];
    if (q?.type === 'fillblank') {
      return asFillBlankAnswer(ans)?.inputs ?? Array((q.blanks ?? []).length).fill('');
    }
    return [];
  }, [currentQuestion, answers, current]);

  const blankSubmitted = useMemo(() => {
    const ans = answers[current];
    return asFillBlankAnswer(ans)?.submitted === true;
  }, [answers, current]);

  /* Navigation */
  const goTo = useCallback(
    (index: number) => {
      if (index < 0 || index >= total) return;
      setCurrent(index);
      setShowGrid(false);
    },
    [total]
  );

  const goNext = useCallback(() => {
    setCurrent((prev) => Math.min(prev + 1, total - 1));
  }, [total]);

  const goPrev = useCallback(() => {
    setCurrent((prev) => Math.max(prev - 1, 0));
  }, []);

  const toggleFlag = useCallback(() => {
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(current)) {
        next.delete(current);
      } else {
        next.add(current);
      }
      return next;
    });
  }, [current]);

  const setAnswer = useCallback(
    (value: QuizAnswer) => {
      setAnswers((prev) => ({ ...prev, [current]: value }));
    },
    [current]
  );

  const submitAnswer = useCallback(() => {
    const q = questions[current];
    const ans = answers[current];
    const blank = asFillBlankAnswer(ans);
    const matching = asMatchingAnswer(ans);
    if (q?.type === 'fillblank' && blank && !blank.submitted) {
      setAnswers((prev) => ({ ...prev, [current]: { ...blank, submitted: true } }));
      return;
    }
    if (q?.type === 'matching' && matching && !matching.submitted) {
      setAnswers((prev) => ({ ...prev, [current]: { ...matching, submitted: true } }));
      return;
    }
    goNext();
  }, [current, questions, answers, goNext]);

  const revealAnswer = useCallback(() => {
    const q = questions[current];
    const ans = answers[current];
    if ((q?.type === 'mcq' || q?.type === 'truefalse') && !isAnswered(q, ans)) {
      setRevealed((prev) => {
        const next = new Set(prev);
        next.add(current);
        return next;
      });
    }
  }, [current, questions, answers]);

  const finish = useCallback(() => {
    setConfirmFinish(true);
  }, []);

  const confirmFinishAction = useCallback(() => {
    setFinished(true);
    setConfirmFinish(false);
    onFinish({
      questions,
      answers,
      elapsedSeconds,
      flaggedQuestions: flagged,
    });
  }, [questions, answers, elapsedSeconds, flagged, onFinish]);

  const toggleGrid = useCallback(() => {
    setShowGrid((prev) => !prev);
  }, []);

  const toggleShortcuts = useCallback(() => {
    setShowShortcuts((prev) => !prev);
  }, []);

  return {
    current,
    answers,
    flagged,
    elapsedSeconds,
    timerUrgency,
    finished,
    confirmFinish,
    showGrid,
    showShortcuts,
    progress,
    answeredCount,
    score,
    currentQuestion,
    blankInputs,
    blankSubmitted,
    answerState,
    revealed,
    goTo,
    goNext,
    goPrev,
    toggleFlag,
    setAnswer,
    submitAnswer,
    revealAnswer,
    finish,
    confirmFinishAction,
    toggleGrid,
    toggleShortcuts,
  };
}
