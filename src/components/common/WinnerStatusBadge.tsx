import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { WinnerStatus, type Winner } from '../../api/winners.api';

export type WinnerOutcomeStatus = WinnerStatus | 'WON' | 'REROLLED' | 'BLOCKED' | string;
export type WinnerRerollReason = Winner['rerollReason'] | 'COOLDOWN' | 'TWINK' | 'NO_RESPONSE' | 'SUSPICIOUS' | string | null;

interface WinnerStatusBadgeProps {
  status?: WinnerOutcomeStatus;
  rerollReason?: WinnerRerollReason;
  className?: string;
  showDot?: boolean;
  size?: 'xs' | 'sm' | 'md';
}

export interface StatusStyleMeta {
  label: string;
  badgeClass: string;
  dotClass: string;
  textClass: string;
}

export function getStatusStyleMeta(
  status: WinnerOutcomeStatus | undefined,
  rerollReason: WinnerRerollReason | undefined,
  t: TFunction,
): StatusStyleMeta {
  if (status === WinnerStatus.BLOCKED || status === 'BLOCKED') {
    return {
      label: t('winnersHistory.statusBlocked', 'В блоке'),
      badgeClass: 'border-rose-500/30 bg-rose-500/10 text-rose-300 shadow-rose-950/20',
      dotClass: 'bg-rose-400',
      textClass: 'text-rose-300',
    };
  }

  if (status === WinnerStatus.REROLLED || status === 'REROLLED') {
    const prefix = t('winnersHistory.statusRerolled', 'Реролл');
    switch (rerollReason) {
      case 'COOLDOWN': {
        const reasonText = t('winnersHistory.rerollReasonCooldown', 'Кулдаун');
        return {
          label: `${prefix} · ${reasonText}`,
          badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-300 shadow-amber-950/20',
          dotClass: 'bg-amber-400',
          textClass: 'text-amber-300',
        };
      }
      case 'NO_RESPONSE': {
        const reasonText = t('winnersHistory.rerollReasonNoResponse', 'Не ответил');
        return {
          label: `${prefix} · ${reasonText}`,
          badgeClass: 'border-orange-500/30 bg-orange-500/10 text-orange-300 shadow-orange-950/20',
          dotClass: 'bg-orange-400',
          textClass: 'text-orange-300',
        };
      }
      case 'SUSPICIOUS': {
        const reasonText = t('winnersHistory.rerollReasonSuspicious', 'Подозрительный аккаунт');
        return {
          label: `${prefix} · ${reasonText}`,
          badgeClass: 'border-purple-500/30 bg-purple-500/10 text-purple-300 shadow-purple-950/20',
          dotClass: 'bg-purple-400',
          textClass: 'text-purple-300',
        };
      }
      case 'TWINK': {
        const reasonText = t('winnersHistory.rerollReasonTwink', 'Твинк');
        return {
          label: `${prefix} · ${reasonText}`,
          badgeClass: 'border-rose-500/30 bg-rose-500/10 text-rose-300 shadow-rose-950/20',
          dotClass: 'bg-rose-400',
          textClass: 'text-rose-300',
        };
      }
      default: {
        return {
          label: prefix,
          badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-300 shadow-amber-950/20',
          dotClass: 'bg-amber-400',
          textClass: 'text-amber-300',
        };
      }
    }
  }

  // Default: WON
  return {
    label: t('winnersHistory.statusWon', 'Выиграл'),
    badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400 shadow-emerald-950/20',
    dotClass: 'bg-emerald-400',
    textClass: 'text-emerald-400',
  };
}

export function WinnerStatusBadge({
  status = WinnerStatus.WON,
  rerollReason,
  className = '',
  showDot = true,
  size = 'sm',
}: WinnerStatusBadgeProps) {
  const { t } = useTranslation();
  const meta = getStatusStyleMeta(status, rerollReason, t);

  const sizeClasses = {
    xs: 'px-1.5 py-0.5 text-[9px] gap-1',
    sm: 'px-2 py-0.5 text-[10px] gap-1.5',
    md: 'px-2.5 py-1 text-xs gap-1.5',
  }[size];

  const dotSizeClasses = {
    xs: 'h-1 w-1',
    sm: 'h-1.5 w-1.5',
    md: 'h-2 w-2',
  }[size];

  return (
    <span
      className={`inline-flex shrink-0 max-w-full items-center rounded-full border font-medium transition-colors ${meta.badgeClass} ${sizeClasses} ${className}`}
      title={meta.label}
    >
      {showDot && (
        <span
          className={`shrink-0 rounded-full ${meta.dotClass} ${dotSizeClasses}`}
          aria-hidden="true"
        />
      )}
      <span className="truncate">{meta.label}</span>
    </span>
  );
}
