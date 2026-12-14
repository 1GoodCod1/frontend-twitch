import { api } from './axios';

export interface StreamerSite {
  id: string;
  name: string;
  url: string;
  /** data URL (ужатая картинка) или https-ссылка; пусто — показываем букву */
  logo: string;
  inWheel: boolean;
  sortOrder: number;
}

export type SiteInput = Partial<Pick<StreamerSite, 'name' | 'url' | 'logo' | 'inWheel' | 'sortOrder'>>;

export const sitesApi = {
  list: async (): Promise<StreamerSite[]> => (await api.get('/sites')).data,
  create: async (body: SiteInput & { name: string }): Promise<StreamerSite> => (await api.post('/sites', body)).data,
  patch: async (id: string, body: SiteInput): Promise<StreamerSite> => (await api.patch(`/sites/${id}`, body)).data,
  /** Иконка сайта по ссылке (сервер берёт её у сервиса иконок по домену) */
  favicon: async (url: string): Promise<{ logo: string; source: string; size: number | null }> =>
    (await api.get('/sites/favicon', { params: { url } })).data,
  remove: async (id: string): Promise<void> => {
    await api.delete(`/sites/${id}`);
  },
};
