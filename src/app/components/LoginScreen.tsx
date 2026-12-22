import { SignIn } from '@clerk/clerk-react';
import { dark } from '@clerk/themes';
import { BookOpen, ChartNoAxesCombined, Layers } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import { useTheme } from '../hooks/useTheme';

export function LoginScreen() {
  const { language } = useLanguage();
  const { isDark, isStarlight } = useTheme();
  const ar = language === 'ar';
  const darkMode = isDark || isStarlight;
  return (
    <main className="study-login" dir={ar ? 'rtl' : 'ltr'}>
      <section className="study-login-intro">
        <a href="/" className="study-login-brand">
          <img src="/favicon.png" alt="" width={44} height={44} />
          <span>A-Plus <small>asu.codes</small></span>
        </a>
        <div>
          <h1>{ar ? 'ذاكر الطب خطوة بخطوة' : 'Make your next study session count.'}</h1>
          <p>{ar ? 'بنك أسئلة مستقل ومجاني لطلاب طب عين شمس.' : 'The free, independent study companion for Ain Shams medical students.'}</p>
          <ul>
            <li><BookOpen aria-hidden="true" size={20} />{ar ? 'المذاكرة حسب المقرر والموضوع' : 'Practise by module and topic'}</li>
            <li><ChartNoAxesCombined aria-hidden="true" size={20} />{ar ? 'راجع إجاباتك وتقدمك' : 'Review answers and track progress'}</li>
            <li><Layers aria-hidden="true" size={20} />{ar ? 'راجع المحاضرات باستخدام أنكي' : 'Review lecture material with Anki'}</li>
          </ul>
        </div>
      </section>
      <section className="study-login-access" aria-label={ar ? 'تسجيل الدخول' : 'Sign in'}>
        <div className={darkMode ? 'clerk-dark-theme-container' : undefined}>
          <SignIn
            routing="virtual"
            appearance={{
              baseTheme: darkMode ? dark : undefined,
              variables: { colorPrimary: '#2743ff', borderRadius: '10px' },
              elements: {
                rootBox: 'w-full max-w-full',
                headerLogo: 'hidden',
                socialButtonsBlockButton: 'min-h-11',
                formFieldInput: 'min-h-11',
                formButtonPrimary: 'min-h-11',
              },
            }}
          />
        </div>
        <nav className="study-login-links" aria-label={ar ? 'روابط المشروع' : 'Project links'}>
          <a href="/support">{ar ? 'ادعم المشروع' : 'Support the project'}</a>
          <a href="/privacy">{ar ? 'الخصوصية' : 'Privacy'}</a>
          <a href="/disclaimer">{ar ? 'إخلاء المسؤولية' : 'Medical disclaimer'}</a>
        </nav>
      </section>
    </main>
  );
}
