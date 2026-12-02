import { useTranslation } from 'react-i18next';
import { DrawSetupStage, DrumColumn, PublicGiveawayBackground, PublicGiveawayNav } from '../components/public-giveaway';
import { usePublicGiveawayPage } from '../hooks/usePublicGiveawayPage';

/** Этапы отбора: 01 настройки → 02 барабан. */
function DrawStepper({ stage }: { stage: 'setup' | 'drum' }) {
  const { t } = useTranslation();
  const steps = [
    { id: 'setup' as const, n: '01', label: t('publicGiveaway.stepSetup') },
    { id: 'drum' as const, n: '02', label: t('publicGiveaway.stepDrum') },
  ];
  return (
    <ol className="m-0 mx-auto flex w-fit list-none items-center gap-1.5 rounded-full border border-line/80 bg-plum/80 p-1.5">
      {steps.map((s, i) => {
        const active = s.id === stage;
        const done = stage === 'drum' && s.id === 'setup';
        return (
          <li key={s.id} className="flex items-center gap-1.5">
            {i > 0 && <span className="px-1 font-num text-xs text-shade" aria-hidden>→</span>}
            <span
              aria-current={active ? 'step' : undefined}
              className={`flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-4 text-[13px] font-semibold transition-colors ${
                active ? 'bg-mist text-canvas' : 'text-haze'
              }`}
            >
              <span
                className={`grid h-6 w-6 place-items-center rounded-full font-num text-[10px] font-bold ${
                  active || done ? 'bg-kick text-[var(--stv-on-accent)]' : 'bg-veil text-shade'
                }`}
              >
                {done ? '✓' : s.n}
              </span>
              {s.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function PublicGiveawayPage() {
  const page = usePublicGiveawayPage();
  const stage = page.hasActive ? 'drum' : 'setup';

  return (
    <div className="vl relative min-h-screen overflow-x-hidden">
      <PublicGiveawayBackground />

      <div className="relative z-10 flex min-h-screen flex-col">
        <PublicGiveawayNav />

        <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 px-5 py-4 sm:px-8 sm:py-5">
          <DrawStepper stage={stage} />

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
