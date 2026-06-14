import { UsersEmptyIcon } from './PublicGiveawayIcons';

interface EmptyParticipantsProps {
  hint: string;
}

export function EmptyParticipants({ hint }: EmptyParticipantsProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 opacity-40">
      <span className="grid h-16 w-16 place-items-center rounded-lg bg-white/[0.03]">
        <UsersEmptyIcon className="h-8 w-8 text-zinc-500" />
      </span>
      <p className="max-w-[17rem] text-center text-sm">{hint}</p>
    </div>
  );
}
