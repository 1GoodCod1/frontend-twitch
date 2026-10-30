import { createContext } from 'react';

/** Узел в шапке дашборда, куда страница вставляет свои кнопки. */
export const DashboardNavSlotContext = createContext<HTMLElement | null>(null);
