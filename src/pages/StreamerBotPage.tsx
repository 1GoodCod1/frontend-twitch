import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { channelBotApi, type ChannelBotStatus, type WatchtimeStatus } from '../api/channelBot.api';
import { CabinetArt } from '../components/streamer/CabinetArt';
import { useAuthStore } from '../store/authStore';
import { hudSound } from '../utils/hudSound';

type Feature = 'watchtime' | 'streak' | 'commands';

const FEATURE_ICON: Record<Feature, string> = {
  watchtime: 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  streak: 'M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3-1-3 1-6 1-8.5z',
  commands: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.3A8 8 0 1 1 21 12zM9 9.5h6M9 13h4',
};

const WT_TONE: Record<WatchtimeStatus, string> = {
  ok: 'bg-mint/15 text-mint',
  offline: 'bg-white/[0.06] text-shade',
  noscope: 'bg-amber-400/15 text-amber-300',
  error: 'bg-rose/15 text-rose',
  unknown: 'bg-white/[0.06] text-shade',
};

/** Переключатель: rounded-full не срезается .stv-shell, поэтому форма сохраняется */
function Switch({ on, disabled, onChange, label, big = false }: { on: boolean; disabled?: boolean; onChange: () => void; label: string; big?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`relative shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        big ? 'h-8 w-14' : 'h-6 w-11'
      } ${on ? 'bg-kick' : 'bg-white/[0.12]'}`}
    >
      <span
        className={`absolute left-0 top-1 rounded-full bg-white shadow transition-transform ${big ? 'h-6 w-6' : 'h-4 w-4'} ${
          on ? (big ? 'translate-x-7' : 'translate-x-6') : 'translate-x-1'
        }`}
      />
    </button>
  );
}

type StepKey = 'ready' | 'enabled' | 'mod' | 'send' | 'viewers';

/** Кружок шага: галочка — готово, номер с кольцом — следующий шаг, крестик — ошибка */
function StepDot({ state, n }: { state: 'ok' | 'current' | 'todo' | 'error'; n: number }) {
  const cls =
    state === 'ok'
      ? 'bg-mint text-[#071912]'
      : state === 'error'
        ? 'bg-rose text-white'
        : state === 'current'
          ? 'bg-kick/15 text-peach ring-2 ring-[var(--color-kick)]'
          : 'bg-white/[0.06] text-shade';
  return (
    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-num text-[13px] font-black ${cls}`}>
      {state === 'ok' ? '✓' : state === 'error' ? '!' : n}
    </span>
  );
}

function Pill({ tone, children }: { tone: string; children: ReactNode }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-bold ${tone}`}>{children}</span>;
}

