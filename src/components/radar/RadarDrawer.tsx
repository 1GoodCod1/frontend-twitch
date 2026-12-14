import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import type { RadarGroup, RadarLevel, RadarMember, RadarReport } from '../../api/radar.api';
import { Avatar, Seg, fmtAgo, fmtNum, fmtWatch } from '../admin/adminUi';
import { giveawayTitle } from '../../utils/giveawayTitle';

/**
 * Радар твинков: сводка, группы связанных аккаунтов и список участников с риском.
 * Исключить можно, пока идёт приём; IP не показываем, Steam и логин — только маской (экран бывает на стриме).
 */

const LEVEL: Record<RadarLevel | 'clean', { label: string; chip: string; bar: string }> = {
  high: { label: 'Высокий', chip: 'bg-rose/15 text-rose', bar: 'bg-rose' },
  medium: { label: 'Средний', chip: 'bg-amber-400/15 text-amber-300', bar: 'bg-amber-400' },
  low: { label: 'Низкий', chip: 'bg-white/[0.06] text-haze', bar: 'bg-white/25' },
  clean: { label: 'Чисто', chip: 'bg-mint/12 text-mint', bar: 'bg-mint' },
};

const KIND_ICON: Record<RadarGroup['kind'], string> = {
  ip: 'IP',
  steam: 'ST',
  twitch_steam: '⇄',
  steam_batch: '№',
  site: '@',
  nick: 'Aa',
  wave: '≈',
};

type Tab = 'groups' | 'members';
type Filter = 'all' | 'high' | 'medium';

