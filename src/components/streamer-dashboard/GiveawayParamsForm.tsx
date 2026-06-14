import { useMemo, type SubmitEvent } from 'react';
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
  const labelClass = 'mb-1.5 block text-[10px] font-bold uppercase tracking-widest text-zinc-600';

  const entryModes = useMemo(
    () =>
      [
        { id: 'keyword' as const, label: t('giveawayForm.modeKeyword') },
        { id: 'any_message' as const, label: t('giveawayForm.modeAnyMessage') },
        { id: 'channel_points' as const, label: t('giveawayForm.modeChannelPoints') },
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
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-twitch-purple/20 to-transparent" />
      <h2 className="mb-6 shrink-0 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">
        {t('giveawayForm.title')}
      </h2>
      <form onSubmit={onHandleCreate} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overflow-x-hidden pr-0.5 pb-10 custom-scrollbar">
          {/* Основное: название, тип, длительность */}
          <div className="space-y-4">
            <div>
              <label className={labelClass}>{t('giveawayForm.name')}</label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className={inputDashboard}
                placeholder={t('giveawayForm.namePlaceholder')}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 min-[26rem]:grid-cols-2">
              <div>
                <label className={labelClass}>{t('giveawayForm.type')}</label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value as GiveawayType })}
                  className={`${inputDashboard} appearance-none [&_option]:bg-[#16171d] [&_option]:text-white`}
                >
                  <option value={GiveawayType.CHAT}>CHAT</option>
                  <option value={GiveawayType.FM}>{t('giveawayForm.typeFm')}</option>
                </select>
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
          </div>

          {/* Участие: режим входа */}
          <div className="space-y-4 border-t border-white/[0.03] pt-6">
            <div>
              <label className={labelClass}>{t('giveawayForm.entryMode')}</label>
              <div className="mb-3 flex flex-col gap-2.5">
                {entryModes.map((mode) => (
                  <label key={mode.id} className="group flex cursor-pointer items-center gap-3">
                    <div className="relative flex h-5 w-5 items-center justify-center">
                      <input
                        type="radio"
                        name="entryMode"
                        checked={formData.entryMode === mode.id}
                        onChange={() => setFormData({ ...formData, entryMode: mode.id })}
                        className="peer h-5 w-5 appearance-none rounded-full border border-white/10 bg-white/[0.02] transition-all checked:border-twitch-purple checked:bg-twitch-purple shadow-none checked:shadow-[0_0_12px_rgba(145,70,255,0.4)]"
                      />
                      <div className="pointer-events-none absolute h-1.5 w-1.5 scale-0 rounded-full bg-white transition-transform peer-checked:scale-100" />
                    </div>
                    <span className="text-xs font-bold text-zinc-500 transition-colors group-hover:text-zinc-300 peer-checked:text-white">
                      {mode.label}
                    </span>
                  </label>
                ))}
              </div>

              {formData.entryMode === 'keyword' && (
                <input
                  type="text"
                  value={formData.keyword}
                  onChange={(e) => setFormData({ ...formData, keyword: e.target.value })}
                  className={inputDashboard}
                  placeholder={t('giveawayForm.keywordPlaceholder')}
                />
              )}
              {formData.entryMode === 'channel_points' && (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={formData.channelPointsRewardId}
                    onChange={(e) => setFormData({ ...formData, channelPointsRewardId: e.target.value })}
                    className={inputDashboard}
                    placeholder={t('giveawayForm.rewardPlaceholder')}
                  />
                  <p className="text-[10px] font-medium leading-relaxed text-zinc-600">
                    {t('giveawayForm.rewardHint')}
                  </p>
                </div>
              )}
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
              <p className="mt-1.5 text-[9px] font-bold uppercase tracking-widest text-zinc-700">
                {t('giveawayForm.winnersLimit')}
              </p>
            </div>
          </div>

          {/* Правила участия */}
          <div className="space-y-4 border-t border-white/[0.03] pt-6">
            <h3 className={labelClass}>{t('giveawayForm.rulesTitle')}</h3>
            <div className="grid grid-cols-1 gap-3 min-[22rem]:grid-cols-3">
              <div>
                <label className="mb-1 block text-[9px] font-bold uppercase tracking-widest text-zinc-700">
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
                <label className="mb-1 block text-[9px] font-bold uppercase tracking-widest text-zinc-700">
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
                <label className="mb-1 block text-[9px] font-bold uppercase tracking-widest text-zinc-700">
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
                      className="peer h-5 w-5 appearance-none rounded-lg border border-white/10 bg-white/[0.02] transition-all checked:border-twitch-purple checked:bg-twitch-purple checked:shadow-[0_0_12px_rgba(145,70,255,0.3)]"
                    />
                    <svg
                      className="pointer-events-none absolute h-3 w-3 scale-0 text-white transition-transform peer-checked:scale-100"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={4} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <span className="text-xs font-bold text-zinc-500 transition-colors group-hover:text-zinc-300 peer-checked:text-white">
                    {rule.label}
                  </span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="shrink-0 border-t border-white/[0.03] pt-6">
          {activeGiveawaysCount === 0 && (
            <button type="submit" className={btnLaunch}>
              {t('giveawayForm.startButton')}
            </button>
          )}
          {activeGiveawaysCount === 1 && (
            <div className="rounded-xl bg-twitch-purple/5 border border-twitch-purple/10 p-4 text-center">
              <p className="text-[10px] font-bold uppercase tracking-widest text-twitch-purple">
                {t('giveawayForm.hintCreateAnother')}
              </p>
            </div>
          )}
          {activeGiveawaysCount >= 2 && (
            <div className="rounded-xl bg-zinc-900 border border-white/5 p-4 text-center opacity-50">
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                {t('giveawayForm.hintMaxTwo')}
              </p>
            </div>
          )}
        </div>
      </form>
    </section>
  );
}
