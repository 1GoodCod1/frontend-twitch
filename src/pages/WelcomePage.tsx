import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { VibeLootLogo } from '../components/VibeLootLogo';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import SupportModal from '../components/SupportModal';

const glassCard =
  'rounded-xl border border-white/[0.06] bg-[#16171d]/60 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.5)] backdrop-blur-2xl';

const FEATURE_ICONS = [
  (
    <svg key="bolt" className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
  ),
  (
    <svg key="panel" className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
    </svg>
  ),
  (
    <svg key="chart" className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  ),
  (
    <svg key="shield" className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  ),
];

export default function WelcomePage() {
  const { t } = useTranslation();
  const [showSupportModal, setShowSupportModal] = useState(false);

  const features = [
    { titleKey: 'welcome.featureQuickTitle', descKey: 'welcome.featureQuickDesc', accent: 'from-twitch-purple/20 to-violet-600/5 text-twitch-purple' },
    { titleKey: 'welcome.featureStreamerTitle', descKey: 'welcome.featureStreamerDesc', accent: 'from-cyan-500/15 to-sky-600/5 text-cyan-400' },
    { titleKey: 'welcome.featureStatsTitle', descKey: 'welcome.featureStatsDesc', accent: 'from-emerald-500/15 to-teal-600/5 text-emerald-400' },
    { titleKey: 'welcome.featureFairTitle', descKey: 'welcome.featureFairDesc', accent: 'from-amber-500/15 to-orange-600/5 text-amber-400' },
  ] as const;

  const steps = [
    { n: '01', titleKey: 'welcome.step1Title', descKey: 'welcome.step1Desc' },
    { n: '02', titleKey: 'welcome.step2Title', descKey: 'welcome.step2Desc' },
    { n: '03', titleKey: 'welcome.step3Title', descKey: 'welcome.step3Desc' },
  ] as const;

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#0a0b10] text-zinc-400 selection:bg-twitch-purple/30 selection:text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(124,58,237,0.14),transparent_70%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_100%_50%,rgba(45,212,191,0.06),transparent_55%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_50%_at_0%_80%,rgba(139,92,246,0.07),transparent_60%)]" />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col">
        <nav className="sticky top-0 z-50 border-b border-white/[0.05] bg-[#0a0b10]/70 backdrop-blur-xl">
          <div className="container mx-auto flex h-16 items-center justify-between px-4 sm:px-8">
            <VibeLootLogo to="/" size="md" />
            <div className="flex items-center gap-4">
              <Link
                to="/"
                className="hidden rounded-lg border border-twitch-purple/30 bg-twitch-purple/10 px-4 py-2 text-sm font-bold text-twitch-purple transition-all hover:bg-twitch-purple/20 sm:inline"
              >
                {t('welcome.ctaQuick')}
              </Link>
              <LanguageSwitcher />
            </div>
          </div>
        </nav>

        <main className="container mx-auto max-w-5xl flex-1 px-4 py-16 sm:py-24">
          <header className="mb-20 text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-twitch-purple/25 bg-twitch-purple/5 px-3 py-1">
              <span className="flex h-2 w-2 rounded-full bg-twitch-purple shadow-[0_0_8px_rgba(145,70,255,0.8)]" />
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-twitch-purple/90">{t('welcome.badge')}</span>
            </div>
            <h1 className="mb-6 text-4xl font-black tracking-tight text-white sm:text-6xl">
              <span className="bg-gradient-to-r from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent">
                {t('welcome.heroTitle')}
              </span>
            </h1>
            <p className="mx-auto mb-4 max-w-2xl text-lg font-semibold text-zinc-300 sm:text-xl">{t('welcome.heroSubtitle')}</p>
            <p className="mx-auto max-w-2xl text-base leading-relaxed text-zinc-500">{t('welcome.heroDesc')}</p>
            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-lg bg-[#9146ff] px-8 py-4 text-sm font-black uppercase tracking-widest text-white shadow-[0_16px_40px_-12px_rgba(145,70,255,0.55)] transition-all hover:bg-[#7c3aed] active:scale-[0.98]"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                {t('welcome.ctaQuick')}
              </Link>
              <p className="max-w-xs text-center text-xs text-zinc-600 sm:text-left">{t('welcome.ctaQuickHint')}</p>
            </div>
          </header>

          <section className={`${glassCard} mb-16 p-8 sm:p-10`}>
            <h2 className="mb-4 text-sm font-black uppercase tracking-[0.18em] text-twitch-purple">{t('welcome.sectionWhatTitle')}</h2>
            <p className="text-base leading-relaxed text-zinc-400 sm:text-lg">{t('welcome.sectionWhatBody')}</p>
          </section>

          <section className="mb-16">
            <h2 className="mb-8 text-center text-2xl font-black text-white sm:text-3xl">{t('welcome.featuresTitle')}</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              {features.map((f, i) => (
                <article
                  key={f.titleKey}
                  className={`${glassCard} group relative overflow-hidden p-6 transition-all hover:border-white/10`}
                >
                  <div className={`mb-4 inline-flex rounded-lg bg-gradient-to-br p-3 ${f.accent}`}>{FEATURE_ICONS[i]}</div>
                  <h3 className="mb-2 text-lg font-bold text-white">{t(f.titleKey)}</h3>
                  <p className="text-sm leading-relaxed text-zinc-500">{t(f.descKey)}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="mb-16">
            <h2 className="mb-10 text-center text-2xl font-black text-white sm:text-3xl">{t('welcome.howTitle')}</h2>
            <div className="grid gap-6 md:grid-cols-3">
              {steps.map((s) => (
                <div key={s.n} className={`${glassCard} relative p-6`}>
                  <span className="mb-4 block font-mono text-3xl font-black text-twitch-purple/40">{s.n}</span>
                  <h3 className="mb-2 font-bold text-white">{t(s.titleKey)}</h3>
                  <p className="text-sm leading-relaxed text-zinc-500">{t(s.descKey)}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="mb-20">
            <Link
              to="/stats"
              className={`${glassCard} group block p-8 transition-all hover:border-cyan-500/20 sm:p-10`}
            >
              <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-left">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-500/80">{t('welcome.statsBadge')}</p>
                  <h2 className="mb-3 text-2xl font-black text-white">{t('welcome.statsCardTitle')}</h2>
                  <p className="max-w-xl text-sm leading-relaxed text-zinc-500">{t('welcome.statsCardDesc')}</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-6 py-3 text-sm font-bold text-cyan-300 transition-all group-hover:bg-cyan-500/20">
                  {t('welcome.statsCardLink')}
                  <svg className="h-4 w-4 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </span>
              </div>
            </Link>
          </section>

          <section className="mb-16 flex justify-center">
            <button
              type="button"
              onClick={() => setShowSupportModal(true)}
              className="group flex items-center gap-3 rounded-full border border-amber-500/20 bg-amber-500/[0.02] px-8 py-4 text-sm font-bold text-amber-500/80 transition-all hover:border-amber-500/40 hover:bg-amber-500/[0.05] hover:text-amber-400 active:scale-95"
            >
              <svg className="h-5 w-5 animate-pulse fill-amber-500" viewBox="0 0 24 24" aria-hidden>
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
              <span>{t('public.supportProject')}</span>
            </button>
          </section>
        </main>

        {showSupportModal && <SupportModal onClose={() => setShowSupportModal(false)} />}

        <footer className="border-t border-white/[0.05] bg-[#0a0b10]/80 py-10">
          <div className="container mx-auto flex flex-col items-center justify-between gap-6 px-4 text-xs text-zinc-600 md:flex-row">
            <div>{t('welcome.footerCopyright')}</div>
            <div className="flex gap-6 font-bold uppercase tracking-widest">
              <Link to="/privacy" className="transition-colors hover:text-zinc-400">{t('public.footerPrivacy')}</Link>
              <Link to="/terms" className="transition-colors hover:text-zinc-400">{t('public.footerTerms')}</Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
