import { io, type Socket } from 'socket.io-client';
import {
  SOCKET_BASE_URL,
  SOCKET_RECONNECT_ATTEMPTS,
  SOCKET_RECONNECT_DELAY_MS,
} from './constants';

/**
 * Создаёт socket.io клиент к namespace `/giveaways`. Опции переподключения
 * и transports выровнены с прод-настройками nginx (websocket первичный,
 * polling fallback).
 */
export function createGiveawaysSocket(): Socket {
  const socketUrl = SOCKET_BASE_URL ? `${SOCKET_BASE_URL}/giveaways` : '/giveaways';
  return io(socketUrl, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: SOCKET_RECONNECT_DELAY_MS,
    reconnectionAttempts: SOCKET_RECONNECT_ATTEMPTS,
    withCredentials: true,
    autoConnect: true,
  });
}
