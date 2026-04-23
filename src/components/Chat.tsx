import { useEffect, useRef, useMemo, useCallback, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useSocket, type ChatMessage, type ChatMessagePart } from '../hooks/useSocket';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import LottieChatIcon from './LottieChatIcon';
import { glassPanelEmeraldAccent } from './streamer-dashboard/dashboardUi';
import {
  twitchBadgeLabel,
  twitchEmoteImageUrl,
  twitchGlobalBadgeImageUrl,
} from '../utils/twitchChatRich';
import { formatParticipantCount, participantCountNumberClassChat } from '../utils/participantCountUi';

const BADGE_SORT_ORDER = [
  'broadcaster',
  'moderator',
  'vip',
  'subscriber',
  'founder',
  'partner',
  'premium',
  'turbo',
  'staff',
  'admin',
  'global_mod',
  'artist-badge',
  'artist',
  'no_audio',
  'no_video',
];

function sortBadges(badges: { name: string; version: string }[]) {
  return [...badges].sort((a, b) => {
    const la = a.name.toLowerCase();
    const lb = b.name.toLowerCase();
    const ia = BADGE_SORT_ORDER.indexOf(la);
    const ib = BADGE_SORT_ORDER.indexOf(lb);
    if (ia !== -1 || ib !== -1) {
      return (ia === -1 ? 1000 : ia) - (ib === -1 ? 1000 : ib);
    }
    return la.localeCompare(lb);
  });
}

