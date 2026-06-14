import { useEffect, useRef, useState, useCallback } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  SOCKET_BASE_URL,
  SOCKET_RECONNECT_ATTEMPTS,
  SOCKET_RECONNECT_DELAY_MS,
} from '../context/socket/constants';
import type { PublicGiveawayWinner, PublicGiveawayDrawState } from '../api/public-giveaway.api';

export interface PublicParticipant {
  twitchUserId: string;
  username: string;
}

/** Сколько ников держим в DOM (живая лента). Полный пул хранится в Redis на бэке. */
const DISPLAY_CAP = 400;
/** Период страховочного снапшота: список догоняет Redis, даже если live-событие потерялось. */
const SNAPSHOT_POLL_MS = 2000;

/**
 * Один сокет к namespace `/public-giveaways`, подписанный на комнату конкретного
 * розыгрыша. Live-события дают мгновенность, периодический снапшот гарантирует, что
 * список и счётчик сходятся с Redis. Без авторизации — комната по неугадываемому id.
 */
export function usePublicGiveawaySocket(id: string | null) {
  const [participants, setParticipants] = useState<PublicParticipant[]>([]);
  const [count, setCount] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const [winners, setWinners] = useState<PublicGiveawayWinner[] | null>(null);
  const [drawState, setDrawState] = useState<PublicGiveawayDrawState | null>(null);
  const [ended, setEnded] = useState(false);
  const seenRef = useRef<Set<string>>(new Set());

  const addParticipants = useCallback((list: PublicParticipant[]) => {
    if (!list?.length) return;
    setParticipants((prev) => {
      const next = prev.slice();
      let changed = false;
      for (const p of list) {
        const key = p.twitchUserId || p.username;
        if (!key || seenRef.current.has(key)) continue;
        seenRef.current.add(key);
        next.push(p);
        changed = true;
      }
      if (!changed) return prev;
      return next.length > DISPLAY_CAP ? next.slice(next.length - DISPLAY_CAP) : next;
    });
  }, []);

  useEffect(() => {
    if (!id) return;
    seenRef.current = new Set();
    setParticipants([]);
    setCount(0);
    setWinners(null);
    setDrawState(null);
    setEnded(false);

    const url = SOCKET_BASE_URL ? `${SOCKET_BASE_URL}/public-giveaways` : '/public-giveaways';
    const socket: Socket = io(url, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: SOCKET_RECONNECT_DELAY_MS,
      reconnectionAttempts: SOCKET_RECONNECT_ATTEMPTS,
      autoConnect: true,
    });

    const join = () => socket.emit('join', { id });

    socket.on('connect', () => {
      setIsConnected(true);
      join();
    });
    socket.on('disconnect', () => setIsConnected(false));

    // Снапшот мерджим (не затираем live-ленту): список догоняет Redis, счётчик авторитетный.
    socket.on('snapshot', (d: {
      id: string;
      participants: PublicParticipant[];
      count: number;
      drawState?: PublicGiveawayDrawState | null;
      status?: 'active' | 'ended';
    }) => {
      if (d.id !== id) return;
      addParticipants(d.participants || []);
      if (typeof d.count === 'number') setCount(d.count);
      if (d.drawState) setDrawState(d.drawState);
      if (d.status === 'ended') setEnded(true);
    });
    socket.on('participant-joined', (p: PublicParticipant) => addParticipants([p]));
    socket.on('participants-joined-batch', (d: { participants: PublicParticipant[] }) =>
      addParticipants(d.participants || []),
    );
    socket.on('participant-count', (d: { count: number }) => {
      if (typeof d.count === 'number') setCount(d.count);
    });
    socket.on('winner', (payload: PublicGiveawayDrawState) => {
      if (payload?.winners) setWinners(payload.winners);
      if (payload?.wonAt) setDrawState(payload);
    });
    socket.on('draw-state', (state: PublicGiveawayDrawState) => setDrawState(state));
    socket.on('ended', () => setEnded(true));

    // Страховочный снапшот — гарантирует, что ники подгрузятся, даже если live-событие потерялось.
    const poll = setInterval(() => {
      if (socket.connected) join();
    }, SNAPSHOT_POLL_MS);

    return () => {
      clearInterval(poll);
      socket.emit('leave', { id });
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [id, addParticipants]);

  const clearWinners = useCallback(() => setWinners(null), []);

  return {
    participants,
    count: Math.max(count, participants.length),
    isConnected,
    winners,
    drawState,
    ended,
    clearWinners,
    setDrawState,
  };
}
