import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import {
  assistantApi,
  type AssistantLookupCandidate,
  type AssistantPermissions,
  type StreamerAssistant,
} from '../../api/assistant.api';
import { authApi } from '../../api/auth.api';
import { useAuthStore } from '../../store/authStore';
import { getTwitchAvatarUrl } from '../../utils/avatar';
import { initialOf } from '../../utils/deterministicAvatar';
import { getErrorMessage } from '../../utils/errors';
import { hudSound } from '../../utils/hudSound';

interface AssistantManagerModalProps {
  open: boolean;
  onClose: () => void;
  assistant: StreamerAssistant | null;
  onAssistantChanged: (next: StreamerAssistant | null) => void;
}

const PERMISSION_ITEMS: Array<{
  key: keyof AssistantPermissions;
  title: string;
}> = [
  { key: 'manageGiveaways', title: 'Розыгрыши и рероллы' },
  { key: 'manageDeposits', title: 'Депозиты и сайты' },
  { key: 'manageBot', title: 'Чат-бот' },
  { key: 'manageBlocklist', title: 'Блок-лист' },
];

export function AssistantManagerModal({
  open,
  onClose,
  assistant,
  onAssistantChanged,
}: AssistantManagerModalProps) {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const isAssistantSession = user?.accessRole === 'ASSISTANT';
  const workspaces = user?.workspaces ?? [];

  const [nickInput, setNickInput] = useState('');
  const [candidate, setCandidate] = useState<AssistantLookupCandidate | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmUnbind, setConfirmUnbind] = useState(false);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [draftPerms, setDraftPerms] = useState<AssistantPermissions>({
    manageGiveaways: true,
    manageDeposits: true,
    manageBot: true,
    manageBlocklist: true,
  });

  useEffect(() => {
    if (!open) return;
    setConfirmUnbind(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleLookup = async () => {
    const clean = nickInput.trim();
    if (!clean) return;
    setBusy(true);
    try {
      const found = await assistantApi.lookup(clean);
      setCandidate(found);
      hudSound.click();
    } catch (error) {
      setCandidate(null);
      hudSound.deny();
      toast.error(getErrorMessage(error, 'Не найден'));
    } finally {
      setBusy(false);
    }
  };

  const handleBind = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = candidate?.twitchUsername || nickInput.trim();
    if (!target) return;
    setBusy(true);
    try {
      const res = await assistantApi.bind(target, draftPerms);
      onAssistantChanged(res.assistant);
      setCandidate(null);
      setNickInput('');
      hudSound.click();
      toast.success(`@${res.assistant.displayName} закреплён (ID ${res.assistant.twitchUserId})`);
    } catch (error) {
      hudSound.deny();
      toast.error(getErrorMessage(error, 'Ошибка привязки'));
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePerm = async (key: keyof AssistantPermissions, nextVal: boolean) => {
    if (!assistant || isAssistantSession) return;
    setBusy(true);
    try {
      const res = await assistantApi.updatePermissions({ [key]: nextVal });
      onAssistantChanged(res.assistant);
      hudSound.click();
    } catch (error) {
      hudSound.deny();
      toast.error(getErrorMessage(error, 'Ошибка сохранения'));
    } finally {
      setBusy(false);
    }
  };

  const handleUnbind = async () => {
    if (!confirmUnbind) {
      setConfirmUnbind(true);
      hudSound.click();
      return;
    }
    setBusy(true);
    try {
      await assistantApi.unbind();
      onAssistantChanged(null);
      setConfirmUnbind(false);
      hudSound.deny();
      toast.success('Ассистент отвязан');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Ошибка отвязки'));
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchWorkspace = async (streamerId: string) => {
    if (streamerId === user?.id) return;
    setSwitchingId(streamerId);
    try {
      const res = await authApi.switchWorkspace(streamerId);
      setUser(res.streamer);
      hudSound.click();
      onClose();
      window.location.reload();
    } catch (error) {
      hudSound.deny();
      toast.error(getErrorMessage(error, 'Ошибка переключения'));
    } finally {
      setSwitchingId(null);
    }
  };

  return createPortal(
    <div className="hud-backdrop z-[140]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Ассистент"
        className="hud-panel hud-modal flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="hud-head shrink-0">
          <h2 className="hud-title text-[17px]">Ассистент</h2>
          <span className={`hud-label px-2 py-0.5 ${assistant ? 'text-mint' : 'text-shade'}`}>
            {assistant ? '1 / 1' : '0 / 1'}
          </span>
          <button type="button" onClick={onClose} className="hud-close ml-auto">
            Закрыть ✕
          </button>
        </div>

        <div className="vl-scroll min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {workspaces.length > 1 && (
            <div className="grid grid-cols-2 gap-2">
              {workspaces.map((ws) => {
                const active = ws.streamerId === user?.id && ws.accessRole === user?.accessRole;
                return (
                  <button
                    key={`${ws.accessRole}-${ws.streamerId}`}
                    type="button"
                    disabled={active || switchingId !== null}
                    onClick={() => void handleSwitchWorkspace(ws.streamerId)}
                    className={`rounded-xl flex items-center justify-between gap-2 border px-3 py-2 text-left text-xs transition-colors ${
                      active
                        ? 'border-peach/60 bg-peach/15 font-semibold text-mist'
                        : 'border-[var(--hud-line)] bg-[var(--hud-bg-2)] text-haze hover:text-mist'
                    }`}
                  >
                    <span className="truncate">@{ws.twitchChannelName || ws.twitchUsername}</span>
                    <span className="shrink-0 font-num text-[10px] uppercase text-peach">
                      {ws.accessRole === 'OWNER' ? 'Свой' : 'Асс.'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {isAssistantSession ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between border border-emerald-500/30 bg-emerald-500/[0.08] px-3.5 py-2.5 text-xs rounded-xl">
                <span className="font-semibold text-mist">
                  Канал @{user?.displayName || user?.twitchChannelName}
                </span>
                <span className="font-num text-mint">ID {user?.actor?.twitchUserId}</span>
              </div>

              <div className="divide-y divide-[var(--hud-line)] border border-[var(--hud-line)] bg-[var(--hud-bg-2)] rounded-xl">
                {PERMISSION_ITEMS.map((item) => {
                  const allowed = user?.permissions?.[item.key] ?? false;
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <span className="text-mist">{item.title}</span>
                      <span
                        className={`font-num text-[11px] font-semibold ${
                          allowed ? 'text-mint' : 'text-shade'
                        }`}
                      >
                        {allowed ? 'Вкл' : 'Чтение'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : assistant ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 border border-[var(--hud-line)] bg-[var(--hud-bg-2)] p-3.5 rounded-xl">
                <div className="flex min-w-0 items-center gap-3">
                  {assistant.twitchAvatar ? (
                    <img
                      src={getTwitchAvatarUrl(assistant.twitchAvatar, 70) || assistant.twitchAvatar}
                      alt={assistant.displayName}
                      className="hud-cut-sm h-10 w-10 shrink-0 object-cover"
                    />
                  ) : (
                    <div className="hud-cut-sm grid h-10 w-10 shrink-0 place-items-center bg-[var(--hud-bg-3)] font-num text-xs font-bold text-peach">
                      {initialOf(assistant.displayName)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-mist">
                      @{assistant.displayName}
                    </div>
                    <div className="font-num text-[11px] text-peach">
                      ID: {assistant.twitchUserId}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleUnbind()}
                  className={`hud-btn h-8 shrink-0 px-3 text-xs ${
                    confirmUnbind ? 'hud-btn-solid-danger' : 'hud-btn-ghost text-rose'
                  }`}
                >
                  {confirmUnbind ? 'Точно?' : 'Отвязать'}
                </button>
              </div>

              <div className="divide-y divide-[var(--hud-line)] border border-[var(--hud-line)] bg-[var(--hud-bg-2)] rounded-xl">
                {PERMISSION_ITEMS.map((item) => {
                  const enabled = assistant.permissions[item.key];
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <span className="text-xs font-medium text-mist">{item.title}</span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleTogglePerm(item.key, !enabled)}
                        className={`hud-btn h-7 shrink-0 px-3 text-xs ${
                          enabled ? '' : 'hud-btn-ghost opacity-75'
                        }`}
                      >
                        {enabled ? 'Вкл' : 'Выкл'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <form onSubmit={handleBind} className="space-y-4">
              <div className="flex gap-2">
                <input
                  value={nickInput}
                  onChange={(e) => {
                    setNickInput(e.target.value);
                    setCandidate(null);
                  }}
                  placeholder="Ник Twitch"
                  className="hud-input h-10 flex-1 px-3.5 text-sm"
                />
                <button
                  type="button"
                  disabled={busy || !nickInput.trim()}
                  onClick={() => void handleLookup()}
                  className="hud-btn hud-btn-ghost h-10 shrink-0 px-4 text-xs"
                >
                  Найти
                </button>
              </div>

              {candidate && (
                <div className="flex items-center gap-3 border border-peach/50 bg-peach/[0.08] p-3 rounded-xl">
                  {candidate.twitchAvatar ? (
                    <img
                      src={getTwitchAvatarUrl(candidate.twitchAvatar, 70) || candidate.twitchAvatar}
                      alt={candidate.displayName}
                      className="hud-cut-sm h-9 w-9 shrink-0 object-cover"
                    />
                  ) : (
                    <div className="hud-cut-sm grid h-9 w-9 shrink-0 place-items-center bg-[var(--hud-bg-3)] font-num text-xs font-bold text-peach">
                      {initialOf(candidate.displayName)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-mist">
                      @{candidate.displayName}
                    </div>
                    <div className="font-num text-[11px] text-peach">
                      ID: {candidate.twitchUserId}
                    </div>
                  </div>
                </div>
              )}

              <div className="divide-y divide-[var(--hud-line)] border border-[var(--hud-line)] bg-[var(--hud-bg-2)] rounded-xl">
                {PERMISSION_ITEMS.map((item) => {
                  const checked = draftPerms[item.key];
                  return (
                    <label
                      key={item.key}
                      className="flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-[var(--hud-bg-3)]"
                    >
                      <span className="text-xs font-medium text-mist">{item.title}</span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setDraftPerms((prev) => ({ ...prev, [item.key]: e.target.checked }))
                        }
                        className="h-4 w-4 accent-[var(--stv-accent,#f59e0b)]"
                      />
                    </label>
                  );
                })}
              </div>

              <button
                type="submit"
                disabled={busy || !nickInput.trim()}
                className="hud-btn h-10 w-full text-xs"
              >
                {busy ? 'Привязка...' : 'Закрепить'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
