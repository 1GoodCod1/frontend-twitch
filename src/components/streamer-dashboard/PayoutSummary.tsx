import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Winner } from '../../api/winners.api';
import { getTwitchAvatarUrl } from '../../utils/avatar';
import { caseOut, caseTopups, formatMoney, type DepositCase, type DepositCurrency } from '../../utils/depositLedger';

/**
 * Деньги победителей в целом за период: деп, додеп, вывод (как колонки списка ниже),
 * средний вывод и додеп, рекорд вывода и лучший сайт. Разницу «вывод − вложено» не показываем.
 */

const PERIOD_KEY = 'stv-payout-period';
type Period = 'all' | '30d' | '7d' | 'today';
const PERIODS: { id: Period; label: string; title: string }[] = [
  { id: 'all', label: 'Всё', title: 'За всё время' },
  { id: '30d', label: '30д', title: 'За 30 дней' },
  { id: '7d', label: '7д', title: 'За 7 дней' },
  { id: 'today', label: 'Сегодня', title: 'С начала дня' },
];

function periodStart(p: Period): number {
  if (p === 'all') return 0;
  if (p === 'today') {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }
  return Date.now() - (p === '7d' ? 7 : 30) * 86_400_000;
}

function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

type Agg = { deposit: number; topups: number; out: number; cases: number; topupCount: number; outCount: number };

