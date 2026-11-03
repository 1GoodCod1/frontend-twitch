import { useMemo, type SubmitEvent } from 'react';
import { PanelHeading } from './PanelHeading';
import { BoltIcon } from '../public-giveaway/PublicGiveawayIcons';
import { useTranslation } from 'react-i18next';
import { GiveawayType, type GiveawayRulesDto } from '../../api/giveaways.api';
import type { GiveawayFormData } from '../../types/streamer-dashboard';
import {
  btnLaunch,
  glassPanel,
  inputDashboard,
  inputDashboardSm,
} from './dashboardUi';

/** Подпись поля с порядковым номером шага (01, 02…). */
function StepLabel({ n, children }: { n?: string; children: React.ReactNode }) {
  return (
    <div className="mb-2 flex min-w-0 items-center gap-2">
      {n && <span className="font-num text-[11px] font-semibold tabular-nums text-peach">{n}</span>}
      <span className="truncate text-[10px] font-bold uppercase tracking-[0.16em] text-shade">{children}</span>
      {n && <span className="h-px min-w-4 flex-1 bg-line/70" aria-hidden />}
    </div>
  );
}

const KeyGlyph = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden>
    <circle cx="8" cy="15" r="4" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M10.85 12.15 19 4m-3 3 2 2m-4.5-.5 2 2" />
  </svg>
);

const ChatGlyph = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden>
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M4 5h16v10H9l-5 4V5zm4 4h8m-8 3h5"
    />
  </svg>
);

const ClockGlyph = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="8.5" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 7.5V12l3 2" />
  </svg>
);

interface GiveawayParamsFormProps {
  formData: GiveawayFormData;
  setFormData: React.Dispatch<React.SetStateAction<GiveawayFormData>>;
  /** Количество активных розыгрышей (0, 1 или 2). Кнопка «Запустить» только при 0. */
  activeGiveawaysCount: number;
  onHandleCreate: (e: SubmitEvent<HTMLFormElement>) => void;
}

