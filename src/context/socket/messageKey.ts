import type { ChatMessage } from './types';

/**
 * Ключ для дедупликации сообщений. Группируем по пользователю + содержимому +
 * секунде времени: два одинаковых сообщения от одного и того же юзера в течение
 * секунды считаем дубликатом (это Twitch-spam-защита).
 */
export function getMessageKey(m: ChatMessage): string {
  const t =
    typeof m.timestamp === 'string'
      ? new Date(m.timestamp).getTime()
      : (m.timestamp as Date).getTime();
  return `${m.userId}\n${m.message}\n${Math.floor(t / 1000)}`;
}

/** Есть ли у сообщения какая-то информация о статусе участника. */
export function hasStatus(m: ChatMessage): boolean {
  return (
    m.eligible !== undefined ||
    m.alreadyParticipated !== undefined ||
    m.isParticipant !== undefined
  );
}

/**
 * Сообщение ждёт финальной eligibility от async-валидатора правил.
 * Помечаем такие ключи, чтобы chat-message-update c финальным
 * eligible/rejectionReason смог замёрджиться, даже если первое сообщение
 * уже имело статус (isParticipant=true, rejectionReason=«Проверяем…»).
 */
export function isPendingValidation(m: ChatMessage): boolean {
  return m.isParticipant === true && m.eligible === undefined;
}