export default function StreamerBotPage() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<ChannelBotStatus | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  const [, tick] = useState(0);
  const isAdmin = useAuthStore((s) => s.user?.role === 'ADMIN' && s.user?.accessRole !== 'ASSISTANT');

  const load = useCallback(async () => {
    setChecking(true);
    try {
      setStatus(await channelBotApi.status());
      setCheckedAt(Date.now());
    } catch {
      toast.error(t('botConnect.modTwitch'));
    } finally {
      setChecking(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  // «проверено N мин назад» обновляется раз в минуту
  useEffect(() => {
    const id = window.setInterval(() => tick((x) => x + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const save = async (body: Partial<Pick<ChannelBotStatus, 'enabled' | 'watchtime' | 'streak' | 'commands'>>) => {
    setBusy(true);
    try {
      setStatus(await channelBotApi.update(body));
      hudSound.click();
    } catch {
      toast.error(t('botConnect.modTwitch'));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!status?.botLogin) return;
    try {
      await navigator.clipboard.writeText(`/mod ${status.botLogin}`);
      toast.success(t('botConnect.copied'));
      hudSound.click();
    } catch {
      toast.error(t('botConnect.modTwitch'));
    }
  };

  const enabled = !!status?.enabled;
  const modOk = status?.moderator === true;
  const ready = enabled && modOk;
  const headline = !enabled ? t('botConnect.statusOff') : modOk ? t('botConnect.statusOn') : t('botConnect.statusWait');
  const headTone = ready ? 'bg-mint/15 text-mint' : enabled ? 'bg-amber-400/15 text-amber-300' : 'bg-white/[0.06] text-shade';

  const wt = status?.watchtimeStatus;
  const steps: { key: StepKey; ok: boolean; error?: boolean }[] = status
    ? [
        { key: 'ready', ok: status.ready },
        { key: 'enabled', ok: enabled },
        { key: 'mod', ok: modOk, error: enabled && status.checkError != null },
        { key: 'send', ok: status.canSend !== false },
        { key: 'viewers', ok: wt !== 'noscope' && wt !== 'error', error: wt === 'error' },
      ]
    : [];
  const doneCount = steps.filter((s) => s.ok).length;
  const allDone = steps.length > 0 && doneCount === steps.length;
  const current = steps.find((s) => !s.ok)?.key ?? null;
  const ago = checkedAt == null ? '' : Math.floor((Date.now() - checkedAt) / 60_000);
  const agoText = ago === '' ? '' : ago === 0 ? t('botConnect.justNow') : `${ago} мин назад`;

  const checkAllBtn = (
    <button
      type="button"
      onClick={() => void load()}
      disabled={checking}
      className="inline-flex h-9 items-center gap-2 rounded-[0.75rem] bg-white/[0.08] px-3.5 text-[13px] font-bold text-mist transition-colors hover:bg-white/[0.12] disabled:opacity-50"
    >
      <svg className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
      </svg>
      {checking ? t('botConnect.checking') : t('botConnect.checkAll')}
    </button>
  );

  const action: ReactNode =
    current === 'ready' ? (
      <p className="text-[13px] text-haze">{t('botConnect.s_readyNo')}</p>
    ) : current === 'enabled' ? (
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-[13px] text-haze">{t('botConnect.s_enabledNo')}</p>
        <button
          type="button"
          disabled={busy}
          onClick={() => void save({ enabled: true })}
          className="h-10 rounded-[0.75rem] bg-kick px-5 text-[13px] font-bold text-[var(--stv-on-accent)] hover:opacity-90 disabled:opacity-50"
        >
          {t('botConnect.connect')}
        </button>
      </div>
    ) : current === 'mod' ? (
      <div className="flex flex-col gap-3">
        <p className="text-[13px] text-haze">{t('botConnect.s_modNo')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <code className="rounded-[0.75rem] bg-white/[0.06] px-3.5 py-2 font-mono text-[15px] font-bold text-mist">/mod {status?.botLogin ?? 'bot'}</code>
          <button type="button" onClick={() => void copy()} className="h-10 rounded-[0.75rem] bg-white/[0.08] px-4 text-[13px] font-bold text-mist hover:bg-white/[0.12]">
            {t('botConnect.copy')}
          </button>
          <button
            type="button"
            disabled={checking}
            onClick={() => void load()}
            className="h-10 rounded-[0.75rem] bg-kick px-5 text-[13px] font-bold text-[var(--stv-on-accent)] hover:opacity-90 disabled:opacity-50"
          >
            {checking ? t('botConnect.checking') : t('botConnect.check')}
          </button>
        </div>
        {status?.checkError === 'scope' && (
          <a href="/auth/twitch" className="text-[12px] font-bold text-peach hover:underline">
            {t('botConnect.relogin')} →
          </a>
        )}
        {status?.checkError === 'twitch' && <p className="text-[12px] text-rose">{t('botConnect.modTwitch')}</p>}
      </div>
    ) : current === 'send' ? (
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-[13px] text-haze">{t('botConnect.s_sendNo')}</p>
        {isAdmin && (
          <a href="/auth/bot/twitch" className="h-10 rounded-[0.75rem] bg-kick px-5 py-2.5 text-[13px] font-bold text-[var(--stv-on-accent)] hover:opacity-90">
            {t('botConnect.reauthBot')}
          </a>
        )}
      </div>
    ) : current === 'viewers' ? (
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-[13px] text-haze">{t('botConnect.s_viewersNo')}</p>
        <a href="/auth/twitch" className="h-10 rounded-[0.75rem] bg-kick px-5 py-2.5 text-[13px] font-bold text-[var(--stv-on-accent)] hover:opacity-90">
          {t('botConnect.relogin')}
        </a>
      </div>
    ) : null;

  const features: { key: Feature; title: string; hint: string; extra?: ReactNode }[] = [
    {
      key: 'watchtime',
      title: t('botConnect.f_watchtime'),
      hint: t('botConnect.f_watchtimeHint'),
      extra: status?.watchtimeStatus ? (
        status.watchtimeStatus === 'noscope' ? (
          <a href="/auth/twitch">
            <Pill tone={WT_TONE.noscope}>{t('botConnect.wt_noscope')}</Pill>
          </a>
        ) : (
          <Pill tone={WT_TONE[status.watchtimeStatus]}>
            {status.watchtimeStatus === 'ok' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint" />}
            {t(`botConnect.wt_${status.watchtimeStatus}`)}
          </Pill>
        )
      ) : null,
    },
    { key: 'streak', title: t('botConnect.f_streak'), hint: t('botConnect.f_streakHint') },
    {
      key: 'commands',
      title: t('botConnect.f_commands'),
      hint: t('botConnect.f_commandsHint'),
      extra: (
        <span className="flex flex-wrap items-center gap-2">
          <Link to="/streamer/commands" className="text-[12px] font-bold text-peach hover:underline">
            {t('botConnect.configure')} →
          </Link>
          {status?.canSend === false && <Pill tone="bg-rose/15 text-rose">{t('botConnect.cantSend')}</Pill>}
        </span>
      ),
    },
  ];

  return (
    <div className="vl-scroll h-full overflow-y-auto px-4 pb-8 pt-6">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3">
        {/* Бот: картинка, имя, статус и главный переключатель */}
        <section className="relative flex items-center gap-5 overflow-hidden rounded-[1.25rem] bg-[var(--hud-bg-solid)] p-5 sm:p-6">
          <span
            className="pointer-events-none absolute -left-10 -top-10 h-56 w-56 rounded-full opacity-[0.18] blur-3xl"
            style={{ background: 'var(--color-kick)' }}
            aria-hidden
          />
          <CabinetArt icon="channel-bot" className="relative h-20 shrink-0 sm:h-24" />
          <div className="relative min-w-0 flex-1">
            <h2 className="text-[26px] font-extrabold leading-tight tracking-tight text-mist">{t('botConnect.title')}</h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {status?.botLogin && <span className="font-mono text-[13px] text-shade">@{status.botLogin}</span>}
              <Pill tone={headTone}>
                {ready && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint" />}
                {checking && !status ? '…' : headline}
              </Pill>
              {ready && <Pill tone="bg-white/[0.06] text-haze">✓ {t('botConnect.modBadge')}</Pill>}
            </div>
          </div>
          <label className="relative flex shrink-0 flex-col items-center gap-1.5">
            <Switch
              big
              on={enabled}
              disabled={!status?.ready || busy}
              onChange={() => void save({ enabled: !enabled })}
              label={t('botConnect.onChannel')}
            />
            <span className="text-[11px] font-semibold text-shade">{t('botConnect.onChannel')}</span>
          </label>
        </section>

        {status && !status.ready && (
          <p className="rounded-[1rem] bg-white/[0.04] px-4 py-3 text-[13px] text-haze">{t('botConnect.notReady')}</p>
        )}

        {/* Подключение: пошаговая проверка, действие для первого невыполненного шага */}
        {status &&
          (allDone ? (
            <section className="flex flex-wrap items-center gap-3 rounded-[1.25rem] bg-[var(--hud-bg-solid)] px-5 py-3.5">
              <StepDot state="ok" n={0} />
              <span className="text-[15px] font-extrabold text-mist">{t('botConnect.setupDone')}</span>
              {agoText && <span className="text-[12px] text-shade">{t('botConnect.checkedAgo', { t: agoText })}</span>}
              <span className="ml-auto">{checkAllBtn}</span>
            </section>
          ) : (
            <section className="rounded-[1.25rem] bg-[var(--hud-bg-solid)] p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-[17px] font-extrabold text-mist">{t('botConnect.setupTitle')}</h3>
                <span className="font-num text-[12px] font-bold text-shade">
                  {t('botConnect.setupProgress', { n: doneCount, total: steps.length })}
                </span>
                <span className="ml-auto flex items-center gap-3">
                  {agoText && <span className="hidden text-[12px] text-shade sm:inline">{t('botConnect.checkedAgo', { t: agoText })}</span>}
                  {checkAllBtn}
                </span>
              </div>

              {/* шаги: на широком экране в линию, на телефоне столбиком */}
              <ol className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-5 sm:gap-0">
                {steps.map((st, i) => {
                  const state = st.ok ? 'ok' : st.error ? 'error' : st.key === current ? 'current' : 'todo';
                  return (
                    <li key={st.key} className="relative flex items-center gap-3 sm:flex-col sm:gap-2 sm:text-center">
                      {i > 0 && (
                        <span
                          className={`absolute right-1/2 top-[18px] hidden h-[2px] w-full sm:block ${steps[i - 1].ok ? 'bg-mint/60' : 'bg-white/[0.08]'}`}
                          aria-hidden
                        />
                      )}
                      <span className="relative">
                        <StepDot state={state} n={i + 1} />
                      </span>
                      <span className={`text-[12px] font-bold ${state === 'current' ? 'text-mist' : state === 'ok' ? 'text-haze' : 'text-shade'}`}>
                        {t(`botConnect.s_${st.key}`)}
                      </span>
                    </li>
                  );
                })}
              </ol>

              {action && <div className="mt-5 rounded-[1rem] bg-white/[0.03] p-4 ring-1 ring-[var(--color-kick)]/30">{action}</div>}
            </section>
          ))}

        {/* Что умеет */}
        <div className={`grid grid-cols-1 gap-3 sm:grid-cols-3 ${ready ? '' : 'opacity-50'}`}>
          {features.map((f) => {
            const on = status ? status[f.key] : false;
            return (
              <section key={f.key} className="flex flex-col gap-3 rounded-[1.25rem] bg-[var(--hud-bg-solid)] p-5">
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={`grid h-11 w-11 place-items-center rounded-[0.9rem] transition-colors ${
                      on && ready ? 'bg-kick/15 text-peach' : 'bg-white/[0.06] text-shade'
                    }`}
                  >
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.9} viewBox="0 0 24 24" aria-hidden>
                      <path strokeLinecap="round" strokeLinejoin="round" d={FEATURE_ICON[f.key]} />
                    </svg>
                  </span>
                  <Switch
                    on={on}
                    disabled={!ready || busy || !status}
                    onChange={() => void save({ [f.key]: !on })}
                    label={f.title}
                  />
                </div>
                <div>
                  <h3 className="text-[15px] font-extrabold text-mist">{f.title}</h3>
                  <p className="mt-1 text-[12px] leading-snug text-shade">{f.hint}</p>
                </div>
                {f.extra && <div className="mt-auto">{f.extra}</div>}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