export function PayoutSummary({ winners, links }: { winners: Winner[]; links: Map<string, DepositCase[]> }) {
  const [period, setPeriod] = useState<Period>(() => {
    try {
      const v = localStorage.getItem(PERIOD_KEY) as Period | null;
      return v && PERIODS.some((p) => p.id === v) ? v : 'all';
    } catch {
      return 'all';
    }
  });

  const s = useMemo(() => {
    const from = periodStart(period);
    const inPeriod = winners.filter((w) => !from || Date.parse(w.wonAt) >= from);
    const by: Partial<Record<DepositCurrency, Agg>> = {};
    const sites = new Map<string, { name: string; cur: DepositCurrency; out: number; cases: number; winners: Set<string> }>();
    const record: Partial<Record<DepositCurrency, { amount: number; nick: string; site: string; avatar: string | null }>> = {};
    let withPayout = 0;

    for (const w of inPeriod) {
      let paid = false;
      for (const c of links.get(w.id) ?? []) {
        const row = (by[c.currency] ??= { deposit: 0, topups: 0, out: 0, cases: 0, topupCount: 0, outCount: 0 });
        const out = caseOut(c, true);
        row.deposit += c.deposit;
        row.topups += caseTopups(c);
        row.out += out;
        row.cases += 1;
        row.topupCount += c.topups.length;
        row.outCount += c.withdrawals.length;
        if (out > 0) paid = true;
        // Рекорд — самый крупный одиночный вывод
        for (const x of c.withdrawals) {
          const r = record[c.currency];
          if (x.amount > 0 && (!r || x.amount > r.amount)) record[c.currency] = { amount: x.amount, nick: w.twitchUsername, site: c.site.trim(), avatar: w.user?.twitchAvatar ?? null };
        }
        const name = c.site.trim();
        if (name) {
          const key = `${name.toLowerCase()}|${c.currency}`;
          const st = sites.get(key) ?? { name, cur: c.currency, out: 0, cases: 0, winners: new Set<string>() };
          st.out += out;
          st.cases += 1;
          st.winners.add(w.id);
          sites.set(key, st);
        }
      }
      if (paid) withPayout++;
    }

    const currencies = (Object.keys(by) as DepositCurrency[]).sort(
      (a, b) => by[b]!.deposit + by[b]!.topups - (by[a]!.deposit + by[a]!.topups),
    );
    const main = currencies[0] ?? 'RUB';
    // Лучший сайт — где победители вывели больше всего (в основной валюте)
    const bestSite = [...sites.values()].filter((x) => x.cur === main && x.out > 0).sort((a, b) => b.out - a.out)[0] ?? null;
    return { total: inPeriod.length, by, currencies, main, withPayout, record: record[main] ?? null, bestSite };
  }, [winners, links, period]);

  const m = s.by[s.main];
  const lines = (pick: (r: Agg) => number) => (s.currencies.length ? s.currencies.map((c) => formatMoney(pick(s.by[c]!), c)) : ['—']);
  const money = (n: number) => formatMoney(Math.round(n), s.main);

  const slides: ReactNode[] = [
    <>
      <Total label="Деп" lines={lines((r) => r.deposit)} />
      <Total
        label="Додеп"
        lines={lines((r) => r.topups)}
        title={m?.topupCount ? `Додепов: ${m.topupCount}, в среднем ${money(m.topups / m.topupCount)}; додеп был в ${m.topupCount} из ${m.cases} записей` : undefined}
        tone="topup"
      />
      <Total
        label="Вывод"
        lines={lines((r) => r.out)}
        tone="win"
      />
    </>,
    <>
      <Total
        label="Средний вывод"
        lines={[m && s.withPayout ? money(m.out / s.withPayout) : '—']}
        title="Средний вывод на победителя, у которого есть вывод"
      />
      <Total
        label="Рекорд вывода"
        lines={[s.record ? money(s.record.amount) : '—']}
        footer={s.record ? <RecordHolder nick={s.record.nick} avatar={s.record.avatar} /> : undefined}
        title={s.record ? `Самый крупный вывод: ${money(s.record.amount)} — ${[s.record.nick, s.record.site].filter(Boolean).join(', ')}` : undefined}
        tone="record"
      />
      <Total
        label="Лучший сайт"
        lines={[s.bestSite ? s.bestSite.name : '—']}
        title={
          s.bestSite
            ? `${s.bestSite.name}: выведено ${money(s.bestSite.out)}, победителей ${s.bestSite.winners.size}`
            : 'Сайт, где победители вывели больше всего'
        }
      />
    </>,
  ];

  return (
    <div className="shrink-0 border-b border-[var(--hud-line)] px-3 pb-3 pt-2.5">
      <div className="mb-2 flex items-center gap-2">
        <span className="truncate text-[12px] font-semibold text-shade">
          {PERIODS.find((p) => p.id === period)?.title} · {s.total} {plural(s.total, 'победитель', 'победителя', 'победителей')}
        </span>
        <div className="ml-auto flex shrink-0 items-center gap-0.5 rounded-[9px] bg-[var(--hud-field)] p-0.5" role="tablist" aria-label="Период">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={period === p.id}
              title={p.title}
              onClick={() => {
                setPeriod(p.id);
                try {
                  localStorage.setItem(PERIOD_KEY, p.id);
                } catch {
                  /* ignore */
                }
              }}
              className={`h-6 rounded-[7px] px-2 text-[11px] font-bold transition-colors ${
                period === p.id ? 'bg-[var(--hud-bg-3)] text-mist' : 'text-shade hover:text-mist'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <Carousel slides={slides} />
      {s.currencies.length > 1 && <p className="mt-1 text-center text-[11px] text-shade">Средние, рекорд и сайт — в {s.main === 'RUB' ? '₽' : '$'}</p>}
    </div>
  );
}

const AUTO_MS = 6000;

/** Слайды сводки: листаются сами, на наведении стоят; точки и свайп */
function Carousel({ slides }: { slides: ReactNode[] }) {
  const [i, setI] = useState(0);
  const [hover, setHover] = useState(false);
  const touchX = useRef<number | null>(null);
  const n = slides.length;

  useEffect(() => {
    if (hover || n < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => setI((v) => (v + 1) % n), AUTO_MS);
    return () => window.clearInterval(id);
  }, [hover, n]);

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onTouchStart={(e) => {
        touchX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        const start = touchX.current;
        const end = e.changedTouches[0]?.clientX;
        touchX.current = null;
        if (start == null || end == null || Math.abs(end - start) < 30) return;
        setI((v) => (end < start ? (v + 1) % n : (v - 1 + n) % n));
      }}
      aria-roledescription="карусель"
    >
      <div className="overflow-hidden rounded-[14px]">
        <div className="flex transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none" style={{ transform: `translateX(-${i * 100}%)` }}>
          {slides.map((slide, k) => (
            <div key={k} className="grid w-full shrink-0 grid-cols-3 gap-2" aria-hidden={k !== i} role="group" aria-label={`Слайд ${k + 1} из ${n}`}>
              {slide}
            </div>
          ))}
        </div>
      </div>
      {n > 1 && (
        <div className="mt-2 flex items-center justify-center gap-1.5">
          {slides.map((_, k) => (
            <button
              key={k}
              type="button"
              onClick={() => setI(k)}
              aria-label={`Слайд ${k + 1}`}
              aria-current={k === i}
              className={`h-1.5 rounded-full transition-all duration-300 ${k === i ? 'w-5 bg-[var(--color-kick)]' : 'w-1.5 bg-white/20 hover:bg-white/40'}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** Обладатель рекорда: аватарка в золотом кольце, корона и ник */
function RecordHolder({ nick, avatar }: { nick: string; avatar: string | null }) {
  const src = getTwitchAvatarUrl(avatar, 70);
  return (
    <div className="mt-1.5 flex min-w-0 items-center gap-1.5">
      <span className="relative shrink-0">
        <span className="grid h-5 w-5 place-items-center overflow-hidden rounded-full bg-amber-400/20 text-[10px] font-extrabold text-amber-200 ring-2 ring-amber-300/80">
          {src ? <img src={src} alt="" className="h-full w-full object-cover" draggable={false} /> : nick.charAt(0).toUpperCase()}
        </span>
        <svg className="absolute -right-1.5 -top-2 h-3 w-3 rotate-[18deg] text-amber-300 drop-shadow" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z" />
        </svg>
      </span>
      <span className="min-w-0 truncate bg-gradient-to-r from-amber-200 to-amber-400 bg-clip-text text-[12.5px] font-extrabold text-transparent">{nick}</span>
    </div>
  );
}

function Total({
  label,
  lines,
  tone,
  title,
  footer,
}: {
  label: string;
  lines: string[];
  tone?: 'win' | 'topup' | 'record';
  title?: string;
  footer?: ReactNode;
}) {
  const color = tone === 'win' ? 'text-[var(--hud-win)]' : tone === 'topup' ? 'text-lilac' : tone === 'record' ? 'text-amber-300' : 'text-mist';
  return (
    <div className="flex min-w-0 flex-col justify-center rounded-[14px] bg-[var(--hud-bg-3)] px-3 py-2.5" title={title}>
      <div className="text-[11.5px] font-semibold text-shade">{label}</div>
      {lines.map((line) => (
        <div key={line} className={`mt-0.5 truncate font-num text-[19px] font-extrabold leading-tight tabular-nums ${color}`}>
          {line}
        </div>
      ))}
      {footer}
    </div>
  );
}
