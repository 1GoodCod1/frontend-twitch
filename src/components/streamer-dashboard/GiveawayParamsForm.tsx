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
      className={`${glassPanel} relative flex h-full min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden p-6`}
    >
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-peach/20 to-transparent" />
      <PanelHeading
        icon={<BoltIcon className="h-4 w-4" />}
        tone="peach"
        title={t('giveawayForm.title')}
        className="mb-6"
      />
      <form onSubmit={onHandleCreate} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overflow-x-hidden pr-0.5 pb-10 custom-scrollbar">
          <div className="space-y-4">
            <div>
              <label className={labelClass}>{t('giveawayForm.entryMode')}</label>
              <div className="flex flex-col gap-2.5" role="radiogroup" aria-label={t('giveawayForm.entryMode')}>
                {entryModes.map((mode) => {
                  const active = formData.entryMode === mode.id;
                  return (
                    <label
                      key={mode.id}
                      className={`cursor-pointer rounded-2xl border px-4 py-4 transition-colors ${
                        active
                          ? 'border-peach bg-peach/[0.08]'
                          : 'border-mist/10 bg-mist/[0.03] hover:border-mist/25'
                      }`}
                    >
                      <span className="flex items-center gap-3.5">
                        <span className="relative flex h-6 w-6 shrink-0 items-center justify-center">
                          <input
                            type="radio"
                            name="entryMode"
                            checked={active}
                            onChange={() => setFormData({ ...formData, entryMode: mode.id })}
                            className="peer h-6 w-6 appearance-none rounded-full border-2 border-mist/25 bg-transparent transition-colors checked:border-peach checked:bg-peach"
                          />
                          <span className="pointer-events-none absolute h-2 w-2 scale-0 rounded-full bg-dusk transition-transform peer-checked:scale-100" />
                        </span>
                        <span className={`text-base font-semibold ${active ? 'text-mist' : 'text-haze'}`}>
                          {mode.label}
                        </span>
                      </span>
                      {mode.id === 'keyword' && active && (
                        <input
                          type="text"
                          value={formData.keyword}
                          onChange={(e) => setFormData({ ...formData, keyword: e.target.value })}
                          onClick={(e) => e.stopPropagation()}
                          className={`${inputDashboard} mt-3.5`}
                          placeholder={t('giveawayForm.keywordPlaceholder')}
                        />
                      )}
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="w-full">
              <label className={labelClass}>{t('giveawayForm.winnersCount')}</label>
              <input
                type="number"
                min={1}
                max={3}
                value={formData.winnerCount}
                onChange={(e) => {
                  const raw = parseInt(e.target.value, 10);
                  const clamped = Math.min(3, Math.max(1, Number.isFinite(raw) ? raw : 1));
                  setFormData({ ...formData, winnerCount: clamped });
                }}
                className={inputDashboard}
              />
              <p className="mt-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-shade">
                {t('giveawayForm.winnersLimit')}
              </p>
            </div>

            <div>
              <label className={labelClass}>{t('giveawayForm.durationMin')}</label>
              <input
                type="number"
                min={0}
                placeholder="—"
                value={formData.duration ?? ''}
                onChange={(e) => {
                  const v = e.target.value;
                  setFormData({ ...formData, duration: v === '' ? undefined : parseInt(v) || undefined });
                }}
                className={inputDashboard}
              />
            </div>
          </div>

          <details className="group/advanced border-t border-mist/[0.03] pt-6">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl border border-mist/15 bg-mist/[0.04] px-4 py-3 text-sm font-medium text-mist transition-colors hover:border-peach/50 hover:bg-peach/[0.06] marker:content-none group-open/advanced:border-peach/40 group-open/advanced:bg-peach/[0.08] [&::-webkit-details-marker]:hidden">
              {t('giveawayForm.advanced')}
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
            <div className="mt-4 space-y-4">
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

        <div className="shrink-0 border-t border-mist/[0.03] pt-6">
          {activeGiveawaysCount === 0 && (
            <button type="submit" className={btnLaunch}>
              {t('giveawayForm.startButton')}
            </button>
          )}
          {activeGiveawaysCount === 1 && (
            <div className="rounded-xl bg-peach/5 border border-peach/10 p-4 text-center">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-peach">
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
