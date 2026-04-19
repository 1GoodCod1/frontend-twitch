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
  onHandleCreate: (e: React.FormEvent) => void;
}

export default function GiveawayParamsForm({
  formData,
  setFormData,
  activeGiveawaysCount,
  onHandleCreate,
}: GiveawayParamsFormProps) {
  const labelClass = 'mb-1 block text-xs font-medium text-zinc-400';

  return (
    <section className={`${glassPanel} relative shrink-0 overflow-hidden p-5`}>
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-twitch-purple/40 to-transparent" />
      <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-zinc-300">
        Параметры розыгрыша
      </h2>
      <form onSubmit={onHandleCreate} className="space-y-5">
        {/* Основное: название, тип, длительность */}
        <div className="space-y-3">
          <div>
            <label className={labelClass}>Название</label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className={inputDashboard}
              placeholder="Розыгрыш"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Тип</label>
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value as GiveawayType })}
                className={`${inputDashboard} [&_option]:bg-zinc-900 [&_option]:text-white`}
              >
                <option value={GiveawayType.CHAT}>CHAT</option>
                <option value={GiveawayType.FM}>FM (первое сообщение)</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Длительность (мин)</label>
              <input
                type="number"
                min={1}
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
          <div>
            <label className={labelClass}>Описание (необяз.)</label>
            <textarea
              value={formData.description ?? ''}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={2}
              className={`${inputDashboard} resize-none`}
              placeholder="Краткое описание"
            />
          </div>
        </div>

        {/* Участие: режим входа, ключевое слово / баллы канала, победители */}
        <div className="space-y-3 border-t border-white/[0.06] pt-4">
          <div>
            <label className={labelClass}>Режим входа</label>
            <div className="mb-2 flex flex-wrap gap-x-4 gap-y-2">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="entryMode"
                  checked={formData.entryMode === 'keyword'}
                  onChange={() => setFormData({ ...formData, entryMode: 'keyword' })}
                  className="h-4 w-4 border-white/20 bg-black/40 accent-twitch-purple focus:ring-twitch-purple/40"
                />
                <span className="text-sm text-zinc-300">Ключевое слово</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="entryMode"
                  checked={formData.entryMode === 'any_message'}
                  onChange={() => setFormData({ ...formData, entryMode: 'any_message' })}
                  className="h-4 w-4 border-white/20 bg-black/40 accent-twitch-purple focus:ring-twitch-purple/40"
                />
                <span className="text-sm text-zinc-300">Любое сообщение</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="entryMode"
                  checked={formData.entryMode === 'channel_points'}
                  onChange={() => setFormData({ ...formData, entryMode: 'channel_points' })}
                  className="h-4 w-4 border-white/20 bg-black/40 accent-twitch-purple focus:ring-twitch-purple/40"
                />
                <span className="text-sm text-zinc-300">Баллы канала</span>
              </label>
            </div>
            {formData.entryMode === 'keyword' && (
              <input
                type="text"
                value={formData.keyword}
                onChange={(e) => setFormData({ ...formData, keyword: e.target.value })}
                className={inputDashboard}
                placeholder="Ключевое слово"
              />
            )}
            {formData.entryMode === 'channel_points' && (
              <div className="mt-2 space-y-1">
                <input
                  type="text"
                  value={formData.channelPointsRewardId}
                  onChange={(e) => setFormData({ ...formData, channelPointsRewardId: e.target.value })}
                  className={inputDashboard}
                  placeholder="ID кастомной награды (создайте награду в Twitch и скопируйте id из URL)"
                />
                <p className="text-[11px] leading-snug text-zinc-500">
                  Участники нажимают «Выкупить» у выбранной награды — списываются баллы канала Twitch, вес в розыгрыше =
                  стоимость награды. Дополнительные правила участия в этом режиме отключите.
                </p>
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div className="w-24">
              <label className={labelClass}>Победителей</label>
              <input
                type="number"
                min={1}
                value={formData.winnerCount}
                onChange={(e) => setFormData({ ...formData, winnerCount: parseInt(e.target.value) || 1 })}
                className={inputDashboard}
              />
            </div>
          </div>
        </div>

        {/* Правила участия: компактная сетка */}
        <div className="space-y-3 border-t border-white/[0.06] pt-4">
          <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">Правила участия</h3>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] text-zinc-500 mb-0.5">Фолловеры (дней)</label>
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
              <label className="block text-[11px] text-zinc-500 mb-0.5">Возраст акк. (дней)</label>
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
              <label className="block text-[11px] text-zinc-500 mb-0.5">Мин. сообщ.</label>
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
          <div className="flex flex-wrap gap-3">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.rules?.subOnly ?? false}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    rules: { ...(formData.rules ?? {}), subOnly: e.target.checked } satisfies GiveawayRulesDto,
                  })
                }
                className="h-3.5 w-3.5 rounded border-white/20 bg-black/40 accent-twitch-purple"
              />
              <span className="text-xs text-zinc-400">Только сабы</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.rules?.excludeVip ?? false}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    rules: { ...(formData.rules ?? {}), excludeVip: e.target.checked } satisfies GiveawayRulesDto,
                  })
                }
                className="h-3.5 w-3.5 rounded border-white/20 bg-black/40 accent-twitch-purple"
              />
              <span className="text-xs text-zinc-400">Искл. VIP</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.rules?.excludeMod ?? false}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    rules: { ...(formData.rules ?? {}), excludeMod: e.target.checked } satisfies GiveawayRulesDto,
                  })
                }
                className="h-3.5 w-3.5 rounded border-white/20 bg-black/40 accent-twitch-purple"
              />
              <span className="text-xs text-zinc-400">Искл. модеров</span>
            </label>
          </div>
        </div>

        <div className="pt-1">
          {activeGiveawaysCount === 0 && (
            <button type="submit" className={btnLaunch}>
              Запустить
            </button>
          )}
          {activeGiveawaysCount === 1 && (
            <p className="text-xs text-zinc-500 py-2">
              Чтобы создать второй розыгрыш, нажмите «Создать ещё 1 розыгрыш» в блоке «Активные розыгрыши».
            </p>
          )}
          {activeGiveawaysCount >= 2 && (
            <button
              type="button"
              disabled
              className="w-full cursor-not-allowed rounded-xl border border-white/10 bg-zinc-900/80 py-2.5 text-sm font-medium text-zinc-500"
            >
              Макс. 2 активных розыгрыша
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
