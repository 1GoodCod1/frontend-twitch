import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { adminPanelApi, type AdminAuditEntry, type Paged } from '../../api/adminPanel.api';
import { getErrorMessage } from '../../utils/errors';
import { Empty, Loading, Pager, Pill, SearchBox, Seg, fmtAgo, fmtDate, useAdminNav, useDebounced, type Tone } from './adminUi';

const ACTION: Record<string, { label: string; tone: Tone }> = {
  update: { label: 'Изменение', tone: 'muted' },
  delete: { label: 'Удаление', tone: 'rose' },
  grant_admin: { label: 'Выдан админ', tone: 'lilac' },
  revoke_admin: { label: 'Снят админ', tone: 'amber' },
  enable_streamer: { label: 'Включён', tone: 'mint' },
  disable_streamer: { label: 'Отключён', tone: 'rose' },
  logout_everywhere: { label: 'Разлогинен', tone: 'amber' },
  end_giveaway: { label: 'Розыгрыш завершён', tone: 'accent' },
  cancel_giveaway: { label: 'Розыгрыш отменён', tone: 'rose' },
  create_invite: { label: 'Приглашение', tone: 'mint' },
  revoke_invite: { label: 'Отзыв приглашения', tone: 'amber' },
};

const RESOURCE: Record<string, string> = {
  streamers: 'стример',
  users: 'зритель',
  giveaways: 'розыгрыш',
  invites: 'приглашение',
  streamerNotes: 'заметка',
};

function show(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'да' : 'нет';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

function Diff({ before, after }: { before: Record<string, unknown> | null; after: Record<string, unknown> | null }) {
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])];
  if (keys.length === 0) return null;
  return (
    <div className="mt-2 grid gap-1 rounded-lg bg-[var(--hud-bg-3)] px-3 py-2 font-num text-[12px]">
      {keys.map((k) => (
        <div key={k} className="flex min-w-0 flex-wrap gap-x-2">
          <span className="text-shade">{k}</span>
          {before && k in before && <span className="text-rose line-through decoration-rose/50">{show(before[k])}</span>}
          {after && k in after && (
            <>
              <span className="text-shade">→</span>
              <span className="text-mint">{show(after[k])}</span>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

export function AuditList({ items, compact = false }: { items: AdminAuditEntry[]; compact?: boolean }) {
  const { go } = useAdminNav();
  const [open, setOpen] = useState<string | null>(null);
  if (items.length === 0) return <Empty>Действий пока не было</Empty>;
  return (
    <ul className="divide-y divide-[var(--hud-line)]">
      {items.map((e) => {
        const a = ACTION[e.action] ?? { label: e.action, tone: 'muted' as Tone };
        const hasDiff = !!(e.before || e.after);
        const target =
          e.resourceId && (e.resource === 'streamers' || e.resource === 'giveaways')
            ? () => go(e.resource as 'streamers' | 'giveaways', e.resourceId)
            : null;
        return (
          <li key={e.id} className="px-5 py-3">
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              <Pill tone={a.tone}>{a.label}</Pill>
              {!compact && <span className="text-[12px] text-shade">{RESOURCE[e.resource] ?? e.resource}</span>}
              <span className="min-w-0 flex-1 truncate text-mist">
                {target ? (
                  <button type="button" onClick={target} className="text-left hover:text-peach">
                    {e.summary ?? e.resourceId}
                  </button>
                ) : (
                  e.summary ?? e.resourceId
                )}
              </span>
              {hasDiff && (
                <button type="button" onClick={() => setOpen(open === e.id ? null : e.id)} className="text-[12px] font-semibold text-peach">
                  {open === e.id ? 'Скрыть' : 'Что изменилось'}
                </button>
              )}
            </div>
            <div className="mt-1 flex flex-wrap gap-x-2 text-[12px] text-shade">
              <span className="font-semibold text-haze">@{e.actorName}</span>
              <span title={fmtDate(e.createdAt)}>{fmtAgo(e.createdAt)}</span>
              {e.ip && <span className="font-num">{e.ip}</span>}
            </div>
            {open === e.id && <Diff before={e.before} after={e.after} />}
          </li>
        );
      })}
    </ul>
  );
}

export function AdminAudit() {
  const [search, setSearch] = useState('');
  const [resource, setResource] = useState<'all' | 'streamers' | 'giveaways' | 'invites' | 'users'>('all');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<AdminAuditEntry> | null>(null);
  const q = useDebounced(search);

  useEffect(() => setPage(1), [q, resource]);
  useEffect(() => {
    let cancel = false;
    void adminPanelApi
      .audit({ search: q || undefined, resource: resource === 'all' ? undefined : resource, page, perPage: 30 })
      .then((r) => !cancel && setData(r))
      .catch((e) => toast.error(getErrorMessage(e, 'Не удалось загрузить журнал')));
    return () => {
      cancel = true;
    };
  }, [q, resource, page]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 rounded-[18px] bg-[var(--hud-bg-solid)] p-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Кто или что" />
        <Seg
          value={resource}
          onChange={setResource}
          options={[
            { id: 'all', label: 'Всё' },
            { id: 'streamers', label: 'Стримеры' },
            { id: 'giveaways', label: 'Розыгрыши' },
            { id: 'invites', label: 'Приглашения' },
            { id: 'users', label: 'Зрители' },
          ]}
        />
      </div>
      <section className="overflow-hidden rounded-[18px] bg-[var(--hud-bg-solid)]">
        {!data ? <Loading /> : <AuditList items={data.items} />}
        {data && <Pager page={data.page} perPage={data.perPage} total={data.total} onPage={setPage} />}
      </section>
    </div>
  );
}
