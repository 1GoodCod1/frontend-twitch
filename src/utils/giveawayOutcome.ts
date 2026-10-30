export function giveawayOutcomeLabel(
  event: { status?: string; rerollReason?: string | null; wonAt?: string | Date },
  t: (key: string) => string,
): string {
  if (event.status === 'BLOCKED') return t('winnerModal.outcomeBlocked');
  if (event.status === 'REROLLED') {
    const reason =
      event.rerollReason === 'COOLDOWN'
        ? t('winnerModal.reasonCooldown')
        : event.rerollReason === 'TWINK'
          ? t('winnerModal.reasonTwink')
          : event.rerollReason === 'NO_RESPONSE'
            ? t('winnerModal.reasonNoResponse')
            : event.rerollReason === 'SUSPICIOUS'
              ? t('winnerModal.reasonSuspicious')
              : '';
    return reason ? `${t('winnerModal.outcomeRerolled')} · ${reason}` : t('winnerModal.outcomeRerolled');
  }
  return t('winnerModal.outcomeWon');
}
