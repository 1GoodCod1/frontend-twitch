import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { giveawayTitle } from '../../utils/giveawayTitle';

/**
 * Итог розыгрыша — общий для Plinko, кейса, лототрона и билета.
 * Встаёт поверх сцены, когда выбраны все победители: крупный победитель
 * (или сетка, если их несколько), конфетти и действия.
 */

export type DrawWinner = { name: string; avatar?: string; meta?: string };

const CONFETTI = Array.from({ length: 34 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  return {
    x: Math.round(r(1) * 100),
    delay: Math.round(r(2) * 700),
    dur: 1900 + Math.round(r(3) * 1400),
    drift: Math.round((r(4) - 0.5) * 160),
    spin: Math.round(360 + r(5) * 540) * (r(6) > 0.5 ? 1 : -1),
    w: 6 + Math.round(r(7) * 5),
    tone: i % 4,
  };
});

export function Confetti() {
  return (
    <div className="dr-confetti" aria-hidden>
      {CONFETTI.map((c, i) => (
        <i
          key={i}
          data-tone={c.tone}
          style={{
            left: `${c.x}%`,
            width: c.w,
            height: c.w * 1.6,
            animationDelay: `${c.delay}ms`,
            animationDuration: `${c.dur}ms`,
            ['--dx' as string]: `${c.drift}px`,
            ['--rot' as string]: `${c.spin}deg`,
          }}
        />
      ))}
    </div>
  );
}

function Pic({ name, avatar, className }: { name: string; avatar?: string; className: string }) {
  return (
    <span className={className}>
      {avatar ? <img src={avatar} alt="" draggable={false} /> : <b>{name.trim().charAt(0).toUpperCase() || '?'}</b>}
    </span>
  );
}

export function DrawResult({
  mode,
  icon,
  winners,
  doneLabel,
  onDone,
  onBack,
  onClose,
  extra,
}: {
  /** Название режима: «Plinko», «Кейс»… */
  mode: string;
  icon?: ReactNode;
  winners: DrawWinner[];
  doneLabel: string;
  onDone: () => void;
  /** Спрятать итог и посмотреть на сцену */
  onBack: () => void;
  onClose: () => void;
  /** Подпись под заголовком: сколько было участников и т. п. */
  extra?: string;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const many = winners.length > 1;
  const hero = winners[0];

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(id);
  }, [copied]);

  const copy = () => {
    const text = winners.map((w) => w.name).join(', ');
    void navigator.clipboard?.writeText(text).then(() => setCopied(true), () => {});
  };

  if (!hero) return null;

  return (
    <div className="dr" role="status" aria-live="polite">
      <Confetti />
      <div className="dr-top">
        <span className="dr-mode">
          {icon}
          {mode}
        </span>
        <button type="button" onClick={onClose} className="hud-close" aria-label={t('common.close')}>
          <span className="hidden sm:inline">{t('common.close')} </span>✕
        </button>
      </div>

      <div className="dr-body vl-scroll">
        <div className="dr-kicker">
          <i aria-hidden />
          {many ? t('hud.resultMany', { n: winners.length }) : t('hud.resultOne')}
        </div>
        {extra && <div className="dr-extra">{extra}</div>}

        {many ? (
          <div className={`dr-grid ${winners.length === 2 ? 'is-two' : ''}`}>
            {winners.map((w, i) => (
              <div key={`${w.name}-${i}`} className="dr-card" style={{ animationDelay: `${120 + i * 90}ms` }}>
                <span className="dr-place">{i + 1}</span>
                <Pic name={w.name} avatar={w.avatar} className="dr-card-pic" />
                <div className="dr-card-name" title={w.name}>
                  {w.name}
                </div>
                {w.meta && <div className="dr-card-meta">{w.meta}</div>}
              </div>
            ))}
          </div>
        ) : (
          <div className="dr-hero">
            <span className="dr-halo" aria-hidden />
            <Pic name={hero.name} avatar={hero.avatar} className="dr-pic" />
            <div className="dr-name" title={hero.name}>
              {hero.name}
            </div>
            {hero.meta && <div className="dr-meta">{hero.meta}</div>}
          </div>
        )}
      </div>

      <div className="dr-actions">
        <button type="button" onClick={onBack} className="hud-btn hud-btn-ghost dr-ghost">
          {t('hud.resultBack')}
        </button>
        <button type="button" onClick={copy} className="hud-btn hud-btn-ghost dr-ghost">
          {copied ? t('hud.resultCopied') : many ? t('hud.resultCopyMany') : t('hud.resultCopy')}
        </button>
        <button type="button" onClick={onDone} className="hud-btn dr-main">
          {doneLabel}
        </button>
      </div>
    </div>
  );
}

/** Шапка окон розыгрыша: режим, название, счётчик и «Закрыть» */
export function DrawHead({
  mode,
  icon,
  title,
  right,
  busy,
  onClose,
}: {
  mode: string;
  icon?: ReactNode;
  title?: string;
  right?: ReactNode;
  busy?: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <header className="dh">
      <span className="dh-icon" aria-hidden>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="dh-mode">{mode}</h2>
        {giveawayTitle(title) && <div className="dh-title truncate">{giveawayTitle(title)}</div>}
      </div>
      {right}
      <button type="button" onClick={onClose} disabled={busy} className="hud-close shrink-0" aria-label={t('common.close')}>
        <span className="hidden sm:inline">{t('common.close')} </span>✕
      </button>
    </header>
  );
}

/** Счётчик участников в шапке: живой до старта, зафиксированный после */
export function DrawCount({ live, value, label }: { live: boolean; value: string; label: string }) {
  return (
    <div className={`dh-count ${live ? 'is-live' : 'is-locked'}`}>
      <i aria-hidden />
      <span className="dh-count-label">{label}</span>
      <span key={value} className="dh-count-num">
        {value}
      </span>
    </div>
  );
}

const svg = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

const ICONS = {
  plinko: (
    <svg {...svg}>
      <circle cx="12" cy="4.5" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="8" cy="10" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="16" cy="10" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="15.5" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="12" cy="15.5" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="19.5" cy="15.5" r="1.3" fill="currentColor" stroke="none" />
      <path d="M3 20.5h18" />
    </svg>
  ),
  case: (
    <svg {...svg}>
      <rect x="3" y="7" width="18" height="13" rx="2.5" />
      <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3 12.5h18M11 12.5v2h2v-2" />
    </svg>
  ),
  lotto: (
    <svg {...svg}>
      <circle cx="12" cy="11" r="7.5" />
      <circle cx="9.5" cy="9.5" r="1.6" />
      <circle cx="14.5" cy="12.5" r="1.6" />
      <path d="M9 21h6M12 18.5V21" />
    </svg>
  ),
  ticket: (
    <svg {...svg}>
      <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v8a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2z" />
      <path d="M14 6v12" strokeDasharray="2 2.2" />
    </svg>
  ),
};

export function DrawIcon({ kind }: { kind: keyof typeof ICONS }) {
  return ICONS[kind];
}
