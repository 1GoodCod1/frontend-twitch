import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { ChatBadges } from './ChatBadges';
import { ChatMessageBody } from './ChatMessageBody';
import type { ChatMessage } from './types';
import { readableNickColor } from '../../utils/chatAssets';

/**
 * Строка чата — всё в одну строку: время, ✓ / ✗, значки, ник, текст и в конце короткие плашки
 * (кулдаун, почему не прошёл). Плашки — только у последнего сообщения зрителя, чтобы не повторялись.
 * Все пропсы — примитивы или стабильные ссылки: memo не перерисовывает старые строки на каждое новое сообщение.
 */

/** participating — участвует, rejected — не прошёл правила, none — просто пишет (или розыгрыша нет) */
export type RowStatus = 'participating' | 'rejected' | 'none';

interface ChatMessageRowProps {
  message: ChatMessage;
  status: RowStatus;
  /** Идёт розыгрыш — показываем ✓ / ✗ у каждого */
  active: boolean;
  top: number;
  measureRef: (el: Element | null) => void;
  index: number;
  badgeMap?: Record<string, string>;
  emotes?: Map<string, string>;
  /** Кулдаун: когда выиграл (мс) и длина кулдауна в часах — только у последнего сообщения зрителя */
  cdWonAt?: number;
  cdHours?: number;
  /** Текущая минута — чтобы плашка КД тикала (меняется раз в минуту только у строк с КД) */
  cdNow?: number;
  /** Почему не прошёл — только у последнего сообщения зрителя */
  rejections?: { giveawayId: string; reason: string }[];
  slotOf?: (giveawayId: string) => string;
}

/** Сколько осталось — до минуты: «5 д 4 ч 12 мин», «3 ч 5 мин», «12 мин» (нулевые части не пишем) */
function hm(ms: number): string {
  const total = Math.max(1, Math.ceil(ms / 60_000));
  const d = Math.floor(total / 1440);
  const h = Math.floor((total % 1440) / 60);
  const m = total % 60;
  return [d ? `${d} д` : '', h ? `${h} ч` : '', m ? `${m} мин` : ''].filter(Boolean).join(' ') || '1 мин';
}

function hhmm(ts: string | Date): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Кулдаун-причина с сервера дублирует плашку КД — в плашке «не прошёл» её не повторяем */
const isCooldownReason = (r: string) => /^кулдаун/i.test(r.trim());

export const ChatMessageRow = memo(function ChatMessageRow({
  message,
  status,
  active,
  top,
  measureRef,
  index,
  badgeMap,
  emotes,
  cdWonAt,
  cdHours,
  cdNow,
  rejections,
  slotOf,
}: ChatMessageRowProps) {
  const { t } = useTranslation();
  const nickColor = readableNickColor(message.userColor, message.username);
  const cdLeft = cdWonAt && cdHours ? cdWonAt + cdHours * 3_600_000 - (cdNow ?? Date.now()) : 0;
  // Каждое правило — своя плашка: «Возраст аккаунта · 4 дн — нужно от 30 дн»
  const reasons = (rejections ?? []).flatMap((r) =>
    r.reason
      .split(';')
      .map((x) => x.trim())
      .filter((x) => x && !(cdLeft > 0 && isCooldownReason(x)))
      .map((x, i) => {
        const at = x.indexOf(':');
        return { key: `${r.giveawayId}-${i}`, giveawayId: r.giveawayId, label: at > 0 ? x.slice(0, at).trim() : '', text: at > 0 ? x.slice(at + 1).trim() : x };
      }),
  );

  return (
    <div
      data-index={index}
      ref={measureRef}
      style={{ position: 'absolute', top, left: 0, right: 0 }}
      className="chat-row group px-3 py-[3px] text-[13.5px] leading-[21px] hover:bg-white/[0.035]"
    >
      {/* Время, метка и ник не разрываются: длинное слово уходит на следующую строку целиком */}
      <span className="whitespace-nowrap [overflow-wrap:normal]">
        <span className="mr-1.5 align-[1px] font-num text-[10px] tabular-nums text-white/30">{hhmm(message.timestamp)}</span>
        {active && (
          <StatusMark
            status={status}
            title={status === 'participating' ? t('chat.statusParticipating') : status === 'rejected' ? t('chat.notPassed') : 'Не участвует'}
          />
        )}
        {message.badges && message.badges.length > 0 ? <ChatBadges badges={message.badges} badgeMap={badgeMap} /> : null}
        <span className="font-bold" style={{ color: nickColor }}>
          {message.username}
        </span>
        <span className="mr-1 text-white/60">:</span>
      </span>
      {/* Слово длиннее 40 символов (спам, ссылка) рвём по буквам, чтобы оно шло сразу за ником */}
      <span className={`text-[#efeff1] ${/\S{40,}/.test(message.message) ? 'break-all' : ''}`}>
        <ChatMessageBody message={message.message} parts={message.messageParts} emotes={emotes} />
      </span>

      {cdLeft > 0 && (
        <span
          className="chat-chip ml-1.5 bg-[rgba(255,201,74,0.12)] text-[#ffc94a]"
          title={`Выиграл недавно — снова сможет участвовать через ${hm(cdLeft)}`}
        >
          КД · {hm(cdLeft)}
        </span>
      )}
      {reasons.map((r) => {
        const slot = slotOf?.(r.giveawayId);
        return (
          // Как плашка КД: компактная, тонированная, жирная, в одну строку; полный текст — в подсказке
          <span
            key={r.key}
            className="chat-chip ml-1.5 max-w-full bg-[rgba(255,70,85,0.13)] text-[#ff6b78]"
            title={`${slot ? `Розыгрыш ${slot}: ` : ''}${r.label ? `${r.label}: ` : ''}${r.text}`}
          >
            <span className="truncate">
              {slot ? `${slot} · ` : ''}
              {r.label ? `${r.label} · ` : ''}
              {r.text}
            </span>
          </span>
        );
      })}
    </div>
  );
});

function StatusMark({ status, title }: { status: RowStatus; title: string }) {
  if (status === 'participating') {
    return (
      <span className="chat-mark is-in" title={title} aria-label={title}>
        <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.9} aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.6 6.2 5 8.5 9.5 3.7" />
        </svg>
      </span>
    );
  }
  const rejected = status === 'rejected';
  return (
    <span
      className={`chat-mark ${rejected ? 'is-out' : 'is-idle'}`}
      title={title}
      aria-label={title}
    >
      <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.9} aria-hidden>
        <path strokeLinecap="round" d="M3.8 3.8l4.4 4.4M8.2 3.8l-4.4 4.4" />
      </svg>
    </span>
  );
}
