import { giveawayTitle } from '../../utils/giveawayTitle';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { adminPanelApi, type AdminViewerDetail, type AdminViewerHit } from '../../api/adminPanel.api';
import { getErrorMessage } from '../../utils/errors';
import {
  Avatar,
  BackButton,
  Empty,
  GIVEAWAY_STATUS,
  Loading,
  Panel,
  Pill,
  REROLL_REASON,
  SearchBox,
  Spinner,
  StatTile,
  WINNER_STATUS,
  fmtAgo,
  fmtDate,
  fmtNum,
  fmtWatch,
  useAdminNav,
  useDebounced,
} from './adminUi';

export function AdminViewers() {
  const { id } = useAdminNav();
  return id ? <ViewerCard twitchUserId={id} /> : <ViewerSearch />;
}

function ViewerSearch() {
  const { go } = useAdminNav();
  const [search, setSearch] = useState('');
  const [hits, setHits] = useState<AdminViewerHit[] | null>(null);
  const [loading, setLoading] = useState(false);
  const q = useDebounced(search.trim(), 350);

  useEffect(() => {
    if (q.replace(/^@/, '').length < 2) {
      setHits(null);
      return;
    }
    let cancel = false;
    setLoading(true);
    void adminPanelApi
      .viewers(q)
      .then((r) => !cancel && setHits(r.items))
      .catch((e) => toast.error(getErrorMessage(e, 'Поиск не удался')))
      .finally(() => !cancel && setLoading(false));
    return () => {
      cancel = true;
    };
  }, [q]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3 rounded-[18px] bg-[var(--hud-bg-solid)] p-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Ник или Twitch ID зрителя" autoFocus />
        {loading && <Spinner className="h-4 w-4" />}
      </div>
      <section className="overflow-hidden rounded-[18px] bg-[var(--hud-bg-solid)]">
        {hits === null ? (
          <Empty>Введите хотя бы 2 символа — найдём все участия, победы, выводы и блоки зрителя по всем стримерам</Empty>
        ) : hits.length === 0 ? (
          <Empty>Никого не нашли</Empty>
        ) : (
          <ul className="divide-y divide-[var(--hud-line)]">
            {hits.map((h) => (
              <li
                key={h.twitchUserId}
                onClick={() => go('viewers', h.twitchUserId)}
                className="flex cursor-pointer items-center gap-3 px-5 py-3 text-[13px] hover:bg-white/[0.025]"
              >
                <Avatar url={h.avatar} name={h.username} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold text-mist">{h.username}</div>
                  <div className="font-num text-[11px] text-shade">ID {h.twitchUserId}</div>
                </div>
                {h.hasAccount && <Pill tone="accent">аккаунт</Pill>}
                <span className="w-24 text-right font-num text-haze">{fmtNum(h.participations)} уч.</span>
                <span className="w-20 text-right font-num text-haze">{fmtNum(h.wins)} поб.</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function HiddenTg({ value }: { value: string }) {
  const [shown, setShown] = useState(false);
  return (
    <button type="button" onClick={() => setShown((v) => !v)} className="font-semibold text-peach hover:underline" title="Показать / скрыть">
      {shown ? value : 'Telegram скрыт'}
    </button>
  );
}

function money(n: number | null, cur: string): string {
  if (n == null) return '—';
  const sign = cur === 'USD' ? '$' : '₽';
  return cur === 'USD' ? `${sign}${fmtNum(Math.round(n))}` : `${fmtNum(Math.round(n))} ${sign}`;
}

function ViewerCard({ twitchUserId }: { twitchUserId: string }) {
  const { go } = useAdminNav();
  const [data, setData] = useState<AdminViewerDetail | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    setData(null);
    setMissing(false);
    void adminPanelApi
      .viewer(twitchUserId)
      .then(setData)
      .catch(() => setMissing(true));
  }, [twitchUserId]);

  if (missing)
    return (
      <div className="flex flex-col gap-4">
        <div>
          <BackButton onClick={() => go('viewers')}>Зрители</BackButton>
        </div>
        <section className="rounded-[18px] bg-[var(--hud-bg-solid)]">
          <Empty>Про этого зрителя у нас ничего нет</Empty>
        </section>
      </div>
    );
  if (!data) return <Loading />;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <BackButton onClick={() => go('viewers')}>Зрители</BackButton>
      </div>

      <section className="flex flex-wrap items-center gap-4 rounded-[18px] bg-[var(--hud-bg-solid)] p-5">
        <Avatar url={data.account?.twitchAvatar} name={data.username} size={64} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-2xl font-extrabold text-mist">{data.username}</h2>
            {data.account && <Pill tone="accent">аккаунт на сайте</Pill>}
            {data.stats.blocks > 0 && <Pill tone="rose">в блоке у {data.stats.blocks}</Pill>}
          </div>
          <div className="mt-1 font-num text-[12px] text-shade">
            ID {data.twitchUserId}
            {data.account ? ` · аккаунт с ${fmtDate(data.account.createdAt, false)}` : ''}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`https://twitch.tv/${data.username}`} target="_blank" rel="noreferrer" className="admin-btn h-10 px-3.5 text-[13px]">
            Twitch
          </a>
          <a href={`/user/${encodeURIComponent(data.username)}`} target="_blank" rel="noreferrer" className="admin-btn h-10 px-3.5 text-[13px]">
            Профиль на сайте
          </a>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Участий" value={fmtNum(data.stats.participations)} sub={`в ${data.stats.giveaways} розыгрышах`} />
        <StatTile label="Победы" value={fmtNum(data.stats.wins)} tone={data.stats.wins ? 'text-mint' : undefined} />
        <StatTile label="Рероллы" value={fmtNum(data.stats.rerolls)} tone={data.stats.rerolls ? 'text-amber-300' : undefined} />
        <StatTile label="Каналов" value={fmtNum(data.channels.length)} sub="где его видел бот" />
      </div>

      <Panel title="Победы и выводы" flush>
        {data.wins.length === 0 ? (
          <Empty>Побед нет</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-[var(--hud-line)] text-[12px] text-shade">
                  <th className="px-5 py-2.5 font-semibold">Стример</th>
                  <th className="px-3 py-2.5 font-semibold">Розыгрыш</th>
                  <th className="px-3 py-2.5 font-semibold">Итог</th>
                  <th className="px-3 py-2.5 font-semibold">Деп → вывод</th>
                  <th className="px-5 py-2.5 font-semibold">Когда</th>
                </tr>
              </thead>
              <tbody>
                {data.wins.map((w) => (
                  <tr key={w.id} className="border-b border-[var(--hud-line)] last:border-0">
                    <td className="px-5 py-2.5">
                      <button type="button" onClick={() => go('streamers', w.streamer.id)} className="font-semibold text-mist hover:text-peach">
                        @{w.streamer.twitchUsername}
                      </button>
                    </td>
                    <td className="max-w-[16rem] px-3 py-2.5">
                      <button type="button" onClick={() => go('giveaways', w.giveaway.id)} className="block max-w-full truncate text-left text-haze hover:text-peach">
                        {giveawayTitle(w.giveaway.title) || '—'}
                      </button>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        <Pill tone={WINNER_STATUS[w.status]?.tone}>{WINNER_STATUS[w.status]?.label ?? w.status}</Pill>
                        {w.rerollReason && <span className="text-[12px] text-shade">{REROLL_REASON[w.rerollReason] ?? w.rerollReason}</span>}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-num">
                      {w.payouts.length > 0 ? (
                        <span className="flex flex-col gap-0.5">
                          {w.payouts.map((p, i) => (
                            <span key={i} className="text-haze">
                              {money(p.put, p.currency)} → <span className="text-mint">{money(p.out, p.currency)}</span>
                              {p.site && <span className="ml-1.5 text-shade">{p.site}</span>}
                            </span>
                          ))}
                        </span>
                      ) : (
                        <span className="text-shade">—</span>
                      )}
                    </td>
                    <td className="px-5 py-2.5 text-[12px] text-shade">{fmtDate(w.wonAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Каналы" flush>
          {data.channels.length === 0 ? (
            <Empty>Бот его не видел</Empty>
          ) : (
            <ul className="divide-y divide-[var(--hud-line)]">
              {data.channels.map((c) => (
                <li key={c.streamer.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2.5 text-[13px]">
                  <button type="button" onClick={() => go('streamers', c.streamer.id)} className="min-w-[8rem] text-left font-semibold text-mist hover:text-peach">
                    @{c.streamer.twitchUsername}
                  </button>
                  <span className="font-num text-haze">{fmtWatch(c.watchtimeMinutes)}</span>
                  <span className="font-num text-haze">{fmtNum(c.messagesCount)} сообщ.</span>
                  <span className="font-num text-haze">серия {c.currentStreak}{c.bestStreak > c.currentStreak ? ` · рекорд ${c.bestStreak}` : ''}</span>
                  {c.telegram && (
                    <span className="ml-auto">
                      <HiddenTg value={c.telegram} />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Блоки у стримеров" flush>
          {data.blocks.length === 0 ? (
            <Empty>Ни у кого не в блоке</Empty>
          ) : (
            <ul className="divide-y divide-[var(--hud-line)]">
              {data.blocks.map((b) => (
                <li key={b.streamer.id} className="flex items-center gap-3 px-5 py-2.5 text-[13px]">
                  <button type="button" onClick={() => go('streamers', b.streamer.id)} className="font-semibold text-mist hover:text-peach">
                    @{b.streamer.twitchUsername}
                  </button>
                  <span className="min-w-0 flex-1 truncate text-haze">{b.reason ?? 'без причины'}</span>
                  <span className="text-[12px] text-shade">{fmtAgo(b.blockedAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Последние участия" flush>
        {data.recentParticipations.length === 0 ? (
          <Empty>Участий нет</Empty>
        ) : (
          <ul className="divide-y divide-[var(--hud-line)]">
            {data.recentParticipations.map((p) => (
              <li
                key={p.id}
                onClick={() => go('giveaways', p.giveaway.id)}
                className="flex cursor-pointer items-center gap-3 px-5 py-2.5 text-[13px] hover:bg-white/[0.025]"
              >
                <span className="w-32 truncate font-semibold text-mist">@{p.giveaway.streamer.twitchUsername}</span>
                <span className="min-w-0 flex-1 truncate text-haze">{giveawayTitle(p.giveaway.title) || '—'}</span>
                {!p.isEligible && <Pill tone="rose">{p.rejectionReason ?? 'не прошёл'}</Pill>}
                <Pill tone={GIVEAWAY_STATUS[p.giveaway.status]?.tone}>{GIVEAWAY_STATUS[p.giveaway.status]?.label}</Pill>
                <span className="hidden w-24 text-right text-[12px] text-shade sm:block">{fmtAgo(p.entryTimestamp)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
