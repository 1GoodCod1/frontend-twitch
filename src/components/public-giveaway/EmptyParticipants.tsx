import { panel } from './publicGiveawayUi';
import { UsersEmptyIcon } from './PublicGiveawayIcons';

interface EmptyParticipantsProps {
  title: string;
  hint: string;
}

export function EmptyParticipants({ title, hint }: EmptyParticipantsProps) {
  return (
    <div className={`${panel} vl-stage relative flex flex-1 flex-col items-center justify-center gap-4 overflow-hidden border-dashed py-16`}>
      <UsersEmptyIcon className="relative h-10 w-10 text-peach" />
      <h2 className="vl-display relative text-[1.25rem] font-semibold text-mist">{title}</h2>
      <p className="relative max-w-sm px-6 text-center text-sm leading-relaxed text-haze">{hint}</p>
    </div>
  );
}
