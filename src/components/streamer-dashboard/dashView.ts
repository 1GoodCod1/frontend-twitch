import { createContext, useCallback, useContext, useState } from 'react';

/**
 * Что показывать внутри блоков панели стримера (вкладка «Вид»).
 * Раскладка блоков — в DashboardLayout; здесь — части карточки розыгрыша и способы выбора.
 * Хранится в браузере отдельно для каждого канала, всё возвращается кнопкой «Сбросить».
 */

export type CardPart = 'timerBar' | 'rules' | 'site' | 'statsPrompt' | 'extend' | 'tools' | 'counters' | 'passBar' | 'winnerChips';
export type PickMethodId = 'fast' | 'grid' | 'plinko' | 'case' | 'ticket' | 'lotto';

export const CARD_PARTS: { id: CardPart; label: string; hint: string }[] = [
  { id: 'timerBar', label: 'Полоса таймера', hint: 'Тонкая полоска под шапкой — сколько осталось' },
  { id: 'rules', label: 'Правила', hint: 'Строка с условиями участия' },
  { id: 'site', label: 'Сайт', hint: 'Полоска с вашим сайтом в карточке' },
  { id: 'statsPrompt', label: 'Статистика победителя', hint: 'Подсказка открыть статистику после выбора' },
  { id: 'extend', label: 'Продление таймера', hint: 'Кнопки +5, +10, +15, +30' },
  { id: 'tools', label: 'Честность и Радар', hint: 'Кнопки проверки и радара твинков' },
  { id: 'counters', label: 'Счётчики участников', hint: 'Большие цифры: в розыгрыше / не прошли' },
  { id: 'passBar', label: 'Полоса прохождения', hint: 'Сколько прошли правила, полоской' },
  { id: 'winnerChips', label: 'Победители в карточке', hint: 'Ники выбранных победителей внизу' },
];

export const PICK_METHODS: { id: PickMethodId; label: string }[] = [
  { id: 'fast', label: 'Быстро' },
  { id: 'grid', label: 'Сетка' },
  { id: 'plinko', label: 'Plinko' },
  { id: 'case', label: 'Рулетка' },
  { id: 'ticket', label: 'Билет' },
  { id: 'lotto', label: 'Лото' },
];

export type DashView = {
  v: 1;
  /** Спрятанные части карточки и способы выбора */
  hidden: string[];
  /** Компактная карточка: меньше отступы и цифры */
  compact: boolean;
  /** Два розыгрыша в одном блоке: друг под другом или рядом */
  pair: 'stack' | 'side';
};

export const DEFAULT_VIEW: DashView = { v: 1, hidden: [], compact: false, pair: 'stack' };

const KNOWN = new Set<string>([...CARD_PARTS.map((p) => `card:${p.id}`), ...PICK_METHODS.map((m) => `pick:${m.id}`)]);

function sanitize(raw: unknown): DashView {
  const v = raw as Partial<DashView> | null;
  if (!v || v.v !== 1) return DEFAULT_VIEW;
  const hidden = (Array.isArray(v.hidden) ? v.hidden : []).filter((h): h is string => typeof h === 'string' && KNOWN.has(h));
  // Хотя бы один способ выбора победителя должен остаться
  const picks = PICK_METHODS.filter((m) => !hidden.includes(`pick:${m.id}`));
  return {
    v: 1,
    hidden: picks.length ? hidden : hidden.filter((h) => h !== 'pick:fast'),
    compact: v.compact === true,
    pair: v.pair === 'side' ? 'side' : 'stack',
  };
}

export function useDashView(storageKey: string) {
  const [view, setState] = useState<DashView>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? sanitize(JSON.parse(raw)) : DEFAULT_VIEW;
    } catch {
      return DEFAULT_VIEW;
    }
  });
  const save = useCallback(
    (next: (prev: DashView) => DashView) =>
      setState((prev) => {
        const value = sanitize(next(prev));
        try {
          localStorage.setItem(storageKey, JSON.stringify(value));
        } catch {
          /* приватный режим — без сохранения */
        }
        return value;
      }),
    [storageKey],
  );
  const toggle = useCallback(
    (key: string) =>
      save((prev) => ({
        ...prev,
        hidden: prev.hidden.includes(key) ? prev.hidden.filter((h) => h !== key) : [...prev.hidden, key],
      })),
    [save],
  );
  const setCompact = useCallback((compact: boolean) => save((prev) => ({ ...prev, compact })), [save]);
  const setPair = useCallback((pair: DashView['pair']) => save((prev) => ({ ...prev, pair })), [save]);
  const reset = useCallback(() => {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      /* ignore */
    }
    setState(DEFAULT_VIEW);
  }, [storageKey]);
  const isDefault = view.hidden.length === 0 && !view.compact && view.pair === 'stack';
  return { view, toggle, setCompact, setPair, reset, isDefault };
}

export const DashViewContext = createContext<DashView>(DEFAULT_VIEW);

/** Показывать ли часть карточки / способ выбора */
export function useDashViewFlags() {
  const view = useContext(DashViewContext);
  return {
    compact: view.compact,
    part: (id: CardPart) => !view.hidden.includes(`card:${id}`),
    pick: (id: PickMethodId) => !view.hidden.includes(`pick:${id}`),
  };
}

/** Последний видимый способ выбора прятать нельзя */
export function canHidePick(view: DashView, id: PickMethodId) {
  const visible = PICK_METHODS.filter((m) => !view.hidden.includes(`pick:${m.id}`));
  return !(visible.length === 1 && visible[0].id === id);
}
