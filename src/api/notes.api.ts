import { api } from './axios';

export interface StreamerNote {
  id: string;
  streamerId: string;
  winnerId: string;
  userId: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export const notesApi = {
  getByWinner: async (winnerId: string): Promise<StreamerNote[]> => {
    const response = await api.get(`/notes/winner/${winnerId}`);
    return response.data;
  },

  create: async (winnerId: string, note: string): Promise<StreamerNote> => {
    const response = await api.post('/notes', { winnerId, note });
    return response.data;
  },

  update: async (id: string, note: string): Promise<StreamerNote> => {
    const response = await api.patch(`/notes/${id}`, { note });
    return response.data;
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/notes/${id}`);
  },
};
