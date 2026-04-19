import { GiveawayType, type GiveawayRulesDto } from '../../api/giveaways.api';
import type { GiveawayFormData } from '../../types/streamer-dashboard';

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
  const inputClass =
    'w-full px-3 py-2 bg-white/[0.06] border border-zinc-700/80 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-500/50 focus:border-zinc-500/50 text-sm';
  const labelClass = 'block text-xs font-medium text-zinc-400 mb-1';

  return (
    <section className="relative overflow-hidden rounded-xl border border-zinc-700/60 bg-gradient-to-b from-zinc-900/90 to-panel-elevated p-4 shrink-0 shadow-inner">
      <h2 className="text-xs font-semibold text-zinc-300 mb-4 uppercase tracking-wider">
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
              className={inputClass}
              placeholder="Розыгрыш"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Тип</label>
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value as GiveawayType })}
                className={`${inputClass} [&_option]:bg-zinc-900 [&_option]:text-white`}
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
                className={inputClass}
              />
            </div>
          </div>
          <div>
            <label className={labelClass}>Описание (необяз.)</label>
            <textarea
              value={formData.description ?? ''}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={2}
              className={`${inputClass} resize-none`}
              placeholder="Краткое описание"
            />
          </div>
        </div>

        {/* Участие: режим входа, ключевое слово, победители, батлы */}
        <div className="space-y-3 pt-1 border-t border-zinc-700/50">
          <div>
            <label className={labelClass}>Режим входа</label>
            <div className="flex gap-4 mb-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="entryMode"
                  checked={formData.entryMode === 'keyword'}
                  onChange={() => setFormData({ ...formData, entryMode: 'keyword' })}
                  className="w-4 h-4 border-zinc-600 bg-panel accent-violet-500 focus:ring-violet-500/50"
                />
                <span className="text-sm text-zinc-300">Ключевое слово</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="entryMode"
                  checked={formData.entryMode === 'any_message'}
                  onChange={() => setFormData({ ...formData, entryMode: 'any_message' })}
                  className="w-4 h-4 border-zinc-600 bg-panel accent-violet-500 focus:ring-violet-500/50"
                />
                <span className="text-sm text-zinc-300">Любое сообщение</span>
              </label>
            </div>
            {formData.entryMode === 'keyword' && (
              <input
                type="text"
                value={formData.keyword}
                onChange={(e) => setFormData({ ...formData, keyword: e.target.value })}
                className={inputClass}
                placeholder="Ключевое слово"
              />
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
                className={inputClass}
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer pb-2">
              <input
                type="checkbox"
                checked={formData.battlesMode}
                onChange={(e) => setFormData({ ...formData, battlesMode: e.target.checked })}
                className="w-4 h-4 rounded border-zinc-600 bg-panel accent-violet-500 focus:ring-violet-500/50"
              />
              <span className="text-xs text-zinc-400">Режим батлов</span>
            </label>
          </div>
        </div>

        {/* Правила участия: компактная сетка */}
        <div className="space-y-3 pt-1 border-t border-zinc-700/50">
          <h3 className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Правила участия</h3>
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
                className="w-full px-2 py-1.5 bg-white/[0.06] border border-zinc-700/80 rounded-lg text-white text-sm placeholder-zinc-600"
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
                className="w-full px-2 py-1.5 bg-white/[0.06] border border-zinc-700/80 rounded-lg text-white text-sm placeholder-zinc-600"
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
                className="w-full px-2 py-1.5 bg-white/[0.06] border border-zinc-700/80 rounded-lg text-white text-sm placeholder-zinc-600"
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
                className="w-3.5 h-3.5 rounded border-zinc-600 bg-panel accent-violet-500"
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
                className="w-3.5 h-3.5 rounded border-zinc-600 bg-panel accent-violet-500"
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
                className="w-3.5 h-3.5 rounded border-zinc-600 bg-panel accent-violet-500"
              />
              <span className="text-xs text-zinc-400">Искл. модеров</span>
            </label>
          </div>
        </div>

        <div className="pt-1">
          {activeGiveawaysCount === 0 && (
            <button
              type="submit"
              className="w-full px-3 py-2.5 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-violet-500/25 transition-colors"
            >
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
              className="w-full px-3 py-2.5 rounded-lg text-sm font-medium bg-zinc-800/80 text-zinc-500 border border-zinc-700/60 cursor-not-allowed"
            >
              Макс. 2 активных розыгрыша
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
