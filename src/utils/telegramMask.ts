export interface ParsedTelegramCommand {
  command: string;
  handle: string;
  full: string;
}

const TG_COMMAND_RE = /^\s*(!(?:тг|tg))(?:\s+([\s\S]+))?$/i;

/**
 * Распознаёт сообщения вида `!тг @username`, `!tg t.me/user`, `!тг nickname`.
 * Возвращает null, если сообщение не является командой отправки Telegram.
 */
export function parseTelegramCommand(raw: string | null | undefined): ParsedTelegramCommand | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const match = trimmed.match(TG_COMMAND_RE);
  if (!match) return null;
  const command = match[1];
  const handle = (match[2] ?? '').trim();
  return {
    command,
    handle,
    full: trimmed,
  };
}

/**
 * Проверяет многострочный лог ответов победителя (формат `HH:mm:ss user: !тг @acc` или чистый текст)
 * и возвращает true, если хотя бы одна строка содержит команду `!тг` / `!tg`.
 */
export function containsTelegramCommand(raw: string | null | undefined): boolean {
  if (!raw) return false;
  return raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .some((line) => {
      const m = line.trim().match(/^\d{2}:\d{2}:\d{2}\s+[^:]+:\s*(.+)$/);
      return parseTelegramCommand(m ? m[1] : line) !== null;
    });
}
