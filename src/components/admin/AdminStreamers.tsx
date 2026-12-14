import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  adminPanelApi,
  type AdminStreamerDetail,
  type AdminStreamerRow,
  type Paged,
} from '../../api/adminPanel.api';
import { getErrorMessage } from '../../utils/errors';
import { useAuthStore } from '../../store/authStore';
import {
  Avatar,
  BackButton,
  ConfirmDialog,
  Empty,
  GIVEAWAY_STATUS,
  KeyValue,
  Loading,
  Pager,
  Panel,
  Pill,
  SearchBox,
  Seg,
  StatTile,
  fmtAgo,
  fmtDate,
  fmtNum,
  useAdminNav,
  useDebounced,
} from './adminUi';
import { AuditList } from './AdminAudit';

type Filter = 'all' | 'active' | 'disabled' | 'admins';

export function AdminStreamers() {
  const { id } = useAdminNav();
  return id ? <StreamerCard id={id} /> : <StreamersList />;
}

function StreamersList() {
  const { go } = useAdminNav();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<AdminStreamerRow> | null>(null);
  const q = useDebounced(search);

  useEffect(() => setPage(1), [q, filter]);
  useEffect(() => {
    let cancel = false;
    void adminPanelApi
      .streamers({ search: q || undefined, filter, page, perPage: 25 })
      .then((r) => !cancel && setData(r))
      .catch((e) => toast.error(getErrorMessage(e, 'Не удалось загрузить стримеров')));
    return () => {
      cancel = true;
    };
  }, [q, filter, page]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 rounded-[18px] bg-[var(--hud-bg-solid)] p-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Ник, канал, Twitch ID или email" />
        <Seg
          value={filter}
          onChange={setFilter}
          options={[
            { id: 'all', label: 'Все' },
            { id: 'active', label: 'Активные' },
            { id: 'disabled', label: 'Отключены' },
            { id: 'admins', label: 'Админы' },
          ]}
        />
      </div>

      <section className="overflow-hidden rounded-[18px] bg-[var(--hud-bg-solid)]">
        {!data ? (
          <Loading />
        ) : data.items.length === 0 ? (
          <Empty>Никого не нашли</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-[var(--hud-line)] text-[12px] text-shade">
                  <th className="px-5 py-3 font-semibold">Стример</th>
                  <th className="px-3 py-3 font-semibold">Статус</th>
                  <th className="px-3 py-3 text-right font-semibold">Розыгрыши</th>
                  <th className="px-3 py-3 text-right font-semibold">Победители</th>
                  <th className="px-3 py-3 font-semibold">Последний розыгрыш</th>
                  <th className="px-5 py-3 font-semibold">С нами</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => go('streamers', s.id)}
                    className="cursor-pointer border-b border-[var(--hud-line)] last:border-0 hover:bg-white/[0.025]"
                  >
                    <td className="px-5 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar url={s.twitchAvatar} name={s.twitchUsername} />
                        <div className="min-w-0">
                          <div className="truncate font-bold text-mist">{s.twitchUsername}</div>
                          <div className="truncate font-num text-[11px] text-shade">ID {s.twitchChannelId}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1">
                        {s.isActive ? <Pill tone="mint" dot>Активен</Pill> : <Pill tone="rose" dot>Отключён</Pill>}
                        {s.role === 'ADMIN' && <Pill tone="lilac">Админ</Pill>}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-num text-mist">
                      {fmtNum(s.giveawaysCount)}
                      {s.activeGiveaways > 0 && <span className="ml-1.5 text-mint">●</span>}
                    </td>
                    <td className="px-3 py-3 text-right font-num text-mist">{fmtNum(s.winnersCount)}</td>
                    <td className="px-3 py-3 text-haze">{fmtAgo(s.lastGiveawayAt)}</td>
                    <td className="px-5 py-3 font-num text-haze">{fmtDate(s.createdAt, false)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pager page={data.page} perPage={data.perPage} total={data.total} onPage={setPage} />}
      </section>
    </div>
  );
}

type Pending =
  | { kind: 'logout' }
  | { kind: 'active'; value: boolean }
  | { kind: 'role'; value: 'ADMIN' | 'STREAMER' }
  | null;

const BOT_FLAGS: { key: 'botEnabled' | 'botWatchtime' | 'botStreak' | 'botCommands'; label: string }[] = [
  { key: 'botEnabled', label: 'Бот в канале' },
  { key: 'botWatchtime', label: 'Время на канале' },
  { key: 'botStreak', label: 'Серии' },
  { key: 'botCommands', label: 'Команды' },
];

function browserOf(ua: string): string {
  if (/Edg\//.test(ua)) return 'Edge';
  if (/OPR\//.test(ua)) return 'Opera';
  if (/YaBrowser/.test(ua)) return 'Яндекс';
  if (/Firefox\//.test(ua)) return 'Firefox';
  if (/Chrome\//.test(ua)) return 'Chrome';
  if (/Safari\//.test(ua)) return 'Safari';
  return 'Браузер';
}
function osOf(ua: string): string {
  if (/Windows/.test(ua)) return 'Windows';
  if (/Android/.test(ua)) return 'Android';
  if (/iPhone|iPad/.test(ua)) return 'iOS';
  if (/Mac OS/.test(ua)) return 'macOS';
  if (/Linux/.test(ua)) return 'Linux';
  return '';
}

function StreamerCard({ id }: { id: string }) {
  const { go } = useAdminNav();
  const meId = useAuthStore((st) => st.user?.id);
  const [data, setData] = useState<AdminStreamerDetail | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    void adminPanelApi
      .streamer(id)
      .then(setData)
      .catch((e) => toast.error(getErrorMessage(e, 'Стример не найден')));
  }, [id]);
  useEffect(load, [load]);

  if (!data) return <Loading />;
  const s = data.streamer;

  const run = async (fn: () => Promise<string | void>) => {
    setBusy(true);
    try {
      const msg = await fn();
      if (msg) toast.success(msg);
      setPending(null);
      load();
    } catch (e) {
      toast.error(getErrorMessage(e, 'Не получилось'));
    } finally {
      setBusy(false);
    }
  };

  const toggleFlag = (key: (typeof BOT_FLAGS)[number]['key']) =>
    void run(async () => {
      await adminPanelApi.updateStreamer(s.id, { [key]: !s[key] });
    });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <BackButton onClick={() => go('streamers')}>Стримеры</BackButton>
      </div>

      {/* Шапка */}
      <section className="flex flex-wrap items-center gap-4 rounded-[18px] bg-[var(--hud-bg-solid)] p-5">
        <Avatar url={s.twitchAvatar} name={s.twitchUsername} size={64} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-2xl font-extrabold text-mist">{s.twitchUsername}</h2>
            {s.isActive ? <Pill tone="mint" dot>Активен</Pill> : <Pill tone="rose" dot>Отключён</Pill>}
            {s.role === 'ADMIN' && <Pill tone="lilac">Админ</Pill>}
          </div>
          <div className="mt-1 font-num text-[12px] text-shade">
            ID {s.twitchChannelId} · с нами с {fmtDate(s.createdAt, false)}
            {s.email ? ` · ${s.email}` : ''}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`https://twitch.tv/${s.twitchUsername}`} target="_blank" rel="noreferrer" className="admin-btn h-10 px-3.5 text-[13px]">
            Twitch
          </a>
          <button type="button" onClick={() => setPending({ kind: 'logout' })} className="admin-btn h-10 px-3.5 text-[13px]">
            Разлогинить везде
          </button>
          {s.id !== meId && (
          <>
          <button
            type="button"
            onClick={() => setPending({ kind: 'role', value: s.role === 'ADMIN' ? 'STREAMER' : 'ADMIN' })}
            className="admin-btn h-10 px-3.5 text-[13px]"
          >
            {s.role === 'ADMIN' ? 'Снять админа' : 'Сделать админом'}
          </button>
          <button
            type="button"
            onClick={() => setPending({ kind: 'active', value: !s.isActive })}
            className={`admin-btn h-10 px-3.5 text-[13px] ${s.isActive ? 'is-danger' : ''}`}
          >
            {s.isActive ? 'Отключить' : 'Включить'}
          </button>
          </>
          )}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile
          label="Розыгрыши"
          value={fmtNum(data.stats.giveawaysTotal)}
          sub={data.stats.giveawaysActive ? <span className="text-mint">идёт {data.stats.giveawaysActive}</span> : 'сейчас нет'}
        />
        <StatTile label="Участники" value={fmtNum(data.stats.participantsTotal)} />
        <StatTile label="Победители" value={fmtNum(data.stats.winnersTotal)} sub={`дел с выводами ${data.stats.depositCases}`} />
        <StatTile label="В чёрном списке" value={fmtNum(data.stats.blockedTotal)} sub={`сайтов ${data.stats.sitesTotal}`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Бот в канале">
          <div className="grid gap-1.5 sm:grid-cols-2">
            {BOT_FLAGS.map((f) => (
              <button
                key={f.key}
                type="button"
                disabled={busy}
                onClick={() => toggleFlag(f.key)}
                className="flex items-center justify-between gap-3 rounded-xl bg-[var(--hud-bg-3)] px-3.5 py-2.5 text-left text-[13px] font-semibold text-mist transition-colors hover:bg-white/[0.1]"
              >
                {f.label}
                <span className={`hud-menu-switch ${s[f.key] ? 'is-on' : ''}`} aria-hidden />
              </button>
            ))}
          </div>
        </Panel>

        <Panel title="Доступ">
          <KeyValue
            rows={[
              [
                'Приглашение',
                data.invite ? (
                  <>
                    {fmtDate(data.invite.usedAt ?? data.invite.createdAt)}
                    {data.invite.invitedBy ? ` от @${data.invite.invitedBy.twitchUsername}` : ''}
                    {data.invite.note ? <span className="text-haze"> · {data.invite.note}</span> : null}
                  </>
                ) : (
                  <span className="text-shade">без приглашения</span>
                ),
              ],
              [
                'Ассистент',
                data.assistant ? (
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <button type="button" className="font-semibold hover:text-peach" onClick={() => go('viewers', data.assistant!.twitchUserId)}>
                      @{data.assistant.twitchUsername}
                    </button>
                    {data.assistant.permissions.manageGiveaways && <Pill>розыгрыши</Pill>}
                    {data.assistant.permissions.manageDeposits && <Pill>выводы</Pill>}
                    {data.assistant.permissions.manageBot && <Pill>бот</Pill>}
                    {data.assistant.permissions.manageBlocklist && <Pill>блок-лист</Pill>}
                  </span>
                ) : (
                  <span className="text-shade">нет</span>
                ),
              ],
              ['Обновлён', fmtAgo(s.updatedAt)],
            ]}
          />
        </Panel>
      </div>

      <Panel title="Сессии" aside={<Pill>{data.sessions.length}</Pill>} flush>
        {data.sessions.length === 0 ? (
          <Empty>Активных сессий нет</Empty>
        ) : (
          <ul className="divide-y divide-[var(--hud-line)]">
            {data.sessions.map((ses) => (
              <li key={ses.id + ses.who} className="flex flex-wrap items-center gap-3 px-5 py-2.5 text-[13px]">
                <Pill tone={ses.who === 'owner' ? 'accent' : 'lilac'}>{ses.who === 'owner' ? 'стример' : 'ассистент'}</Pill>
                <span className="font-semibold text-mist">
                  {browserOf(ses.userAgent)}
                  {osOf(ses.userAgent) ? ` · ${osOf(ses.userAgent)}` : ''}
                </span>
                <span className="font-num text-haze">{ses.ip}</span>
                <span className="ml-auto text-[12px] text-shade">активна {fmtAgo(ses.lastUsedAt ?? ses.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel
        title="Последние розыгрыши"
        aside={
          <button type="button" onClick={() => go('giveaways', `streamer:${s.id}`)} className="admin-btn h-8 px-3 text-[12px]">
            Все
          </button>
        }
        flush
      >
        {data.recentGiveaways.length === 0 ? (
          <Empty>Розыгрышей ещё не было</Empty>
        ) : (
          <ul className="divide-y divide-[var(--hud-line)]">
            {data.recentGiveaways.map((g) => (
              <li
                key={g.id}
                onClick={() => go('giveaways', g.id)}
                className="flex cursor-pointer items-center gap-3 px-5 py-2.5 text-[13px] hover:bg-white/[0.025]"
              >
                <span className="min-w-0 flex-1 truncate font-semibold text-mist">{g.title}</span>
                <Pill tone={GIVEAWAY_STATUS[g.status]?.tone}>{GIVEAWAY_STATUS[g.status]?.label ?? g.status}</Pill>
                <span className="w-24 text-right font-num text-haze">{fmtNum(g.participants)} уч.</span>
                <span className="w-20 text-right font-num text-haze">{fmtNum(g.winners)} поб.</span>
                <span className="hidden w-24 text-right text-[12px] text-shade sm:block">{fmtAgo(g.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Действия админов" flush>
        <AuditList items={data.audit} compact />
      </Panel>

      {pending?.kind === 'logout' && (
        <ConfirmDialog
          title="Разлогинить везде?"
          body={`Все сессии @${s.twitchUsername} и его ассистента будут завершены. Войти заново можно через Twitch.`}
          confirmLabel="Разлогинить"
          busy={busy}
          onClose={() => setPending(null)}
          onConfirm={() =>
            void run(async () => {
              const r = await adminPanelApi.logoutEverywhere(s.id);
              return `Завершено сессий: ${r.terminated}`;
            })
          }
        />
      )}
      {pending?.kind === 'active' && (
        <ConfirmDialog
          title={pending.value ? `Включить @${s.twitchUsername}?` : `Отключить @${s.twitchUsername}?`}
          body={
            pending.value
              ? 'Стример снова сможет войти в панель.'
              : 'Стример сразу потеряет доступ к панели, все его сессии завершатся. Данные не удаляются — включить можно в любой момент.'
          }
          confirmLabel={pending.value ? 'Включить' : 'Отключить'}
          danger={!pending.value}
          typed={s.twitchUsername}
          busy={busy}
          onClose={() => setPending(null)}
          onConfirm={(confirm) =>
            void run(async () => {
              const r = await adminPanelApi.setActive(s.id, pending.value, confirm);
              return pending.value ? 'Стример включён' : `Отключён, завершено сессий: ${r.terminated}`;
            })
          }
        />
      )}
      {pending?.kind === 'role' && (
        <ConfirmDialog
          title={pending.value === 'ADMIN' ? `Сделать @${s.twitchUsername} админом?` : `Снять админа с @${s.twitchUsername}?`}
          body={
            pending.value === 'ADMIN'
              ? 'Админ видит всех стримеров и зрителей и может их отключать. Его текущие сессии завершатся — войдёт уже с новыми правами.'
              : 'Доступ к админке пропадёт сразу, сессии завершатся.'
          }
          confirmLabel={pending.value === 'ADMIN' ? 'Выдать админа' : 'Снять'}
          danger={pending.value === 'ADMIN'}
          typed={s.twitchUsername}
          busy={busy}
          onClose={() => setPending(null)}
          onConfirm={(confirm) =>
            void run(async () => {
              const r = await adminPanelApi.setRole(s.id, pending.value, confirm);
              if (r.warning) toast(r.warning, { icon: '⚠️', duration: 7000 });
              return pending.value === 'ADMIN' ? 'Админ выдан' : 'Админ снят';
            })
          }
        />
      )}
    </div>
  );
}
