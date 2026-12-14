import type { TFunction } from 'i18next';
export function giveawayOutcomeLabel(
  event: { status?: string; rerollReason?: string | null; wonAt?: string | Date },
  t: TFunction,
): string {
  if (event.status === 'BLOCKED') return t('winnerModal.outcomeBlocked', 'Заблокирован');
  if (event.status === 'REROLLED') {
    const reason =
      event.rerollReason === 'COOLDOWN'
        ? t('winnerModal.reasonCooldown', 'Кулдаун')
        : event.rerollReason === 'TWINK'
          ? t('winnerModal.reasonTwink', 'Твинк')
          : event.rerollReason === 'NO_RESPONSE'
            ? t('winnerModal.reasonNoResponse', 'Не ответил')
            : event.rerollReason === 'SUSPICIOUS'
              ? t('winnerModal.reasonSuspicious', 'Подозрительный аккаунт')
              : '';
    return reason
      ? `${t('winnerModal.outcomeRerolled', 'Реролл')} · ${reason}`
      : t('winnerModal.outcomeRerolled', 'Реролл');
  }
  return t('winnerModal.outcomeWon', 'Выигрыш');
}

export function giveawayOutcomeColorClass(
  event: { status?: string; rerollReason?: string | null } | null | undefined,
): { text: string; bg: string; border: string; dot: string } {
  if (!event) {
    return {
      text: 'text-mist',
      bg: 'bg-veil/50',
      border: 'border-line',
      dot: 'bg-shade',
    };
  }

  if (event.status === 'BLOCKED') {
    return {
      text: 'text-rose-400',
      bg: 'bg-rose-500/10',
      border: 'border-rose-500/30',
      dot: 'bg-rose-500',
    };
  }

  if (event.status === 'REROLLED') {
    switch (event.rerollReason) {
      case 'COOLDOWN':
        return {
          text: 'text-amber-300',
          bg: 'bg-amber-500/10',
          border: 'border-amber-500/30',
          dot: 'bg-amber-400',
        };
      case 'NO_RESPONSE':
        return {
          text: 'text-orange-300',
          bg: 'bg-orange-500/10',
          border: 'border-orange-500/30',
          dot: 'bg-orange-400',
        };
      case 'SUSPICIOUS':
        return {
          text: 'text-purple-300',
          bg: 'bg-purple-500/10',
          border: 'border-purple-500/30',
          dot: 'bg-purple-400',
        };
      case 'TWINK':
        return {
          text: 'text-rose-300',
          bg: 'bg-rose-500/10',
          border: 'border-rose-500/30',
          dot: 'bg-rose-400',
        };
      default:
        return {
          text: 'text-amber-300',
          bg: 'bg-amber-500/10',
          border: 'border-amber-500/30',
          dot: 'bg-amber-400',
        };
    }
  }

  // WON
  return {
    text: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/30',
    dot: 'bg-emerald-400',
  };
}
