import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  fairnessApi,
  type FairnessLuckBalanceView,
  type FairnessLuckBreakdown,
} from '../../api/fairness.api';
import { LUCK_MODE_LABEL, computeLuck, fmtFactor } from '../../utils/luckBalance';

function agoLabel(hours: number) {
  if (hours < 1) return 'меньше часа назад';
  if (hours < 48) return `${hours} ч назад`;
  return `${Math.floor(hours / 24)} дн назад`;
}

/**
 * Баланс удачи в сертификате: режим розыгрыша и разбор веса выбранного участника.
 * Вес пересчитывается в браузере той же целочисленной формулой — и сверяется с зафиксированным в пуле.
 */
export function LuckBalancePanel({
  giveawayId,
  config,
  selected,
  selectedName,
}: {
  giveawayId: string;
  config: FairnessLuckBalanceView;
  selected: string | null;
  selectedName?: string | null;
}) {
  const [data, setData] = useState<FairnessLuckBreakdown | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selected) return;
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    fairnessApi
      .getLuckBreakdown(giveawayId, selected, ctrl.signal)
      .then(setData)
      .catch((err: unknown) => {
        if ((err as Error)?.name === 'AbortError') return;
        setData(null);
        setError('Для этого участника баланс не применялся');
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [giveawayId, selected]);

  const check = data
    ? computeLuck(data.asOf, data.events, data.baseWeight, { ...data.config })
    : null;
  const matches = Boolean(data && check && check.weight === data.entryWeight && check.factorPermille === data.factorPermille);

  return (
    <section className="rounded-xl bg-[var(--hud-bg-solid)] px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-mist">Баланс удачи</span>
        <span className="rounded-lg bg-kick-soft px-2 py-0.5 text-xs font-semibold text-peach">
          {LUCK_MODE_LABEL[config.mode] ?? config.mode}
        </span>
        <span className="text-xs text-shade">
          память {config.windowHours / 24} дн · ×{(config.minPermille / 1000).toFixed(2)}…×
          {(config.maxPermille / 1000).toFixed(2)}
        </span>
        <Link to="/fairness/how" className="ml-auto text-xs font-medium text-haze transition-colors hover:text-peach">
          Как это работает →
        </Link>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-haze">
        Обычно у каждого 100 билетов. Кто недавно выигрывал на этом канале, получает меньше, кому долго не везёт —
        немного больше. Нажмите на участника в списке ниже, чтобы увидеть, почему у него столько билетов.
      </p>

      {selected && (
        <div className="mt-3 rounded-lg bg-[var(--hud-bg-3)] p-3">
          {loading && <p className="py-3 text-center text-xs text-haze">Загрузка…</p>}
          {!loading && error && (
            <p className="py-2 text-xs text-haze">
              @{selectedName ?? selected}: {error.toLowerCase()}
            </p>
          )}
          {!loading && data && check && (
            <>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-sm font-semibold text-mist">@{data.username}</span>
                <span className="font-num text-sm text-haze">
                  {data.baseWeight} × {data.config.ticketUnit} × {fmtFactor(data.factorPermille)} ={' '}
                  <span className="font-bold text-mist">{data.entryWeight} билетов</span>
                </span>
                <span
                  className={`ml-auto rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                    matches ? 'bg-mint-soft text-mint' : 'bg-[var(--color-danger-soft)] text-rose'
                  }`}
                >
                  {matches ? '✓ пересчитано в браузере' : `✗ браузер получил ${check.weight}`}
                </span>
              </div>
              <div className="mt-1 font-num text-[11px] text-shade">
                счёт удачи {(data.scoreMilli / 1000).toFixed(3)} · событий {data.events.length} · на момент{' '}
                {new Date(data.asOf * 1000).toLocaleString('ru-RU')}
              </div>

              {data.events.length === 0 ? (
                <p className="mt-2 text-xs text-haze">
                  Раньше на этом канале не участвовал или всё давно забылось: обычная доля.
                </p>
              ) : (
                <ul className="mt-2 flex max-h-64 flex-col gap-1 overflow-y-auto">
                  {check.terms.map((t) => (
                    <li
                      key={t.event.g}
                      className="flex items-center gap-2 rounded-md bg-[var(--hud-bg-solid)] px-2.5 py-1.5 text-xs"
                    >
                      <span
                        className={`w-14 shrink-0 rounded px-1.5 py-0.5 text-center text-[10px] font-bold ${
                          t.event.w ? 'bg-kick-soft text-peach' : 'bg-[var(--hud-bg-3)] text-shade'
                        }`}
                      >
                        {t.event.w ? 'победа' : 'участие'}
                      </span>
                      <Link
                        to={`/fairness/${encodeURIComponent(t.event.g)}`}
                        className="min-w-0 flex-1 truncate text-mist hover:text-peach"
                      >
                        {data.events.find((e) => e.g === t.event.g)?.title ?? t.event.g}
                      </Link>
                      <span className="hidden shrink-0 text-shade sm:inline">{agoLabel(t.ageHours)}</span>
                      <span className="w-16 shrink-0 text-right font-num text-haze">
                        шанс {(t.event.c / 10_000).toFixed(t.event.c < 10_000 ? 2 : 1)}%
                      </span>
                      <span
                        className={`w-14 shrink-0 text-right font-num font-semibold ${
                          t.contribution > 0 ? 'text-peach' : 'text-mint'
                        }`}
                      >
                        {t.contribution > 0 ? '+' : ''}
                        {t.contribution.toFixed(3)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
