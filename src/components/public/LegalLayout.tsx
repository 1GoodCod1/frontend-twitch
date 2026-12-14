import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LanguageSwitcher } from '../LanguageSwitcher';
import { Container, PublicFooter, PublicNav, PublicPage } from './PublicChrome';

export interface LegalSection {
  title: string;
  body: ReactNode;
}

interface LegalLayoutProps {
  updated: string;
  title: string;
  intro: string;
  sections: LegalSection[];
  homeLabel: string;
}

const slug = (i: number) => `section-${i + 1}`;

/**
 * Разворот с документом: слева — липкое оглавление (на широких экранах),
 * справа — пронумерованные разделы. Один макет на «Политику» и «Условия».
 */
export function LegalLayout({ updated, title, intro, sections, homeLabel }: LegalLayoutProps) {
  return (
    <PublicPage>
      <PublicNav width="xl">
        <LanguageSwitcher tone="soft" />
      </PublicNav>

      <main className="flex-1">
        <Container width="xl" className="py-12 sm:py-16">
          <div className="vl-rise max-w-3xl">
            <span className="text-xs text-shade">{updated}</span>
            <h1 className="mt-2 font-sans text-2xl font-bold tracking-tight text-mist sm:text-3xl">{title}</h1>
            <p className="mt-4 text-[15px] leading-[1.8] text-haze">{intro}</p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-14">
            {/* Оглавление */}
            <aside className="hidden lg:block">
              <nav className="sticky top-28">
                <p className="font-num text-[10px] uppercase tracking-[0.16em] text-shade">01 —
                  {String(sections.length).padStart(2, '0')}
                </p>
                <ol className="mt-4 space-y-1">
                  {sections.map((s, i) => (
                    <li key={s.title}>
                      <a
                        href={`#${slug(i)}`}
                        className="flex gap-3 rounded-xl px-3 py-2 text-[13px] leading-snug text-haze transition-colors hover:bg-mist/[0.05] hover:text-mist"
                      >
                        <span className="font-num text-[11px] text-shade">{String(i + 1).padStart(2, '0')}</span>
                        <span className="min-w-0">{s.title}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            </aside>

            {/* Разделы */}
            <div className="min-w-0 space-y-4">
              {sections.map((s, i) => (
                <section
                  key={s.title}
                  id={slug(i)}
                  className="scroll-mt-28 rounded-2xl bg-[var(--hud-bg-solid)] p-6 sm:p-8"
                >
                  <div className="flex items-baseline gap-4">
                    <span className="font-num text-sm font-semibold text-peach">{String(i + 1).padStart(2, '0')}</span>
                    <h2 className="font-sans text-lg font-bold tracking-tight text-mist">{s.title}</h2>
                  </div>
                  <div className="mt-4 space-y-3 pl-0 text-[14.5px] leading-[1.8] text-haze sm:pl-9">{s.body}</div>
                </section>
              ))}

              <div className="pt-4">
                <Link
                  to="/"
                  className="inline-flex items-center gap-2 text-sm text-peach transition-colors hover:text-mist"
                >
                  {homeLabel}
                </Link>
              </div>
            </div>
          </div>
        </Container>
      </main>

      <PublicFooter width="xl">
        <span className="mx-auto">{title}</span>
      </PublicFooter>
    </PublicPage>
  );
}
