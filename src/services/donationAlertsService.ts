import axios from 'axios';
import { api } from '../api/axios';

export interface IncomingDonationEvent {
  id: string;
  username: string;
  amount: number;
  currency: string;
  message: string;
  source: 'donationalerts' | 'twitch_points' | 'twitch_chat' | 'test';
  timestamp: number;
}

export type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error';
type DonationCallback = (event: IncomingDonationEvent) => void;
type StateCallback = (state: ConnectionState, log?: string) => void;

export function extractDaToken(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/[?&]token=([a-zA-Z0-9_-]+)/);
  if (match && match[1]) {
    return match[1];
  }
  return trimmed;
}

class DonationAlertsService {
  private socket: WebSocket | null = null;
  private listeners: DonationCallback[] = [];
  private stateListeners: StateCallback[] = [];
  private state: ConnectionState = 'disconnected';
  private lastLog = '';
  private socketToken = '';
  private rawAccessToken = '';
  private userId: number | string | null = null;
  private pingInterval: ReturnType<typeof setInterval> | null = null;

  public subscribe(cb: DonationCallback) {
    this.listeners.push(cb);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== cb);
    };
  }

  public subscribeState(cb: StateCallback) {
    this.stateListeners.push(cb);
    cb(this.state, this.lastLog);
    return () => {
      this.stateListeners = this.stateListeners.filter((l) => l !== cb);
    };
  }

  private setState(state: ConnectionState, log = '') {
    this.state = state;
    this.lastLog = log;
    this.stateListeners.forEach((cb) => {
      try {
        cb(state, log);
      } catch (err) {
        console.error('Error in state listener:', err);
      }
    });
  }

  private notify(event: IncomingDonationEvent) {
    this.listeners.forEach((cb) => {
      try {
        cb(event);
      } catch (err) {
        console.error('Error in donation listener:', err);
      }
    });
  }

  /**
   * Подключение к Centrifugo с известным socket_connection_token и user_id
   */
  public connectWithDetails(socketToken: string, userId: number | string, rawAccessToken?: string) {
    if (!socketToken) {
      this.setState('error', 'Отсутствует Socket Connection Token');
      return;
    }

    if (this.socket) {
      this.disconnect();
    }

    this.socketToken = socketToken;
    this.userId = userId;
    if (rawAccessToken) {
      this.rawAccessToken = rawAccessToken;
    }
    this.setState('connecting', 'Подключение к WebSocket DonationAlerts...');

    try {
      const wsUrl = `wss://centrifugo.donationalerts.com/connection/websocket`;
      this.socket = new WebSocket(wsUrl);

      this.socket.onopen = () => {
        this.setState('connecting', 'Авторизация в Centrifugo...');
        if (this.socket && this.socket.readyState === WebSocket.OPEN) {
          // 1. Авторизация токена подключения
          const authPayload = {
            params: {
              token: this.socketToken,
            },
            id: 1,
          };
          this.socket.send(JSON.stringify(authPayload));
        }

        // Запуск Heartbeat Ping
        if (this.pingInterval) clearInterval(this.pingInterval);
        this.pingInterval = setInterval(() => {
          if (this.socket && this.socket.readyState === WebSocket.OPEN) {
            try {
              this.socket.send(JSON.stringify({}));
            } catch {
              /* ignore */
            }
          }
        }, 20000);
      };

      this.socket.onmessage = async (event) => {
        try {
          if (!event.data) return;
          const data = JSON.parse(event.data);

          // 1. Ответ на авторизацию -> подписываемся на канал оповещений
          if (data && data.id === 1 && data.result) {
            const clientId = data.result.client;
            const channel = `$alerts:donation_${this.userId}`;
            this.setState('connecting', `Авторизация в канале ${channel}...`);

            let subToken: string | undefined;
            if (this.rawAccessToken && clientId) {
              try {
                const subRes = await api.post('/auth/donationalerts/subscribe-token', {
                  access_token: this.rawAccessToken,
                  channels: [channel],
                  client: clientId,
                });
                const channelsList = (subRes.data?.channels || subRes.data?.data?.channels) as
                  | Array<{ channel: string; token: string }>
                  | undefined;
                subToken = channelsList?.find((c) => c.channel === channel)?.token || channelsList?.[0]?.token;
                if (!subToken) {
                  this.setState(
                    'error',
                    'DonationAlerts не вернул токен подписки для канала. Проверьте права токена.'
                  );
                  return;
                }
              } catch (subErr: unknown) {
                let msg = 'Ошибка получения токена подписки DonationAlerts';
                if (axios.isAxiosError<{ message?: string }>(subErr)) {
                  msg = subErr.response?.data?.message || subErr.message || msg;
                } else if (subErr instanceof Error) {
                  msg = subErr.message || msg;
                }
                this.setState('error', msg);
                return;
              }
            }

            if (this.socket && this.socket.readyState === WebSocket.OPEN) {
              const subscribePayload = {
                params: {
                  channel,
                  ...(subToken ? { token: subToken } : {}),
                },
                method: 1,
                id: 2,
              };
              this.socket.send(JSON.stringify(subscribePayload));
            }
            return;
          }

          // 2. Ответ на подписку
          if (data && data.id === 2 && data.result) {
            this.setState('connected', `✅ Подключено к каналу $alerts:donation_${this.userId}`);
            return;
          }

          // 3. Обработка публикации (нового доната)
          let donationData: Record<string, unknown> | null = null;

          if (data?.result?.data?.data && typeof data.result.data.data === 'object') {
            donationData = data.result.data.data as Record<string, unknown>;
          } else if (data?.result?.data && typeof data.result.data === 'object') {
            donationData = data.result.data as Record<string, unknown>;
          } else if (data?.data?.data && typeof data.data.data === 'object') {
            donationData = data.data.data as Record<string, unknown>;
          } else if (data?.data && typeof data.data === 'object') {
            donationData = data.data as Record<string, unknown>;
          }

          if (typeof donationData === 'string') {
            try {
              donationData = JSON.parse(donationData);
            } catch {
              /* ignore */
            }
          }

          if (donationData && (donationData.amount !== undefined || donationData.username !== undefined)) {
            // Донат в долларах/евро DonationAlerts уже пересчитал в основную валюту стримера —
            // берём эту сумму, иначе $5 попадали в лот как 5 ₽
            const converted = Number(donationData.amount_in_user_currency);
            const rawAmount = Number.isFinite(converted) && converted > 0 ? converted : (donationData.amount ?? donationData.sum ?? 0);
            const amount = typeof rawAmount === 'number' ? rawAmount : parseFloat(String(rawAmount)) || 0;
            const username = String(donationData.username || donationData.name || donationData.sender || 'Аноним');
            const message = String(donationData.message_user || donationData.message || '');
            const currency =
              Number.isFinite(converted) && converted > 0 ? 'RUB' : String(donationData.currency || 'RUB');

            this.notify({
              id: donationData.id ? String(donationData.id) : Math.random().toString(36).substring(2, 9),
              username,
              amount: isNaN(amount) ? 0 : amount,
              currency,
              message,
              source: 'donationalerts',
              timestamp: Date.now(),
            });
          }
        } catch (err) {
          console.warn('Centrifugo parse error:', err);
        }
      };

      this.socket.onclose = (event) => {
        if (this.pingInterval) clearInterval(this.pingInterval);
        if (event.code === 3002) {
          this.setState(
            'error',
            'Код 3002: DonationAlerts отклонил токен (токен истек или неверный scope).'
          );
        } else if (event.code === 3003) {
          this.setState(
            'error',
            'Код 3003: Centrifugo отклонил подписку на канал (проверьте права oauth-donation-subscribe и срок действия токена).'
          );
        } else {
          this.setState('disconnected', `Соединение закрыто (код: ${event.code})`);
        }
      };

      this.socket.onerror = () => {
        if (this.pingInterval) clearInterval(this.pingInterval);
        this.setState('error', 'Ошибка подключения к WebSocket');
      };
    } catch (e) {
      console.error('DonationAlerts connection error:', e);
      this.setState('error', 'Сбой при установке соединения');
    }
  }

  /**
   * Подключение по введенному токену (OAuth Access Token или Socket Token)
   */
  public async connect(rawInput: string) {
    const cleanToken = extractDaToken(rawInput);
    if (!cleanToken) {
      this.setState('disconnected', 'Токен пуст');
      return;
    }

    this.rawAccessToken = cleanToken;
    this.setState('connecting', 'Получение данных профиля DonationAlerts...');

    try {
      // Запрашиваем через наш бэкенд socket_connection_token и user_id
      const res = await api.post('/auth/donationalerts/socket-token', { access_token: cleanToken });
      const socketToken = res.data?.socket_connection_token;
      const userId = res.data?.user_id;

      if (socketToken && userId) {
        this.connectWithDetails(socketToken, userId, cleanToken);
      } else {
        this.setState(
          'error',
          'Не удалось получить Socket Token от DonationAlerts (проверьте валидность Access Token)'
        );
      }
    } catch (err: unknown) {
      let errorMsg = 'Ошибка проверки токена DonationAlerts';
      if (axios.isAxiosError<{ message?: string }>(err)) {
        errorMsg = err.response?.data?.message || err.message || errorMsg;
      } else if (err instanceof Error) {
        errorMsg = err.message || errorMsg;
      }
      this.setState('error', errorMsg);
    }
  }

  public disconnect() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
    if (this.socket) {
      try {
        this.socket.close();
      } catch {
        /* ignore */
      }
      this.socket = null;
    }
    this.setState('disconnected', 'Отключено пользователем');
  }

  public getStatus(): ConnectionState {
    return this.state;
  }

  public getLastLog(): string {
    return this.lastLog;
  }

  /**
   * Отправка тестового доната (симуляция для стримера)
   */
  public emitTestDonation(lotTitle?: string, customAmount?: number, customUser?: string) {
    const defaultTitles = ['Ведьмак 3: Дикая Охота', 'Cyberpunk 2077', 'Elden Ring', 'Dota 2', 'CS2'];
    const targetTitle = lotTitle || defaultTitles[Math.floor(Math.random() * defaultTitles.length)];
    const amount = customAmount !== undefined ? customAmount : [100, 250, 500, 1000][Math.floor(Math.random() * 4)];
    const username = customUser || ['Alex_Twitch', 'NeoGamer', 'ShadowRider', 'CyberCat', 'TopDonater'][Math.floor(Math.random() * 5)];

    this.notify({
      id: Math.random().toString(36).substring(2, 9),
      username,
      amount,
      currency: 'RUB',
      message: `+${amount} на ${targetTitle}`,
      source: 'test',
      timestamp: Date.now(),
    });
  }

  /**
   * Отправка тестовой ставки за баллы Twitch
   */
  public emitTestTwitchPoints(lotTitle?: string, points = 50000) {
    const defaultTitles = ['Ведьмак 3: Дикая Охота', 'Cyberpunk 2077', 'Elden Ring'];
    const targetTitle = lotTitle || defaultTitles[Math.floor(Math.random() * defaultTitles.length)];

    this.notify({
      id: Math.random().toString(36).substring(2, 9),
      username: 'TwitchViewer_VIP',
      amount: Math.round(points / 100),
      currency: 'pts',
      message: `Ставка баллами: ${targetTitle}`,
      source: 'twitch_points',
      timestamp: Date.now(),
    });
  }
}

export const daService = new DonationAlertsService();
