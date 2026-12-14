import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { streamerBlocksApi, type BlocklistNetwork } from '../../api/streamerBlocks.api';
import { getErrorMessage } from '../../utils/errors';
import { hudSound } from '../../utils/hudSound';
import { InfoTip } from '../ui/InfoTip';

const THRESHOLDS = [
  { id: 0, label: 'Только показывать' },
  { id: 2, label: 'От 2 каналов' },
  { id: 3, label: 'От 3 каналов' },
  { id: 5, label: 'От 5 каналов' },
];

function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
}

/**
 * Общий чёрный список стримеров: делишься своим — видишь общий.
 * По умолчанию только подсказка в радаре; не пускать — только если стример сам выбрал порог.
 */
export function BlocklistNetworkPanel({
  onBlock,
}: {
  /** Заблокировать у себя зрителя из общего списка */
  onBlock: (twitchUserId: string, twitchUsername: string, channels: number) => Promise<void>;
}) {
  const [net, setNet] = useState<BlocklistNetwork | null>(null);
  const [saving, setSaving] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [blockingId, setBlockingId] = useState<string | null>(null);

  useEffect(() => {
    streamerBlocksApi
      .network()
      .then(setNet)
      .catch(() => setNet(null));
  }, []);

  const save = async (share: boolean, min: number) => {
    setSaving(true);
    try {
      setNet(await streamerBlocksApi.setNetwork(share, min));
      hudSound.click();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Не удалось сохранить'));
    } finally {
      setSaving(false);
    }
  };

  if (!net) return null;
  const list = showAll ? net.flagged : net.flagged.slice(0, 6);

  return (
    <section className="hud-panel flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-kick-soft text-peach" aria-hidden>
          <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M16 19a4 4 0 00-8 0M12 11a3 3 0 100-6 3 3 0 000 6zm7 8a3 3 0 00-3-3m1-4a2.5 2.5 0 000-5M5 19a3 3 0 013-3m-1-4a2.5 2.5 0 010-5" />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[15px] font-bold text-mist">
            Общий чёрный список
            <InfoTip title="Общий чёрный список">
              Стримеры сети делятся своими чёрными списками. Если твинка поймали у другого канала, вы увидите это в радаре
              и в списке ниже. Чужие причины блокировки и названия каналов не показываются — только сколько каналов его
              заблокировали. Не пускать автоматически — только если вы сами выберете порог.
            </InfoTip>
          </div>
          <div className="text-xs text-haze">
            В сети {net.members} {plural(net.members, 'канал', 'канала', 'каналов')}
            {net.share ? ' — вы участвуете' : ''}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={net.share}
          disabled={saving}
          onClick={() => void save(!net.share, net.min)}
          className={`inline-flex h-10 items-center gap-2.5 rounded-xl px-3.5 text-[13px] font-semibold transition-colors disabled:opacity-60 ${
            net.share ? 'bg-kick-soft text-mist' : 'bg-[var(--hud-bg-3)] text-haze hover:text-mist'
          }`}
        >
          Участвовать
          <span className={`relative h-6 w-10 rounded-full transition-colors ${net.share ? 'bg-kick' : 'bg-[var(--hud-bg-solid)]'}`} aria-hidden>
            <span className={`absolute top-1 h-4 w-4 rounded-full transition-all ${net.share ? 'left-5 bg-[var(--stv-on-accent)]' : 'left-1 bg-shade'}`} />
          </span>
        </button>
      </div>

      {!net.share ? (
        <p className="rounded-xl bg-[var(--hud-bg-3)] px-3.5 py-2.5 text-[13px] leading-relaxed text-haze">
          Включите, чтобы делиться своим чёрным списком и видеть, кого заблокировали другие каналы. Без вашего решения
          никто автоматически не теряет доступ — сначала это только подсказка в радаре.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium text-shade">
              Не пускать в розыгрыши и раздачи
              <InfoTip title="Порог">
                Если зрителя заблокировали столько других каналов сети, он не сможет войти в ваши розыгрыши и раздачи
                (как будто он в вашем чёрном списке). «Только показывать» — никого не блокирует, только подсказка в
                радаре.
              </InfoTip>
            </span>
            <div className="inline-flex flex-wrap gap-1 rounded-xl bg-[var(--hud-bg-3)] p-1">
              {THRESHOLDS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  disabled={saving}
                  onClick={() => void save(true, t.id)}
                  className={`h-8 rounded-lg px-3 text-xs font-semibold transition-colors ${
                    net.min === t.id ? 'bg-kick text-[var(--stv-on-accent)]' : 'text-haze hover:text-mist'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl bg-[var(--hud-bg-3)]">
            <div className="flex items-center px-3.5 py-2 text-[11px] font-medium text-shade">
              <span className="flex-1">Отмечены 2 и более каналами</span>
              <span>{net.flagged.length}</span>
            </div>
            {net.flagged.length === 0 ? (
              <div className="border-t border-white/[0.04] px-3.5 py-4 text-center text-xs text-haze">
                Пока никого — сеть только собирается
              </div>
            ) : (
              list.map((f) => (
                <div key={f.twitchUserId} className="flex items-center gap-3 border-t border-white/[0.04] px-3.5 py-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-mist">{f.twitchUsername}</span>
                  <span
                    className={`rounded-md px-2 py-0.5 font-num text-[11px] font-bold ${
                      f.channels >= 3 ? 'bg-[var(--color-danger-soft)] text-rose' : 'bg-kick-soft text-peach'
                    }`}
                  >
                    {f.channels} {plural(f.channels, 'канал', 'канала', 'каналов')}
                  </span>
                  {f.blockedByMe ? (
                    <span className="w-28 text-right text-[11px] text-shade">уже у вас</span>
                  ) : (
                    <button
                      type="button"
                      disabled={blockingId === f.twitchUserId}
                      onClick={async () => {
                        setBlockingId(f.twitchUserId);
                        try {
                          await onBlock(f.twitchUserId, f.twitchUsername, f.channels);
                          setNet((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  flagged: prev.flagged.map((x) => (x.twitchUserId === f.twitchUserId ? { ...x, blockedByMe: true } : x)),
                                }
                              : prev,
                          );
                        } catch {
                          /* ошибку уже показал тост */
                        } finally {
                          setBlockingId(null);
                        }
                      }}
                      className="h-8 w-28 rounded-lg bg-[var(--hud-bg-solid)] text-[12px] font-semibold text-haze transition-colors hover:text-rose disabled:opacity-50"
                    >
                      Заблокировать
                    </button>
                  )}
                </div>
              ))
            )}
            {net.flagged.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="w-full border-t border-white/[0.04] py-2 text-xs font-semibold text-haze transition-colors hover:text-mist"
              >
                {showAll ? 'Свернуть' : `Показать всех (${net.flagged.length})`}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
