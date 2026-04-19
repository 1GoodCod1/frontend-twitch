import { useCallback, useEffect, useState } from 'react';
import { Title, useNotify } from 'react-admin';
import {
  Box,
  Button,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
  Tooltip,
} from '@mui/material';
import { api } from '../api/axios';

interface StreamerInviteRow {
  id: string;
  token: string;
  expiresAt: string;
  usedAt: string | null;
  usedByStreamerId: string | null;
  createdByUserId: string | null;
  createdAt: string;
}

interface CreateInviteResponse {
  id: string;
  token: string;
  expiresAt: string;
  url: string;
}

function buildInviteUrl(token: string): string {
  const base = typeof window !== 'undefined' ? window.location.origin : '';
  return `${base}/streamer/login?invite=${encodeURIComponent(token)}`;
}

export function StreamerInvitesPage() {
  const notify = useNotify();
  const [rows, setRows] = useState<StreamerInviteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [ttlDays, setTtlDays] = useState('7');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<StreamerInviteRow[]>('/admin/streamer-invites');
      setRows(Array.isArray(data) ? data : []);
    } catch {
      notify('Не удалось загрузить приглашения', { type: 'error' });
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const copyText = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(`${label} скопировано`, { type: 'success' });
    } catch {
      notify('Не удалось скопировать', { type: 'warning' });
    }
  };

  const createInvite = async () => {
    const n = parseInt(ttlDays, 10);
    const body =
      Number.isFinite(n) && n > 0 && n <= 90 ? { ttlDays: n } : {};

    setCreating(true);
    try {
      const { data } = await api.post<CreateInviteResponse>('/admin/streamer-invites', body);
      notify('Приглашение создано', { type: 'success' });
      await copyText('Ссылка', data.url);
      await load();
    } catch {
      notify('Не удалось создать приглашение', { type: 'error' });
    } finally {
      setCreating(false);
    }
  };

  const revoke = async (id: string) => {
    if (!window.confirm('Отозвать это приглашение? Уже выданная ссылка перестанет работать для новых регистраций.')) {
      return;
    }
    try {
      await api.delete(`/admin/streamer-invites/${id}`);
      notify('Приглашение отозвано', { type: 'success' });
      await load();
    } catch {
      notify('Не удалось отозвать', { type: 'error' });
    }
  };

  return (
    <Box sx={{ p: 2 }}>
      <Title title="Приглашения стримеров" />
      <Typography variant="h5" sx={{ mb: 2, fontWeight: 600 }}>
        Приглашения стримеров
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2, maxWidth: 720 }}>
        Ссылка ведёт на страницу входа с параметром <code>?invite=…</code>. Отправьте её стримеру; без
        действующего приглашения новый аккаунт стримера не создаётся.
      </Typography>

      <Paper sx={{ p: 2, mb: 3, maxWidth: 480 }}>
        <Typography variant="subtitle2" sx={{ mb: 1 }}>
          Новое приглашение
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
          <TextField
            label="Срок, дней (1–90)"
            type="number"
            size="small"
            value={ttlDays}
            onChange={(e) => setTtlDays(e.target.value)}
            inputProps={{ min: 1, max: 90 }}
            sx={{ width: 160 }}
          />
          <Button variant="contained" onClick={() => void createInvite()} disabled={creating}>
            {creating ? 'Создание…' : 'Создать и скопировать ссылку'}
          </Button>
        </Box>
      </Paper>

      <Typography variant="subtitle1" sx={{ mb: 1 }}>
        Последние приглашения
      </Typography>
      <Paper sx={{ overflow: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Создано</TableCell>
              <TableCell>Истекает</TableCell>
              <TableCell>Статус</TableCell>
              <TableCell>Ссылка</TableCell>
              <TableCell align="right">Действия</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <Typography color="text.secondary">Загрузка…</Typography>
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <Typography color="text.secondary">Пока нет приглашений</Typography>
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => {
                const url = buildInviteUrl(row.token);
                const used = Boolean(row.usedAt);
                const expired = new Date(row.expiresAt).getTime() < Date.now();
                const status = used ? 'Использовано' : expired ? 'Истекло' : 'Активно';
                return (
                  <TableRow key={row.id}>
                    <TableCell>{new Date(row.createdAt).toLocaleString('ru-RU')}</TableCell>
                    <TableCell>{new Date(row.expiresAt).toLocaleString('ru-RU')}</TableCell>
                    <TableCell>{status}</TableCell>
                    <TableCell sx={{ maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      <Tooltip title={url}>
                        <span>{url}</span>
                      </Tooltip>
                    </TableCell>
                    <TableCell align="right">
                      <Button size="small" onClick={() => void copyText('Ссылка', url)}>
                        Копировать
                      </Button>
                      {!used && !expired && (
                        <Button size="small" color="warning" onClick={() => void revoke(row.id)}>
                          Отозвать
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}
