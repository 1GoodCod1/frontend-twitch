const API_URL = import.meta.env.VITE_API_URL || '';

/** В dev фронт и бэк на разных портах → пустая база (Vite-прокси разрулит). */
export const SOCKET_BASE_URL = import.meta.env.DEV ? '' : API_URL;

/** Максимум сообщений в буфере чата (sliding window). */
export const MAX_CHAT_MESSAGES = 500;

/**
 * Задержка перед созданием сокета: при быстром logout/редиректе не создаём
 * сокет — меньше "closed before established" в логах.
 */
export const CONNECT_DELAY_MS = 120;

/** Опции переподключения socket.io. */
export const SOCKET_RECONNECT_DELAY_MS = 1000;
export const SOCKET_RECONNECT_ATTEMPTS = 5;
