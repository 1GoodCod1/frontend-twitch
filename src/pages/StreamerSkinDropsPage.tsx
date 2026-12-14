import { InfoTip } from '../components/ui/InfoTip';
import { LuckModesInfo } from '../components/fairness/LuckModesInfo';
import { LUCK_MODE_SIMPLE, type LuckMode } from '../utils/luckBalance';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  EXTERIOR_LABEL,
  skinDropsApi,
  type CreateSkinDropBody,
  type Exterior,
  type SkinDropDetail,
  type SkinDropListItem,
  type SkinDropStatus,
} from '../api/skinDrops.api';
import type { CatalogSkin } from '../api/airdrop.api';
import { SkinPicker } from '../components/airdrop/SkinPicker';
import { Avatar, ConfirmDialog, Empty, Loading, Panel, Pill, Seg, Spinner, StatTile, fmtAgo, fmtNum, type Tone } from '../components/admin/adminUi';
import { getErrorMessage } from '../utils/errors';
import { hudSound } from '../utils/hudSound';
import { RadarButton, RadarDrawer } from '../components/radar/RadarDrawer';
import { radarApi } from '../api/radar.api';
import { CabinetArt } from '../components/streamer/CabinetArt';

const STATUS: Record<SkinDropStatus, { label: string; tone: Tone }> = {
  OPEN: { label: 'Идёт приём', tone: 'mint' },
  DRAWING: { label: 'Разыгрываем', tone: 'accent' },
  FINISHED: { label: 'Разыграно', tone: 'muted' },
  CANCELLED: { label: 'Отменена', tone: 'rose' },
};

const dropUrl = (slug: string) => `${window.location.origin}/drop/${slug}`;

