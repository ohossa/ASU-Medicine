import { PortalFooter } from './PortalFooter';
import { ChevronRight, ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useLanguage } from '../hooks/useLanguage';

export interface Crumb {
  label: string;
  onClick?: () => void;
}

export function PortalShell({ crumbs, children, userButton, hideFooter }: { crumbs: Crumb[]; children: ReactNode; userButton?: ReactNode; hideFooter?: boolean }) {
  const { language } = useLanguage();
  
  return (
    <div className="study-shell min-h-screen font-body">
      <header data-portal-toolbar className="study-toolbar">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 lg:px-8 relative">
          <div className="flex min-w-0 items-center gap-2.5">
            {crumbs[0]?.onClick && <button type="button" onClick={crumbs[0].onClick} aria-label={language === "ar" ? `عودة إلى ${crumbs[0].label}` : `Back to ${crumbs[0].label}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border md:hidden"><ArrowLeft size={18}/></button>}
            <a href="/" className="flex min-h-11 min-w-0 items-center gap-2 text-inherit no-underline hover:opacity-90 transition-opacity" title="A-Plus (asu.codes) Home">
              <img src="/favicon.png" alt="" width={32} height={32} className="w-8 h-8 rounded-lg shadow-sm shrink-0 object-contain" />
              <div className="flex min-w-0 flex-col items-start leading-tight">
                <span className="font-heading font-extrabold tracking-tight text-[14px] sm:text-[15px] text-zinc-900 dark:text-zinc-100">
                  A-Plus
                </span>
                <span className="text-[10px] font-mono tracking-wide text-[var(--study-muted)] leading-none">
                  asu.codes
                </span>
              </div>
            </a>
          </div>
          <nav aria-label={language === "ar" ? "مسار الصفحة" : "Breadcrumb"} className="hidden min-w-0 flex-wrap items-center justify-center gap-1.5 text-sm text-[var(--study-muted)] md:flex">
            {crumbs.map((c, i) => (
              <span key={c.label} className="flex items-center gap-1.5">
                {i > 0 && <ChevronRight size={13} className={`opacity-50 ${language === 'ar' ? 'rotate-180' : ''}`} />}
                {c.onClick ? (
                  <button onClick={c.onClick} className="min-h-11 cursor-pointer px-1 text-inherit hover:underline">
                    {c.label}
                  </button>
                ) : (
                  <span aria-current="page" className="font-semibold text-[var(--study-ink)]">{c.label}</span>
                )}
              </span>
            ))}
          </nav>
          
          <div className="flex items-center gap-2.5">
            {userButton && <div className="flex min-h-11 min-w-11 shrink-0 items-center justify-center">{userButton}</div>}
          </div>
        </div>
      </header>

      {children}

      {!hideFooter && <PortalFooter />}

    </div>
  );
}