function ChatBadgeItem({
  b,
  imageUrl,
  label,
}: {
  b: { name: string; version: string };
  imageUrl: string | null;
  label: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const title = `${b.name} ${b.version}`;

  if (!imageUrl || imgFailed) {
    return (
      <span
        title={title}
        className="inline-flex h-[18px] min-w-[1.35rem] max-w-[4.5rem] items-center justify-center truncate rounded border border-white/15 bg-zinc-800/90 px-0.5 text-[9px] font-semibold leading-none text-zinc-300"
      >
        {label}
      </span>
    );
  }

  return (
    <img
      src={imageUrl}
      alt=""
      title={title}
      className="h-[18px] w-[18px] shrink-0 object-contain"
      loading="lazy"
      onError={() => setImgFailed(true)}
    />
  );
}

function ChatEmote({ emoteId, name }: { emoteId: string; name: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="rounded bg-zinc-700/80 px-0.5 text-zinc-300" title={name}>
        {name}
      </span>
    );
  }
  return (
    <img
      src={twitchEmoteImageUrl(emoteId)}
      alt={name}
      title={name}
      className="mx-px inline-block h-7 max-h-7 w-auto max-w-[120px] align-middle object-contain"
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

function ChatBadges({ badges }: { badges: { name: string; version: string }[] }) {
  const sorted = sortBadges(badges);
  return (
    <span className="mr-0.5 inline-flex flex-wrap items-center gap-0.5 align-middle">
      {sorted.map((b) => (
        <ChatBadgeItem
          key={`${b.name}-${b.version}`}
          b={b}
          imageUrl={twitchGlobalBadgeImageUrl(b.name, b.version)}
          label={twitchBadgeLabel(b.name)}
        />
      ))}
    </span>
  );
}

function ChatMessageBody({ message, parts }: { message: string; parts?: ChatMessagePart[] }) {
  if (!parts?.length) {
    return <span className="break-words text-zinc-300 whitespace-pre-wrap">{message}</span>;
  }
  return (
    <span className="inline align-middle">
      {parts.map((p, i) => {
        if (p.type === 'text') {
          return (
            <span key={i} className="break-words text-zinc-300 whitespace-pre-wrap">
              {p.text}
            </span>
          );
        }
        if (p.type === 'emote') {
          return (
            <ChatEmote key={i} emoteId={p.id} name={p.name} />
          );
        }
        return (
          <span key={i} className="inline font-semibold text-amber-300/95" title={`${p.amount} bits`}>
            <span className="capitalize">{p.name}</span>
            {p.amount}
          </span>
        );
      })}
    </span>
  );
}

interface ChatProps {
  /** При едином чате подписка на комнату делается с дашборда, не здесь. */
  unifiedChat?: boolean;
  giveawayId?: string;
  isActive: boolean;
  entryMode?: string;
  keyword?: string;
  initialParticipantCount?: number;
  isRestarting?: boolean;
}

const Chat = ({ unifiedChat, giveawayId, isActive, entryMode = 'any_message', keyword = '+', initialParticipantCount, isRestarting }: ChatProps) => {
  const { messages, participantCount, isConnected, joinRoom, leaveRoom } = useSocket();
  const displayParticipantCount = Math.max(participantCount, initialParticipantCount ?? 0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [frozenMessages, setFrozenMessages] = useState<ChatMessage[]>([]);
  const isAtBottomRef = useRef(true);

  // Замораживаем сообщения при перезапуске розыгрыша (и сбрасываем по его окончании)
  useEffect(() => {
    if (isRestarting) {
      setFrozenMessages((prev) => (prev.length > 0 ? prev : messages));
    } else {
      setFrozenMessages([]);
    }
  }, [isRestarting, messages]);

  useEffect(() => {
    if (unifiedChat || !giveawayId) return;
    if (isConnected) joinRoom(giveawayId);
    return () => leaveRoom(giveawayId);
  }, [unifiedChat, giveawayId, isConnected, joinRoom, leaveRoom]);

  const showFrozenGlobal = isRestarting && frozenMessages.length > 0;
  const displayList = showFrozenGlobal ? frozenMessages : messages;

  const virtualizer = useVirtualizer({
    count: displayList.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: (index) => {
      const m = displayList[index];
      const extra = (m?.badges?.length ?? 0) > 0 || (m?.messageParts?.some((p) => p.type === 'emote') ?? false);
      return extra ? 40 : 30;
    },
    overscan: 10,
  });

  // Автоскролл вниз при новых сообщениях если пользователь не прокрутил вверх
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const onScroll = () => {
      isAtBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (isAtBottomRef.current && displayList.length > 0) {
      virtualizer.scrollToIndex(displayList.length - 1, { align: 'end', behavior: 'auto' });
    }
  }, [displayList.length, virtualizer]);

  const participatingUserIds = useMemo(() => {
    const set = new Set<string>();
    displayList.forEach((m) => {
      if (m.alreadyParticipated || m.eligible) set.add(m.userId);
    });
    return set;
  }, [displayList]);

  const getStatus = useCallback((message: ChatMessage): string => {
    if (message.alreadyParticipated || message.eligible) return 'Участвует';
    if (participatingUserIds.has(message.userId)) return 'Участвует';
    return 'Не участвует';
  }, [participatingUserIds]);

  return (
    <div
      className={`relative flex min-h-0 flex-1 flex-col overflow-hidden ${glassPanelEmeraldAccent}`}
    >
      <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-emerald-400/10 blur-3xl" />
      {/* Header */}
      <div className="relative flex min-w-0 shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] px-3 py-3 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <div
            className="shrink-0 [filter:invert(58%)_sepia(98%)_saturate(500%)_hue-rotate(110deg)]"
            aria-hidden
          >
            <LottieChatIcon size={28} className="opacity-90" />
          </div>
          <span className="min-w-0 truncate text-sm font-semibold text-white">Чат Twitch</span>
          {isConnected ? (
            <span className="flex items-center gap-1.5 text-xs text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Подключено
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-xs text-zinc-500">
              <span className="w-2 h-2 rounded-full bg-zinc-500" />
              Нет подключения
            </span>
          )}
        </div>
        {isActive && !unifiedChat && (
          <div
            className="@container flex min-w-0 shrink-0 flex-col items-end text-right"
            role="status"
            aria-label={`Участников: ${displayParticipantCount}`}
          >
            <span className="text-[0.6875rem] font-medium text-zinc-500 sm:text-xs">Участников</span>
            <span
              className={`mt-0.5 max-w-full whitespace-nowrap ${participantCountNumberClassChat(displayParticipantCount)}`}
            >
              {formatParticipantCount(displayParticipantCount)}
            </span>
          </div>
        )}
        {isActive && unifiedChat && (
          <span className="shrink-0 max-w-[min(100%,16rem)] text-right text-xs leading-snug text-zinc-400">
            Единый чат по всем активным розыгрышам
          </span>
        )}
      </div>

      {isActive && !unifiedChat && (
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
      )}
      {isActive && unifiedChat && (
        <div className="shrink-0 border-b border-white/[0.08] bg-emerald-500/[0.08] px-4 py-2">
          <p className="text-xs text-zinc-400">Сообщения из чата по всем активным розыгрышам (разные ключевые слова).</p>
        </div>
      )}

      {/* Messages list — виртуальный скролл: рендерим только видимые строки */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div
          ref={scrollContainerRef}
          className="relative flex-1 overflow-y-auto p-3 min-h-0"
        >
          {displayList.length === 0 ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
              <p className="text-sm text-zinc-500">
                {isConnected ? 'Пока нет сообщений из чата' : 'Нет подключения к чату'}
              </p>
              {!isActive && !isRestarting && isConnected && (
                <p className="text-xs text-zinc-500 mt-1">Розыгрыш не активен — сообщения только отображаются</p>
              )}
            </div>
          ) : (
            <div
              style={{ height: virtualizer.getTotalSize(), position: 'relative' }}
            >
              {virtualizer.getVirtualItems().map((vItem) => {
                const message = displayList[vItem.index];
                const time = new Date(message.timestamp);
                const status = getStatus(message);
                const statusColor = status === 'Участвует' ? 'text-emerald-400' : 'text-zinc-500';
                const hex = message.userColor?.trim();
                const nameStyle =
                  hex && /^#?[0-9A-Fa-f]{6}$/.test(hex)
                    ? { color: hex.startsWith('#') ? hex : `#${hex}` }
                    : undefined;
                return (
                  <div
                    key={vItem.key}
                    data-index={vItem.index}
                    ref={virtualizer.measureElement}
                    style={{ position: 'absolute', top: vItem.start, left: 0, right: 0 }}
                    className="group flex items-start gap-1.5 rounded-lg px-2 py-1 text-xs leading-snug transition-colors hover:bg-white/[0.07]"
                  >
                    <span className="shrink-0 pt-0.5 text-[10px] tabular-nums text-zinc-500">
                      {format(time, 'HH:mm:ss', { locale: ru })}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="inline-flex flex-wrap items-baseline gap-x-1 gap-y-0.5">
                        {message.badges && message.badges.length > 0 ? (
                          <ChatBadges badges={message.badges} />
                        ) : null}
                        <span
                          className="font-semibold text-white"
                          style={nameStyle}
                        >
                          {message.username}
                        </span>
                        <span className="text-zinc-500">:</span>
                        <ChatMessageBody message={message.message} parts={message.messageParts} />
                        <span className={`shrink-0 text-[10px] ${statusColor}`}>({status})</span>
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {!isActive && messages.length > 0 && (
        <div className="shrink-0 border-t border-zinc-700/40 bg-zinc-900/45 px-4 py-2">
          <p className="text-xs text-zinc-500">Розыгрыш завершён. Новые сообщения не учитываются.</p>
        </div>
      )}
    </div>
  );
};

export default Chat;
