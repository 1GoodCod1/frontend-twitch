import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ControlPanel,
  ParticipantsSection,
  PublicGiveawayBackground,
  PublicGiveawayNav,
} from '../components/public-giveaway';
import { usePublicGiveawayPage } from '../hooks/usePublicGiveawayPage';

export default function PublicGiveawayPage() {
  const { t } = useTranslation();
  const page = usePublicGiveawayPage();

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#101119] text-zinc-300 lg:h-screen lg:overflow-hidden">
      <PublicGiveawayBackground />

      <div className="relative z-10 flex min-h-screen flex-col lg:h-screen lg:min-h-0">
        <PublicGiveawayNav />

        <div className="container mx-auto flex w-full max-w-[1400px] flex-1 flex-col px-4 py-6 sm:px-8 sm:py-9 lg:min-h-0">
          <div className="grid flex-1 grid-cols-1 gap-6 lg:min-h-0 lg:grid-cols-[minmax(0,380px)_1fr]">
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
              onStopAll={page.handleStopAll}
              activeGiveaways={page.giveaways}
              entryClosed={page.entryClosed}
              honeypotRef={page.honeypotRef}
            />

            <ParticipantsSection
              giveaways={page.giveaways}
              hasActive={page.hasActive}
              onStopOne={page.handleStopOne}
              onEntryEnded={page.handleEntryEnded}
            />
          </div>

          <p className="mt-6 shrink-0 text-center text-xs text-zinc-500">
            <Link to="/welcome" className="hover:text-zinc-300">
              {t('publicGiveaway.aboutLink')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
