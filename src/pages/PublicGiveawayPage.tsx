import { DrawSetupStage, DrumColumn, PublicGiveawayBackground, PublicGiveawayNav } from '../components/public-giveaway';
import { usePublicGiveawayPage } from '../hooks/usePublicGiveawayPage';

export default function PublicGiveawayPage() {
  const page = usePublicGiveawayPage();
  const stage = page.hasActive ? 'drum' : 'setup';

  return (
    <div className="vl relative min-h-screen overflow-x-hidden">
      <PublicGiveawayBackground />

      <div className="relative z-10 flex min-h-screen flex-col">
        <PublicGiveawayNav />

        <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 px-5 py-4 sm:px-8 sm:py-5">
          {stage === 'setup' ? (
            <DrawSetupStage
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
              isStarting={page.isStarting}
              onSubmit={page.handleStart}
              honeypotRef={page.honeypotRef}
            />
          ) : (
            <div className={`grid flex-1 items-center gap-8 ${page.giveaways.length > 1 ? 'xl:grid-cols-2' : ''}`}>
              {page.giveaways.map((g) => (
                <DrumColumn
                  key={g.id}
                  giveaway={g}
                  compact={page.giveaways.length > 1}
                  onStop={() => page.handleStopOne(g)}
                  onEntryEnded={page.handleEntryEnded}
                  isStopping={page.isStopping}
                />
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
