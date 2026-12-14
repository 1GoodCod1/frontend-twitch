import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuctionStore } from '../../store/auctionStore';
import { useAuthStore } from '../../store/authStore';
import { daService, extractDaToken, ConnectionState } from '../../services/donationAlertsService';
import toast from 'react-hot-toast';
import { btnGhost, btnPrimary } from '../../theme/publicUi';
import { IconClose, IconLink } from './auctionIcons';

interface AuctionIntegrationsModalProps {
  onClose: () => void;
  initialTab?: 'da' | 'twitch';
}

export function AuctionIntegrationsModal({ onClose, initialTab = 'da' }: AuctionIntegrationsModalProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'da' | 'twitch'>(initialTab);
  const streamer = useAuthStore((s) => s.user);
  const isStreamerAuth = useAuthStore((s) => s.isAuthenticated);

  const daToken = useAuctionStore((s) => s.daToken);
  const setDaToken = useAuctionStore((s) => s.setDaToken);
  const setDaConnected = useAuctionStore((s) => s.setDaConnected);

  const channel = useAuctionStore((s) => s.channel);
  const setChannel = useAuctionStore((s) => s.setChannel);
  const pointsRate = useAuctionStore((s) => s.twitchPointsRate);
  const setPointsRate = useAuctionStore((s) => s.setTwitchPointsRate);

  const [inputToken, setInputToken] = useState(daToken);
  const [clientIdInput, setClientIdInput] = useState(
    () => (import.meta.env.VITE_DONATIONALERTS_CLIENT_ID as string) || localStorage.getItem('da_client_id') || ''
  );
  const [connectionState, setConnectionState] = useState<ConnectionState>(daService.getStatus());
  const [connectionLog, setConnectionLog] = useState<string>(daService.getLastLog());
  const [streamerMode, setStreamerMode] = useState<boolean>(() => {
    return localStorage.getItem('streamer_mode_active') !== 'false';
  });
  const [showToken, setShowToken] = useState(false);
  const [showClientId, setShowClientId] = useState(false);

  useEffect(() => {
    if (!channel && streamer?.twitchUsername) {
      setChannel(streamer.twitchUsername);
    }
  }, [channel, streamer, setChannel]);

  useEffect(() => {
    const unsub = daService.subscribeState((state, log) => {
      setConnectionState(state);
      setConnectionLog(log || '');
      setDaConnected(state === 'connected');
    });
    return unsub;
  }, [setDaConnected]);

  const cleanExtracted = extractDaToken(inputToken);
  const isUrlPasted = inputToken.includes('http') || inputToken.includes('token=');

  const maskSensitiveText = (text: string, isMasked: boolean): string => {
    if (!isMasked || !text) return text;
    return text.replace(/eyJ[a-zA-Z0-9_\-.]{10,}/g, '••••••••••••');
  };

  const handleConnectDA = () => {
    const clean = extractDaToken(inputToken);
    if (!clean) return;
    setDaToken(clean);
    daService.connect(clean);
  };

  const handleDisconnectDA = () => {
    daService.disconnect();
    setDaConnected(false);
    setDaToken('');
    setInputToken('');
    toast('DonationAlerts отключен');
  };

  const handleOAuthLogin = () => {
    if (!clientIdInput.trim()) return;
    localStorage.setItem('da_client_id', clientIdInput.trim());
    const redirectUri = window.location.origin + '/auction';
    // Метка против подмены: при возврате проверим, что вход начинали именно здесь
    const state = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
    sessionStorage.setItem('da_oauth_state', state);
    const authUrl = `https://www.donationalerts.com/oauth/authorize?client_id=${encodeURIComponent(
      clientIdInput.trim()
    )}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=oauth-user-show%20oauth-donation-subscribe&state=${state}`;
    window.location.href = authUrl;
  };

  const handleTestDonation = (isNewLot = false) => {
    if (isNewLot) {
      daService.emitTestDonation('Новая игра из доната (Gothic 1 Remake)', 600, 'Alex_Donater');
    } else {
      daService.emitTestDonation(undefined, 500, 'StrogoSupporter');
    }
  };

  const handleTestPoints = () => {
    daService.emitTestTwitchPoints(undefined, 50000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Затемняющий фон */}
      <div className="absolute inset-0 bg-black/45" onClick={onClose} />

      {/* Модалка */}
      <div className="vl-rise relative z-10 w-full max-w-xl rounded-2xl bg-[var(--hud-bg-solid)] p-6 ring-1 ring-white/[0.06] shadow-2xl sm:p-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/[0.05] pb-4">
          <div className="flex items-center gap-2.5">
            <IconLink className="h-5 w-5 text-peach shrink-0" />
            <h3 className="vl-display text-lg font-bold text-mist">{t('auction.integrationsTitle')}</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !streamerMode;
                setStreamerMode(next);
                localStorage.setItem('streamer_mode_active', String(next));
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                streamerMode ? 'bg-mint/15 text-mint' : 'bg-[var(--hud-bg-3)] text-shade hover:text-mist'
              }`}
            >
              {streamerMode ? 'Токены скрыты' : 'Токены видны'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-shade transition-colors hover:bg-mist/[0.06] hover:text-mist"
            >
              <IconClose />
            </button>
          </div>
        </div>

        {/* Вкладки: DonationAlerts / Twitch */}
        <div className="mt-4 flex rounded-lg bg-[var(--hud-bg-3)] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('da')}
            className={`flex-1 rounded-xl py-2 text-xs font-bold transition-all ${
              activeTab === 'da'
                ? 'bg-peach text-dusk shadow-sm'
                : 'text-haze hover:text-mist'
            }`}
          >
            DonationAlerts
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('twitch')}
            className={`flex-1 rounded-xl py-2 text-xs font-bold transition-all ${
              activeTab === 'twitch'
                ? 'bg-lilac text-dusk shadow-sm'
                : 'text-haze hover:text-mist'
            }`}
          >
            Twitch (Баллы & Чат)
          </button>
        </div>

        {/* Содержимое вкладки DonationAlerts */}
        {activeTab === 'da' && (
          <div className="mt-5 flex flex-col gap-5">
            {/* Статус подключения и ползунок приёма */}
            <div className="flex items-center gap-2 rounded-lg bg-[var(--hud-bg-3)] px-3.5 py-3">
              <div className="flex items-center gap-2">
                <span
                  className={`flex items-center gap-1.5 font-num text-xs font-bold ${
                    connectionState === 'connected'
                      ? 'text-mint'
                      : connectionState === 'connecting'
                      ? 'text-amber-400'
                      : connectionState === 'error'
                      ? 'text-rose'
                      : 'text-shade'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      connectionState === 'connected'
                        ? 'bg-mint animate-pulse'
                        : connectionState === 'connecting'
                        ? 'bg-amber-400 animate-ping'
                        : connectionState === 'error'
                        ? 'bg-rose'
                        : 'bg-shade/40'
                    }`}
                  />
                  {connectionState === 'connected'
                    ? 'Подключено'
                    : connectionState === 'connecting'
                    ? 'Подключение…'
                    : connectionState === 'error'
                    ? 'Ошибка'
                    : 'Не подключено'}
                </span>
              </div>
            </div>

            {/* СПОСОБ 1: Авторизация OAuth (1 клик) */}
            <div className="rounded-lg border border-peach/30 bg-peach/[0.04] p-4">
              <span className="block text-sm font-semibold text-mist">Вход через DonationAlerts</span>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <div className="relative min-w-[160px] flex-1">
                  <input
                    type={streamerMode && !showClientId ? 'password' : 'text'}
                    value={clientIdInput}
                    onChange={(e) => setClientIdInput(e.target.value)}
                    placeholder="ID приложения (например: 14592)"
                    className="w-full rounded-xl bg-[var(--hud-bg-3)] px-3.5 py-2 pr-9 font-num text-xs text-mist outline-none focus:border-peach/50"
                  />
                  {clientIdInput && (
                    <button
                      type="button"
                      onClick={() => setShowClientId(!showClientId)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-shade transition-colors hover:text-mist"
                      title={showClientId ? 'Скрыть ID' : 'Показать ID'}
                    >
                      {showClientId ? 'Скрыть' : 'Показать'}
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleOAuthLogin}
                  disabled={!clientIdInput.trim()}
                  className={`${btnPrimary} px-5 py-2 text-xs font-bold shadow-md shadow-peach/25 disabled:opacity-50`}
                >
                  🔑 Войти через DonationAlerts
                </button>
              </div>
            </div>

            {/* СПОСОБ 2: Прямой ввод токена */}
            <div className="rounded-xl bg-[var(--hud-bg-3)] p-4">
              <label className="font-num text-[11px] font-bold uppercase tracking-[0.14em] text-shade">
                Или вставьте Токен доступа (Access Token)
              </label>
              <div className="mt-2 flex gap-2">
                <div className="relative w-full">
                  <input
                    type={streamerMode && !showToken ? 'password' : 'text'}
                    value={inputToken}
                    onChange={(e) => setInputToken(e.target.value)}
                    placeholder="Вставьте токен доступа или ссылку..."
                    className="w-full rounded-xl bg-[var(--hud-bg-3)] px-3.5 py-2 pr-9 text-xs font-mono text-mist outline-none focus:border-peach/40"
                  />
                  {inputToken && (
                    <button
                      type="button"
                      onClick={() => setShowToken(!showToken)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-shade transition-colors hover:text-mist"
                      title={showToken ? 'Скрыть токен' : 'Показать токен'}
                    >
                      {showToken ? 'Скрыть' : 'Показать'}
                    </button>
                  )}
                </div>
                {connectionState === 'connected' ? (
                  <button
                    type="button"
                    onClick={handleDisconnectDA}
                    className={`${btnGhost} shrink-0 border-rose/30 px-4 py-2 text-xs font-bold text-rose hover:border-rose/60`}
                  >
                    {t('auction.disconnect')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleConnectDA}
                    disabled={!inputToken.trim()}
                    className={`${btnPrimary} shrink-0 px-4 py-2 text-xs font-bold disabled:opacity-50`}
                  >
                    {connectionState === 'connecting' ? '…' : t('auction.connect')}
                  </button>
                )}
              </div>

              {isUrlPasted && (
                <p className="mt-1.5 font-num text-[11px] text-mint">
                  ✓ Ссылка распознана! Токен:{' '}
                  <span className="font-bold font-mono">
                    {streamerMode && !showToken ? '••••••••••••' : `${cleanExtracted.substring(0, 8)}…`}
                  </span>
                </p>
              )}

              {connectionLog && (
                <div className="mt-2.5 rounded-xl bg-[var(--hud-bg-solid)] p-2 font-mono text-[11px] text-haze">
                  Лог: <span className="text-mist">{maskSensitiveText(connectionLog, streamerMode && !showToken)}</span>
                </div>
              )}
            </div>

            <div className="rounded-lg bg-[var(--hud-bg-3)] p-3.5">
              <span className="mb-2 block text-[12px] font-medium text-haze">Тест</span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleTestDonation(false)}
                  disabled={connectionState !== 'connected'}
                  className="rounded-xl bg-[var(--hud-bg-solid)] px-3.5 py-1.5 text-xs font-bold text-mist transition-all hover:text-peach disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {t('auction.testExistingLotBid')}
                </button>
                <button
                  type="button"
                  onClick={() => handleTestDonation(true)}
                  disabled={connectionState !== 'connected'}
                  className="rounded-xl bg-[var(--hud-bg-solid)] px-3.5 py-1.5 text-xs font-bold text-mist transition-all hover:text-mint disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {t('auction.testNewLotDonation')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Содержимое вкладки Twitch */}
        {activeTab === 'twitch' && (
          <div className="mt-5 flex flex-col gap-4">
            {isStreamerAuth && streamer ? (
              <div className="flex items-center justify-between rounded-lg border border-lilac/30 bg-lilac/10 p-3.5 shadow-sm">
                <div className="flex items-center gap-3">
                  {streamer.profileImageUrl ? (
                    <img
                      src={streamer.profileImageUrl}
                      alt={streamer.displayName || streamer.twitchUsername}
                      className="h-10 w-10 rounded-xl object-cover ring-2 ring-lilac/40 shadow-md"
                    />
                  ) : (
                    <div className="grid h-10 w-10 place-items-center rounded-xl bg-lilac/20 font-bold text-lilac ring-2 ring-lilac/40">
                      {(streamer.displayName || streamer.twitchUsername || 'T').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-mist text-sm">
                        {streamer.displayName || streamer.twitchUsername}
                      </span>
                      {streamer.twitchUsername &&
                        streamer.displayName &&
                        streamer.displayName.toLowerCase() !== streamer.twitchUsername.toLowerCase() && (
                          <span className="text-xs text-shade">(@{streamer.twitchUsername})</span>
                        )}
                    </div>
                      <span className="flex items-center gap-1 font-num text-[11px] font-semibold text-mint">
                      <span className="h-1.5 w-1.5 rounded-full bg-mint" />
                      Подключён
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="rounded-lg bg-[var(--hud-bg-3)] px-3.5 py-3 text-sm text-haze">
                Войдите через Twitch — без аккаунта баллы и чат недоступны.
              </p>
            )}

            {isStreamerAuth && streamer ? (
            <>
            <div>
              <label className="font-num text-[10px] uppercase tracking-[0.16em] text-shade">
                {t('auction.pointsRateLabel')}
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  type="number"
                  value={pointsRate}
                  onChange={(e) => setPointsRate(parseInt(e.target.value) || 100)}
                  min="1"
                  step="10"
                  className="w-28 rounded-lg bg-[var(--hud-bg-3)] px-3 py-2 font-num text-xs text-mist outline-none focus:border-lilac/40"
                />
                <span className="text-xs text-shade">баллов канала Twitch</span>
              </div>
            </div>

            <div className="rounded-lg bg-[var(--hud-bg-3)] p-3">
              <div>
                <button
                  type="button"
                  onClick={handleTestPoints}
                  className="rounded-xl border border-lilac/30 bg-lilac/10 px-3 py-1.5 text-xs font-bold text-lilac hover:bg-lilac/20 transition-all"
                >
                  {t('auction.testPointsRedeem')}
                </button>
              </div>
            </div>
            </>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
