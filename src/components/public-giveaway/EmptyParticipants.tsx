import { panel } from './publicGiveawayUi';
import { UsersEmptyIcon } from './PublicGiveawayIcons';

interface EmptyParticipantsProps {
  title: string;
  hint: string;
}

export function EmptyParticipants({ title, hint }: EmptyParticipantsProps) {
  return (
    <div className={`${panel} flex flex-1 flex-col items-center justify-center gap-5 border-dashed py-16`}>
      <span className="grid h-16 w-16 place-items-center rounded-full bg-lilac/12 text-lilac">
        <UsersEmptyIcon className="h-7 w-7" />
      </span>
      <h2 className="vl-display text-[1.3rem] font-semibold text-mist">{title}</h2>
      <p className="max-w-sm text-center text-sm leading-relaxed text-shade">{hint}</p>
    </div>
  );
}