async function copy(text: string, what = 'Ссылка') {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what}: скопировано`);
  } catch {
    toast.error('Не удалось скопировать');
  }
}

function useNow(active: boolean, ms = 500) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [active, ms]);
  return now;
}

function leftText(endsAt: string, now: number): string {
  const s = Math.max(0, Math.round((new Date(endsAt).getTime() - now) / 1000));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

/** Скин с подсветкой цвета редкости */
function SkinArt({ image, color, size = 'md' }: { image: string; color: string; size?: 'sm' | 'md' | 'lg' }) {
  const box = size === 'lg' ? 'h-44' : size === 'md' ? 'h-28' : 'h-12 w-16';
  return (
    <div
      className={`relative grid ${box} place-items-center overflow-hidden rounded-xl`}
      style={{ background: `radial-gradient(60% 70% at 50% 60%, ${color}40 0%, transparent 72%), var(--hud-bg-3)` }}
    >
      <img src={image} alt="" className="relative max-h-[86%] max-w-[90%] object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.55)]" />
    </div>
  );
}

/** «★ Hand Wraps | Badlands» → оружие и раскраска, как в инвентаре CS2 */
function splitSkinName(name: string): { weapon: string; finish: string } {
  const [weapon, ...rest] = name.split(' | ');
  return rest.length ? { weapon: weapon.trim(), finish: rest.join(' | ').trim() } : { weapon: '', finish: name };
}

/** Карточка раздачи: скин на мягком свете редкости, название, статус и участники — без лишнего */
function DropCard({ d, now, onOpen }: { d: SkinDropListItem; now: number; onOpen: () => void }) {
  const { weapon, finish } = splitSkinName(d.skinName);
  const open = d.status === 'OPEN';
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex flex-col rounded-[1.1rem] bg-[var(--hud-bg-solid)] p-2 text-left ring-1 ring-transparent transition-all duration-200 hover:-translate-y-0.5 hover:ring-[var(--hud-line-strong)]"
    >
      <div className="relative grid h-40 place-items-center overflow-hidden rounded-[0.8rem] bg-white/[0.025]">
        {/* тень «на полу» */}
        <span className="absolute bottom-[12%] left-1/2 h-3 w-[46%] -translate-x-1/2 rounded-full bg-black/50 blur-md" aria-hidden />
        <img
          src={d.skinImage}
          alt=""
          loading="lazy"
          className="relative max-h-[74%] max-w-[78%] object-contain transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105"
          style={{ filter: `drop-shadow(0 0 10px ${d.rarityColor}99) drop-shadow(0 0 26px ${d.rarityColor}55)` }}
        />
      </div>
      <div className="px-2.5 pb-2 pt-3">
        <div className="truncate text-[15px] font-bold text-mist">{d.title || finish}</div>
        <div className="truncate text-[12px] text-shade">
          {[d.title ? d.skinName : weapon, d.exterior, d.copies > 1 ? `×${d.copies}` : null].filter(Boolean).join(' · ')}
        </div>
        <div className="mt-3 flex items-center justify-between text-[12px]">
          <Pill tone={STATUS[d.status].tone} dot={open}>
            {open ? (d.noTimer ? 'по кнопке' : leftText(d.endsAt, now)) : STATUS[d.status].label}
          </Pill>
          <span className="text-shade">
            <b className="font-num text-haze">{fmtNum(d.entriesCount)}</b> участн.
          </span>
        </div>
      </div>
    </button>
  );
}

export default function StreamerSkinDropsPage() {
  const [params, setParams] = useSearchParams();
  const selected = params.get('id');
  const creating = params.get('new') === '1';
  const [list, setList] = useState<SkinDropListItem[] | null>(null);

  const load = useCallback(() => {
    void skinDropsApi
      .list()
      .then(setList)
      .catch((e) => toast.error(getErrorMessage(e, 'Не удалось загрузить раздачи')));
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  const open = (id: string | null, isNew = false) => {
    const next = new URLSearchParams();
    if (id) next.set('id', id);
    if (isNew) next.set('new', '1');
    setParams(next);
  };

  // Раздач ещё нет — сразу форма создания (как раньше)
  const showForm = creating || (!selected && list !== null && list.length === 0);
  const now = useNow(!!list?.some((d) => d.status === 'OPEN'), 1000);
  const active = (list ?? []).filter((d) => d.status === 'OPEN' || d.status === 'DRAWING');
  const past = (list ?? []).filter((d) => d.status !== 'OPEN' && d.status !== 'DRAWING');
  const inner = showForm || !!selected;

  return (
    <div className="vl-scroll h-full overflow-y-auto px-4 pb-8 pt-6 sm:px-6">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
        {/* Шапка: нож из набора кабинета, счётчики, главная кнопка */}
        <header className="relative flex flex-wrap items-center gap-5 overflow-hidden rounded-[1.25rem] bg-[var(--hud-bg-solid)] px-5 py-4 sm:px-6">
          <span className="pointer-events-none absolute -left-8 -top-12 h-52 w-72 rounded-full opacity-[0.16] blur-3xl" style={{ background: 'var(--color-kick)' }} aria-hidden />
          <CabinetArt icon="skins-karambit" className="relative h-14 shrink-0 sm:h-16" />
          <div className="relative min-w-0 flex-1">
            {inner ? (
              <button type="button" onClick={() => open(null)} className="text-[13px] font-bold text-shade transition-colors hover:text-mist">
                ← Все раздачи
              </button>
            ) : null}
            <h2 className="text-[24px] font-extrabold leading-tight tracking-tight text-mist">
              {showForm ? 'Новая раздача' : 'Раздачи скинов'}
            </h2>
            {!inner && list && (
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-shade">
                {active.length > 0 && (
                  <Pill tone="mint" dot>
                    идёт: {active.length}
                  </Pill>
                )}
                <span>всего {fmtNum(list.length)}</span>
              </div>
            )}
          </div>
          {!showForm && (
            <button
              type="button"
              onClick={() => open(null, true)}
              className="relative inline-flex h-11 items-center gap-2 rounded-[0.9rem] bg-kick px-5 text-[14px] font-bold text-[var(--stv-on-accent)] transition-opacity hover:opacity-90"
            >
              <span className="text-lg leading-none">+</span> Новая раздача
            </button>
          )}
        </header>

        {showForm ? (
          <CreateForm
            onCreated={(id) => {
              load();
              open(id);
            }}
          />
        ) : selected ? (
          <DropManage id={selected} onChanged={load} />
        ) : !list ? (
          <Loading />
        ) : (
          <>
            {active.length > 0 && (
              <section className="flex flex-col gap-3">
                <h3 className="px-1 text-[13px] font-bold uppercase tracking-wide text-shade">Идут сейчас</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {active.map((d) => (
                    <DropCard key={d.id} d={d} now={now} onOpen={() => open(d.id)} />
                  ))}
                </div>
              </section>
            )}
            {past.length > 0 && (
              <section className="flex flex-col gap-3">
                <h3 className="px-1 text-[13px] font-bold uppercase tracking-wide text-shade">История</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {past.map((d) => (
                    <DropCard key={d.id} d={d} now={now} onOpen={() => open(d.id)} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════ Создание ═══════════════════ */

function Field({ label, hint, info, children }: { label: string; hint?: string; info?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-1.5 text-[12px] font-semibold text-shade">
          {label}
          {info && (
            <InfoTip title={label} label="Что это?">
              {info}
            </InfoTip>
          )}
        </span>
        {hint && <span className="text-[11px] text-shade">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!on)}
      className="flex items-center justify-between gap-3 rounded-xl bg-[var(--hud-bg-3)] px-3.5 py-2.5 text-left text-[13px] font-semibold text-mist transition-colors hover:bg-white/[0.1]"
    >
      {label}
      <span className={`hud-menu-switch ${on ? 'is-on' : ''}`} aria-hidden />
    </button>
  );
}

/** Строка-галочка: что зритель указывает при входе */
function CheckRow({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`flex items-start gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors ${on ? 'bg-kick-soft' : 'bg-[var(--hud-bg-3)] hover:bg-white/[0.1]'}`}
    >
      <span
        className={`mt-px grid h-5 w-5 shrink-0 place-items-center rounded-md transition-colors ${on ? 'bg-kick text-[var(--stv-on-accent)]' : 'bg-white/[0.08] text-transparent'}`}
        aria-hidden
      >
        <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold text-mist">{label}</span>
        {hint && <span className="mt-0.5 block text-[12px] leading-snug text-haze">{hint}</span>}
      </span>
    </button>
  );
}

const REF_SITE_KEY = 'sdRefSite';
const REF_URL_KEY = 'sdRefUrl';

function CreateForm({ onCreated }: { onCreated: (id: string) => void }) {
  const [skin, setSkin] = useState<CatalogSkin | null>(null);
  const [exterior, setExterior] = useState<Exterior | 'none'>('FN');
  const [statTrak, setStatTrak] = useState(false);
  const [price, setPrice] = useState('');
  const [copies, setCopies] = useState(1);
  const [duration, setDuration] = useState('10');
  const [customMin, setCustomMin] = useState('');
  const [autoDraw, setAutoDraw] = useState(true);
  const [needTrade, setNeedTrade] = useState(true);
  const [needSiteLogin, setNeedSiteLogin] = useState(false);
  // Сайт и реферальная ссылка запоминаются — стример обычно раздаёт на один и тот же сайт
  const [site, setSite] = useState(() => localStorage.getItem(REF_SITE_KEY) ?? '');
  const [refUrl, setRefUrl] = useState(() => localStorage.getItem(REF_URL_KEY) ?? '');
  const refOk = !refUrl.trim() || /^https?:\/\/\S+$/i.test(refUrl.trim());
  const [age, setAge] = useState('30');
  const [watch, setWatch] = useState('0');
  const [perIp, setPerIp] = useState('2');
  const [steamLvl, setSteamLvl] = useState('0');
  const [luck, setLuck] = useState<LuckMode>('standard');
  const [neverWon, setNeverWon] = useState(false);
  const [steamCheck, setSteamCheck] = useState<boolean | null>(null);
  useEffect(() => {
    void skinDropsApi
      .config()
      .then((c) => setSteamCheck(c.steamLevelCheck))
      .catch(() => setSteamCheck(false));
  }, []);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);

  const noTimer = duration === 'manual';
  const minutes = noTimer ? 0 : duration === 'custom' ? Math.max(1, Math.min(240, Number(customMin) || 0)) : Number(duration);
  const canSubmit = !!skin && (noTimer || minutes >= 1) && (!needSiteLogin || (site.trim().length > 0 && refOk));

  const submit = async () => {
    if (!skin || !canSubmit) return;
    setBusy(true);
    try {
      const body: CreateSkinDropBody = {
        skinId: skin.id,
        exterior: exterior === 'none' ? null : exterior,
        statTrak,
        price: Number(price.replace(/\s/g, '')) || null,
        copies,
        durationMin: noTimer ? 10 : minutes,
        noTimer,
        autoDraw: noTimer ? false : autoDraw,
        needTrade,
        needSiteLogin,
        deliverySite: needSiteLogin ? site.trim() : '',
        siteRefUrl: needSiteLogin ? refUrl.trim() : '',
        minAccountAgeDays: Number(age),
        minWatchMinutes: Number(watch),
        maxPerIp: Number(perIp),
        minSteamLevel: needTrade && steamCheck ? Number(steamLvl) : 0,
        luckMode: luck,
        neverWonOnly: neverWon,
        title: title.trim(),
      };
      const created = await skinDropsApi.create(body);
      if (needSiteLogin) {
        localStorage.setItem(REF_SITE_KEY, site.trim());
        localStorage.setItem(REF_URL_KEY, refUrl.trim());
      }
      hudSound.cash();
      void copy(dropUrl(created.slug));
      onCreated(created.id);
    } catch (e) {
      hudSound.deny();
      toast.error(getErrorMessage(e, 'Не удалось запустить'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Panel title="Приз">
        {skin ? (
          <div className="grid gap-4 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
            <div className="flex flex-col gap-2">
              <SkinArt image={skin.image} color={skin.rarityColor} size="lg" />
              <button type="button" onClick={() => setSkin(null)} className="admin-btn h-9 text-[12px]">
                Выбрать другой
              </button>
            </div>
            <div className="flex flex-col gap-3">
              <div>
                <div className="text-[18px] font-extrabold text-mist">{skin.name}</div>
                <div className="mt-0.5 text-[12px] font-semibold" style={{ color: skin.rarityColor }}>
                  {skin.rarityLabel}
                </div>
              </div>
              <Field label="Состояние" info="Износ скина: FN — прямо с завода, MW — немного поношенный, FT — после полевых испытаний, WW — поношенный, BS — закалённый в боях. Прочерк — если у предмета нет износа.">
                <Seg
                  value={exterior}
                  onChange={setExterior}
                  options={[
                    { id: 'FN', label: 'FN' },
                    { id: 'MW', label: 'MW' },
                    { id: 'FT', label: 'FT' },
                    { id: 'WW', label: 'WW' },
                    { id: 'BS', label: 'BS' },
                    { id: 'none', label: '—' },
                  ]}
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Цена, ₽" info="Только для красоты на странице раздачи — зрители видят, сколько стоит приз. Ни на что не влияет." hint="для страницы">
                  <input
                    inputMode="numeric"
                    value={price}
                    onChange={(e) => setPrice(e.target.value.replace(/[^\d\s]/g, ''))}
                    placeholder="10 000"
                    className="hud-input !h-10 px-3 font-num text-sm"
                  />
                </Field>
                <Field label="Сколько штук" info="Сколько одинаковых скинов разыгрывается. Каждую копию получит отдельный победитель.">
                  <div className="flex h-10 items-center rounded-[10px] bg-[var(--hud-bg-3)]">
                    <button type="button" onClick={() => setCopies((c) => Math.max(1, c - 1))} className="h-full w-10 text-lg text-haze hover:text-mist">
                      −
                    </button>
                    <span className="flex-1 text-center font-num text-[15px] font-bold text-mist">×{copies}</span>
                    <button type="button" onClick={() => setCopies((c) => Math.min(20, c + 1))} className="h-full w-10 text-lg text-haze hover:text-mist">
                      +
                    </button>
                  </div>
                </Field>
                <Field label="StatTrak™" info="Версия скина со счётчиком убийств. Просто подпись на странице раздачи.">
                  <Toggle on={statTrak} onChange={setStatTrak} label={statTrak ? 'Да' : 'Нет'} />
                </Field>
              </div>
            </div>
          </div>
        ) : (
          <div className="vl-scroll -mx-1 max-h-[560px] overflow-y-auto px-1">
            <SkinPicker addedIds={new Set()} onAdd={(s) => setSkin(s)} />
          </div>
        )}
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Время">
          <div className="flex flex-col gap-3">
            <Seg
              value={duration}
              onChange={setDuration}
              options={[
                { id: '1', label: '1 мин' },
                { id: '3', label: '3' },
                { id: '5', label: '5' },
                { id: '10', label: '10' },
                { id: '15', label: '15' },
                { id: '30', label: '30' },
                { id: '60', label: '60' },
                { id: 'custom', label: 'Своё' },
                { id: 'manual', label: 'По кнопке' },
              ]}
            />
            {duration === 'custom' && (
              <input
                inputMode="numeric"
                value={customMin}
                onChange={(e) => setCustomMin(e.target.value.replace(/\D/g, ''))}
                placeholder="Минут, до 240"
                className="hud-input !h-10 px-3 font-num text-sm"
              />
            )}
            {noTimer ? (
              <p className="rounded-xl bg-[var(--hud-bg-3)] px-3.5 py-2.5 text-[13px] leading-snug text-haze">
                Без таймера: раздача идёт, пока вы не нажмёте <span className="font-semibold text-mist">«Разыграть»</span>. Если забудете — приём
                закроется сам через сутки.
              </p>
            ) : (
              <Toggle on={autoDraw} onChange={setAutoDraw} label="Разыграть автоматически, когда время выйдет" />
            )}
          </div>
        </Panel>

        <Panel title="Как зайти в раздачу">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-3 rounded-xl bg-[var(--hud-bg-3)] px-3.5 py-2.5">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-[#9146FF] text-white" aria-hidden>
                <svg className="h-3 w-3" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                </svg>
              </span>
              <span className="flex-1 text-[13px] font-semibold text-mist">Вход через Twitch</span>
              <span className="text-[11px] font-semibold text-shade">всегда</span>
            </div>
            <CheckRow
              on={needTrade}
              onChange={setNeedTrade}
              label="Трейд-ссылка Steam"
              hint="Указывают один раз — сохранится в профиле, на экране скрыта. Один Steam не войдёт с двух Twitch."
            />
            <CheckRow
              on={needSiteLogin}
              onChange={setNeedSiteLogin}
              label="Логин на сайте по вашей реферальной ссылке"
              hint="Зритель регистрируется по ссылке и указывает свой логин на этом сайте."
            />
            {needSiteLogin && (
              <div className="grid gap-2 pl-1 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
                <input
                  value={site}
                  onChange={(e) => setSite(e.target.value)}
                  maxLength={40}
                  placeholder="Название сайта"
                  className="hud-input !h-10 px-3 text-sm"
                />
                <input
                  value={refUrl}
                  onChange={(e) => setRefUrl(e.target.value)}
                  maxLength={300}
                  inputMode="url"
                  placeholder="https://сайт/?ref=ваш-код"
                  className={`hud-input !h-10 px-3 text-sm ${refOk ? '' : '!border-rose'}`}
                />
              </div>
            )}
          </div>
        </Panel>
      </div>

      <Panel title="Защита от ботов и ферм">
        <div className="grid gap-4 lg:grid-cols-2">
          <Field label="Возраст Twitch-аккаунта" info="Войти могут только аккаунты Twitch старше этого срока. Главная защита от твинков, созданных под раздачу.">
            <Seg
              value={age}
              onChange={setAge}
              options={[
                { id: '0', label: 'Любой' },
                { id: '7', label: '7 дн' },
                { id: '30', label: '30' },
                { id: '90', label: '90' },
                { id: '180', label: '180' },
              ]}
            />
          </Field>
          <Field label="Время на вашем канале" info="Сколько минут зритель провёл у вас на эфирах (пока вы в эфире и он в чате). Награда для тех, кто реально смотрит." hint="пока вы в эфире">
            <Seg
              value={watch}
              onChange={setWatch}
              options={[
                { id: '0', label: 'Не важно' },
                { id: '10', label: '10 мин' },
                { id: '30', label: '30' },
                { id: '60', label: '60' },
                { id: '120', label: '120' },
              ]}
            />
          </Field>
          <Field label="Аккаунтов с одного подключения" info="Сколько разных аккаунтов может войти с одного интернета (IP). Мешает одному человеку зайти с кучи твинков. Сам IP никому не показывается.">
            <Seg
              value={perIp}
              onChange={setPerIp}
              options={[
                { id: '1', label: '1' },
                { id: '2', label: '2' },
                { id: '3', label: '3' },
                { id: '5', label: '5' },
                { id: '0', label: 'Без лимита' },
              ]}
            />
          </Field>
          <Field
            label="Уровень Steam"
            info="Минимальный уровень профиля Steam — проверяется по трейд-ссылке. Новые пустые Steam-аккаунты (фермы) обычно с уровнем 0."
            hint={!needTrade ? 'нужна трейд-ссылка при входе' : steamCheck === false ? 'нужен STEAM_API_KEY на сервере' : 'по трейд-ссылке'}
          >
            {needTrade && steamCheck ? (
              <Seg
                value={steamLvl}
                onChange={setSteamLvl}
                options={[
                  { id: '0', label: 'Любой' },
                  { id: '5', label: 'от 5' },
                  { id: '10', label: '10' },
                  { id: '20', label: '20' },
                  { id: '50', label: '50' },
                ]}
              />
            ) : (
              <div className="flex h-10 items-center rounded-xl bg-[var(--hud-field)] px-3.5 text-[13px] text-shade">
                {!needTrade ? 'Не проверяется' : steamCheck === null ? '…' : 'Проверка не настроена'}
              </div>
            )}
          </Field>
          <Field label="Шансы недавних победителей" info={<LuckModesInfo current={luck} />}>
            <Seg
              value={luck}
              onChange={setLuck}
              options={(['off', 'soft', 'standard', 'strict'] as const).map((m) => ({ id: m, label: LUCK_MODE_SIMPLE[m].label }))}
            />
          </Field>
          <div className="self-end">
            <CheckRow
              on={neverWon}
              onChange={setNeverWon}
              label="Только кто ещё не выигрывал на канале"
              hint="Кто уже выигрывал у вас розыгрыш или раздачу — не сможет войти."
            />
          </div>
        </div>
        <p className="mt-3 text-[12px] text-shade">
          Всегда: вход только через Twitch, чёрный список канала, один Twitch — одно участие, победитель выбирается через drand с сертификатом.
        </p>
      </Panel>

      <section className="flex flex-wrap items-center gap-3 rounded-[18px] bg-[var(--hud-bg-solid)] p-4">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={80}
          placeholder="Название (необязательно)"
          className="hud-input !h-11 min-w-[14rem] flex-1 px-3 text-sm"
        />
        <button type="button" disabled={!canSubmit || busy} onClick={() => void submit()} className="hud-btn !h-11 gap-2 px-6 text-[14px] disabled:opacity-40">
          {busy && <Spinner className="h-4 w-4" />}
          Запустить и скопировать ссылку
        </button>
      </section>
    </div>
  );
}

/* ═══════════════════ Управление ═══════════════════ */

function DropManage({ id, onChanged }: { id: string; onChanged: () => void }) {
  const [d, setD] = useState<SkinDropDetail | null>(null);
  const [confirm, setConfirm] = useState<null | 'cancel' | 'draw' | { reroll: string; name: string }>(null);
  const [busy, setBusy] = useState(false);
  const [radarOpen, setRadarOpen] = useState(false);
  const [suspects, setSuspects] = useState<number | null>(null);
  const loadRadar = useCallback(() => radarApi.skinDrop(id), [id]);

  const load = useCallback(() => {
    void skinDropsApi
      .detail(id)
      .then(setD)
      .catch((e) => toast.error(getErrorMessage(e, 'Раздача не найдена')));
  }, [id]);

  useEffect(() => {
    setD(null);
    load();
  }, [load]);

  const live = d?.status === 'OPEN' || d?.status === 'DRAWING';
  useEffect(() => {
    if (!live) return;
    const t = setInterval(load, 2000);
    return () => clearInterval(t);
  }, [live, load]);

  // Счётчик подозрительных на кнопке «Радар»: сразу и раз в 20 с, пока идёт приём
  const open = d?.status === 'OPEN';
  useEffect(() => {
    let alive = true;
    const tick = () =>
      void radarApi
        .skinDrop(id)
        .then((r) => alive && setSuspects(r.summary.high + r.summary.medium))
        .catch(() => {});
    tick();
    if (!open) return () => {
      alive = false;
    };
    const t = setInterval(tick, 20_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [id, open]);

  const now = useNow(d?.status === 'OPEN');
  const winners = useMemo(() => (d?.winners ?? []).slice().sort((a, b) => a.copyIndex - b.copyIndex || a.drawnAt.localeCompare(b.drawnAt)), [d]);

  if (!d) return <Loading />;

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      if (ok) toast.success(ok);
      setConfirm(null);
      load();
      onChanged();
    } catch (e) {
      toast.error(getErrorMessage(e, 'Не получилось'));
    } finally {
      setBusy(false);
    }
  };

  const url = dropUrl(d.slug);
  const leftSec = Math.max(0, Math.round((new Date(d.endsAt).getTime() - now) / 1000));

  return (
    <div className="flex flex-col gap-4">
      <section className="grid gap-5 rounded-[1.25rem] bg-[var(--hud-bg-solid)] p-5 md:grid-cols-[16rem_minmax(0,1fr)]">
        <div className="relative overflow-hidden rounded-[1rem]">
          <span className="absolute inset-x-0 top-0 z-10 h-[3px]" style={{ background: d.rarityColor }} />
          <SkinArt image={d.skinImage} color={d.rarityColor} size="lg" />
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="min-w-0 truncate text-xl font-extrabold text-mist">{d.title || d.skinName}</h2>
            <Pill tone={STATUS[d.status].tone} dot={d.status === 'OPEN'}>
              {STATUS[d.status].label}
            </Pill>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[12px]">
            {d.title && <Pill>{d.skinName}</Pill>}
            {d.statTrak && <Pill tone="amber">StatTrak™</Pill>}
            {d.exterior && <Pill>{EXTERIOR_LABEL[d.exterior]}</Pill>}
            {d.price && <Pill tone="mint">{fmtNum(d.price)} ₽</Pill>}
            {d.copies > 1 && <Pill tone="lilac">×{d.copies}</Pill>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="min-w-0 flex-1 truncate rounded-[10px] bg-[var(--hud-bg-3)] px-3 py-2 font-mono text-[12px] text-mist">{url}</span>
            <button type="button" onClick={() => void copy(url)} className="admin-btn h-9 px-3.5 text-[13px]">
              Копировать
            </button>
            <a href={url} target="_blank" rel="noreferrer" className="admin-btn h-9 px-3.5 text-[13px]">
              Открыть
            </a>
          </div>
          {d.status !== 'OPEN' && d.status !== 'CANCELLED' && (
            <div className="flex flex-wrap gap-2">
              <RadarButton onClick={() => setRadarOpen(true)} count={suspects} />
            </div>
          )}
          {d.status === 'OPEN' && (
            <div className="flex flex-wrap gap-2">
              <RadarButton onClick={() => setRadarOpen(true)} count={suspects} />
              <button type="button" onClick={() => setConfirm('draw')} className="hud-btn !h-10 px-4 text-[13px]">
                {d.noTimer ? 'Разыграть' : 'Разыграть сейчас'}
              </button>
              {!d.noTimer && (
                <button type="button" disabled={busy} onClick={() => void run(() => skinDropsApi.extend(d.id, 5), '+5 минут')} className="admin-btn h-10 px-4 text-[13px]">
                  +5 мин
                </button>
              )}
              <button type="button" onClick={() => setConfirm('cancel')} className="admin-btn is-danger h-10 px-4 text-[13px]">
                Отменить
              </button>
            </div>
          )}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Участники" value={fmtNum(d.entriesCount)} tone={d.status === 'OPEN' ? 'text-mint' : undefined} />
        <StatTile
          label={d.status === 'OPEN' ? (d.noTimer ? 'Таймер' : 'До конца') : 'Разыграно'}
          value={d.status === 'OPEN' ? (d.noTimer ? 'По кнопке' : leftText(d.endsAt, now)) : `${d.drawnCount} / ${d.copies}`}
          sub={d.status === 'OPEN' ? (d.noTimer ? 'жмите «Разыграть», когда готовы' : d.autoDraw ? 'потом розыгрыш сам' : 'потом — вручную') : undefined}
          tone={d.status === 'OPEN' && !d.noTimer && leftSec <= 30 ? 'text-amber-300' : undefined}
        />
        <StatTile
          label="Вход"
          value="Twitch"
          sub={[d.needTrade ? '+ трейд-ссылка' : null, d.needSiteLogin ? `+ логин ${d.deliverySite ?? 'на сайте'}` : null].filter(Boolean).join(' · ') || 'без доп. данных'}
        />
        <StatTile
          label="Защита"
          value={d.minAccountAgeDays ? `${d.minAccountAgeDays} дн` : 'без возраста'}
          sub={
            [
              d.minSteamLevel ? `Steam ${d.minSteamLevel}+` : null,
              d.minWatchMinutes ? `${d.minWatchMinutes} мин` : null,
              d.maxPerIp ? `${d.maxPerIp} на IP` : null,
              d.neverWonOnly ? 'только новые победители' : null,
            ]
              .filter(Boolean)
              .join(' · ') || undefined
          }
        />
      </div>

      <Panel
        title="Победители"
        aside={
          <a href={`/fairness/${d.id}`} target="_blank" rel="noreferrer" className="admin-btn h-8 px-3 text-[12px]">
            Сертификат честности
          </a>
        }
        flush
      >
        {winners.length === 0 ? (
          <Empty>{d.status === 'DRAWING' ? 'Разыгрываем…' : d.status === 'OPEN' ? 'Победители появятся после розыгрыша' : 'Победителей нет'}</Empty>
        ) : (
          <ul className="divide-y divide-[var(--hud-line)]">
            {winners.map((w) => (
              <li key={w.id} className={`flex flex-wrap items-center gap-3 px-5 py-3 ${w.status === 'REROLLED' ? 'opacity-45' : ''}`}>
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-[var(--hud-bg-3)] font-num text-[12px] font-bold text-haze">{w.copyIndex}</span>
                <Avatar url={w.avatar} name={w.username} size={32} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <a href={`https://twitch.tv/${w.username}`} target="_blank" rel="noreferrer" className="truncate text-[14px] font-bold text-mist hover:text-peach">
                      {w.username}
                    </a>
                    {w.status === 'REROLLED' && <Pill tone="amber">перевыбран</Pill>}
                  </div>
                  {/* Ссылку целиком не показываем: экран стримера видят зрители */}
                  {(w.deliveryMasked || w.siteLoginMasked) && (
                    <div className="truncate font-num text-[11px] text-shade">
                      {[w.deliveryMasked, w.siteLoginMasked ? `${d.deliverySite ?? 'Сайт'}: ${w.siteLoginMasked}` : null].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>
                {w.status === 'WON' && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {w.deliveryValue && (
                      <a href={w.deliveryValue} target="_blank" rel="noreferrer noopener" className="hud-btn !h-8 px-3 text-[12px]">
                        Отправить обмен
                      </a>
                    )}
                    {w.deliveryValue && (
                      <button
                        type="button"
                        title="Скопировать трейд-ссылку (на экране её нет)"
                        onClick={() => void copy(w.deliveryValue!, 'Трейд-ссылка')}
                        className="admin-btn h-8 px-3 text-[12px]"
                      >
                        Трейд
                      </button>
                    )}
                    {w.siteLogin && (
                      <button
                        type="button"
                        title={`Скопировать логин на ${d.deliverySite ?? 'сайте'}`}
                        onClick={() => void copy(w.siteLogin!, 'Логин')}
                        className="admin-btn h-8 px-3 text-[12px]"
                      >
                        Логин
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void run(() => skinDropsApi.setDelivered(d.id, w.id, !w.delivered))}
                      className={`admin-btn h-8 px-3 text-[12px] ${w.delivered ? '!bg-mint/15 !text-mint' : ''}`}
                    >
                      {w.delivered ? '✓ Отправлено' : 'Отметить отправку'}
                    </button>
                    {d.status === 'FINISHED' && !w.delivered && (
                      <button type="button" onClick={() => setConfirm({ reroll: w.id, name: w.username })} className="admin-btn h-8 px-3 text-[12px]">
                        Перевыбрать
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Последние участники" aside={<span className="text-[12px] text-shade">{fmtNum(d.entriesCount)} всего</span>} flush>
        {d.recent.length === 0 ? (
          <Empty>Пока никто не вошёл — отправьте ссылку в чат</Empty>
        ) : (
          <ul className="grid grid-cols-1 gap-x-6 px-5 pb-3 sm:grid-cols-2 xl:grid-cols-3">
            {d.recent.map((e) => (
              <li key={e.twitchUserId} className="flex items-center gap-2.5 py-1.5 text-[13px]">
                <Avatar url={e.avatar} name={e.username} size={24} />
                <span className="min-w-0 flex-1 truncate font-semibold text-mist">{e.username}</span>
                <span className="shrink-0 text-[11px] text-shade">{fmtAgo(e.joinedAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {confirm === 'cancel' && (
        <ConfirmDialog
          title="Отменить раздачу?"
          body="Приём закроется, победителей не будет. Ссылка покажет, что раздача отменена."
          confirmLabel="Отменить раздачу"
          danger
          busy={busy}
          onClose={() => setConfirm(null)}
          onConfirm={() => void run(() => skinDropsApi.cancel(d.id), 'Раздача отменена')}
        />
      )}
      {radarOpen && (
        <RadarDrawer
          title={d.title || d.skinName}
          load={loadRadar}
          exclude={(uids, block) => radarApi.excludeSkinDrop(d.id, uids, block)}
          closedHint={
            d.status === 'FINISHED'
              ? 'Приём закрыт — только просмотр. Победителя с риском можно перевыбрать в списке победителей.'
              : 'Приём закрыт — только просмотр.'
          }
          onClose={() => setRadarOpen(false)}
          onChanged={() => {
            load();
            onChanged();
          }}
        />
      )}
      {confirm === 'draw' && (
        <ConfirmDialog
          title="Разыграть сейчас?"
          body={`Приём закроется досрочно, ${d.copies > 1 ? `${d.copies} копии будут разыграны по очереди` : 'победитель будет выбран'} среди ${fmtNum(d.entriesCount)} участников.`}
          confirmLabel="Разыграть"
          busy={busy}
          onClose={() => setConfirm(null)}
          onConfirm={() => void run(() => skinDropsApi.drawNow(d.id), 'Розыгрыш начался')}
        />
      )}
      {confirm && typeof confirm === 'object' && (
        <ConfirmDialog
          title={`Перевыбрать вместо ${confirm.name}?`}
          body="Прежний победитель останется в истории как перевыбранный, новый будет выбран честным броском среди остальных."
          confirmLabel="Перевыбрать"
          busy={busy}
          onClose={() => setConfirm(null)}
          onConfirm={() => void run(() => skinDropsApi.reroll(d.id, confirm.reroll), 'Новый победитель выбран')}
        />
      )}
    </div>
  );
}
