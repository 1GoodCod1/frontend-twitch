import { useTranslation } from 'react-i18next';

type Props = {
  className?: string;
  size?: 'sm' | 'md';
};

export function LanguageSwitcher({ className = '', size = 'sm' }: Props) {
  const { i18n, t } = useTranslation();
  const isRu = i18n.language === 'ru' || i18n.language.startsWith('ru');
  const pad = size === 'sm' ? 'px-2 py-1 text-[10px]' : 'px-3 py-1.5 text-xs';
  const base =
    'rounded-lg font-bold uppercase tracking-widest transition-colors border border-white/[0.08]';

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
            ? 'bg-twitch-purple/25 text-white border-twitch-purple/35'
            : 'bg-transparent text-zinc-500 hover:text-zinc-300'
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
            ? 'bg-twitch-purple/25 text-white border-twitch-purple/35'
            : 'bg-transparent text-zinc-500 hover:text-zinc-300'
        }`}
        aria-pressed={isRu}
      >
        RU
      </button>
    </div>
  );
}
