import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminPanelApi, type AdminOverview as Overview, type HealthItem } from '../../api/adminPanel.api';
import { adminApi, type SiteBotStatus } from '../../api/admin.api';
import { Empty, Loading, Panel, Pill, Spinner, StatTile, fmtAgo, fmtNum, useAdminNav } from './adminUi';

const HEALTH_LABEL: Record<string, string> = {
  database: 'База данных',
  redis: 'Redis',
  drand: 'Маяк drand',
  tsa: 'Метки времени',
};

/** Столбики за 14 дней: розыгрыши по дням, в подсказке — ещё и победители. */
function ActivityBars({ days }: { days: Overview['days'] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.giveaways));
  const total = days.reduce((a, d) => a + d.giveaways, 0);
  const cur = hover != null ? days[hover] : null;
  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <span className="text-[12px] text-shade">
          {cur
            ? new Date(cur.day).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
            : 'Розыгрышей за 14 дней'}
        </span>
        <span className="font-num text-[13px] font-bold text-mist">
          {cur ? (
            <>
              {fmtNum(cur.giveaways)} <span className="font-medium text-shade">розыгр.</span> · {fmtNum(cur.winners)}{' '}
              <span className="font-medium text-shade">побед.</span>
            </>
          ) : (
            fmtNum(total)
          )}
        </span>
      </div>
      <div className="flex h-28 items-end gap-[2px]" onMouseLeave={() => setHover(null)} role="img" aria-label={`Розыгрышей за 14 дней: ${total}`}>
        {days.map((d, i) => (
          <div
            key={d.day}
            className="flex h-full flex-1 cursor-default items-end"
            onMouseEnter={() => setHover(i)}
          >
            <div
              className={`w-full rounded-t-[4px] transition-colors ${hover === i ? 'bg-peach' : 'bg-kick/70'}`}
              style={{ height: `${d.giveaways ? Math.max(4, (d.giveaways / max) * 100) : 2}%`, opacity: d.giveaways ? 1 : 0.35 }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between font-num text-[11px] text-shade">
        <span>{new Date(days[0]?.day ?? Date.now()).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })}</span>
        <span>сегодня</span>
      </div>
    </div>
  );
}

function HealthRow({ name, item }: { name: string; item: HealthItem }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-[var(--hud-bg-3)] px-3.5 py-2.5">
      <span className={`h-2 w-2 shrink-0 rounded-full ${item.ok ? 'bg-mint' : 'bg-rose'}`} aria-hidden />
      <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-mist">{HEALTH_LABEL[name] ?? name}</span>
      <span className={`min-w-0 truncate text-[12px] ${item.ok ? 'text-haze' : 'text-rose'}`}>{item.detail}</span>
      {item.ms != null && <span className="shrink-0 font-num text-[11px] text-shade">{item.ms} мс</span>}
    </div>
  );
}

