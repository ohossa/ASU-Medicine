import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ArrowRight, Lock } from 'lucide-react';
import { useOptionalLearning } from '../app/learning/LearningProvider';
import { useSyncedHistory } from '../app/hooks/useSyncedHistory';
import { useLanguage } from '../app/hooks/useLanguage';
import { PortalShell } from '../app/components/PortalShell';
import { getModuleQuestionCounts, isModuleActive, SYLLABUS_MODULES } from '../app/data';
import { applySubjectTheme } from '../app/theme/subjectThemes';

export default function YearModules({ userButton }: { userButton?: React.ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { language } = useLanguage();
  const ar = language === 'ar';
  const year = Number(location.pathname.match(/^\/year-(\d+)/)?.[1] ?? 2);
  const semesters = Object.entries(SYLLABUS_MODULES[year] ?? {});
  const requestedSemester = new URLSearchParams(location.search).get('semester');
  const [semester, modules] = semesters.find(([number]) => number === requestedSemester) ?? semesters[0] ?? ['', []];
  const history = useSyncedHistory();
  const cloudEntries = useOptionalLearning()?.data?.entries;

  const attemptedByModule = useMemo(() => {
    const result = new Map<string, Set<string>>();
    const add = (moduleCode: string, questionId: string) => {
      let attempts = result.get(moduleCode);
      if (!attempts) result.set(moduleCode, attempts = new Set());
      attempts.add(questionId);
    };
    for (const attempt of history) {
      if (!attempt.moduleCode) continue;
      for (const id of attempt.questionIds ?? []) add(attempt.moduleCode, String(id));
    }
    for (const entry of cloudEntries ?? []) add(entry.moduleCode, entry.questionId.split('/')[0]);
    return result;
  }, [history, cloudEntries]);

  const chooseSemester = (next: string) => {
    const params = new URLSearchParams(location.search);
    params.set('semester', next);
    navigate({ pathname: location.pathname, search: params.toString() }, { replace: true });
  };

  return (
    <PortalShell crumbs={[
      { label: ar ? 'الدراسة' : 'Study', onClick: () => navigate('/') },
      { label: ar ? `السنة ${year}` : `Year ${year}` },
    ]} userButton={userButton}>
      <main className="study-page" dir={ar ? 'rtl' : 'ltr'}>
        <header className="study-library-heading">
          <h1>{ar ? `مقررات السنة ${year}` : `Year ${year} Modules`}</h1>
        </header>
        <nav aria-label={ar ? 'الفصول الدراسية' : 'Semesters'} className="study-semesters">
          {semesters.map(([number, items]) => (
            <button type="button" key={number} aria-pressed={number === semester} onClick={() => chooseSemester(number)}>
              {ar ? `الفصل ${number}` : `Semester ${number}`}
              <small>{ar ? `${items.length} مقررات` : `${items.length} modules`}</small>
            </button>
          ))}
        </nav>
        <section className="study-module-list" aria-label={ar ? 'المقررات' : 'Modules'}>
          {modules.map(module => {
            const available = isModuleActive(module.code);
            const total = getModuleQuestionCounts(module.code).totalCount;
            const answered = Math.min(attemptedByModule.get(module.code)?.size ?? 0, total);
            return (
              <article key={module.code} className="study-module">
                <div>
                  <small>{module.code}</small>
                  <h2>{module.name}</h2>
                  <p>{module.cp} {ar ? 'ساعة معتمدة' : 'CP'}{typeof module.marks === 'number' ? ` · ${module.marks} ${ar ? 'درجة' : 'marks'}` : ''}</p>
                </div>
                {available && total > 0 && <div className="study-module-progress">
                  <progress value={answered} max={total} aria-label={ar ? 'الأسئلة المجابة' : 'Questions answered'} />
                  <small>{answered.toLocaleString()} / {total.toLocaleString()} {ar ? 'مجاب عنها' : 'answered'}</small>
                </div>}
                {available ? (
                  <button type="button" className="study-text-link" onClick={() => {
                    applySubjectTheme(`year${year}`);
                    navigate(`/year-${year}/${module.code.toLowerCase()}`);
                  }}>
                    {ar ? 'ابدأ' : 'Start'} <ArrowRight size={17} aria-hidden="true" />
                  </button>
                ) : (
                  <span className="study-year-status"><Lock size={15} aria-hidden="true" />{ar ? 'قريبًا' : 'Coming Soon'}</span>
                )}
              </article>
            );
          })}
        </section>
      </main>
    </PortalShell>
  );
}
