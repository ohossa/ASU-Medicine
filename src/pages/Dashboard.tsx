import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Activity, ArrowRight, Calculator, GraduationCap, HeartHandshake, Layers, Lock, Search } from 'lucide-react';
import { useLanguage } from '../app/hooks/useLanguage';
import { PortalShell } from '../app/components/PortalShell';
import { isModuleActive, SYLLABUS_MODULES } from '../app/data';
import { latestSavedPractice, resumePracticePath } from '../app/learning/continuation';

const YEARS = [
  { id: 1, phase: 'Foundations', arabic: 'العلوم الأساسية', active: true },
  { id: 2, phase: 'Foundations', arabic: 'العلوم الأساسية', active: true },
  { id: 3, phase: 'Transitional phase', arabic: 'المرحلة الانتقالية', active: true },
  { id: 4, phase: 'Clerkship', arabic: 'التدريب الإكلينيكي', active: false },
  { id: 5, phase: 'Clerkship', arabic: 'التدريب الإكلينيكي', active: false },
];

const TOOLS = [
  { title: 'My Progress', arabic: 'تقدمي', detail: 'Coverage, learning activity and XP', detailAr: 'الأسئلة المجابة والنشاط والنقاط', icon: GraduationCap, route: '/learning' },
  { title: 'Question Search', arabic: 'البحث في الأسئلة', detail: 'Find questions across modules', detailAr: 'ابحث في أسئلة المقررات', icon: Search, route: '/question-search' },
  { title: 'Full History', arabic: 'سجل الاختبارات', detail: 'Review past attempts', detailAr: 'راجع محاولاتك السابقة', icon: Activity, route: '/history' },
  { title: 'Marks Calculator', arabic: 'حاسبة الدرجات', detail: 'Plan for your target score', detailAr: 'احسب الدرجات المطلوبة لهدفك', icon: Calculator, route: '/marks-calculator' },
  { title: 'Anki Flashcards', arabic: 'بطاقات أنكي', detail: 'Review lectures with spaced repetition', detailAr: 'راجع المحاضرات بالتكرار المتباعد', icon: Layers, route: '/anki' },
];

interface DashboardProps {
  studentYear?: number | null;
  accountId?: string | null;
  userButton?: React.ReactNode;
}

export default function Dashboard({ userButton, studentYear, accountId }: DashboardProps) {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const ar = language === 'ar';
  const [selectedYear, setSelectedYear] = useState(studentYear ?? 3);
  useEffect(() => { setSelectedYear(studentYear ?? 3); }, [studentYear]);
  const saved = accountId ? latestSavedPractice(accountId, localStorage) : null;
  const resume = saved?.moduleCode && isModuleActive(saved.moduleCode)
    ? resumePracticePath(saved.moduleCode, saved.chapterId, saved.subjectName, saved.studyMode)
    : null;
  const current = YEARS.find(year => year.id === selectedYear);
  const modules = Object.values(SYLLABUS_MODULES[selectedYear] ?? {}).flat();
  const module = resume ? modules.find(item => item.code === saved?.moduleCode) : undefined;
  const yearLabel = (year: number) => ar ? `السنة ${year}` : `Year ${year}`;
  const moduleCount = modules.filter(item => isModuleActive(item.code)).length;

  return (
    <PortalShell crumbs={[{ label: ar ? 'الدراسة' : 'Study' }]} userButton={userButton}>
      <main className="study-page" dir={ar ? 'rtl' : 'ltr'}>
        <section className="study-overview">
          <div className="study-intro">
            <p className="study-kicker">{ar ? 'كلية الطب · عين شمس' : 'Medicine · Ain Shams'}</p>
            <h1>{ar ? 'مساحة دراستك' : 'Your study desk'}</h1>
            <p className="study-intro-text">
              {ar ? 'تدرّب على أسئلة المقررات، وراجع إجاباتك، وتابع تقدمك.' : 'Practise by module, review your answers, and see what to study next.'}
            </p>
            <Link className="study-text-link" to="/question-search">
              <Search size={17} aria-hidden="true" /> {ar ? 'ابحث عن سؤال' : 'Find a question'}
            </Link>
          </div>
          <article className="study-next">
            <p className="study-kicker">{resume ? (ar ? 'محاولة محفوظة' : 'Saved attempt') : yearLabel(selectedYear)}</p>
            <h2>
              {resume ? (ar ? 'تابع من حيث توقفت' : 'Pick up where you left off') : (ar ? 'ابدأ المذاكرة' : 'Choose a module')}
            </h2>
            {resume && saved ? (
              <>
                <p>{module?.name ?? saved.moduleCode} · {ar ? 'السؤال' : 'Question'} {saved.current + 1} / {saved.questionIds?.length}</p>
                <progress value={saved.current + 1} max={saved.questionIds?.length} aria-label={ar ? 'موضع السؤال المحفوظ' : 'Saved question position'} />
                <Link className="study-primary" to={resume}>{ar ? 'متابعة الاختبار' : 'Resume practice'} <ArrowRight size={17} aria-hidden="true" /></Link>
              </>
            ) : (
              <>
                <p>{current?.active ? (ar ? `${moduleCount} مقررات متاحة` : `${moduleCount} modules available`) : (ar ? 'المقررات قيد الإعداد' : 'Modules are coming soon')}</p>
                {current?.active && <Link className="study-primary" to={`/year-${selectedYear}`}>{ar ? 'تصفح المقررات' : 'Browse modules'} <ArrowRight size={17} aria-hidden="true" /></Link>}
              </>
            )}
          </article>
        </section>

        <section className="study-section" aria-labelledby="study-years">
          <h2 id="study-years">{ar ? 'السنوات الدراسية' : 'Academic years'}</h2>
          <div className="study-years">
            {YEARS.map(year => (
              <article className="study-year" key={year.id} data-selected={year.id === selectedYear}>
                <button type="button" className="study-year-label" aria-label={ar ? yearLabel(year.id) : `Go to Year ${year.id}`} aria-pressed={year.id === selectedYear} onClick={() => setSelectedYear(year.id)}>
                  {yearLabel(year.id)}
                </button>
                <p>{ar ? year.arabic : year.phase}</p>
                {year.active ? (
                  <button type="button" className="study-text-link" onClick={() => navigate(`/year-${year.id}`)}>
                    {ar ? 'عرض' : 'Enter'} <ArrowRight size={15} aria-hidden="true" />
                  </button>
                ) : (
                  <span className="study-year-status"><Lock size={15} aria-hidden="true" /> {ar ? 'قريبًا' : 'Coming soon'}</span>
                )}
              </article>
            ))}
          </div>
        </section>

        <section className="study-section" aria-labelledby="study-tools">
          <h2 id="study-tools">{ar ? 'أدوات الدراسة' : 'Study tools'}</h2>
          <div className="study-tools">
            {TOOLS.map(({ title, arabic, detail, detailAr, icon: Icon, route }) => (
              <button type="button" key={route} className="study-tool" onClick={() => navigate(route)}>
                <span className="study-tool-icon"><Icon size={20} aria-hidden="true" /></span>
                <span><strong>{ar ? arabic : title}</strong><small>{ar ? detailAr : detail}</small></span>
                <ArrowRight className="study-tool-arrow" size={16} aria-hidden="true" />
              </button>
            ))}
          </div>
          <a className="study-text-link study-support" href="/support"><HeartHandshake size={18} aria-hidden="true" /> {ar ? 'ادعم المشروع' : 'Support ASUCodes'}</a>
        </section>
      </main>
    </PortalShell>
  );
}
