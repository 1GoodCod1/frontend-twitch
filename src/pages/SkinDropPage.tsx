import { fairnessApi, type ViewerLuck } from '../api/fairness.api';
import { MyTicketsCard } from '../components/fairness/MyTicketsCard';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  EXTERIOR_LABEL,
  isTradeUrl,
  skinDropsApi,
  type ChannelDrop,
  type SkinDropPublic,
  type SkinDropViewer,
} from '../api/skinDrops.api';
import { viewerAuthApi } from '../api/viewerAuth.api';
import { useAuthStore } from '../store/authStore';
import { getErrorMessage } from '../utils/errors';
import { hudSound } from '../utils/hudSound';
import { avatarStyle, initialOf } from '../utils/deterministicAvatar';
import { StrogoLogo } from '../components/StrogoLogo';
import { TradeUrlChip, TradeUrlInput, TradeUrlModal } from '../components/viewer/TradeUrl';

/** Вход со страницы раздачи: после возврата из Twitch сразу продолжаем участие */
const JOIN_AFTER_LOGIN = 'sdJoinAfterLogin';

const fmt = (n: number) => n.toLocaleString('ru-RU');

function Ava({ url, name, size = 28 }: { url: string | null | undefined; name: string; size?: number }) {
  const [bad, setBad] = useState(false);
  if (url && !bad)
    return <img src={url} alt="" onError={() => setBad(true)} className="shrink-0 rounded-full bg-[var(--hud-bg-3)] object-cover" style={{ width: size, height: size }} />;
  return (
    <span className="grid shrink-0 place-items-center rounded-full font-num font-bold text-dusk" style={{ width: size, height: size, fontSize: size * 0.4, ...avatarStyle(name) }}>
      {initialOf(name)}
    </span>
  );
}

/** «★ Karambit | Fade» → оружие и название скина */
function splitName(full: string): { weapon: string; skin: string } {
  const [w, ...rest] = full.replace(/^★\s*/, '').split(' | ');
  return { weapon: w ?? full, skin: rest.join(' | ') };
}

/* ─────────── Диск: деления-таймер снаружи, слои цвета редкости внутри ─────────── */

const TICKS = 72;