export function AdminOverview() {
  const { go } = useAdminNav();
  const [data, setData] = useState<Overview | null>(null);
  const [health, setHealth] = useState<Record<string, HealthItem> | null>(null);
  const [bot, setBot] = useState<SiteBotStatus | null>(null);
  const [checking, setChecking] = useState(false);

  const load = useCallback(() => {
    void adminPanelApi.overview().then(setData).catch(() => undefined);
    void adminApi.getSiteBotStatus().then(setBot);
  }, []);

  const checkHealth = useCallback((force = false) => {
    setChecking(true);
    void adminPanelApi
      .health(force)
      .then(setHealth)
      .catch(() => undefined)
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    load();
    checkHealth();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [load, checkHealth]);

  if (!data) return <Loading />;

  const warnings: { text: string; tone: 'rose' | 'amber' }[] = [];
  if (!data.security.adminIdsConfigured)
    warnings.push({ text: 'ADMIN_TWITCH_IDS не задан — в админку пустит любого с ролью ADMIN в базе', tone: 'amber' });
  if (!data.security.fingerprintValidation)
    warnings.push({ text: 'Проверка отпечатка сессии выключена (SESSION_FINGERPRINT_VALIDATION=false)', tone: 'amber' });
  if (bot && !bot.bound) warnings.push({ text: 'Бот сайта не привязан — чат-команды не работают', tone: 'rose' });
  if (data.fairness.failed24h > 0)
    warnings.push({ text: `Сорванных бросков за сутки: ${data.fairness.failed24h}`, tone: 'amber' });

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <button type="button" className="text-left" onClick={() => go('streamers')}>
          <StatTile
            label="Стримеры"
            value={fmtNum(data.streamers.active)}
            sub={`из ${fmtNum(data.streamers.total)} · +${data.streamers.new7d} за неделю`}
          />
        </button>
        <button type="button" className="text-left" onClick={() => go('giveaways')}>
          <StatTile
            label="Розыгрыши сейчас"
            value={fmtNum(data.giveaways.active)}
            tone={data.giveaways.active ? 'text-mint' : undefined}
            sub={`за сутки ${fmtNum(data.giveaways.last24h)} · отборов ${data.giveaways.publicDrawsActive}`}
          />
        </button>
        <StatTile label="Участники за сутки" value={fmtNum(data.activity.participants24h)} />
        <StatTile
          label="Победители за сутки"
          value={fmtNum(data.activity.winners24h)}
          sub={`рероллов ${fmtNum(data.activity.rerolls24h)}`}
        />
        <button type="button" className="text-left" onClick={() => go('viewers')}>
          <StatTile label="Зрители с аккаунтом" value={fmtNum(data.viewers.total)} sub={`новых за сутки ${data.viewers.new24h}`} />
        </button>
        <StatTile
          label="Броски за сутки"
          value={fmtNum(data.fairness.rolls24h)}
          sub={
            data.fairness.failed24h ? (
              <span className="text-amber-300">сорвано {data.fairness.failed24h}</span>
            ) : (
              'без срывов'
            )
          }
        />
      </div>

      {warnings.length > 0 && (
        <div className="flex flex-col gap-2">
          {warnings.map((w) => (
            <div
              key={w.text}
              className={`flex items-center gap-3 rounded-xl px-4 py-2.5 text-[13px] font-medium ${
                w.tone === 'rose' ? 'bg-rose/10 text-rose' : 'bg-amber-400/10 text-amber-300'
              }`}
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden />
              {w.text}
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel title="Активность">
          <ActivityBars days={data.days} />
        </Panel>

        <Panel
          title="Сервисы"
          aside={
            <button type="button" onClick={() => checkHealth(true)} disabled={checking} className="admin-btn h-8 gap-2 px-3 text-[12px]">
              {checking && <Spinner className="h-3 w-3" />}
              Проверить
            </button>
          }
        >
          <div className="flex flex-col gap-1.5">
            {health ? (
              Object.entries(health).map(([k, v]) => <HealthRow key={k} name={k} item={v} />)
            ) : (
              <div className="grid place-items-center py-6">
                <Spinner />
              </div>
            )}
            <div className="flex items-center gap-3 rounded-xl bg-[var(--hud-bg-3)] px-3.5 py-2.5">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${!bot?.bound ? 'bg-rose' : bot.active ? 'bg-mint' : 'bg-shade'}`}
                aria-hidden
              />
              <span className="flex-1 text-[13px] font-semibold text-mist">Бот сайта</span>
              <span className="truncate text-[12px] text-haze">
                {bot?.login ? `@${bot.login}` : 'не привязан'}
                {bot?.bound ? ` · каналов ${bot.subscribedChannels}` : ''}
              </span>
              <a href="/auth/bot/twitch" target="_blank" rel="noreferrer" className="admin-btn h-7 px-2.5 text-[11px]">
                Перепривязать
              </a>
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Сорванные броски" aside={<Pill tone={data.fairness.failed24h ? 'amber' : 'muted'}>{data.fairness.failed24h} за сутки</Pill>} flush>
          {data.fairness.failedRecent.length === 0 ? (
            <Empty>Срывов не было</Empty>
          ) : (
            <ul className="divide-y divide-[var(--hud-line)]">
              {data.fairness.failedRecent.map((f) => (
                <li key={`${f.giveawayId}-${f.rollIndex}`} className="flex items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold text-mist">
                      {f.title || f.giveawayId.slice(0, 8)} <span className="font-normal text-shade">· бросок #{f.rollIndex}</span>
                    </div>
                    <div className="truncate text-[12px] text-haze">
                      @{f.channel} · {f.reason ?? 'без причины'}
                    </div>
                  </div>
                  <span className="shrink-0 text-[12px] text-shade">{fmtAgo(f.at)}</span>
                  <Link to={`/fairness/${encodeURIComponent(f.giveawayId)}`} target="_blank" className="admin-btn h-8 shrink-0 px-3 text-[12px]">
                    Сертификат
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Быстрые действия">
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={() => go('invites')} className="admin-btn h-12 justify-between px-4 text-[13px]">
              Приглашения <Pill tone={data.invitesActive ? 'mint' : 'muted'}>{data.invitesActive} активных</Pill>
            </button>
            <button type="button" onClick={() => go('streamers')} className="admin-btn h-12 justify-between px-4 text-[13px]">
              Админы <Pill tone="lilac">{data.streamers.admins}</Pill>
            </button>
            <button type="button" onClick={() => go('viewers')} className="admin-btn h-12 justify-start px-4 text-[13px]">
              Найти зрителя по нику
            </button>
            <button type="button" onClick={() => go('audit')} className="admin-btn h-12 justify-start px-4 text-[13px]">
              Журнал действий
            </button>
          </div>
        </Panel>
      </div>
    </div>
  );
}
