import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BentoBadge, BentoTile, type BentoSize } from '../components/BentoTile';
import { publicApi } from '../api/public.api';
import { GiveawayStatus } from '../api/giveaways.api';
import { useAuthStore } from '../store/authStore';
import { useGiveawaysStore } from '../store/giveawaysStore';
import { HUB_EVENTS } from '../utils/streamerHubEvents';
import { STREAMER_SECTIONS, type StreamerSectionId } from '../components/streamer/streamerSections';
import { CabinetArt } from '../components/streamer/CabinetArt';

/** Место и высота картинки на плитке (высота — доля плитки, чтобы не залезать на заголовок и стрелку) */
const TILES: Partial<Record<StreamerSectionId, { size?: BentoSize; artClass: string }>> = {
  giveaways: { size: 'hero', artClass: 'bottom-5 right-5 h-[52%] lg:bottom-6 lg:right-7' },
  winners: { size: 'wide', artClass: 'bottom-3 right-20 h-[66%]' },
  payouts: { artClass: 'bottom-3 right-4 h-[56%]' },
  auction: { artClass: 'bottom-3 right-3 h-[52%]' },
  skins: { size: 'wide', artClass: 'bottom-4 right-14 h-[58%]' },
  airdrop: { artClass: 'bottom-3 right-5 h-[58%]' },
  bot: { artClass: 'bottom-3 right-4 h-[56%]' },
  commands: { artClass: 'bottom-3 right-4 h-[54%]' },
  blocklist: { artClass: 'bottom-3 right-5 h-[58%]' },
  page: { artClass: 'bottom-3 right-6 h-[58%]' },
  assistant: { artClass: 'bottom-3 right-4 h-[58%]' },
};

export default function StreamerHomePage() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const giveaways = useGiveawaysStore((s) => s.giveaways);
  const fetchGiveaways = useGiveawaysStore((s) => s.fetchGiveaways);
  const [live, setLive] = useState<boolean | null>(null);

  useEffect(() => {
    void fetchGiveaways();
  }, [fetchGiveaways]);

  useEffect(() => {
    if (!user?.twitchChannelId) return;
    publicApi
      .getStreamLive(user.twitchChannelId)
      .then((s) => setLive(!!s.live))
      .catch(() => setLive(false));
  }, [user?.twitchChannelId]);

  const running = (Array.isArray(giveaways) ? giveaways : []).filter((g) => g.status === GiveawayStatus.ACTIVE).length;
  const name = user?.displayName || user?.twitchChannelName || '';
  const login = (user?.twitchUsername || user?.twitchChannelName || '').toLowerCase();

  return (
    <div className="vl-scroll h-full overflow-y-auto px-4 pb-8 pt-6">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
        {/* Приветствие: только статус — настройки и выход в меню аватара на «острове» */}
        <div className="vl-rise flex flex-wrap items-end justify-between gap-x-6 gap-y-2 px-1">
          <h2 className="text-[clamp(28px,3.4vw,40px)] font-extrabold leading-none tracking-tight text-mist">
            {t('streamerHub.hello', { name })}
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-[13px] font-semibold">
            {live !== null && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 ${
                  live ? 'bg-[#eb0400] text-white' : 'bg-[var(--hud-bg-solid)] text-shade'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${live ? 'animate-pulse bg-white' : 'bg-shade'}`} />
                {live ? t('streamerHub.live') : t('streamerHub.offline')}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STREAMER_SECTIONS.filter((s) => TILES[s.id] && (s.id !== 'page' || login)).map((s) => {
            const tile = TILES[s.id]!;
            const common = {
              title: t(`streamerHub.t_${s.id}`),
              hint: t(`streamerHub.h_${s.id}`),
              size: tile.size,
              artClass: tile.artClass,
              art: <CabinetArt icon={s.icon} className="h-full" />,
              badge:
                s.id === 'giveaways' && running > 0 ? (
                  <BentoBadge live>{t('streamerHub.running', { n: running })}</BentoBadge>
                ) : undefined,
            };
            if (s.action === 'assistant')
              return <BentoTile key={s.id} {...common} onClick={() => window.dispatchEvent(new Event(HUB_EVENTS.assistant))} />;
            if (s.href) return <BentoTile key={s.id} {...common} href={s.href(login)} />;
            return <BentoTile key={s.id} {...common} to={s.path} />;
          })}
        </div>
      </div>
    </div>
  );
}
