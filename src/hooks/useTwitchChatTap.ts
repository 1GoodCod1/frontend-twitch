import { useEffect, useRef, useState } from 'react';

/**
 * Живой чат канала прямо в браузере: анонимное подключение Twitch IRC (только чтение).
 * Сервер не нагружает, сообщения приходят мгновенно. Переподключается сам.
 * Текст сообщений наружу не отдаём — только кто написал.
 */

const URL = 'wss://irc-ws.chat.twitch.tv:443';
const LOGIN_RE = /^[a-z0-9_]{2,25}$/;

export type ChatAuthor = { login: string; display: string };

function parseAuthor(line: string): ChatAuthor | null {
  const at = line.indexOf(' PRIVMSG #');
  if (at < 0) return null;
  let rest = line;
  let display = '';
  if (rest.startsWith('@')) {
    const sp = rest.indexOf(' ');
    const tags = rest.slice(1, sp);
    const m = /(?:^|;)display-name=([^;]*)/.exec(tags);
    if (m) display = m[1].replace(/\\s/g, ' ').trim();
    rest = rest.slice(sp + 1);
  }
  if (!rest.startsWith(':')) return null;
  const bang = rest.indexOf('!');
  if (bang < 0) return null;
  const login = rest.slice(1, bang).toLowerCase();
  if (!LOGIN_RE.test(login)) return null;
  // Ник на латинице оставляем как есть, иначе (CJK и т.п.) показываем логин
  const safeDisplay = display && display.toLowerCase() === login ? display : login;
  return { login, display: safeDisplay };
}

export function useTwitchChatTap(channel: string | null | undefined, onAuthor: (author: ChatAuthor) => void) {
  const [connected, setConnected] = useState(false);
  const cbRef = useRef(onAuthor);
  cbRef.current = onAuthor;

  const room = (channel ?? '').trim().replace(/^#/, '').toLowerCase();
  const valid = LOGIN_RE.test(room);

  useEffect(() => {
    if (!valid) return;
    let ws: WebSocket | null = null;
    let alive = true;
    let retry = 0;
    let timer = 0;

    const connect = () => {
      if (!alive) return;
      ws = new WebSocket(URL);
      ws.onopen = () => {
        retry = 0;
        ws?.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
        ws?.send('PASS SCHMOOPIIE');
        ws?.send(`NICK justinfan${10000 + Math.floor(Math.random() * 80000)}`);
        ws?.send(`JOIN #${room}`);
      };
      ws.onmessage = (ev) => {
        const data = typeof ev.data === 'string' ? ev.data : '';
        for (const line of data.split('\r\n')) {
          if (!line) continue;
          if (line.startsWith('PING')) {
            ws?.send(line.replace('PING', 'PONG'));
            continue;
          }
          if (line.includes(` ROOMSTATE #${room}`) || line.includes(` JOIN #${room}`)) {
            setConnected(true);
            continue;
          }
          const author = parseAuthor(line);
          if (author) cbRef.current(author);
        }
      };
      ws.onclose = () => {
        setConnected(false);
        if (!alive) return;
        retry += 1;
        timer = window.setTimeout(connect, Math.min(15000, 1000 * 2 ** Math.min(retry - 1, 4)));
      };
      ws.onerror = () => ws?.close();
    };

    connect();
    return () => {
      alive = false;
      window.clearTimeout(timer);
      setConnected(false);
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
    };
  }, [room, valid]);

  return { connected: valid && connected, enabled: valid };
}
