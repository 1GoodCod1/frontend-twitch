import { giveawayTitle } from '../../utils/giveawayTitle';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { adminPanelApi, type AdminGiveawayDetail, type AdminGiveawayRow, type Paged } from '../../api/adminPanel.api';
import { getErrorMessage } from '../../utils/errors';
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
  REROLL_REASON,
  SearchBox,
  Seg,
  StatTile,
  WINNER_STATUS,
  fmtAgo,
  fmtDate,
  fmtNum,
  useAdminNav,
  useDebounced,
} from './adminUi';

type StatusFilter = 'all' | 'ACTIVE' | 'ENDED' | 'CANCELLED' | 'PENDING';

const TYPE_LABEL: Record<string, string> = {
  CHAT: 'Чат',
  SUB: 'Сабы',
  FOLLOW: 'Фолловеры',
  FM: 'Первое сообщение',
};

export function AdminGiveaways() {
  const { id } = useAdminNav();
  if (id && !id.startsWith('streamer:')) return <GiveawayCard id={id} />;
  return <GiveawaysList streamerId={id?.startsWith('streamer:') ? id.slice(9) : undefined} />;
}

function GiveawaysList({ streamerId }: { streamerId?: string }) {
  const { go } = useAdminNav();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<AdminGiveawayRow> | null>(null);
  const q = useDebounced(search);

  useEffect(() => setPage(1), [q, status, streamerId]);
  useEffect(() => {
    let cancel = false;
    void adminPanelApi
      .giveaways({ search: q || undefined, status: status === 'all' ? undefined : status, streamerId, page, perPage: 25 })
      .then((r) => !cancel && setData(r))
      .catch((e) => toast.error(getErrorMessage(e, 'Не удалось загрузить розыгрыши')));
    return () => {
      cancel = true;
    };
  }, [q, status, streamerId, page]);

  return (
    <div className="flex flex-col gap-3">
      {streamerId && (
        <div>
          <BackButton onClick={() => go('streamers', streamerId)}>К стримеру</BackButton>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 rounded-[18px] bg-[var(--hud-bg-solid)] p-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Название, стример или ID" />
        <Seg
          value={status}
          onChange={setStatus}
          options={[
            { id: 'all', label: 'Все' },
            { id: 'ACTIVE', label: 'Идут' },
            { id: 'ENDED', label: 'Завершены' },
            { id: 'CANCELLED', label: 'Отменены' },
          ]}
        />
      </div>
      <section className="overflow-hidden rounded-[18px] bg-[var(--hud-bg-solid)]">
        {!data ? (
          <Loading />
        ) : data.items.length === 0 ? (
          <Empty>Розыгрышей не нашли</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-[var(--hud-line)] text-[12px] text-shade">
                  <th className="px-5 py-3 font-semibold">Розыгрыш</th>
                  <th className="px-3 py-3 font-semibold">Стример</th>
                  <th className="px-3 py-3 font-semibold">Статус</th>
                  <th className="px-3 py-3 text-right font-semibold">Участники</th>
                  <th className="px-3 py-3 text-right font-semibold">Победители</th>
                  <th className="px-5 py-3 font-semibold">Создан</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((g) => (
                  <tr
                    key={g.id}
                    onClick={() => go('giveaways', g.id)}
                    className="cursor-pointer border-b border-[var(--hud-line)] last:border-0 hover:bg-white/[0.025]"
                  >
                    <td className="max-w-[18rem] px-5 py-3">
                      <div className="truncate font-bold text-mist">{giveawayTitle(g.title) || `Розыгрыш у @${g.streamer.twitchUsername}`}</div>
                      <div className="text-[11px] text-shade">{TYPE_LABEL[g.type] ?? g.type}</div>
                    </td>
                    <td className="px-3 py-3 font-semibold text-haze">@{g.streamer.twitchUsername}</td>
                    <td className="px-3 py-3">
                      <Pill tone={GIVEAWAY_STATUS[g.status]?.tone} dot={g.status === 'ACTIVE'}>
                        {GIVEAWAY_STATUS[g.status]?.label ?? g.status}
                      </Pill>
                    </td>
                    <td className="px-3 py-3 text-right font-num text-mist">{fmtNum(g.participants)}</td>
                    <td className="px-3 py-3 text-right font-num text-mist">
                      {fmtNum(g.winners)}
                      <span className="text-shade"> / {g.winnersCount}</span>
                    </td>
                    <td className="px-5 py-3 text-haze">{fmtAgo(g.createdAt)}</td>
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

/** Последнее сообщение победителя без «ЧЧ:ММ:СС ник: » из лога чата */
function lastMessage(raw: string | null): string {
  if (!raw) return '';
  const line = raw.trim().split(/\r?\n/).pop() ?? '';
  const m = line.match(/^\d{2}:\d{2}:\d{2}\s+[^:]+:\s(.*)$/);
  return `«${m ? m[1] : line}»`;
}

function settingsRows(settings: Record<string, unknown> | null): [string, string][] {
  if (!settings) return [];
  const rows: [string, string][] = [];
  const mode = settings.entryMode;
  if (mode === 'keyword') rows.push(['Вход', `ключевое слово «${String(settings.keyword ?? '')}»`]);
  else if (mode === 'any_message') rows.push(['Вход', 'любое сообщение']);
  else if (mode === 'channel_points') rows.push(['Вход', 'баллы канала']);
  if (settings.drawMethod) rows.push(['Способ', String(settings.drawMethod)]);
  return rows;
}

function GiveawayCard({ id }: { id: string }) {
  const { go } = useAdminNav();
  const [data, setData] = useState<AdminGiveawayDetail | null>(null);
  const [pending, setPending] = useState<'end' | 'cancel' | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    void adminPanelApi
      .giveaway(id)
      .then(setData)
      .catch((e) => toast.error(getErrorMessage(e, 'Розыгрыш не найден')));
  }, [id]);
  useEffect(load, [load]);

  if (!data) return <Loading />;
  const g = data.giveaway;
  const live = g.status === 'ACTIVE' || g.status === 'PENDING';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <BackButton onClick={() => go('giveaways')}>Розыгрыши</BackButton>
      </div>

      <section className="flex flex-wrap items-center gap-4 rounded-[18px] bg-[var(--hud-bg-solid)] p-5">
        <Avatar url={g.streamer.twitchAvatar} name={g.streamer.twitchUsername} size={56} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-2xl font-extrabold text-mist">{giveawayTitle(g.title) || `Розыгрыш у @${g.streamer.twitchUsername}`}</h2>
            <Pill tone={GIVEAWAY_STATUS[g.status]?.tone} dot={g.status === 'ACTIVE'}>
              {GIVEAWAY_STATUS[g.status]?.label ?? g.status}
            </Pill>
          </div>
          <div className="mt-1 text-[12px] text-shade">
            <button type="button" onClick={() => go('streamers', g.streamer.id)} className="font-semibold text-haze hover:text-peach">
              @{g.streamer.twitchUsername}
            </button>{' '}
            · {TYPE_LABEL[g.type] ?? g.type} · создан {fmtDate(g.createdAt)}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/fairness/${encodeURIComponent(g.id)}`} target="_blank" className="admin-btn h-10 px-3.5 text-[13px]">
            Сертификат честности
          </Link>
          {live && (
            <>
              <button type="button" onClick={() => setPending('end')} className="admin-btn h-10 px-3.5 text-[13px]">
                Завершить
              </button>
              <button type="button" onClick={() => setPending('cancel')} className="admin-btn is-danger h-10 px-3.5 text-[13px]">
                Отменить
              </button>
            </>
          )}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Участники" value={fmtNum(data.stats.participantsTotal)} sub={`прошли проверку ${fmtNum(data.stats.eligibleTotal)}`} />
        <StatTile label="Победители" value={`${data.winners.filter((w) => w.status === 'WON').length} / ${g.winnersCount}`} />
        <StatTile label="Рероллы" value={fmtNum(data.winners.filter((w) => w.status === 'REROLLED').length)} />
        <StatTile
          label="Броски"
          value={fmtNum(data.fairness?.rolls ?? 0)}
          sub={
            data.fairness?.failedRolls ? (
              <span className="text-amber-300">сорвано {data.fairness.failedRolls}</span>
            ) : data.fairness?.seedRevealed ? (
              'сид раскрыт'
            ) : (
              'сид скрыт'
            )
          }
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Panel title="Параметры">
          <KeyValue
            rows={[
              ...settingsRows(g.settings),
              ['Длительность', g.duration ? `${g.duration} мин` : 'без таймера'],
              ['Начат', fmtDate(g.startedAt)],
              ['Завершён', fmtDate(g.endedAt)],
              ['ID', <span className="font-num text-[12px]">{g.id}</span>],
            ]}
          />
        </Panel>

        <Panel title="Победители" flush>
          {data.winners.length === 0 ? (
            <Empty>Победителя ещё не выбрали</Empty>
          ) : (
            <ul className="divide-y divide-[var(--hud-line)]">
              {data.winners.map((w) => (
                <li key={w.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5 text-[13px]">
                  <button type="button" onClick={() => go('viewers', w.twitchUserId)} className="font-bold text-mist hover:text-peach">
                    {w.twitchUsername}
                  </button>
                  <Pill tone={WINNER_STATUS[w.status]?.tone}>{WINNER_STATUS[w.status]?.label ?? w.status}</Pill>
                  {w.rerollReason && <span className="text-[12px] text-shade">{REROLL_REASON[w.rerollReason] ?? w.rerollReason}</span>}
                  <span className="min-w-0 flex-1 truncate text-haze">{lastMessage(w.responseMessage)}</span>
                  <span className="text-[12px] text-shade">{fmtAgo(w.wonAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Участники" aside={<span className="text-[12px] text-shade">последние 40</span>} flush>
        {data.participants.length === 0 ? (
          <Empty>Участников нет</Empty>
        ) : (
          <ul className="divide-y divide-[var(--hud-line)]">
            {data.participants.map((p) => (
              <li key={p.twitchUserId} className="flex items-center gap-2.5 px-5 py-2 text-[13px]">
                <button type="button" onClick={() => go('viewers', p.twitchUserId)} className="truncate font-semibold text-mist hover:text-peach">
                  {p.twitchUsername}
                </button>
                {p.entryWeight > 1 && <Pill tone="lilac">×{p.entryWeight}</Pill>}
                {!p.isEligible && <Pill tone="rose">{p.rejectionReason ?? 'не прошёл'}</Pill>}
                <span className="ml-auto shrink-0 text-[12px] text-shade">{fmtAgo(p.entryTimestamp)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {pending && (
        <ConfirmDialog
          title={pending === 'end' ? 'Завершить розыгрыш?' : 'Отменить розыгрыш?'}
          body={
            pending === 'end'
              ? `${giveawayTitle(g.title) ? `«${giveawayTitle(g.title)}»` : 'Розыгрыш'} у @${g.streamer.twitchUsername} закроется для входа. Победителя стример выберет сам.`
              : `${giveawayTitle(g.title) ? `«${giveawayTitle(g.title)}»` : 'Розыгрыш'} у @${g.streamer.twitchUsername} будет отменён — без победителей.`
          }
          confirmLabel={pending === 'end' ? 'Завершить' : 'Отменить розыгрыш'}
          danger={pending === 'cancel'}
          busy={busy}
          onClose={() => setPending(null)}
          onConfirm={() => {
            setBusy(true);
            const call = pending === 'end' ? adminPanelApi.endGiveaway(g.id) : adminPanelApi.cancelGiveaway(g.id);
            void call
              .then(() => {
                toast.success(pending === 'end' ? 'Розыгрыш завершён' : 'Розыгрыш отменён');
                setPending(null);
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
