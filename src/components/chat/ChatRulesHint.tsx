import { memo } from 'react';
import { useTranslation } from 'react-i18next';

interface ChatRulesHintProps {
  unifiedChat: boolean;
  entryMode: string;
  keyword: string;
}

export const ChatRulesHint = memo(function ChatRulesHint({ unifiedChat, entryMode, keyword }: ChatRulesHintProps) {
  const { t } = useTranslation();
  if (unifiedChat) {
    return (
      <div className="shrink-0 border-b border-white/[0.08] bg-emerald-500/[0.08] px-4 py-2">
        <p className="text-xs text-zinc-400">{t('chat.rulesMixed')}</p>
      </div>
    );
  }
  return (
    <div className="shrink-0 border-b border-white/[0.08] bg-emerald-500/[0.08] px-4 py-2">
      <p className="text-xs text-zinc-400">
        {entryMode === 'any_message' ? (
          <>{t('chat.rulesAny')}</>
        ) : (
          <>
            {t('chat.rulesKeyword')} <span className="font-semibold text-accent">{keyword}</span>
          </>
        )}
      </p>
    </div>
  );
});
