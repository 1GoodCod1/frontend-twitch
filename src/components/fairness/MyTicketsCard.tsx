import { Link } from 'react-router-dom';
import type { ViewerLuck } from '../../api/fairness.api';

function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
}

function agoText(iso: string) {
  const hours = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 3_600_000));
  if (hours < 1) return 'только что';
  if (hours < 24) return `${hours} ${plural(hours, 'час', 'часа', 'часов')} назад`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'вчера';
  return `${days} ${plural(days, 'день', 'дня', 'дней')} назад`;
}

function dateText(iso: string) {
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

/** Почему у зрителя столько билетов — одной фразой, без формул */
export function luckReason(luck: ViewerLuck): string {
  if (luck.factorPermille < 1000) {
    const when = luck.lastWinAt ? agoText(luck.lastWinAt) : 'недавно';
    const wins =
      luck.recentWins > 1
        ? `Ты выигрывал здесь ${luck.recentWins} ${plural(luck.recentWins, 'раз', 'раза', 'раз')} за последние ${luck.windowDays} дней (последний — ${when})`
        : `Ты выиграл здесь ${when}`;
    const back = luck.normalAt ? ` С ${dateText(luck.normalAt)} снова будет ${luck.normalWeight}.` : '';
    return `${wins}, поэтому сейчас шансов меньше — так один человек не забирает все призы.${back}`;
  }
  if (luck.factorPermille > 1000) {
    return 'Ты часто участвуешь здесь и давно не выигрывал — поэтому у тебя немного больше шансов, чем обычно.';
  }
  return 'Обычная доля — как у всех, кто недавно не выигрывал.';
}

/**
 * «Твои билеты»: сколько билетов у зрителя, сколько было бы обычно и почему.
 * Пока список открыт — помечено как предварительное, после закрытия — окончательное.
 */
export function MyTicketsCard({ luck, compact = false }: { luck: ViewerLuck; compact?: boolean }) {
  const max = Math.max(luck.weight, luck.normalWeight) * 1.25;
  const tone =
    luck.factorPermille < 1000 ? 'text-peach' : luck.factorPermille > 1000 ? 'text-mint' : 'text-mist';

  return (
    <div className={`rounded-xl bg-[var(--hud-bg-3)] ${compact ? 'p-3' : 'p-4'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-haze">Твои билеты</span>
        <span
          className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
            luck.final ? 'bg-mint-soft text-mint' : 'bg-[var(--hud-bg-solid)] text-shade'
          }`}
          title={
            luck.final
              ? 'Список закрыт — эти билеты попали в розыгрыш'
              : 'Цифра зафиксируется, когда закроют список участников'
          }
        >
          {luck.final ? 'окончательно' : 'предварительно'}
        </span>
        <Link to="/fairness/how" className="ml-auto text-[11px] font-medium text-shade transition-colors hover:text-peach">
          Как это работает →
        </Link>
      </div>

      <div className="mt-1.5 flex items-baseline gap-2">
        <span className={`font-num font-extrabold tracking-tight ${tone} ${compact ? 'text-3xl' : 'text-4xl'}`}>
          {luck.weight}
        </span>
        <span className="text-sm text-haze">
          {plural(luck.weight, 'билет', 'билета', 'билетов')} · обычно {luck.normalWeight}
        </span>
      </div>

      <div className="relative mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--hud-bg-solid)]">
        <div className="h-full rounded-full bg-kick transition-[width] duration-500" style={{ width: `${(luck.weight / max) * 100}%` }} />
        <div
          className="absolute inset-y-0 w-[2px] bg-mist/70"
          style={{ left: `${(luck.normalWeight / max) * 100}%` }}
          title={`обычно ${luck.normalWeight}`}
        />
      </div>

      <p className={`mt-2 leading-relaxed text-mist ${compact ? 'text-xs' : 'text-sm'}`}>{luckReason(luck)}</p>
    </div>
  );
}
