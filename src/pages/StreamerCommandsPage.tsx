import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  channelBotApi,
  type ChannelBotStatus,
  type ChatCommand,
  type ChatCommandAccess,
  type ChatCommandsList,
} from '../api/channelBot.api';
import { useAuthStore } from '../store/authStore';
import { getErrorMessage } from '../utils/errors';
import { hudSound } from '../utils/hudSound';

/* ───────────── данные и мелочи ───────────── */

const ACCESS: ChatCommandAccess[] = ['everyone', 'sub', 'vip', 'mod'];
const COOLDOWNS = [5, 10, 30, 60, 300];
const USER_COOLDOWNS = [0, 30, 60, 300, 600];

const VARS = [
  { token: '{user}', key: 'var_user' },
  { token: '{touser}', key: 'var_touser' },
  { token: '{count}', key: 'var_count' },
  { token: '{random 1-100}', key: 'var_random' },
] as const;

const ICONS: Record<string, string> = {
  chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.3A8 8 0 1 1 21 12z',
  plane: 'M21 3 3 10.5l7 2.5m11-10-7.5 18-3.5-8m11-10L10 13',
  camera: 'M4 7h3l2-3h6l2 3h3v13H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  spark: 'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  shield: 'M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z',
  plus: 'M12 5v14M5 12h14',
  clock: 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  users: 'M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1m7-9a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm13 9v-1a4 4 0 0 0-3-3.9M16 3.1a3.5 3.5 0 0 1 0 6.8',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  gem: 'M6 3h12l3 6-9 12L3 9zM3 9h18M9 3l3 18m3-18-3 18',
  sword: 'M14.5 4H20v5.5L9 20.5 3.5 15zM5 17l2 2m-4 1 2-2',
  pencil: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  trash: 'M5 7h14M10 7V4h4v3m-7 0 1 13h8l1-13',
  warn: 'M12 8v5m0 3.5v.5M10.3 3.9 2.6 17.4A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.6L13.7 3.9a2 2 0 0 0-3.4 0z',
  close: 'M6 6l12 12M18 6 6 18',
};

const PRESET_ICON: Record<string, string> = {
  дс: 'chat',
  тгк: 'plane',
  инст: 'camera',
  кф: 'spark',
  обнять: 'heart',
  правила: 'shield',
};
const ACCESS_ICON: Record<ChatCommandAccess, string> = { everyone: 'users', sub: 'star', vip: 'gem', mod: 'sword' };

function Icon({ name, className = 'h-4 w-4' }: { name: string; className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d={ICONS[name] ?? ICONS.chat} />
    </svg>
  );
}

function fmtSec(sec: number, offLabel: string): string {
  if (sec <= 0) return offLabel;
  if (sec < 60) return `${sec}с`;
  return sec % 60 === 0 ? `${sec / 60}м` : `${Math.floor(sec / 60)}м${sec % 60}с`;
}

function cleanName(raw: string): string {
  return raw.replace(/^!+/, '').replace(/\s+/g, '').toLowerCase().slice(0, 25);
}

/** Подстановки для предпросмотра. Та же логика, что renderResponse в api-twitch/src/chat-commands/chat-commands.rules.ts */
function previewText(tpl: string, v: { user: string; touser: string; channel: string }): string {
  return tpl
    .replace(/\{\s*user\s*\}/gi, v.user)
    .replace(/\{\s*touser\s*\}/gi, v.touser)
    .replace(/\{\s*count\s*\}/gi, '42')
    .replace(/\{\s*channel\s*\}/gi, v.channel)
    .replace(/\{\s*random\s+(-?\d{1,9})\s*-\s*(-?\d{1,9})\s*\}/gi, (_m, a: string, b: string) => {
      const lo = Math.min(Number(a), Number(b));
      const hi = Math.max(Number(a), Number(b));
      return String(Math.round(lo + (hi - lo) * 0.73));
    })
    .replace(/^[\s/.]+/, '');
}

