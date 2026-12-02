import { useTranslation } from 'react-i18next';

type Props = {
  className?: string;
  size?: 'sm' | 'md';
  /** violet — панель стримера, soft — публичная тема, inline — текст в строке ссылок. */
  tone?: 'violet' | 'soft' | 'inline';
};

export function LanguageSwitcher({ className = '', size = 'sm', tone = 'violet' }: Props) {
  const { i18n, t } = useTranslation();
  const isRu = i18n.language === 'ru' || i18n.language.startsWith('ru');

  if (tone === 'inline') {
    const item = (activeState: boolean) =>
      `text-xs transition-colors sm:text-sm ${activeState ? 'text-mist' : 'text-shade hover:text-haze'}`;
    return (
      <span className={`inline-flex items-center gap-x-4 ${className}`} role="group" aria-label={t('languageSwitcher.ariaLabel')}>
        <button type="button" onClick={() => void i18n.changeLanguage('en')} className={item(!isRu)} aria-pressed={!isRu}>
          EN
        </button>
        <span className="select-none text-shade/60" aria-hidden>
          ·
        </span>
        <button type="button" onClick={() => void i18n.changeLanguage('ru')} className={item(isRu)} aria-pressed={isRu}>
          RU
        </button>
      </span>
    );
  }

  if (tone === 'soft') {
    const item = (activeState: boolean) =>
      `rounded-full px-3 py-1 font-num text-[11px] uppercase tracking-[0.12em] transition-colors ${
        activeState ? 'bg-mist/10 text-mist' : 'text-shade hover:text-haze'
      }`;
    return (
      <div
        className={`inline-flex items-center rounded-full border border-mist/[0.07] p-0.5 ${className}`}
        role="group"
        aria-label={t('languageSwitcher.ariaLabel')}
      >
        <button type="button" onClick={() => void i18n.changeLanguage('en')} className={item(!isRu)} aria-pressed={!isRu}>
          EN
        </button>
        <button type="button" onClick={() => void i18n.changeLanguage('ru')} className={item(isRu)} aria-pressed={isRu}>
          RU
        </button>
      </div>
    );
  }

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
            ? 'bg-kick/20 text-ink ring-1 ring-kick/35'
            : 'bg-raised/60 text-ink-faint hover:bg-raised hover:text-ink-muted'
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
            ? 'bg-kick/20 text-ink ring-1 ring-kick/35'
            : 'bg-raised/60 text-ink-faint hover:bg-raised hover:text-ink-muted'
        }`}
        aria-pressed={isRu}
      >
        RU
      </button>
    </div>
  );
}
