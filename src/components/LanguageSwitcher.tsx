import { useTranslation } from 'react-i18next';

type Props = {
  className?: string;
  size?: 'sm' | 'md';
};

export function LanguageSwitcher({ className = '', size = 'sm' }: Props) {
  const { i18n, t } = useTranslation();
  const isRu = i18n.language === 'ru' || i18n.language.startsWith('ru');
  const pad = size === 'sm' ? 'px-2 py-1 text-[10px]' : 'px-3 py-1.5 text-xs';
  const base = 'rounded-md font-bold uppercase tracking-widest transition-colors';

  return (
    <div
      className={`inline-flex items-center gap-0.5 ${className}`}
      role="group"
      aria-label={t('languageSwitcher.ariaLabel')}
    >
      <button
        type="button"
        onClick={() => void i18n.changeLanguage('en')}
        className={`${base} ${pad} ${
          !isRu
            ? 'bg-twitch-purple/30 text-white'
            : 'bg-white/[0.04] text-zinc-500 hover:bg-white/[0.08] hover:text-zinc-300'
        }`}
        aria-pressed={!isRu}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => void i18n.changeLanguage('ru')}
        className={`${base} ${pad} ${
          isRu
            ? 'bg-twitch-purple/30 text-white'
            : 'bg-white/[0.04] text-zinc-500 hover:bg-white/[0.08] hover:text-zinc-300'
        }`}
        aria-pressed={isRu}
      >
        RU
      </button>
    </div>
  );
}
