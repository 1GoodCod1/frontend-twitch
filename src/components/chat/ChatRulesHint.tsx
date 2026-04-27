import { memo } from 'react';

interface ChatRulesHintProps {
  unifiedChat: boolean;
  entryMode: string;
  keyword: string;
}

export const ChatRulesHint = memo(function ChatRulesHint({ unifiedChat, entryMode, keyword }: ChatRulesHintProps) {
  if (unifiedChat) {
    return (
      <div className="shrink-0 border-b border-white/[0.08] bg-emerald-500/[0.08] px-4 py-2">
        <p className="text-xs text-zinc-400">Сообщения из чата по всем активным розыгрышам (разные ключевые слова).</p>
      </div>
    );
  }
  return (
    <div className="shrink-0 border-b border-white/[0.08] bg-emerald-500/[0.08] px-4 py-2">
      <p className="text-xs text-zinc-400">
        {entryMode === 'any_message' ? (
          <>Любое сообщение = 1 участие (равные шансы)</>
        ) : (
          <>
            Чтобы участвовать, напишите в чат: <span className="font-semibold text-accent">{keyword}</span>
          </>
        )}
      </p>
    </div>
  );
});
