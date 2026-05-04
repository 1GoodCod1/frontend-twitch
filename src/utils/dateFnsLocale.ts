import { enUS, ru } from 'date-fns/locale';

export function dateFnsLocaleForUi(lang: string) {
  return lang.startsWith('ru') ? ru : enUS;
}