function DropDisc({
  fraction,
  color,
  mode,
  children,
}: {
  fraction: number;
  color: string;
  mode: 'open' | 'drawing' | 'done';
  children: React.ReactNode;
}) {
  const lit = Math.round(TICKS * Math.max(0, Math.min(1, fraction)));
  return (
    <div className="relative aspect-square w-full">
      {/* Деления: гаснут по мере хода времени, при розыгрыше бегут по кругу */}
      <svg viewBox="0 0 400 400" className={`absolute inset-0 h-full w-full ${mode === 'drawing' ? 'sd-spin' : ''}`} aria-hidden>
        {Array.from({ length: TICKS }, (_, i) => {
          const on = mode === 'done' ? true : mode === 'drawing' ? i % 6 === 0 : i < lit;
          const major = i % 6 === 0;
          return (
            <rect
              key={i}
              x={198.5}
              y={major ? 2 : 6}
              width={3}
              height={major ? 20 : 13}
              rx={1.5}
              transform={`rotate(${(i / TICKS) * 360} 200 200)`}
              fill={on ? color : 'rgba(255,255,255,0.08)'}
              opacity={on ? (mode === 'done' ? 0.4 : major ? 1 : 0.7) : 1}
              style={{ transition: 'fill 0.4s ease, opacity 0.4s ease' }}
            />
          );
        })}
      </svg>
      {/* Внешний диск */}
      <div
        className="absolute inset-[8%] rounded-full"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${color}38 0%, ${color}14 45%, rgba(0,0,0,0.25) 100%), repeating-radial-gradient(circle at 50% 50%, ${color}12 0 1px, transparent 1px 7px)`,
          boxShadow: `inset 0 0 0 2px ${color}55, inset 0 0 60px ${color}22, 0 30px 90px -40px ${color}99`,
        }}
      />
      {/* Орбиты */}
      <svg viewBox="0 0 400 400" className="sd-orbit absolute inset-0 h-full w-full" aria-hidden>
        <circle cx="200" cy="200" r="148" fill="none" stroke={color} strokeOpacity="0.55" strokeWidth="2" strokeDasharray="120 810" strokeLinecap="round" />
        <circle cx="200" cy="200" r="148" fill="none" stroke={color} strokeOpacity="0.25" strokeWidth="2" strokeDasharray="40 890" strokeDashoffset="-470" strokeLinecap="round" />
      </svg>
      {/* Внутренний диск с содержимым */}
      <div
        className="absolute inset-[24%] grid place-items-center rounded-full bg-[var(--hud-bg-solid)] text-center"
        style={{ boxShadow: `0 0 0 2px ${color}66, 0 0 0 10px ${color}10, 0 20px 60px -20px rgba(0,0,0,0.9)` }}
      >
        {children}
      </div>
    </div>
  );
}


/* ─────────── Страница ─────────── */

export default function SkinDropPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const streamerUser = useAuthStore((s) => s.user);
  const [state, setState] = useState<SkinDropPublic | null>(null);
  const [missing, setMissing] = useState(false);
  const [me, setMe] = useState<SkinDropViewer | null>(null);
  const [now, setNow] = useState(Date.now());
  const offset = useRef(0);
  const [tradeUrl, setTradeUrl] = useState('');
  const [editTrade, setEditTrade] = useState(false);
  const [tradeModal, setTradeModal] = useState(false);
  const [siteLogin, setSiteLogin] = useState('');
  const [joining, setJoining] = useState(false);
  const [search, setSearch] = useState('');
  const [found, setFound] = useState<{ username: string; avatar: string | null }[] | null>(null);
  const [past, setPast] = useState<ChannelDrop[]>([]);
  const prevWinners = useRef(0);
  /** Мои билеты по балансу удачи — после входа в раздачу */
  const [luck, setLuck] = useState<ViewerLuck | null>(null);
  const dropId = state?.id;
  const dropStatus = state?.status;
  const joined = !!(me?.loggedIn && me.joined);
  useEffect(() => {
    if (!dropId || !joined) {
      setLuck(null);
      return;
    }
    let alive = true;
    fairnessApi
      .getMyLuck(dropId)
      .then((l) => alive && setLuck(l && l.mode !== 'off' ? l : null))
      .catch(() => alive && setLuck(null));
    return () => {
      alive = false;
    };
    // После закрытия приёма цифра становится окончательной — перезапрашиваем
  }, [dropId, joined, dropStatus]);

  const loadState = useCallback(() => {
    void skinDropsApi
      .publicState(slug)
      .then((s) => {
        offset.current = s.serverNow - Date.now();
        setState(s);
      })
      .catch(() => setMissing(true));
  }, [slug]);

  const loadMe = useCallback(() => {
    void skinDropsApi
      .me(slug)
      .then((m) => setMe(m))
      .catch(() => setMe({ loggedIn: false }));
  }, [slug]);

  useEffect(() => {
    loadState();
    loadMe();
  }, [loadState, loadMe]);

  const live = state?.status === 'OPEN' || state?.status === 'DRAWING';
  useEffect(() => {
    const t = setInterval(loadState, live ? 2000 : 15000);
    return () => clearInterval(t);
  }, [live, loadState]);
  useEffect(() => {
    if (state?.status !== 'DRAWING') return;
    const t = setInterval(loadMe, 4000);
    return () => clearInterval(t);
  }, [state?.status, loadMe]);
  useEffect(() => {
    if (state?.status === 'FINISHED') loadMe();
  }, [state?.status, loadMe]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!state?.streamer?.login) return;
    void skinDropsApi
      .channel(state.streamer.login)
      .then((r) => setPast(r.filter((d) => d.slug !== slug)))
      .catch(() => undefined);
  }, [state?.streamer?.login, slug]);

  // Новый победитель — короткий звук
  useEffect(() => {
    const n = state?.winners.length ?? 0;
    if (n > prevWinners.current && prevWinners.current > 0) hudSound.cash();
    prevWinners.current = n;
  }, [state?.winners.length]);

  // Поиск участника на сервере
  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) {
      setFound(null);
      return;
    }
    const t = setTimeout(() => {
      void skinDropsApi
        .publicEntries(slug, q)
        .then((r) => setFound(r.items))
        .catch(() => setFound([]));
    }, 300);
    return () => clearTimeout(t);
  }, [search, slug]);

  // Вернулись из Twitch после «Войти и участвовать»: просим трейд-ссылку или сразу записываем
  const joinRef = useRef<() => Promise<void>>(async () => undefined);
  useEffect(() => {
    if (!me?.loggedIn || !state) return;
    let pending: string | null = null;
    try {
      pending = sessionStorage.getItem(JOIN_AFTER_LOGIN);
      if (pending) sessionStorage.removeItem(JOIN_AFTER_LOGIN);
    } catch {
      /* ignore */
    }
    if (pending !== slug) return;
    const canJoin = state.status === 'OPEN' && new Date(state.endsAt).getTime() > Date.now() && !me.joined && me.blockers.length === 0;
    if (!canJoin) return;
    if (state.needTrade && !me.trade) setTradeModal(true);
    else if (!state.needSiteLogin) void joinRef.current();
  }, [me, state, slug]);

  const activeWinners = useMemo(() => (state?.winners ?? []).filter((w) => w.status === 'WON'), [state?.winners]);

  if (missing)
    return (
      <div className="vl grid min-h-screen place-items-center px-4 text-center">
        <div>
          <p className="text-2xl font-extrabold text-mist">Раздача не найдена</p>
          <p className="mt-2 text-sm text-haze">Проверьте ссылку у стримера</p>
          <Link to="/" className="admin-btn mt-5 inline-flex h-10 px-5 text-[13px]">
            На главную
          </Link>
        </div>
      </div>
    );
  if (!state)
    return (
      <div className="vl grid min-h-screen place-items-center">
        <span className="h-10 w-10 animate-spin rounded-full border-2 border-white/10 border-t-kick" />
      </div>
    );

  const color = state.skin.rarityColor || '#4B7BFF';
  const serverNow = now + offset.current;
  const total = new Date(state.endsAt).getTime() - new Date(state.startedAt).getTime();
  const leftMs = Math.max(0, new Date(state.endsAt).getTime() - serverNow);
  const left = Math.ceil(leftMs / 1000);
  const mm = Math.floor(left / 60);
  const ss = left % 60;
  const name = splitName(state.skin.name);
  const isOwner = !!streamerUser && streamerUser.twitchUsername?.toLowerCase() === state.streamer?.login.toLowerCase();
  const open = state.status === 'OPEN' && leftMs > 0;
  const mode = state.status === 'DRAWING' || (state.status === 'OPEN' && leftMs <= 0 && state.autoDraw) ? 'drawing' : state.status === 'OPEN' ? 'open' : 'done';

  const login = () => {
    try {
      sessionStorage.setItem('viewerReturnTo', `/drop/${slug}`);
      sessionStorage.setItem(JOIN_AFTER_LOGIN, slug);
    } catch {
      /* ignore */
    }
    viewerAuthApi.login();
  };

  const join = async () => {
    setJoining(true);
    try {
      await skinDropsApi.join(slug, {
        // Сохранённую ссылку сервер берёт из профиля — на клиент она не приходит
        ...(state.needTrade && tradeUrl.trim() && (editTrade || !me?.loggedIn || !me.trade) ? { tradeUrl: tradeUrl.trim() } : {}),
        ...(state.needSiteLogin ? { siteLogin: siteLogin.trim() } : {}),
      });
      hudSound.cash();
      toast.success('Вы участвуете!');
      setTradeUrl('');
      setEditTrade(false);
      loadMe();
      loadState();
    } catch (e) {
      hudSound.deny();
      toast.error(getErrorMessage(e, 'Не получилось войти'));
    } finally {
      setJoining(false);
    }
  };

  joinRef.current = join;
  const tradeOk = isTradeUrl(tradeUrl);
  const useSavedTrade = !!(me?.loggedIn && me.trade && !editTrade);
  const list = found ?? state.recent.map((r) => ({ username: r.u, avatar: r.a }));

  // С балансом шанс зависит от моих билетов: остальных считаем с обычной долей
  const chance =
    state.count > 0
      ? luck
        ? Math.min(100, ((state.copies * luck.weight) / (luck.weight + (state.count - 1) * luck.normalWeight)) * 100)
        : Math.min(100, (state.copies / state.count) * 100)
      : 0;
  const chanceText = chance >= 10 ? `${chance.toFixed(0)}%` : chance >= 1 ? `${chance.toFixed(1)}%` : `${chance.toFixed(2)}%`;
  const liveOther = past.find((d) => d.status === 'OPEN');
  const status =
    state.status === 'CANCELLED'
      ? { text: 'Раздача отменена', tone: '#f87171', pulse: false }
      : mode === 'drawing'
        ? { text: 'Разыгрываем', tone: '#fbbf24', pulse: true }
        : open
          ? { text: 'Идёт приём участников', tone: '#4ade80', pulse: true }
          : state.status === 'OPEN'
            ? { text: 'Приём закрыт — ждём стримера', tone: '#fbbf24', pulse: false }
            : { text: 'Итоги подведены', tone: color, pulse: false };
  const fmtDate = (iso: string) =>
    iso ? new Date(iso).toLocaleString('ru-RU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';

  return (
    <div className="vl relative min-h-screen overflow-x-hidden">
      {/* Свет цвета редкости сверху */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[560px]"
        style={{ background: `radial-gradient(55% 100% at 50% 0%, ${color}24 0%, transparent 70%)` }}
        aria-hidden
      />

      <header className="relative z-10 mx-auto flex w-full max-w-[1360px] items-center gap-3 px-5 pt-5">
        <StrogoLogo to="/" size="sm" />
      </header>

      <main className="relative z-10 mx-auto w-full max-w-[1360px] px-5 pb-16 pt-5">
        <div className="grid gap-4 lg:h-[640px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)_minmax(0,1fr)]">
          {/* ── Приз ── */}
          <section className="flex min-h-[520px] flex-col overflow-hidden rounded-[22px] bg-[var(--hud-bg-solid)] lg:min-h-0">
            <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/[0.05] px-5">
              <span className="text-[14px] font-bold text-haze">Приз раздачи</span>
              {state.skin.price ? (
                <span className="font-num text-[18px] font-extrabold" style={{ color }}>
                  {fmt(state.skin.price)} ₽
                </span>
              ) : null}
            </div>
            <div
              className="relative flex flex-1 flex-col overflow-hidden"
              style={{
                background: `radial-gradient(70% 55% at 50% 42%, ${color}40 0%, ${color}12 55%, transparent 80%), radial-gradient(circle, rgba(255,255,255,0.05) 1px, transparent 1.5px) 0 0 / 18px 18px`,
              }}
            >
              {state.copies > 1 && (
                <span
                  className="absolute right-4 top-4 z-10 rounded-full px-3 py-1 font-num text-[15px] font-extrabold text-[#0b0c0e]"
                  style={{ background: color }}
                >
                  ×{state.copies}
                </span>
              )}
              <div className="relative grid flex-1 place-items-center">
                <svg viewBox="0 0 400 400" className="sd-orbit absolute h-[82%] max-h-[340px] w-auto" aria-hidden>
                  <circle cx="200" cy="200" r="170" fill="none" stroke={color} strokeOpacity="0.16" strokeWidth="1.5" />
                  <circle cx="200" cy="200" r="132" fill="none" stroke={color} strokeOpacity="0.7" strokeWidth="3" strokeDasharray="330 500" strokeLinecap="round" />
                </svg>
                <img
                  src={state.skin.image}
                  alt={state.skin.name}
                  className="sd-float relative w-[84%] max-w-[380px] object-contain drop-shadow-[0_30px_34px_rgba(0,0,0,0.65)]"
                  style={{ rotate: '-12deg' }}
                />
              </div>
              <div className="relative px-5 pb-5 text-center">
                <div className="text-[13px] font-semibold text-haze">
                  {state.skin.statTrak && <span className="mr-1 text-amber-300">StatTrak™</span>}
                  {name.weapon}
                </div>
                <div className="mt-0.5 text-[22px] font-extrabold leading-tight text-mist">{name.skin || name.weapon}</div>
                <div className="mt-1.5 flex items-center justify-center gap-2 text-[12px] text-shade">
                  {state.skin.exterior && <span>{EXTERIOR_LABEL[state.skin.exterior]}</span>}
                  {state.skin.exterior && <span aria-hidden>·</span>}
                  <span>
                    Разыграно <span className="font-num font-bold text-mist">{activeWinners.length}/{state.copies}</span>
                  </span>
                </div>
                {state.copies > 1 && (
                  <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                    {Array.from({ length: state.copies }, (_, i) => (
                      <span
                        key={i}
                        className="h-1.5 w-5 rounded-full transition-colors"
                        style={{ background: i < activeWinners.length ? color : 'rgba(255,255,255,0.1)' }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* ── Диск и участие ── */}
          <section className="flex flex-col items-center px-1 lg:min-h-0">
            <div className="flex w-full flex-col items-center text-center">
              {state.streamer && (
                <a
                  href={`https://twitch.tv/${state.streamer.login}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 text-[13px] font-semibold text-haze transition-colors hover:text-mist"
                >
                  <Ava url={state.streamer.avatar} name={state.streamer.name} size={20} />
                  Раздача от <span className="text-mist">{state.streamer.name}</span>
                </a>
              )}
              <h1 className="mt-1 max-w-full truncate text-[clamp(1.4rem,2.4vw,1.9rem)] font-extrabold uppercase leading-tight tracking-tight text-mist">
                {state.title || name.skin || name.weapon}
              </h1>
              <span className="mt-2 inline-flex items-center gap-2 rounded-lg bg-white/[0.05] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-mist">
                <span className="relative flex h-2 w-2" aria-hidden>
                  {status.pulse && <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ background: status.tone }} />}
                  <span className="relative inline-flex h-2 w-2 rounded-full" style={{ background: status.tone }} />
                </span>
                {status.text}
              </span>
            </div>

            <div className="my-3 w-full max-w-[400px] lg:my-auto lg:max-w-[min(400px,100%)]">
              <DropDisc fraction={state.noTimer ? 1 : total > 0 ? leftMs / total : 0} color={color} mode={mode}>
                {mode === 'open' && state.noTimer ? (
                  <div>
                    <div className="font-num text-[clamp(2.2rem,4.4vw,3.2rem)] font-extrabold leading-none tabular-nums text-mist">{fmt(state.count)}</div>
                    <div className="mt-2 text-[12px] font-semibold text-haze">участников</div>
                    <div className="mt-1 text-[11px] text-shade">розыгрыш по кнопке стримера</div>
                  </div>
                ) : mode === 'open' ? (
                  <div>
                    <div className="font-num text-[clamp(2.2rem,4.4vw,3.2rem)] font-extrabold leading-none tabular-nums text-mist">
                      {mm}:{String(ss).padStart(2, '0')}
                    </div>
                    <div className="mt-2 text-[12px] font-semibold text-haze">
                      <span className="font-num text-mist">{fmt(state.count)}</span> участников
                    </div>
                  </div>
                ) : mode === 'drawing' ? (
                  <div className="px-4">
                    <div className="text-[17px] font-extrabold text-mist">Разыгрываем</div>
                    <div className="mt-1 font-num text-[12px] text-haze">
                      {activeWinners.length} из {state.copies} · {fmt(state.count)} уч.
                    </div>
                  </div>
                ) : state.status === 'CANCELLED' ? (
                  <div className="px-4 text-[15px] font-bold text-rose">Отменена</div>
                ) : activeWinners.length > 1 ? (
                  <div className="flex flex-col items-center gap-2 px-4">
                    <div className="flex -space-x-2.5">
                      {activeWinners.slice(0, 4).map((w) => (
                        <div key={w.id} className="rounded-full ring-[3px] ring-[var(--hud-bg-solid)]">
                          <Ava url={w.avatar} name={w.username} size={42} />
                        </div>
                      ))}
                    </div>
                    <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color }}>
                      Победители
                    </div>
                    <div className="font-num text-[18px] font-extrabold text-mist">
                      {activeWinners.length} из {state.copies}
                    </div>
                  </div>
                ) : activeWinners[0] ? (
                  <div className="flex max-w-full flex-col items-center gap-1.5 px-4">
                    <div className="rounded-full p-[3px]" style={{ background: color }}>
                      <Ava url={activeWinners[0].avatar} name={activeWinners[0].username} size={60} />
                    </div>
                    <div className="mt-1 text-[11px] font-bold uppercase tracking-wider" style={{ color }}>
                      Победитель
                    </div>
                    <div className="max-w-[150px] truncate text-[18px] font-extrabold text-mist">{activeWinners[0].username}</div>
                  </div>
                ) : (
                  <div className="px-4 text-[14px] font-semibold text-haze">{state.status === 'OPEN' ? 'Ждём стримера' : 'Участников не было'}</div>
                )}
              </DropDisc>
            </div>

            {/* Кнопка участия по состояниям */}
            <div className="w-full max-w-[420px]">
              {isOwner ? (
                <Link
                  to={`/streamer/skin-drops`}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--hud-bg-3)] text-[14px] font-bold text-mist transition-colors hover:bg-white/[0.1]"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
                    <path d="M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6" />
                  </svg>
                  Управлять раздачей
                </Link>
              ) : me?.loggedIn && me.won ? (
                <div className="rounded-2xl px-5 py-3.5 text-center" style={{ background: `${color}1f`, boxShadow: `inset 0 0 0 1px ${color}55` }}>
                  <div className="text-[17px] font-extrabold" style={{ color }}>
                    Вы выиграли{state.copies > 1 ? ` копию #${me.won.copyIndex}` : ''}!
                  </div>
                  <div className="mt-0.5 text-[13px] text-haze">
                    {state.needTrade
                      ? 'Стример отправит скин на вашу трейд-ссылку'
                      : state.needSiteLogin
                        ? `Приз придёт на ваш логин на ${state.deliverySite}`
                        : 'Стример свяжется с вами'}
                  </div>
                </div>
              ) : me?.loggedIn && me.joined ? (
                <div className="flex flex-col gap-2.5">
                  <div className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-mint/10 text-[15px] font-bold text-mint">
                    <span className="h-2 w-2 rounded-full bg-mint" aria-hidden />
                    Вы участвуете
                  </div>
                  {luck && <MyTicketsCard luck={luck} />}
                </div>
              ) : !open ? (
                <div className="flex h-12 items-center justify-center rounded-2xl bg-white/[0.05] text-[14px] font-bold uppercase tracking-wide text-shade">
                  {state.status === 'CANCELLED' ? 'Раздача отменена' : mode === 'drawing' ? 'Идёт розыгрыш…' : state.status === 'OPEN' ? 'Приём закрыт' : 'Раздача завершена'}
                </div>
              ) : !me ? (
                <div className="h-12" />
              ) : !me.loggedIn ? (
                <button type="button" onClick={login} className="flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl bg-[#9146FF] text-[15px] font-bold text-white transition-opacity hover:opacity-90">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                  </svg>
                  Войти через Twitch и участвовать
                </button>
              ) : me.blockers.length > 0 ? (
                <div className="flex flex-col items-center gap-2">
                  <div className="w-full rounded-2xl bg-rose/10 px-5 py-3.5 text-center text-[13px] font-semibold text-rose">{me.blockers[0]}</div>
                  {state.needTrade && /Steam/.test(me.blockers[0]) && (
                    <button type="button" onClick={() => setTradeModal(true)} className="text-[12px] font-semibold text-haze transition-colors hover:text-mist">
                      Указать другую трейд-ссылку
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {state.needTrade &&
                    (useSavedTrade && me?.loggedIn && me.trade ? (
                      <TradeUrlChip masked={me.trade} onChange={() => setEditTrade(true)} />
                    ) : (
                      <TradeUrlInput value={tradeUrl} onChange={setTradeUrl} onEnter={() => void join()} />
                    ))}
                  {state.needSiteLogin && (
                    <div className="flex flex-col gap-1.5">
                      <div className="flex gap-2">
                        <input
                          value={siteLogin}
                          onChange={(e) => setSiteLogin(e.target.value)}
                          maxLength={64}
                          placeholder={`Ваш логин на ${state.deliverySite ?? 'сайте'}`}
                          className="hud-input !h-11 min-w-0 flex-1 px-3.5 text-[13px]"
                        />
                        {state.siteRefUrl && (
                          <a href={state.siteRefUrl} target="_blank" rel="noopener" className="admin-btn h-11 shrink-0 px-3.5 text-[13px]">
                            Регистрация ↗
                          </a>
                        )}
                      </div>
                      {state.siteRefUrl && (
                        <span className="text-[11px] text-shade">Нет аккаунта на {state.deliverySite}? Зарегистрируйтесь по ссылке стримера и укажите логин.</span>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={
                      joining ||
                      (state.needTrade && !useSavedTrade && !tradeOk) ||
                      (state.needSiteLogin && siteLogin.trim().length < 2)
                    }
                    onClick={() => void join()}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-extrabold uppercase tracking-wide text-[#0b0c0e] transition-[filter,opacity] hover:brightness-110 disabled:opacity-40"
                    style={{ background: color, boxShadow: `0 14px 40px -16px ${color}` }}
                  >
                    {joining && <span className="h-4 w-4 animate-spin rounded-full border-2 border-black/20 border-t-black" />}
                    Участвовать
                  </button>
                </div>
              )}

              {/* Под кнопкой: условия, честность или следующая раздача */}
              <div className="mt-3 flex min-h-[22px] flex-wrap items-center justify-center gap-1.5 text-[11px] font-semibold text-shade">
                {open ? (
                  <>
                    {state.requirements.neverWonOnly && (
                      <span className="rounded-md bg-white/[0.05] px-2 py-0.5">Только кто ещё не выигрывал здесь</span>
                    )}
                    {state.requirements.minAccountAgeDays > 0 && (
                      <span className="rounded-md bg-white/[0.05] px-2 py-0.5">Twitch от {state.requirements.minAccountAgeDays} дн</span>
                    )}
                    {state.requirements.minWatchMinutes > 0 && (
                      <span className="rounded-md bg-white/[0.05] px-2 py-0.5">От {state.requirements.minWatchMinutes} мин на канале</span>
                    )}
                    {state.requirements.minSteamLevel > 0 && (
                      <span className="rounded-md bg-white/[0.05] px-2 py-0.5">Steam от {state.requirements.minSteamLevel} ур.</span>
                    )}
                  </>
                ) : liveOther ? (
                  <Link to={`/drop/${liveOther.slug}`} className="text-[12px] font-bold transition-opacity hover:opacity-80" style={{ color: liveOther.rarityColor || color }}>
                    Идёт новая раздача — {splitName(liveOther.skinName).skin} →
                  </Link>
                ) : state.winners.length > 0 ? (
                  <Link to={`/fairness/${state.id}`} className="text-[12px] transition-colors hover:text-mist">
                    Выбор через drand — проверить честность →
                  </Link>
                ) : null}
              </div>
            </div>
          </section>

          {/* ── Участники ── */}
          <section className="flex max-h-[560px] flex-col overflow-hidden rounded-[22px] bg-[var(--hud-bg-solid)] lg:max-h-none lg:min-h-0">
            <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/[0.05] px-5">
              <span className="text-[14px] font-bold text-haze">Участники</span>
              <span className="rounded-lg bg-[var(--hud-bg-3)] px-2.5 py-0.5 font-num text-[14px] font-extrabold text-mist">{fmt(state.count)}</span>
            </div>
            <div className="shrink-0 px-3 pb-2 pt-3">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Найти себя по нику"
                className="hud-input !h-10 w-full px-3.5 text-[13px]"
              />
            </div>
            <ul className="vl-scroll min-h-0 flex-1 overflow-y-auto pb-2">
              {me?.loggedIn && me.joined && !found && (
                <li className="flex items-center gap-3 border-l-[3px] border-peach bg-kick-soft px-4 py-2.5">
                  <Ava url={me.avatar} name={me.username} size={30} />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-mist">{me.username}</span>
                  <span className="rounded-md bg-peach/15 px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-peach">вы</span>
                  {open && <span className="w-12 shrink-0 text-right font-num text-[12px] text-shade">{chanceText}</span>}
                </li>
              )}
              {list.length === 0 ? (
                <li className="px-4 py-12 text-center text-[13px] text-shade">{found ? 'Не нашли' : 'Пока никого — будьте первым'}</li>
              ) : (
                list.map((p, i) => {
                  const win = activeWinners.find((w) => w.username === p.username);
                  return (
                    <li
                      key={`${p.username}-${i}`}
                      className={`flex items-center gap-3 border-l-[3px] px-4 py-2.5 ${win ? '' : 'border-transparent hover:bg-white/[0.025]'}`}
                      style={win ? { background: `${color}17`, borderColor: color } : undefined}
                    >
                      <Ava url={p.avatar} name={p.username} size={30} />
                      <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-mist">{p.username}</span>
                      {win && (
                        <span className="rounded-md px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#0b0c0e]" style={{ background: color }}>
                          {state.copies > 1 ? `победитель #${win.copyIndex}` : 'победитель'}
                        </span>
                      )}
                      {open && <span className="w-12 shrink-0 text-right font-num text-[12px] text-shade">{chanceText}</span>}
                    </li>
                  );
                })
              )}
            </ul>
          </section>
        </div>

        {/* Победители нескольких копий */}
        {state.copies > 1 && state.winners.length > 0 && (
          <section className="mt-4 overflow-hidden rounded-[22px] bg-[var(--hud-bg-solid)]">
            <div className="flex h-14 items-center justify-between gap-3 border-b border-white/[0.05] px-5">
              <span className="text-[14px] font-bold text-haze">
                Победители <span className="font-num text-mist">{activeWinners.length}/{state.copies}</span>
              </span>
              <Link to={`/fairness/${state.id}`} className="admin-btn h-8 px-3 text-[12px]">
                Проверить честность
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2.5 p-4 sm:grid-cols-3 lg:grid-cols-5">
              {state.winners.map((w) => (
                <div
                  key={w.id}
                  className={`sd-pop flex items-center gap-3 rounded-2xl bg-[var(--hud-bg-3)] px-3.5 py-3 ${w.status === 'REROLLED' ? 'opacity-40' : ''}`}
                >
                  <Ava url={w.avatar} name={w.username} size={36} />
                  <div className="min-w-0">
                    <div className="font-num text-[11px] font-bold" style={{ color: w.status === 'REROLLED' ? undefined : color }}>
                      Копия #{w.copyIndex}
                    </div>
                    <div className={`truncate text-[14px] font-bold ${w.status === 'REROLLED' ? 'text-shade line-through' : 'text-mist'}`}>{w.username}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Прошлые раздачи канала */}
        {past.length > 0 && (
          <section className="mt-4 overflow-hidden rounded-[22px] bg-[var(--hud-bg-solid)]">
            <div className="flex h-14 items-center border-b border-white/[0.05] px-5">
              <span className="text-[14px] font-bold text-haze">Раздачи {state.streamer?.name}</span>
            </div>
            <div className="grid grid-cols-2 gap-3 p-3 sm:p-4 md:grid-cols-3 xl:grid-cols-5">
              {past.map((d) => {
                const n = splitName(d.skinName);
                const c = d.rarityColor || color;
                return (
                  <Link
                    key={d.slug}
                    to={`/drop/${d.slug}`}
                    className="group flex flex-col overflow-hidden rounded-2xl bg-[var(--hud-bg-3)] transition-colors hover:bg-white/[0.08]"
                  >
                    <div className="relative h-28" style={{ background: `radial-gradient(60% 80% at 50% 65%, ${c}38, transparent 75%)` }}>
                      <img
                        src={d.skinImage}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-contain p-3 drop-shadow-[0_10px_14px_rgba(0,0,0,0.5)] transition-transform duration-300 group-hover:scale-[1.05]"
                        style={{ rotate: '-10deg' }}
                      />
                      {d.status === 'OPEN' && (
                        <span className="absolute left-2.5 top-2.5 rounded-md bg-mint/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-mint">идёт</span>
                      )}
                      {d.price ? (
                        <span className="absolute right-2.5 top-2.5 rounded-md bg-black/45 px-2 py-0.5 font-num text-[11px] font-bold" style={{ color: c }}>
                          {fmt(d.price)} ₽
                        </span>
                      ) : null}
                    </div>
                    <div className="flex flex-1 flex-col px-3.5 pb-3 pt-2">
                      <div className="truncate text-[12px] text-haze">
                        {d.statTrak && <span className="text-amber-300">ST™ </span>}
                        {n.weapon} | {n.skin}
                        {d.exterior ? ` (${d.exterior})` : ''}
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        {d.winner ? (
                          <>
                            <Ava url={d.winner.avatar} name={d.winner.username} size={20} />
                            <span className="truncate text-[13px] font-bold text-mist">{d.winner.username}</span>
                          </>
                        ) : (
                          <span className="text-[13px] font-semibold text-shade">{d.status === 'OPEN' ? 'Победитель ещё не выбран' : 'Без победителя'}</span>
                        )}
                      </div>
                      <div className="mt-1 font-num text-[11px] text-shade">
                        {fmtDate(d.endsAt)} · <span className="text-haze">{fmt(d.entriesCount)}</span> уч.
                        {d.copies > 1 ? ` · ${d.drawnCount}/${d.copies}` : ''}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {tradeModal && (
        <TradeUrlModal
          title="Последний шаг — ссылка на обмен"
          text="На неё стример отправит скин, если вы выиграете. Ссылка сохранится в профиле и на экране не показывается."
          submitLabel="Сохранить и участвовать"
          onClose={() => setTradeModal(false)}
          onSaved={async () => {
            setTradeModal(false);
            await join();
          }}
        />
      )}
    </div>
  );
}
