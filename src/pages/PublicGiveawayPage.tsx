import {
  ControlPanel,
  ParticipantsSection,
  PublicGiveawayBackground,
  PublicGiveawayNav,
} from '../components/public-giveaway';
import { usePublicGiveawayPage } from '../hooks/usePublicGiveawayPage';

export default function PublicGiveawayPage() {
  const page = usePublicGiveawayPage();

  return (
    <div className="vl relative min-h-screen overflow-x-hidden lg:h-screen lg:overflow-hidden">
      <PublicGiveawayBackground />

      <div className="relative z-10 flex min-h-screen flex-col lg:h-screen lg:min-h-0">
        <PublicGiveawayNav />

        <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-4 px-5 py-5 sm:px-8 sm:py-6 lg:min-h-0 lg:flex-row">
          <div className="w-full shrink-0 lg:w-[24rem]">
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
          </div>

          <ParticipantsSection
            giveaways={page.giveaways}
            hasActive={page.hasActive}
            onStopOne={page.handleStopOne}
            onEntryEnded={page.handleEntryEnded}
            isStopping={page.isStopping}
          />
        </div>
      </div>
    </div>
  );
}
