import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { VibeLootLogo } from '../components/VibeLootLogo';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { PublicGiveawayBackground } from '../components/public-giveaway/PublicGiveawayBackground';
import { btnPrimary, btnPrimaryShine, labelCls, panel } from '../components/public-giveaway/publicGiveawayUi';
import SupportModal from '../components/SupportModal';

export default function WelcomePage() {
  const { t } = useTranslation();
  const [showSupportModal, setShowSupportModal] = useState(false);

  const modes = [
    { tag: t('welcome.modeQuickTag'), title: t('welcome.modeQuickTitle'), desc: t('welcome.modeQuickDesc'), href: '/' },
    { tag: t('welcome.modeStreamerTag'), title: t('welcome.modeStreamerTitle'), desc: t('welcome.modeStreamerDesc'), href: '/streamer/login' },
    { tag: t('welcome.modeStatsTag'), title: t('welcome.modeStatsTitle'), desc: t('welcome.modeStatsDesc'), href: '/stats' },
  ] as const;

  const flow = [
    t('welcome.flow1'),
    t('welcome.flow2'),
    t('welcome.flow3'),
  ] as const;

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#101119] text-zinc-400">
      <PublicGiveawayBackground />

      <div className="relative z-10 flex min-h-screen flex-col">
        <nav className="sticky top-0 z-50 border-b border-black/40 bg-[#101119]/80 backdrop-blur-xl">
          <div className="container mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
            <VibeLootLogo to="/" size="md" />
            <div className="flex items-center gap-3">
              <Link to="/" className="text-sm text-zinc-500 transition-colors hover:text-white">
                {t('welcome.navQuick')}
              </Link>
              <LanguageSwitcher />
            </div>
          </div>
        </nav>

        <main className="container mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
          <header className="mb-14 border-b border-white/[0.06] pb-12">
            <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-600">{t('welcome.kicker')}</p>
            <h1 className="mb-5 text-3xl font-black leading-tight text-white sm:text-[2.35rem]">{t('welcome.heroTitle')}</h1>
            <p className="max-w-xl text-[15px] leading-[1.7] text-zinc-500">{t('welcome.heroLead')}</p>
            <div className="mt-8">
              <Link to="/" className={`${btnPrimary} inline-flex px-7 py-3`}>
                <span className={btnPrimaryShine} />
                {t('welcome.ctaQuick')}
              </Link>
            </div>
          </header>

          <section className="mb-10">
            <p className={labelCls}>{t('welcome.modesTitle')}</p>
            <ul className="mt-4 divide-y divide-white/[0.06] rounded-lg border border-white/[0.06] bg-[#1a1b26]/50">
              {modes.map((m) => (
                <li key={m.tag}>
                  <Link
                    to={m.href}
                    className="group block px-5 py-4 transition-colors hover:bg-white/[0.02] sm:px-6 sm:py-5"
                  >
                    <div className="mb-1 flex items-baseline justify-between gap-3">
                      <span className="font-mono text-[10px] uppercase tracking-widest text-twitch-purple/80">{m.tag}</span>
                      <span className="text-zinc-600 transition-colors group-hover:text-zinc-400">→</span>
                    </div>
                    <h2 className="mb-1 text-base font-bold text-zinc-100">{m.title}</h2>
                    <p className="text-sm leading-relaxed text-zinc-500">{m.desc}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className={`${panel} mb-10 p-6 sm:p-7`}>
            <p className={labelCls}>{t('welcome.flowTitle')}</p>
            <ol className="mt-5 space-y-0">
              {flow.map((line, i) => (
                <li key={i} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < flow.length - 1 && (
                    <span className="absolute left-[11px] top-7 bottom-0 w-px bg-white/10" aria-hidden />
                  )}
                  <span className="relative z-[1] mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#0e0f17] font-mono text-[11px] font-bold text-twitch-purple ring-1 ring-white/10">
                    {i + 1}
                  </span>
                  <p className="pt-0.5 text-sm leading-relaxed text-zinc-400">{line}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className={`${panel} mb-12 p-6 sm:p-7`}>
            <p className={labelCls}>{t('welcome.noteTitle')}</p>
            <p className="mt-3 text-sm leading-relaxed text-zinc-500">{t('welcome.noteBody')}</p>
          </section>

          <div className="flex flex-col items-start gap-6 border-t border-white/[0.06] pt-10 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => setShowSupportModal(true)}
              className="text-sm text-zinc-500 underline decoration-zinc-700 underline-offset-4 transition-colors hover:text-zinc-300"
            >
              {t('public.supportProject')}
            </button>
            <p className="text-xs text-zinc-600">{t('welcome.footerCopyright')}</p>
          </div>
        </main>

        {showSupportModal && <SupportModal onClose={() => setShowSupportModal(false)} />}

        <footer className="border-t border-black/40 py-6">
          <div className="container mx-auto flex max-w-3xl justify-center gap-6 px-4 text-[11px] font-bold uppercase tracking-widest text-zinc-600">
            <Link to="/privacy" className="transition-colors hover:text-zinc-400">{t('public.footerPrivacy')}</Link>
            <Link to="/terms" className="transition-colors hover:text-zinc-400">{t('public.footerTerms')}</Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