/** Текст ответа с подсвеченными подстановками {user}, {random 1-100}… */
function TokenText({ text }: { text: string }) {
  const parts = text.split(/(\{[^{}]{1,24}\})/g);
  return (
    <>
      {parts.map((p, i) =>
        /^\{[^{}]+\}$/.test(p) ? (
          <span key={i} className="rounded bg-kick/15 px-1 font-mono text-[0.92em] text-peach">
            {p.slice(1, -1)}
          </span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

/* ───────────── маленькие контролы ───────────── */

function Switch({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onChange}
      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? 'bg-kick' : 'bg-[var(--hud-bg-3)]'}`}
    >
      <span
        className={`absolute left-0 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-[18px]' : 'translate-x-0.5'}`}
      />
    </button>
  );
}

function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  render,
}: {
  value: T;
  options: T[];
  onChange: (v: T) => void;
  render: (v: T) => ReactNode;
}) {
  return (
    <div className="flex gap-1 rounded-xl bg-[var(--hud-bg-2)] p-1">
      {options.map((o) => (
        <button
          key={String(o)}
          type="button"
          onClick={() => onChange(o)}
          className={`flex h-8 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-1.5 text-[13px] font-semibold transition-colors ${
            o === value ? 'bg-kick text-[var(--stv-on-accent)]' : 'text-haze hover:bg-[var(--hud-bg-3)] hover:text-mist'
          }`}
        >
          {render(o)}
        </button>
      ))}
    </div>
  );
}

/** Кусочек чата Twitch: зритель пишет команду, бот отвечает */
function ChatPreview({ bot, viewer, trigger, reply }: { bot: string; viewer: string; trigger: string; reply: string }) {
  return (
    <div className="flex flex-col gap-2.5 rounded-xl bg-[#0e0e10] p-4 font-sans text-[14px] leading-snug">
      <p>
        <span className="font-bold text-[#b57bff]">{viewer}</span>
        <span className="text-[#efeff1]">: {trigger}</span>
      </p>
      <p className={reply ? '' : 'opacity-40'}>
        <span className="mr-1 inline-grid h-[18px] w-[18px] translate-y-[3px] place-items-center rounded-[4px] bg-kick text-[var(--stv-on-accent)]">
          <svg className="h-3 w-3" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M12 2v3M6 8h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zm3 4.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm6 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z" />
          </svg>
        </span>
        <span className="font-bold text-peach">{bot}</span>
        <span className="break-words text-[#efeff1]">: {reply || '…'}</span>
      </p>
    </div>
  );
}

/* ───────────── окно редактора ───────────── */

type Draft = {
  id: string | null;
  name: string;
  response: string;
  access: ChatCommandAccess;
  cooldownSec: number;
  userCooldownSec: number;
};

const EMPTY: Draft = { id: null, name: '', response: '', access: 'everyone', cooldownSec: 10, userCooldownSec: 0 };

function Editor({
  initial,
  max,
  bot,
  channel,
  onClose,
  onSaved,
}: {
  initial: Draft;
  max: number;
  bot: string;
  channel: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const [d, setD] = useState<Draft>(initial);
  const [busy, setBusy] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    (initial.name ? textRef : nameRef).current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [initial.name, onClose]);

  const insert = (token: string) => {
    const el = textRef.current;
    const start = el?.selectionStart ?? d.response.length;
    const end = el?.selectionEnd ?? d.response.length;
    const next = (d.response.slice(0, start) + token + d.response.slice(end)).slice(0, max);
    setD((x) => ({ ...x, response: next }));
    requestAnimationFrame(() => {
      el?.focus();
      const pos = Math.min(start + token.length, next.length);
      el?.setSelectionRange(pos, pos);
    });
  };

  const name = cleanName(d.name);
  const ready = name.length > 0 && d.response.trim().length > 0 && !busy;
  const usesTouser = /\{\s*touser\s*\}/i.test(d.response);
  const viewer = t('botCommands.viewer');
  const friend = t('botCommands.friend');

  const save = async () => {
    if (!ready) return;
    setBusy(true);
    try {
      const body = {
        name,
        response: d.response.trim(),
        access: d.access,
        cooldownSec: d.cooldownSec,
        userCooldownSec: d.userCooldownSec,
      };
      if (d.id) {
        await channelBotApi.updateCommand(d.id, body);
        toast.success(t('botCommands.saved'));
      } else {
        await channelBotApi.createCommand(body);
        toast.success(t('botCommands.added', { name }));
      }
      hudSound.click();
      onSaved();
    } catch (err) {
      toast.error(getErrorMessage(err, t('botCommands.loadError')));
    } finally {
      setBusy(false);
    }
  };

  const withCurrent = (list: number[], v: number) => (list.includes(v) ? list : [...list, v].sort((a, b) => a - b));

  return createPortal(
    <div className="vl fixed inset-0 z-[140] flex items-center justify-center bg-black/65 p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="vl-rise flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-[var(--hud-bg-solid)] shadow-[0_40px_90px_-25px_rgba(0,0,0,0.9)]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-6 pb-2 pt-5">
          <h2 className="text-lg font-bold tracking-tight text-mist">
            {d.id ? `!${initial.name}` : t('botCommands.new')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('botCommands.cancel')}
            className="grid h-8 w-8 place-items-center rounded-xl bg-[var(--hud-bg-3)] text-haze hover:text-mist"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="vl-scroll grid min-h-0 flex-1 grid-cols-1 gap-5 overflow-y-auto px-6 py-4 md:grid-cols-[1fr_280px]">
          <div className="flex min-w-0 flex-col gap-4">
            {/* Имя */}
            <label className="flex items-center gap-1 rounded-xl bg-[var(--hud-bg-2)] px-4 focus-within:ring-2 focus-within:ring-[var(--color-kick)]">
              <span className="font-mono text-2xl font-bold text-peach">!</span>
              <input
                ref={nameRef}
                value={d.name}
                onChange={(e) => setD((x) => ({ ...x, name: cleanName(e.target.value) }))}
                placeholder="команда"
                maxLength={25}
                aria-label={t('botCommands.name')}
                className="h-14 min-w-0 flex-1 bg-transparent font-mono text-2xl font-bold text-mist outline-none placeholder:text-shade/60"
              />
            </label>

            {/* Ответ */}
            <div className="flex flex-col gap-2">
              <div className="relative">
                <textarea
                  ref={textRef}
                  value={d.response}
                  onChange={(e) => setD((x) => ({ ...x, response: e.target.value.slice(0, max) }))}
                  placeholder={t('botCommands.responsePh')}
                  rows={3}
                  aria-label={t('botCommands.response')}
                  className="w-full resize-none rounded-xl bg-[var(--hud-bg-2)] px-4 py-3 pb-7 text-[15px] leading-snug text-mist outline-none placeholder:text-shade/60 focus:ring-2 focus:ring-[var(--color-kick)]"
                />
                <span className={`absolute bottom-2 right-3 font-num text-[11px] ${d.response.length > max - 20 ? 'text-peach' : 'text-shade'}`}>
                  {d.response.length}/{max}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {VARS.map((v) => (
                  <button
                    key={v.token}
                    type="button"
                    onClick={() => insert(v.token)}
                    title={v.token}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--hud-bg-3)] px-2.5 py-1.5 text-[12px] font-semibold text-haze transition-colors hover:text-mist"
                  >
                    <Icon name="plus" className="h-3 w-3" />
                    {t(`botCommands.${v.key}`)}
                  </button>
                ))}
              </div>
            </div>

            {/* Кто может */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-shade">{t('botCommands.access')}</span>
              <Segmented
                value={d.access}
                options={ACCESS}
                onChange={(access) => setD((x) => ({ ...x, access }))}
                render={(a) => (
                  <>
                    <Icon name={ACCESS_ICON[a]} className="h-3.5 w-3.5" />
                    {t(`botCommands.access_${a}`)}
                  </>
                )}
              />
            </div>

            {/* Паузы */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-shade">{t('botCommands.cooldown')}</span>
                <Segmented
                  value={d.cooldownSec}
                  options={withCurrent(COOLDOWNS, d.cooldownSec)}
                  onChange={(cooldownSec) => setD((x) => ({ ...x, cooldownSec }))}
                  render={(v) => fmtSec(v, t('botCommands.off'))}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-shade">{t('botCommands.userCooldown')}</span>
                <Segmented
                  value={d.userCooldownSec}
                  options={withCurrent(USER_COOLDOWNS, d.userCooldownSec)}
                  onChange={(userCooldownSec) => setD((x) => ({ ...x, userCooldownSec }))}
                  render={(v) => fmtSec(v, t('botCommands.off'))}
                />
              </div>
            </div>
          </div>

          {/* Предпросмотр */}
          <div className="flex flex-col gap-2">
            <span className="text-[12px] font-semibold text-shade">{t('botCommands.preview')}</span>
            <ChatPreview
              bot={bot}
              viewer={viewer}
              trigger={`!${name || 'команда'}${usesTouser ? ` @${friend}` : ''}`}
              reply={previewText(d.response, { user: viewer, touser: friend, channel })}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--hud-line)] px-6 py-4">
          <button type="button" onClick={onClose} className="h-10 rounded-xl bg-[var(--hud-bg-3)] px-4 text-[13px] font-semibold text-haze hover:text-mist">
            {t('botCommands.cancel')}
          </button>
          <button
            type="button"
            disabled={!ready}
            onClick={() => void save()}
            className="h-10 rounded-xl bg-kick px-6 text-[14px] font-bold text-[var(--stv-on-accent)] transition-opacity hover:opacity-90 disabled:opacity-35"
          >
            {d.id ? t('botCommands.save') : t('botCommands.create')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ───────────── карточка команды ───────────── */

function CommandCard({
  cmd,
  onEdit,
  onToggle,
  onDelete,
}: {
  cmd: ChatCommand;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      className={`group relative flex flex-col gap-3 rounded-2xl bg-[var(--hud-bg-solid)] p-4 ring-1 ring-[var(--hud-line)] transition-all hover:ring-[var(--hud-line-strong)] ${
        cmd.enabled ? '' : 'opacity-55'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <button type="button" onClick={onEdit} className="min-w-0 text-left">
          <span className="block truncate font-mono text-xl font-bold text-mist">
            <span className="text-peach">!</span>
            {cmd.name}
          </span>
        </button>
        <Switch on={cmd.enabled} onChange={onToggle} label={cmd.name} />
      </div>

      <button type="button" onClick={onEdit} className="line-clamp-2 min-h-[2.6em] text-left text-[13px] leading-[1.3] text-haze">
        <TokenText text={cmd.response} />
      </button>

      <div className="flex items-center gap-2 text-[12px] text-shade">
        <span className="inline-flex items-center gap-1" title={t('botCommands.access')}>
          <Icon name={ACCESS_ICON[cmd.access]} className="h-3.5 w-3.5" />
          {t(`botCommands.access_${cmd.access}`)}
        </span>
        <span className="inline-flex items-center gap-1" title={t('botCommands.cooldown')}>
          <Icon name="clock" className="h-3.5 w-3.5" />
          {fmtSec(cmd.cooldownSec, t('botCommands.off'))}
        </span>
        <span className="font-num">{t('botCommands.uses', { n: cmd.uses })}</span>
        <span className="ml-auto flex gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
          <button type="button" onClick={onEdit} aria-label={t('botCommands.edit')} className="grid h-7 w-7 place-items-center rounded-lg hover:bg-[var(--hud-bg-3)] hover:text-mist">
            <Icon name="pencil" className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={onDelete} aria-label={t('botCommands.delete')} className="grid h-7 w-7 place-items-center rounded-lg hover:bg-[var(--hud-bg-3)] hover:text-rose">
            <Icon name="trash" className="h-3.5 w-3.5" />
          </button>
        </span>
      </div>
    </div>
  );
}

/* ───────────── страница ───────────── */

export default function StreamerCommandsPage() {
  const { t } = useTranslation();
  const login = useAuthStore((s) => s.user?.twitchUsername ?? '');
  const [data, setData] = useState<ChatCommandsList | null>(null);
  const [status, setStatus] = useState<ChannelBotStatus | null>(null);
  const [editing, setEditing] = useState<Draft | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await channelBotApi.commands());
    } catch {
      toast.error(t('botCommands.loadError'));
    }
  }, [t]);

  useEffect(() => {
    void load();
    void channelBotApi.status().then(setStatus).catch(() => undefined);
  }, [load]);

  const commands = data?.commands ?? [];
  const taken = useMemo(() => new Set(commands.map((c) => c.name)), [commands]);
  const presets = (data?.presets ?? []).filter((p) => !taken.has(p.name));
  const bot = status?.botLogin ?? '1mpresion';

  const toggle = async (cmd: ChatCommand) => {
    setData((d) => (d ? { ...d, commands: d.commands.map((c) => (c.id === cmd.id ? { ...c, enabled: !c.enabled } : c)) } : d));
    try {
      await channelBotApi.updateCommand(cmd.id, { enabled: !cmd.enabled });
      hudSound.click();
    } catch (err) {
      toast.error(getErrorMessage(err, t('botCommands.loadError')));
      void load();
    }
  };

  const remove = async (cmd: ChatCommand) => {
    if (!window.confirm(t('botCommands.deleteConfirm', { name: cmd.name }))) return;
    try {
      await channelBotApi.deleteCommand(cmd.id);
      toast.success(t('botCommands.deleted'));
      void load();
    } catch (err) {
      toast.error(getErrorMessage(err, t('botCommands.loadError')));
    }
  };

  const turnOnCommands = async () => {
    try {
      setStatus(await channelBotApi.update({ commands: true }));
      hudSound.click();
    } catch (err) {
      toast.error(getErrorMessage(err, t('botCommands.loadError')));
    }
  };

  // Одна строка о том, что мешает боту отвечать — самое важное сверху
  const warning: { text: string; tip?: string; action?: ReactNode } | null = !status
    ? null
    : status.canSend === false
      ? { text: t('botCommands.warnCantSend'), tip: t('botCommands.warnCantSendTip') }
      : !status.enabled
        ? { text: t('botCommands.warnBotOff'), action: <Link to="/streamer/bot" className="font-bold text-peach hover:underline">{t('botCommands.setup')}</Link> }
        : status.moderator === false
          ? { text: t('botCommands.warnNoMod'), action: <Link to="/streamer/bot" className="font-bold text-peach hover:underline">{t('botCommands.setup')}</Link> }
          : !status.commands
            ? {
                text: t('botCommands.warnCommandsOff'),
                action: (
                  <button type="button" onClick={() => void turnOnCommands()} className="font-bold text-peach hover:underline">
                    {t('botCommands.turnOn')}
                  </button>
                ),
              }
            : null;

  return (
    <div className="vl-scroll h-full overflow-y-auto px-4 py-5">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
        {/* Шапка */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-2.5">
              <h2 className="text-[26px] font-extrabold tracking-tight text-mist">{t('botCommands.title')}</h2>
              {data && (
                <span className="font-num text-[13px] font-semibold text-shade">
                  {t('botCommands.count', { n: commands.length, max: data.limits.maxCommands })}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[14px] text-haze">{t('botCommands.sub')}</p>
          </div>
          <button
            type="button"
            onClick={() => setEditing({ ...EMPTY })}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-kick px-5 text-[14px] font-bold text-[var(--stv-on-accent)] transition-opacity hover:opacity-90"
          >
            <Icon name="plus" />
            {t('botCommands.new')}
          </button>
        </div>

        {warning && (
          <div className="flex items-center gap-3 rounded-xl bg-rose/10 px-4 py-3 text-[13px] ring-1 ring-rose/25" title={warning.tip}>
            <Icon name="warn" className="h-4 w-4 shrink-0 text-rose" />
            <span className="flex-1 font-semibold text-mist">
              {warning.text}
              {warning.tip && <span className="ml-2 font-normal text-shade">{warning.tip}</span>}
            </span>
            {warning.action}
          </div>
        )}

        {/* Свои команды */}
        {commands.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {commands.map((cmd) => (
              <CommandCard
                key={cmd.id}
                cmd={cmd}
                onEdit={() =>
                  setEditing({
                    id: cmd.id,
                    name: cmd.name,
                    response: cmd.response,
                    access: cmd.access,
                    cooldownSec: cmd.cooldownSec,
                    userCooldownSec: cmd.userCooldownSec,
                  })
                }
                onToggle={() => void toggle(cmd)}
                onDelete={() => void remove(cmd)}
              />
            ))}
          </div>
        )}

        {/* Готовые */}
        {data && presets.length > 0 && (
          <section className="flex flex-col gap-3">
            <div className="flex items-baseline gap-2">
              <h3 className="text-[15px] font-bold text-mist">{t('botCommands.emptyTitle')}</h3>
              {commands.length === 0 && <span className="text-[13px] text-shade">{t('botCommands.emptySub')}</span>}
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {presets.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => setEditing({ ...EMPTY, name: p.name, response: p.response, access: p.access })}
                  className="group flex flex-col items-start gap-2.5 rounded-2xl border border-dashed border-[var(--hud-line-strong)] p-3.5 text-left transition-colors hover:border-[var(--color-kick)] hover:bg-[var(--hud-bg-2)]"
                >
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--hud-bg-3)] text-haze transition-colors group-hover:bg-kick group-hover:text-[var(--stv-on-accent)]">
                    <Icon name={PRESET_ICON[p.name] ?? 'chat'} />
                  </span>
                  <span className="font-mono text-[15px] font-bold text-mist">!{p.name}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Встроенные и чат */}
        <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-2xl bg-[var(--hud-bg-solid)] p-4 ring-1 ring-[var(--hud-line)]">
            <h3 className="mb-3 text-[13px] font-bold text-shade">{t('botCommands.builtinTitle')}</h3>
            <ul className="flex flex-col gap-2 text-[13px]">
              {(
                [
                  ['!watchtime', 'builtin_watchtime'],
                  ['!рег', 'builtin_reg'],
                  ['!команды', 'builtin_list'],
                ] as const
              ).map(([cmd, key]) => (
                <li key={cmd} className="flex items-baseline gap-3">
                  <code className="w-24 shrink-0 font-mono font-bold text-mist">{cmd}</code>
                  <span className="text-haze">{t(`botCommands.${key}`)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl bg-[var(--hud-bg-solid)] p-4 ring-1 ring-[var(--hud-line)]">
            <h3 className="mb-3 text-[13px] font-bold text-shade">{t('botCommands.chatTip')}</h3>
            <ul className="flex flex-col gap-2 font-mono text-[13px]">
              <li>
                <span className="font-bold text-mist">!addcom</span> <span className="text-haze">!имя текст</span>
              </li>
              <li>
                <span className="font-bold text-mist">!editcom</span> <span className="text-haze">!имя текст</span>
              </li>
              <li>
                <span className="font-bold text-mist">!delcom</span> <span className="text-haze">!имя</span>
              </li>
            </ul>
          </div>
        </section>
      </div>

      {editing && (
        <Editor
          initial={editing}
          max={data?.limits.responseMax ?? 400}
          bot={bot}
          channel={login}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      )}
    </div>
  );
}
