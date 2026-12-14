import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { adminPanelApi, type AdminInvite } from '../../api/adminPanel.api';
import { getErrorMessage } from '../../utils/errors';
import { ConfirmDialog, Empty, Loading, Pill, Seg, Spinner, fmtAgo, fmtDate, useAdminNav, type Tone } from './adminUi';

const STATE: Record<AdminInvite['state'], { label: string; tone: Tone }> = {
  active: { label: 'Активно', tone: 'mint' },
  used: { label: 'Использовано', tone: 'accent' },
  revoked: { label: 'Отозвано', tone: 'muted' },
  expired: { label: 'Истекло', tone: 'rose' },
};

const inviteUrl = (token: string) => `${window.location.origin}/streamer/login?invite=${encodeURIComponent(token)}`;

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success('Ссылка скопирована');
  } catch {
    toast.error('Не удалось скопировать');
  }
}

export function AdminInvites() {
  const { go } = useAdminNav();
  const [items, setItems] = useState<AdminInvite[] | null>(null);
  const [ttl, setTtl] = useState<'1' | '3' | '7' | '30'>('7');
  const [note, setNote] = useState('');
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | AdminInvite['state']>('active');
  const [revoke, setRevoke] = useState<AdminInvite | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    void adminPanelApi
      .invites()
      .then(setItems)
      .catch((e) => toast.error(getErrorMessage(e, 'Не удалось загрузить приглашения')));
  }, []);
  useEffect(load, [load]);

  const create = async () => {
    setCreating(true);
    try {
      const r = await adminPanelApi.createInvite(Number(ttl), note);
      const url = inviteUrl(r.token);
      setCreated(url);
      setNote('');
      void copy(url);
      load();
    } catch (e) {
      toast.error(getErrorMessage(e, 'Не удалось создать'));
    } finally {
      setCreating(false);
    }
  };

  const counts = (items ?? []).reduce<Record<string, number>>((acc, i) => ({ ...acc, [i.state]: (acc[i.state] ?? 0) + 1 }), {});
  const visible = (items ?? []).filter((i) => filter === 'all' || i.state === filter);

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-[18px] bg-[var(--hud-bg-solid)] p-5">
        <h3 className="text-[15px] font-bold text-mist">Новое приглашение</h3>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="min-w-[14rem] flex-1">
            <span className="text-[12px] font-semibold text-shade">Кому</span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={80}
              placeholder="Например: ник стримера"
              className="hud-input mt-1.5 !h-10 w-full px-3 text-sm"
            />
          </label>
          <div>
            <span className="text-[12px] font-semibold text-shade">Срок</span>
            <div className="mt-1.5">
              <Seg
                value={ttl}
                onChange={setTtl}
                options={[
                  { id: '1', label: '1 день' },
                  { id: '3', label: '3 дня' },
                  { id: '7', label: 'Неделя' },
                  { id: '30', label: 'Месяц' },
                ]}
              />
            </div>
          </div>
          <button type="button" disabled={creating} onClick={() => void create()} className="hud-btn !h-10 gap-2 px-5 text-[13px]">
            {creating && <Spinner className="h-3.5 w-3.5" />}
            Создать и скопировать
          </button>
        </div>
        {created && (
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-mint/10 px-3.5 py-2.5">
            <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-mint">{created}</span>
            <button type="button" onClick={() => void copy(created)} className="admin-btn h-8 px-3 text-[12px]">
              Копировать
            </button>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-[18px] bg-[var(--hud-bg-solid)]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-3">
          <h3 className="text-[15px] font-bold text-mist">Приглашения</h3>
          <Seg
            value={filter}
            onChange={setFilter}
            options={[
              { id: 'active', label: 'Активные', count: counts.active ?? 0 },
              { id: 'used', label: 'Использованы', count: counts.used ?? 0 },
              { id: 'expired', label: 'Истекли', count: counts.expired ?? 0 },
              { id: 'revoked', label: 'Отозваны', count: counts.revoked ?? 0 },
              { id: 'all', label: 'Все' },
            ]}
          />
        </div>
        {!items ? (
          <Loading />
        ) : visible.length === 0 ? (
          <Empty>Пусто</Empty>
        ) : (
          <ul className="divide-y divide-[var(--hud-line)] border-t border-[var(--hud-line)]">
            {visible.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-[13px]">
                <Pill tone={STATE[i.state].tone}>{STATE[i.state].label}</Pill>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-mist">
                    {i.note || <span className="text-shade">без пометки</span>}
                    {i.usedByStreamer && (
                      <>
                        {' → '}
                        <button type="button" onClick={() => go('streamers', i.usedByStreamer!.id)} className="text-peach hover:underline">
                          @{i.usedByStreamer.twitchUsername}
                        </button>
                      </>
                    )}
                  </div>
                  <div className="text-[12px] text-shade">
                    создано {fmtAgo(i.createdAt)}
                    {i.createdBy ? ` · @${i.createdBy}` : ''}
                    {i.state === 'active' ? ` · до ${fmtDate(i.expiresAt)}` : ''}
                  </div>
                </div>
                {i.state === 'active' && (
                  <>
                    <button type="button" onClick={() => void copy(inviteUrl(i.token))} className="admin-btn h-8 px-3 text-[12px]">
                      Копировать
                    </button>
                    <button type="button" onClick={() => setRevoke(i)} className="admin-btn is-danger h-8 px-3 text-[12px]">
                      Отозвать
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {revoke && (
        <ConfirmDialog
          title="Отозвать приглашение?"
          body={revoke.note ? `Ссылка «${revoke.note}» перестанет работать.` : 'Ссылка перестанет работать.'}
          confirmLabel="Отозвать"
          danger
          busy={busy}
          onClose={() => setRevoke(null)}
          onConfirm={() => {
            setBusy(true);
            void adminPanelApi
              .revokeInvite(revoke.id)
              .then(() => {
                toast.success('Отозвано');
                setRevoke(null);
                load();
              })
              .catch((e) => toast.error(getErrorMessage(e, 'Не получилось')))
              .finally(() => setBusy(false));
          }}
        />
      )}
    </div>
  );
}
