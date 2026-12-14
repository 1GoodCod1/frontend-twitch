import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Container, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { PublicNavAuth } from '../components/public/PublicNavAuth';
import {
  leaderboardApi,
  type LbChannel,
  type LbMetric,
  type LbPeriod,
  type LbResult,
  type LbRow,
  type LbSource,
} from '../api/leaderboard.api';
import { getAvatar, requestAvatars, useAvatarsVersion } from '../utils/twitchAvatars';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { hudSound } from '../utils/hudSound';

/**
 * Лидерборд зрителей: победы, участия, винрейт, рероллы (по журналу честности)
 * и сообщения, время в чате, серия эфиров (по счётчикам бота).
 * Фильтры живут в адресе страницы — ссылкой можно поделиться.
 */

const PAGE = 50;
const METRICS: LbMetric[] = ['wins', 'participations', 'winrate', 'rerolls', 'messages', 'watchtime', 'streak'];
const BOT_METRICS: LbMetric[] = ['messages', 'watchtime', 'streak'];
const PERIODS: LbPeriod[] = ['all', '30d', '7d', '1d'];
const SOURCES: LbSource[] = ['all', 'streamer', 'draw'];

const ICONS: Record<LbMetric, string> = {
  wins: 'M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4',
  participations: 'M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4V7zm7 1v1m0 2v2m0 2v1',
  winrate: 'M4 20 20 4M7.5 9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm9 9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  rerolls: 'M4 4v5h5M20 20v-5h-5M5.5 15A7 7 0 0 0 18 17.5M18.5 9A7 7 0 0 0 6 6.5',
  messages: 'M4 5h16v11H9l-5 4V5zm4 5h8m-8 3h5',
  watchtime: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-13v4l3 2',
  streak: 'M12 3c1 3 4 4.5 4 8.5a4 4 0 0 1-8 0c0-1.6.7-2.7 1.5-3.5.2 1.5 1 2.3 2 2.5C11 8 11.5 5.5 12 3z',
};