export function RadarDrawer({
  title,
  load,
  exclude,
  closedHint,
  onClose,
  onChanged,
}: {
  title: string;
  load: () => Promise<RadarReport>;
  exclude: (uids: string[], block: boolean) => Promise<{ excluded: number }>;
  /** Подсказка, когда исключать уже нельзя */
  closedHint: string;
  onClose: () => void;
  onChanged?: () => void;
}) {
  const [report, setReport] = useState<RadarReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('groups');
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const [block, setBlock] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState(false);

  // Родитель может пересоздавать load на каждый рендер — берём свежий через ref, без перезапросов
  const loadRef = useRef(load);
  useLayoutEffect(() => {
    loadRef.current = load;
  });
  const refresh = useCallback(() => {
    loadRef
      .current()
      .then((r) => {
        setReport(r);
        setError(null);
      })
      .catch((e: { response?: { data?: { message?: string } } }) => setError(e?.response?.data?.message ?? 'Не удалось загрузить радар'));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Пока идёт приём — обновляем раз в 6 с
  useEffect(() => {
    if (!report?.canExclude) return;
    const id = window.setInterval(refresh, 6000);
    return () => window.clearInterval(id);
  }, [report?.canExclude, refresh]);

  const close = useCallback(() => {
    setClosing(true);
    window.setTimeout(onClose, 180);
  }, [onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  const byUid = useMemo(() => new Map((report?.members ?? []).map((m) => [m.uid, m])), [report]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (report?.members ?? []).filter((m) => {
      if (filter !== 'all' && m.level !== filter) return false;
      if (needle && !m.username.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [report, filter, q]);

  const toggle = (uid: string, on?: boolean) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (on ?? !next.has(uid)) next.add(uid);
      else next.delete(uid);
      return next;
    });

  const pickMany = (uids: string[]) =>
    setPicked((prev) => {
      const all = uids.every((u) => prev.has(u));
      const next = new Set(prev);
      for (const u of uids) {
        if (all) next.delete(u);
        else next.add(u);
      }
      return next;
    });

  const doExclude = async () => {
    if (picked.size === 0) return;
    setBusy(true);
    try {
      const res = await exclude([...picked], block);
      toast.success(`Исключено: ${res.excluded}${block ? ' · добавлены в чёрный список' : ''}`);
      setPicked(new Set());
      setConfirm(false);
      refresh();
      onChanged?.();
    } catch (e) {
      toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Не удалось исключить');
    } finally {
      setBusy(false);
    }
  };

  const s = report?.summary;
  const suspects = (s?.high ?? 0) + (s?.medium ?? 0);
  const canExclude = !!report?.canExclude;

  return createPortal(
    <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label="Радар твинков">
      <div className={`absolute inset-0 bg-black/45 transition-opacity duration-200 ${closing ? 'opacity-0' : 'opacity-100'}`} onClick={close} />
      <aside
        className={`stv-drawer absolute inset-y-0 right-0 flex w-full max-w-[560px] flex-col bg-[var(--hud-bg-solid)] shadow-[-30px_0_80px_-20px_rgba(0,0,0,0.8)] ${closing ? 'is-closing' : ''}`}
      >
        {/* Шапка */}
        <header className="flex items-center gap-3 border-b border-white/[0.06] px-5 py-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[rgba(var(--stv-accent-rgb),0.14)] text-peach">
            <ShieldIcon />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[17px] font-extrabold text-mist">Радар твинков</h2>
            {giveawayTitle(title) && <p className="truncate text-[12px] text-shade">{giveawayTitle(title)}</p>}
          </div>
          <button type="button" onClick={refresh} className="admin-btn h-9 w-9 text-[15px]" title="Обновить" aria-label="Обновить">
            ↻
          </button>
          <button type="button" onClick={close} className="hud-close shrink-0" aria-label="Закрыть">
            ✕
          </button>
        </header>

        <div className="vl-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-5">
          {error && <p className="mt-5 rounded-xl bg-rose/10 px-4 py-3 text-[13px] text-rose">{error}</p>}
          {!report && !error && <p className="py-16 text-center text-[13px] text-shade">Проверяем участников…</p>}

          {report && s && (
            <>
              {/* Итог */}
              <section className="mt-4 rounded-[18px] bg-[var(--hud-bg-3)] p-4">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <div className="text-[12px] font-semibold text-shade">Под подозрением</div>
                    <div className="mt-0.5 font-num text-[34px] font-extrabold leading-none tabular-nums text-mist">
                      {fmtNum(suspects)}
                      <span className="ml-2 text-[14px] font-bold text-shade">из {fmtNum(report.total)}</span>
                    </div>
                  </div>
                  <div className="flex gap-1.5 pb-1">
                    <span className={`rounded-md px-2 py-0.5 text-[12px] font-bold ${LEVEL.high.chip}`}>{s.high} высокий</span>
                    <span className={`rounded-md px-2 py-0.5 text-[12px] font-bold ${LEVEL.medium.chip}`}>{s.medium} средний</span>
                  </div>
                </div>
                <RiskBar total={report.total} high={s.high} medium={s.medium} clean={report.clean} />
                {report.excluded > 0 && <p className="mt-2 text-[12px] text-shade">Уже исключено: {report.excluded}</p>}
              </section>

              <div className="mt-3 grid grid-cols-3 gap-1.5 sm:gap-2">
                <Fact label="Аккаунты младше 7 дн." value={s.fresh7} warn={s.fresh7 > 0} sub={s.fresh30 > s.fresh7 ? `младше 30 дн.: ${s.fresh30}` : undefined} />
                {report.hasIp && <Fact label="Один IP" value={s.sameIp} warn={s.sameIp > 0} sub="подключение общее" />}
                <Fact label="Один Steam у разных" value={s.steamShared} warn={s.steamShared > 0} sub={s.steamMany ? `меняли Steam: ${s.steamMany}` : undefined} />
                <Fact label="Steam «пачкой»" value={s.steamBatch} warn={s.steamBatch > 0} sub="созданы подряд" />
                <Fact label="Похожие ники" value={s.similarNick} warn={s.similarNick > 0} />
                {s.sameSite > 0 && <Fact label="Один логин сайта" value={s.sameSite} warn />}
                <Fact label="Волна свежих" value={s.wave} warn={s.wave > 0} sub={`пик ${s.peakPer10s} за 10 с`} />
                <Fact label="Без активности" value={s.noActivity} sub="ни минуты на канале" />
                <Fact label="Частые победы" value={s.frequentWinners} warn={s.frequentWinners > 0} sub="2+ за 30 дн." />
              </div>

              {/* Вкладки */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <Seg<Tab>
                  value={tab}
                  onChange={setTab}
                  options={[
                    { id: 'groups', label: 'Связи', count: report.groups.length },
                    { id: 'members', label: 'Участники', count: report.members.length },
                  ]}
                />
                {tab === 'members' && (
                  <Seg<Filter>
                    value={filter}
                    onChange={setFilter}
                    options={[
                      { id: 'all', label: 'Все' },
                      { id: 'high', label: 'Высокий', count: s.high },
                      { id: 'medium', label: 'Средний', count: s.medium },
                    ]}
                  />
                )}
              </div>

              {tab === 'groups' ? (
                report.groups.length === 0 ? (
                  <Clean text="Связанных аккаунтов не нашли: ни общих IP, ни общих Steam, ни похожих ников." />
                ) : (
                  <div className="mt-3 flex flex-col gap-2.5">
                    {report.groups.map((g) => (
                      <GroupCard
                        key={g.id}
                        group={g}
                        byUid={byUid}
                        picked={picked}
                        canPick={canExclude}
                        onToggle={toggle}
                        onPickAll={() => pickMany(g.members)}
                      />
                    ))}
                  </div>
                )
              ) : (
                <>
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Найти по нику"
                    className="hud-input mt-3 h-10 w-full px-3 text-[14px]"
                  />
                  {shown.length === 0 ? (
                    <Clean text={report.members.length === 0 ? 'Подозрительных участников нет.' : 'Никого не нашли.'} />
                  ) : (
                    <div className="mt-2 flex flex-col">
                      {shown.map((m) => (
                        <MemberRow key={m.uid} m={m} picked={picked.has(m.uid)} canPick={canExclude} onToggle={() => toggle(m.uid)} />
                      ))}
                    </div>
                  )}
                  {report.clean > 0 && <p className="mt-3 text-center text-[12px] text-shade">Без признаков: {fmtNum(report.clean)}</p>}
                </>
              )}
            </>
          )}
        </div>

        {/* Действие */}
        {report && (
          <footer className="border-t border-white/[0.06] px-5 py-3.5">
            {canExclude ? (
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-[13px] font-semibold text-mist">Выбрано: {picked.size}</span>
                <label className="flex cursor-pointer items-center gap-2 text-[13px] text-haze">
                  <input type="checkbox" className="h-4 w-4 accent-[var(--color-kick)]" checked={block} onChange={(e) => setBlock(e.target.checked)} />и в чёрный
                  список
                </label>
                <span className="flex-1" />
                {picked.size > 0 && (
                  <button type="button" onClick={() => setPicked(new Set())} className="admin-btn h-10 px-3 text-[13px]">
                    Сбросить
                  </button>
                )}
                <button
                  type="button"
                  disabled={picked.size === 0 || busy}
                  onClick={() => (confirm ? void doExclude() : setConfirm(true))}
                  onBlur={() => setConfirm(false)}
                  className="admin-btn is-danger h-10 flex-1 px-4 text-[13px] disabled:opacity-40 sm:flex-none"
                >
                  {busy ? 'Исключаем…' : confirm ? `Точно исключить ${picked.size}?` : 'Исключить'}
                </button>
              </div>
            ) : (
              <p className="text-[12px] text-shade">{closedHint}</p>
            )}
          </footer>
        )}
      </aside>
    </div>,
    document.body,
  );
}

function RiskBar({ total, high, medium, clean }: { total: number; high: number; medium: number; clean: number }) {
  if (total === 0) return null;
  const low = Math.max(0, total - high - medium - clean);
  const parts = [
    { n: high, cls: LEVEL.high.bar },
    { n: medium, cls: LEVEL.medium.bar },
    { n: low, cls: LEVEL.low.bar },
    { n: clean, cls: LEVEL.clean.bar },
  ].filter((p) => p.n > 0);
  return (
    <div className="mt-3 flex h-2 gap-[2px] overflow-hidden rounded-full">
      {parts.map((p, i) => (
        <span key={i} className={`h-full ${p.cls} ${i === 0 ? 'rounded-l-full' : ''} ${i === parts.length - 1 ? 'rounded-r-full' : ''}`} style={{ width: `${(p.n / total) * 100}%` }} />
      ))}
    </div>
  );
}

function Fact({ label, value, sub, warn }: { label: string; value: number; sub?: string; warn?: boolean }) {
  return (
    <div className="min-w-0 rounded-[12px] bg-[var(--hud-bg-3)] px-2.5 py-2 sm:rounded-[14px] sm:px-3 sm:py-2.5">
      <div className="line-clamp-2 text-[11px] font-semibold leading-tight text-shade sm:truncate sm:text-[11.5px]">{label}</div>
      <div className={`font-num text-[18px] font-extrabold leading-tight tabular-nums sm:text-[20px] ${warn ? 'text-amber-300' : 'text-mist'}`}>{fmtNum(value)}</div>
      {sub && <div className="hidden truncate text-[11px] text-shade sm:block">{sub}</div>}
    </div>
  );
}

function Clean({ text }: { text: string }) {
  return (
    <div className="mt-3 flex items-center gap-3 rounded-[16px] bg-mint/[0.07] px-4 py-4 text-[13px] text-mint">
      <ShieldIcon />
      {text}
    </div>
  );
}

function GroupCard({
  group,
  byUid,
  picked,
  canPick,
  onToggle,
  onPickAll,
}: {
  group: RadarGroup;
  byUid: Map<string, RadarMember>;
  picked: Set<string>;
  canPick: boolean;
  onToggle: (uid: string) => void;
  onPickAll: () => void;
}) {
  const all = group.members.every((u) => picked.has(u));
  return (
    <div className="relative overflow-hidden rounded-[16px] bg-[var(--hud-bg-3)] p-3.5 pl-4">
      <span className={`absolute inset-y-0 left-0 w-1 ${LEVEL[group.level].bar}`} aria-hidden />
      <div className="flex items-start gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-[11px] font-extrabold text-haze">{KIND_ICON[group.kind]}</span>
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-bold text-mist">{group.title}</div>
          <p className="mt-0.5 text-[12px] leading-snug text-shade">{group.hint}</p>
        </div>
        {canPick && (
          <button type="button" onClick={onPickAll} className="admin-btn h-8 shrink-0 px-2.5 text-[12px]">
            {all ? 'Снять' : 'Выбрать всех'}
          </button>
        )}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {group.members.map((uid) => {
          const m = byUid.get(uid);
          const on = picked.has(uid);
          return (
            <button
              key={uid}
              type="button"
              disabled={!canPick}
              onClick={() => onToggle(uid)}
              title={m?.flags.map((f) => f.text).join('\n')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-[10px] pl-1 pr-2.5 text-[12.5px] font-semibold transition-colors disabled:cursor-default ${
                on ? 'bg-rose/20 text-rose ring-1 ring-rose/50' : 'bg-white/[0.05] text-mist hover:bg-white/[0.09]'
              }`}
            >
              <Avatar url={m?.avatar} name={m?.username ?? '?'} size={24} />
              <span className="max-w-[140px] truncate">{m?.username ?? uid}</span>
              {m && <span className={`rounded px-1 font-num text-[10.5px] ${LEVEL[m.level].chip}`}>{m.risk}</span>}
              {m?.winner && <span className="text-[10.5px] text-mint">★</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MemberRow({ m, picked, canPick, onToggle }: { m: RadarMember; picked: boolean; canPick: boolean; onToggle: () => void }) {
  const meta = [
    m.ageDays != null ? `аккаунт ${m.ageDays} дн.` : 'возраст неизвестен',
    m.steam,
    m.site ? `логин ${m.site}` : null,
    m.watchMinutes ? `на канале ${fmtWatch(m.watchMinutes)}` : null,
    `вошёл ${fmtAgo(new Date(m.joinedAt))}`,
  ].filter(Boolean);
  return (
    <label
      className={`flex items-start gap-3 border-t border-white/[0.05] py-3 first:border-t-0 ${canPick ? 'cursor-pointer' : ''} ${picked ? 'bg-rose/[0.05]' : ''}`}
    >
      {canPick && <input type="checkbox" checked={picked} onChange={onToggle} className="mt-2 h-4 w-4 shrink-0 accent-[var(--color-rose)]" />}
      <Avatar url={m.avatar} name={m.username} size={34} />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[14px] font-bold text-mist">{m.username}</span>
          {m.winner && <span className="shrink-0 rounded-md bg-mint/12 px-1.5 py-0.5 text-[10.5px] font-bold text-mint">Победитель</span>}
          <span className={`ml-auto shrink-0 rounded-md px-1.5 py-0.5 font-num text-[11px] font-bold ${LEVEL[m.level].chip}`}>
            {m.level === 'clean' ? 'чисто' : `риск ${m.risk}`}
          </span>
        </div>
        <div className="mt-1 flex flex-wrap gap-1">
          {m.flags.map((f) => (
            <span
              key={f.code}
              className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${f.points >= 35 ? 'bg-rose/12 text-rose' : f.points >= 15 ? 'bg-amber-400/12 text-amber-300' : 'bg-white/[0.05] text-haze'}`}
            >
              {f.text}
            </span>
          ))}
        </div>
        <div className="mt-1 truncate text-[11.5px] text-shade">{meta.join(' · ')}</div>
      </div>
    </label>
  );
}

function ShieldIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.2 7.5 9.5 4.4-1.3 7.5-4.9 7.5-9.5V6z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

/** Кнопка «Радар» со счётчиком подозрительных — для карточек раздачи и розыгрыша */
export function RadarButton({ onClick, count, className = '' }: { onClick: () => void; count?: number | null; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={`admin-btn h-10 gap-2 px-4 text-[13px] ${className}`}>
      <ShieldIcon />
      Радар
      {count != null && count > 0 && <span className="rounded-md bg-rose/20 px-1.5 font-num text-[11px] font-bold text-rose">{count}</span>}
    </button>
  );
}
