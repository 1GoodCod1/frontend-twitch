import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ControlPanel,
  ParticipantsSection,
  PublicGiveawayBackground,
  PublicGiveawayNav,
} from '../components/public-giveaway';
import { usePublicGiveawayPage } from '../hooks/usePublicGiveawayPage';

/**
 * Экран отбора: пульт горизонтальной полосой сверху, всё остальное место —
 * участникам. На стриме важен именно список, поэтому он занимает всю ширину.
 */
export default function PublicGiveawayPage() {
  const { t } = useTranslation();
  const page = usePublicGiveawayPage();

  return (
    <div className="vl relative min-h-screen overflow-x-hidden lg:h-screen lg:overflow-hidden">
      <PublicGiveawayBackground />

      <div className="relative z-10 flex min-h-screen flex-col lg:h-screen lg:min-h-0">
        <PublicGiveawayNav />

        <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-4 px-5 py-5 sm:px-8 sm:py-6 lg:min-h-0">
          <ControlPanel
            channel={page.channel}
            onChannelChange={page.setChannel}
            entryMode={page.entryMode}
            onEntryModeChange={page.setEntryMode}
            keyword={page.keyword}
            onKeywordChange={page.setKeyword}
            keyword2={page.keyword2}
            onKeyword2Change={page.setKeyword2}
            doubleMode={page.doubleMode}
            onDoubleModeChange={page.handleDoubleModeChange}
            durationMin={page.durationMin}
            onDurationMinChange={page.setDurationMin}
            winnersCount={page.winnersCount}
            onWinnersCountChange={page.setWinnersCount}
            hasActive={page.hasActive}
            isStarting={page.isStarting}
            onSubmit={page.handleStart}
            activeGiveaways={page.giveaways}
            entryClosed={page.entryClosed}
            honeypotRef={page.honeypotRef}
          />

          <ParticipantsSection
            giveaways={page.giveaways}
            hasActive={page.hasActive}
            onStopOne={page.handleStopOne}
            onEntryEnded={page.handleEntryEnded}
            isStopping={page.isStopping}
          />

          <p className="shrink-0 text-center">
            <Link to="/" className="text-[13px] text-shade transition-colors hover:text-peach">
              {t('publicGiveaway.aboutLink')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