function pick<T extends string>(v: string | null, allowed: readonly T[], fallback: T): T {
  return v && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

function Icon({ d, className = 'h-4 w-4' }: { d: string; className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
  );
}

function avatarOf(name: string, size: 70 | 150 = 70) {
  const url = getAvatar(name);
  return url ? getTwitchAvatarUrl(url, size) || url : undefined;
}

function Avatar({ name, size = 'md' }: { name: string; size?: 'md' | 'lg' }) {
  const src = avatarOf(name, size === 'lg' ? 150 : 70);
  return (
    <span className={`lb-avatar ${size === 'lg' ? 'is-lg' : ''}`}>
      {src ? <img src={src} alt="" loading="lazy" /> : name.charAt(0).toUpperCase()}
    </span>
  );
}

/** Выбор канала: поиск по каналам, где были розыгрыши, и подключённым стримерам */
function ChannelPicker({ channels, value, onChange }: { channels: LbChannel[]; value: string | null; onChange: (login: string | null) => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const current = channels.find((c) => c.login === value) ?? null;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const list = channels.filter((c) => !query || c.login.includes(query.toLowerCase()) || (c.name ?? '').toLowerCase().includes(query.toLowerCase()));

  const pickChannel = (login: string | null) => {
    hudSound.click();
    onChange(login);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={rootRef} className="relative">
      <button type="button" className="lb-select" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {current ? (
          <>
            <span className="lb-avatar is-sm">{current.avatar ? <img src={getTwitchAvatarUrl(current.avatar, 70) || current.avatar} alt="" /> : current.login.charAt(0).toUpperCase()}</span>
            <span className="truncate">{current.name || current.login}</span>
          </>
        ) : (
          <>
            <Icon d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" />
            <span className="truncate">{t('leaderboard.allChannels')}</span>
          </>
        )}
        <svg className={`hud-caret ${open ? 'is-open' : ''}`} viewBox="0 0 12 12" fill="currentColor" aria-hidden>
          <path d="M2 4h8L6 9z" />
        </svg>
      </button>
      {open && (
        <div className="lb-pop" role="listbox">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('leaderboard.channelSearch')}
            className="lb-pop-search"
          />
          <div className="vl-scroll max-h-72 overflow-y-auto">
            <button type="button" role="option" aria-selected={!value} className={`lb-pop-item ${!value ? 'is-active' : ''}`} onClick={() => pickChannel(null)}>
              <span className="lb-avatar is-sm">
                <Icon d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" />
              </span>
              <span className="flex-1 truncate">{t('leaderboard.allChannels')}</span>
            </button>
            {list.map((c) => (
              <button
                key={c.login}
                type="button"
                role="option"
                aria-selected={c.login === value}
                className={`lb-pop-item ${c.login === value ? 'is-active' : ''}`}
                onClick={() => pickChannel(c.login)}
              >
                <span className="lb-avatar is-sm">{c.avatar ? <img src={getTwitchAvatarUrl(c.avatar, 70) || c.avatar} alt="" loading="lazy" /> : c.login.charAt(0).toUpperCase()}</span>
                <span className="min-w-0 flex-1 truncate">{c.name || c.login}</span>
                {c.registered && <span className="lb-tag">{t('leaderboard.partner')}</span>}
                <span className="lb-pop-count">{c.draws}</span>
              </button>
            ))}
            {list.length === 0 && <p className="px-3 py-4 text-center text-[13px] text-shade">{t('leaderboard.noChannels')}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function Segmented<T extends string>({
  value,
  options,
  label,
  disabled,
  onChange,
}: {
  value: T;
  options: { id: T; label: string }[];
  label: string;
  disabled?: boolean;
  onChange: (v: T) => void;
}) {
  return (
    <div className={`lb-seg ${disabled ? 'is-disabled' : ''}`} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          disabled={disabled}
          className={value === o.id ? 'is-on' : ''}
          onClick={() => {
            hudSound.click();
            onChange(o.id);
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function LeaderboardPage() {
  const { t, i18n } = useTranslation();
  useAvatarsVersion();
  const [params, setParams] = useSearchParams();
  const metric = pick(params.get('metric'), METRICS, 'wins');
  const period = pick(params.get('period'), PERIODS, 'all');
  const source = pick(params.get('source'), SOURCES, 'all');
  const channel = (params.get('channel') ?? '').toLowerCase() || null;
  const q = (params.get('q') ?? '').toLowerCase();
  const isBot = BOT_METRICS.includes(metric);

  const [search, setSearch] = useState(q);
  const [channels, setChannels] = useState<LbChannel[]>([]);
  const [data, setData] = useState<LbResult | null>(null);
  const [rows, setRows] = useState<LbRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === '' || (k === 'metric' && v === 'wins') || ((k === 'period' || k === 'source') && v === 'all')) next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };

  useEffect(() => {
    const ctl = new AbortController();
    void leaderboardApi
      .channels(ctl.signal)
      .then((r) => setChannels(r.channels))
      .catch(() => {});
    return () => ctl.abort();
  }, []);

  // Поиск по нику — с паузой, чтобы не дёргать сервер на каждую букву
  useEffect(() => {
    const clean = search.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (clean === q) return;
    const id = window.setTimeout(() => update({ q: clean || null }), 350);
    return () => window.clearTimeout(id);
  }, [search]);

  useEffect(() => {
    const ctl = new AbortController();
    setLoading(true);
    setError(false);
    void leaderboardApi
      .list({ metric, channel, period, source, q, limit: PAGE }, ctl.signal)
      .then((r) => {
        setData(r);
        setRows(r.rows);
        requestAvatars(r.rows.map((x) => x.username));
      })
      .catch((e: unknown) => {
        if ((e as Error)?.name !== 'AbortError') setError(true);
      })
      .finally(() => !ctl.signal.aborted && setLoading(false));
    return () => ctl.abort();
  }, [metric, channel, period, source, q]);

  const loadMore = () => {
    if (!data || loadingMore) return;
    setLoadingMore(true);
    void leaderboardApi
      .list({ metric, channel, period, source, q, offset: rows.length, limit: PAGE })
      .then((r) => {
        setRows((prev) => [...prev, ...r.rows]);
        setData(r);
        requestAvatars(r.rows.map((x) => x.username));
      })
      .catch(() => setError(true))
      .finally(() => setLoadingMore(false));
  };

  const fmt = useMemo(() => new Intl.NumberFormat(i18n.language), [i18n.language]);
  const rtf = useMemo(() => new Intl.RelativeTimeFormat(i18n.language, { numeric: 'auto' }), [i18n.language]);
  const ago = (iso?: string | null) => {
    if (!iso) return '';
    const diff = (new Date(iso).getTime() - Date.now()) / 1000;
    const abs = Math.abs(diff);
    if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
    if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
    return rtf.format(Math.round(diff / 86400), 'day');
  };
  const value = (r: LbRow) => {
    if (metric === 'watchtime') {
      const h = Math.floor(r.value / 60);
      const m = r.value % 60;
      return h > 0 ? t('leaderboard.hm', { h: fmt.format(h), m }) : t('leaderboard.m', { m });
    }
    if (metric === 'winrate') return `${r.value.toLocaleString(i18n.language, { maximumFractionDigits: 1 })}%`;
    return fmt.format(r.value);
  };
  const sub = (r: LbRow) => {
    if (metric === 'winrate' && r.wins != null && r.entries != null) return t('leaderboard.winsOf', { w: r.wins, e: r.entries });
    if (r.lastAt) return ago(r.lastAt);
    return '';
  };

  const showPodium = !q && rows.length >= 3 && !loading;
  const podium = showPodium ? [rows[1], rows[0], rows[2]] : [];
  const list = showPodium ? rows.slice(3) : rows;
  const channelName = channels.find((c) => c.login === channel)?.name || channel;

  return (
    <PublicPage>
      <PublicNav width="wide">
        <PublicNavAuth />
      </PublicNav>

      <main className="flex-1">
        <Container width="wide" className="py-8 sm:py-10">
          <header className="lb-hero">
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-mist sm:text-3xl">
                {t('leaderboard.title')}
              </h1>
              {channel && (
                <span className="rounded-lg bg-lilac/15 px-2.5 py-1 text-xs font-medium text-lilac">
                  @{channelName}
                </span>
              )}
            </div>
          </header>

          {/* Метрики */}
          <nav className="lb-metrics" aria-label={t('leaderboard.metricLabel')}>
            {METRICS.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={metric === m}
                className={`lb-metric ${metric === m ? 'is-on' : ''}`}
                onClick={() => {
                  hudSound.click();
                  update({ metric: m });
                }}
              >
                <Icon d={ICONS[m]} className="h-[18px] w-[18px]" />
                {t(`leaderboard.metric.${m}`)}
              </button>
            ))}
          </nav>

          {/* Фильтры */}
          <div className="lb-filters">
            <ChannelPicker channels={channels} value={channel} onChange={(login) => update({ channel: login })} />
            <Segmented
              label={t('leaderboard.periodLabel')}
              value={period}
              disabled={isBot}
              options={PERIODS.map((p) => ({ id: p, label: t(`leaderboard.period.${p}`) }))}
              onChange={(p) => update({ period: p })}
            />
            <Segmented
              label={t('leaderboard.sourceLabel')}
              value={source}
              disabled={isBot}
              options={SOURCES.map((s) => ({ id: s, label: t(`leaderboard.source.${s}`) }))}
              onChange={(s) => update({ source: s })}
            />
            <label className="lb-search">
              <Icon d="M21 21l-5-5m2-6a8 8 0 1 1-16 0 8 8 0 0 1 16 0z" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('leaderboard.searchNick')}
                aria-label={t('leaderboard.searchNick')}
              />
            </label>
          </div>
          {isBot && <p className="lb-note">{t('leaderboard.botNote')}</p>}
          {metric === 'winrate' && <p className="lb-note">{t('leaderboard.winrateNote', { n: 5 })}</p>}

          {/* Пьедестал */}
          {showPodium && (
            <div className="lb-podium">
              {podium.map((r) => (
                <Link key={r.twitchUserId} to={`/user/${r.username}`} className={`lb-pod lb-pod-${r.rank <= 3 ? r.rank : 3}`}>
                  <span className="lb-pod-rank">{r.rank}</span>
                  <Avatar name={r.username} size="lg" />
                  <span className="lb-pod-name">{r.username}</span>
                  <span className="lb-pod-value">{value(r)}</span>
                  {sub(r) && <span className="lb-pod-sub">{sub(r)}</span>}
                </Link>
              ))}
            </div>
          )}

          {/* Таблица */}
          <div className="lb-table" aria-busy={loading}>
            {loading ? (
              Array.from({ length: 8 }, (_, i) => <div key={i} className="lb-row is-skeleton" />)
            ) : error ? (
              <p className="lb-empty">{t('leaderboard.error')}</p>
            ) : rows.length === 0 ? (
              <p className="lb-empty">{q ? t('leaderboard.notFound', { q }) : isBot ? t('leaderboard.emptyBot') : t('leaderboard.empty')}</p>
            ) : (
              list.map((r) => (
                <Link key={r.twitchUserId} to={`/user/${r.username}`} className={`lb-row ${r.rank <= 3 ? `is-top is-top-${r.rank}` : ''}`}>
                  <span className="lb-rank">{r.rank}</span>
                  <Avatar name={r.username} />
                  <span className="lb-name">{r.username}</span>
                  <span className="lb-sub">{sub(r)}</span>
                  <span className="lb-value">{value(r)}</span>
                </Link>
              ))
            )}
          </div>

          {!loading && !error && data?.hasMore && (
            <div className="mt-5 flex justify-center">
              <button type="button" onClick={loadMore} disabled={loadingMore} className="hud-btn hud-btn-ghost h-11 px-6 text-[14px]">
                {loadingMore ? '…' : t('leaderboard.more')}
              </button>
            </div>
          )}
          {data && !loading && (
            <p className="mt-6 text-center font-mono text-[11px] text-shade">
              {t('leaderboard.total', { n: fmt.format(data.total) })} · {t('leaderboard.updated', { when: ago(data.generatedAt) })}
            </p>
          )}
        </Container>
      </main>
    </PublicPage>
  );
}