export default function GiveawayParamsForm({
  formData,
  setFormData,
  activeGiveawaysCount,
  onHandleCreate,
}: GiveawayParamsFormProps) {
  const { t } = useTranslation();
  const labelClass = 'mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-shade';

  const entryModes = useMemo(
    () =>
      [
        { id: 'keyword' as const, label: t('giveawayForm.modeKeyword') },
        { id: 'any_message' as const, label: t('giveawayForm.modeAnyMessage') },
      ] as const,
    [t],
  );

  const ruleToggles = useMemo(
    () =>
      [
        { id: 'subOnly', label: t('giveawayForm.subOnly'), key: 'subOnly' as const },
        { id: 'excludeVip', label: t('giveawayForm.excludeVip'), key: 'excludeVip' as const },
        { id: 'excludeMod', label: t('giveawayForm.excludeMod'), key: 'excludeMod' as const },
      ] as const,
    [t],
  );

  return (
    <section
      className={`${glassPanel} vl-topline relative flex h-full min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden p-6`}
    >
      <PanelHeading
        icon={<BoltIcon className="h-5 w-5" />}
        tone="peach"
        title={t('giveawayForm.title')}
        className="mb-6"
      />
      <form onSubmit={onHandleCreate} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overflow-x-hidden pr-0.5 pb-10 custom-scrollbar">
          <div className="space-y-6">
            <div>
              <StepLabel n="01">{t('giveawayForm.entryMode')}</StepLabel>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t('giveawayForm.entryMode')}>
                {entryModes.map((mode) => {
                  const active = formData.entryMode === mode.id;
                  return (
                    <label
                      key={mode.id}
                      className={`group relative cursor-pointer overflow-hidden rounded-lg border px-3 py-3 transition-colors ${
                        active
                          ? 'border-kick bg-kick-soft shadow-[0_10px_30px_-18px_rgba(115,180,238,0.65)]'
                          : 'border-line bg-veil/40 hover:border-kick/45 hover:bg-veil/70'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="relative flex h-4 w-4 shrink-0 items-center justify-center">
                          <input
                            type="radio"
                            name="entryMode"
                            checked={active}
                            onChange={() => setFormData({ ...formData, entryMode: mode.id })}
                            className="peer h-4 w-4 appearance-none rounded-full border border-line bg-transparent transition-colors checked:border-kick checked:bg-kick"
                          />
                          <span className="pointer-events-none absolute h-1.5 w-1.5 scale-0 rounded-full bg-white transition-transform peer-checked:scale-100" />
                        </span>
                        <span className={`min-w-0 truncate text-sm font-semibold ${active ? 'text-mist' : 'text-haze'}`}>
                          {mode.label}
                        </span>
                        <span
                          className={`ml-auto shrink-0 transition-colors ${active ? 'text-peach' : 'text-shade group-hover:text-haze'}`}
                          aria-hidden
                        >
                          {mode.id === 'keyword' ? <KeyGlyph /> : <ChatGlyph />}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
              {formData.entryMode === 'keyword' && (
                <div className="relative mt-2.5">
                  <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center font-mono text-sm text-peach" aria-hidden>
                    &gt;
                  </span>
                  <input
                    type="text"
                    value={formData.keyword}
                    onChange={(e) => setFormData({ ...formData, keyword: e.target.value })}
                    className={`${inputDashboard} pl-8 font-mono`}
                    placeholder={t('giveawayForm.keywordPlaceholder')}
                  />
                </div>
              )}
            </div>

            <div>
              <div className="grid grid-cols-2 gap-3">
                <div className="w-full">
                  <StepLabel n="02">{t('giveawayForm.winnersCount')}</StepLabel>
                  <div
                    className="grid grid-cols-3 gap-1 rounded-lg border border-line/80 bg-veil/70 p-1"
                    role="radiogroup"
                    aria-label={t('giveawayForm.winnersCount')}
                  >
                    {[1, 2, 3].map((n) => {
                      const active = formData.winnerCount === n;
                      return (
                        <button
                          key={n}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setFormData({ ...formData, winnerCount: Math.min(3, Math.max(1, n)) })}
                          className={`rounded-md py-1.5 font-num text-sm font-semibold tabular-nums transition-colors ${
                            active ? 'bg-kick text-dusk' : 'text-haze hover:bg-mist/[0.05] hover:text-mist'
                          }`}
                        >
                          {n}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-shade">
                    {t('giveawayForm.winnersLimit')}
                  </p>
                </div>

                <div>
                  <StepLabel>{t('giveawayForm.durationMin')}</StepLabel>
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-shade" aria-hidden>
                      <ClockGlyph />
                    </span>
                    <input
                      type="number"
                      min={0}
                      placeholder="—"
                      aria-label={t('giveawayForm.durationMin')}
                      value={formData.duration ?? ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        setFormData({ ...formData, duration: v === '' ? undefined : parseInt(v) || undefined });
                      }}
                      className={`${inputDashboard} pl-10 font-num tabular-nums`}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <details className="group/advanced">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl border border-mist/15 bg-mist/[0.04] px-4 py-3 text-sm font-medium text-mist transition-colors hover:border-peach/50 hover:bg-peach/[0.06] marker:content-none group-open/advanced:border-peach/40 group-open/advanced:bg-peach/[0.08] [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-3">
                <span className="font-num text-[11px] font-semibold tabular-nums text-peach">03</span>
                {t('giveawayForm.advanced')}
              </span>
              <svg
                className="h-4 w-4 shrink-0 text-haze transition-transform group-open/advanced:rotate-180 group-open/advanced:text-peach"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </summary>
            <div className="mt-3 space-y-4 rounded-lg border border-line-soft bg-veil/30 p-4">
            <div>
              <label className="flex cursor-not-allowed items-center gap-3 opacity-45" aria-disabled="true">
                <div className="relative flex h-5 w-5 items-center justify-center">
                  <input
                    type="radio"
                    name="entryMode"
                    disabled
                    checked={false}
                    readOnly
                    className="h-5 w-5 appearance-none rounded-full border border-mist/10 bg-mist/[0.02]"
                  />
                </div>
                <span className="text-xs font-bold text-shade">{t('giveawayForm.modeChannelPoints')}</span>
                <span className="rounded-full border border-mist/15 px-2 py-0.5 font-num text-[10px] uppercase tracking-[0.12em] text-shade">
                  {t('giveawayForm.beta')}
                </span>
              </label>
            </div>
            <label className="group flex cursor-pointer items-center gap-3">
              <div className="relative flex h-5 w-5 items-center justify-center">
                <input
                  type="checkbox"
                  checked={formData.type === GiveawayType.FM}
                  onChange={(e) =>
                    setFormData({ ...formData, type: e.target.checked ? GiveawayType.FM : GiveawayType.CHAT })
                  }
                  className="peer h-5 w-5 appearance-none rounded-lg border border-mist/10 bg-mist/[0.02] transition-colors checked:border-peach checked:bg-peach"
                />
                <svg
                  className="pointer-events-none absolute h-3 w-3 scale-0 text-mist transition-transform peer-checked:scale-100"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={4} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <span className="text-xs font-bold text-shade transition-colors group-hover:text-mist peer-checked:text-mist">
                {t('giveawayForm.typeFm')}
              </span>
            </label>
            <h3 className={labelClass}>{t('giveawayForm.rulesTitle')}</h3>
            <div className="grid grid-cols-1 gap-3 min-[22rem]:grid-cols-3">
              <div>
                <label className="mb-1 block text-[9px] font-bold uppercase tracking-[0.16em] text-shade">
                  {t('giveawayForm.followDays')}
                </label>
                <input
                  type="number"
                  min={1}
                  value={formData.rules?.followWithinDays ?? ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      rules: {
                        ...(formData.rules ?? {}),
                        followWithinDays: e.target.value ? parseInt(e.target.value, 10) : undefined,
                      } satisfies GiveawayRulesDto,
                    })
                  }
                  className={inputDashboardSm}
                  placeholder="—"
                />
              </div>
              <div>
                <label className="mb-1 block text-[9px] font-bold uppercase tracking-[0.16em] text-shade">
                  {t('giveawayForm.accountAge')}
                </label>
                <input
                  type="number"
                  min={0}
                  value={formData.rules?.accountAgeDaysMin ?? ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      rules: {
                        ...(formData.rules ?? {}),
                        accountAgeDaysMin: e.target.value ? parseInt(e.target.value, 10) : undefined,
                      } satisfies GiveawayRulesDto,
                    })
                  }
                  className={inputDashboardSm}
                  placeholder="—"
                />
              </div>
              <div>
                <label className="mb-1 block text-[9px] font-bold uppercase tracking-[0.16em] text-shade">
                  {t('giveawayForm.messagesMin')}
                </label>
                <input
                  type="number"
                  min={0}
                  value={formData.rules?.messagesMin ?? ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      rules: {
                        ...(formData.rules ?? {}),
                        messagesMin: e.target.value ? parseInt(e.target.value, 10) : undefined,
                      } satisfies GiveawayRulesDto,
                    })
                  }
                  className={inputDashboardSm}
                  placeholder="—"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3">
              {ruleToggles.map((rule) => (
                <label key={rule.id} className="group flex cursor-pointer items-center gap-3">
                  <div className="relative flex h-5 w-5 items-center justify-center">
                    <input
                      type="checkbox"
                      checked={(formData.rules as Record<string, boolean>)?.[rule.key] ?? false}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          rules: { ...(formData.rules ?? {}), [rule.key]: e.target.checked } as GiveawayRulesDto,
                        })
                      }
                      className="peer h-5 w-5 appearance-none rounded-lg border border-mist/10 bg-mist/[0.02] transition-colors checked:border-peach checked:bg-peach"
                    />
                    <svg
                      className="pointer-events-none absolute h-3 w-3 scale-0 text-mist transition-transform peer-checked:scale-100"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={4} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <span className="text-xs font-bold text-shade transition-colors group-hover:text-mist peer-checked:text-mist">
                    {rule.label}
                  </span>
                </label>
              ))}
            </div>
            </div>
          </details>
        </div>

        <div className="shrink-0 border-t border-line/60 pt-5">
          {activeGiveawaysCount === 0 && (
            <button type="submit" className={`${btnLaunch} group inline-flex items-center justify-center gap-2`}>
              <BoltIcon className="h-4 w-4" />
              {t('giveawayForm.startButton')}
            </button>
          )}
          {activeGiveawaysCount === 1 && (
            <div className="flex items-center justify-center gap-2.5 rounded-lg border border-dashed border-kick/30 bg-kick-soft/50 p-3 text-center">
              <span className="vl-pulse h-1.5 w-1.5 shrink-0 rounded-full bg-peach" aria-hidden />
              <p className="text-xs font-medium normal-case tracking-normal text-haze">
                {t('giveawayForm.hintCreateAnother')}
              </p>
            </div>
          )}
          {activeGiveawaysCount >= 2 && (
            <div className="rounded-xl bg-plum border border-mist/5 p-4 text-center opacity-50">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-shade">
                {t('giveawayForm.hintMaxTwo')}
              </p>
            </div>
          )}
        </div>
      </form>
    </section>
  );
}
