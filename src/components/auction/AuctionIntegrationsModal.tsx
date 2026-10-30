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
}

export function AuctionIntegrationsModal({ onClose }: AuctionIntegrationsModalProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'da' | 'twitch'>('da');
  const streamer = useAuthStore((s) => s.user);
  const isStreamerAuth = useAuthStore((s) => s.isAuthenticated);

  const daToken = useAuctionStore((s) => s.daToken);
  const setDaToken = useAuctionStore((s) => s.setDaToken);
  const setDaConnected = useAuctionStore((s) => s.setDaConnected);
  const daEnabled = useAuctionStore((s) => s.daEnabled);
  const setDaEnabled = useAuctionStore((s) => s.setDaEnabled);
  const twitchEnabled = useAuctionStore((s) => s.twitchEnabled);
  const setTwitchEnabled = useAuctionStore((s) => s.setTwitchEnabled);
  const autoCreateLots = useAuctionStore((s) => s.autoCreateLotsFromDonations);
  const setAutoCreateLots = useAuctionStore((s) => s.setAutoCreateLots);

  const channel = useAuctionStore((s) => s.channel);
  const setChannel = useAuctionStore((s) => s.setChannel);
  const pointsRate = useAuctionStore((s) => s.twitchPointsRate);
  const setPointsRate = useAuctionStore((s) => s.setTwitchPointsRate);

  const [inputToken, setInputToken] = useState(daToken);
  const [inputChannel, setInputChannel] = useState(channel || streamer?.twitchUsername || '');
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
      setInputChannel(streamer.twitchUsername);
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
    const authUrl = `https://www.donationalerts.com/oauth/authorize?client_id=${encodeURIComponent(
      clientIdInput.trim()
    )}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=oauth-user-show%20oauth-donation-subscribe`;
    window.location.href = authUrl;
  };

  const handleTestDonation = (isNewLot = false) => {
    if (isNewLot) {
      daService.emitTestDonation('Новая игра из доната (Gothic 1 Remake)', 600, 'Alex_Donater');
    } else {
      daService.emitTestDonation(undefined, 500, 'VibeSupporter');
    }
  };

  const handleTestPoints = () => {
    daService.emitTestTwitchPoints(undefined, 50000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Затемняющий фон */}
      <div className="absolute inset-0 bg-dusk/80 backdrop-blur-sm" onClick={onClose} />

      {/* Модалка */}
      <div className="vl-rise relative z-10 w-full max-w-xl rounded-3xl border border-mist/[0.1] bg-plum p-6 shadow-2xl sm:p-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-mist/[0.07] pb-4">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-peach/15 text-peach">
              <IconLink className="h-5 w-5" />
            </span>
            <div>
              <h3 className="vl-display text-lg font-bold text-mist">{t('auction.integrationsTitle')}</h3>
              <p className="text-xs text-shade">{t('auction.integrationsSubtitle')}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !streamerMode;
                setStreamerMode(next);
                localStorage.setItem('streamer_mode_active', String(next));
                toast(next ? 'Режим стримера: вкл (токены скрыты)' : 'Режим стримера: выкл');
              }}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all ${
                streamerMode
                  ? 'border-mint/30 bg-mint/10 text-mint hover:bg-mint/15 shadow-sm'
                  : 'border-mist/10 bg-dusk/60 text-shade hover:text-mist hover:bg-mist/[0.06]'
              }`}
              title="Скрывает конфиденциальные токены и ID от зрителей на стриме"
            >
              <span>{streamerMode ? 'Режим стримера: вкл' : 'Режим стримера: выкл'}</span>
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
        <div className="mt-4 flex rounded-2xl border border-mist/[0.08] bg-dusk/60 p-1">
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
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-mist/[0.08] bg-dusk/60 p-3.5">
              <div className="flex items-center gap-2">
                <span className="font-num text-xs font-bold uppercase tracking-wider text-shade">
                  Статус:
                </span>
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

              {/* Ползунок приёма донатов */}
              <div
                onClick={() => {
                  const next = !daEnabled;
                  setDaEnabled(next);
                  toast(next ? 'Приём DonationAlerts включён' : 'Приём DonationAlerts выключен');
                }}
                className={`flex cursor-pointer select-none items-center gap-2 rounded-xl border px-2.5 py-1 text-xs font-bold transition-all ${
                  daEnabled
                    ? 'border-peach/40 bg-peach/10 text-peach shadow-sm shadow-peach/10'
                    : 'border-mist/[0.08] bg-dusk/70 text-shade opacity-60'
                }`}
                title="Включить или приостановить приём входящих донатов на аукцион"
              >
                <span>{daEnabled ? 'Приём донатов: ВКЛ' : 'Приём донатов: ВЫКЛ'}</span>
                <div
                  className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ease-in-out ${
                    daEnabled ? 'bg-peach' : 'bg-mist/30'
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 transform rounded-full bg-dusk shadow transition duration-200 ease-in-out ${
                      daEnabled ? 'translate-x-3 bg-plum' : 'translate-x-0 bg-mist'
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* СПОСОБ 1: Авторизация OAuth (1 клик) */}
            <div className="rounded-2xl border border-peach/30 bg-peach/[0.04] p-4">
              <span className="block font-bold text-mist text-xs sm:text-sm">
                🚀 Авторизация в 1 клик (OAuth)
              </span>
              <p className="mt-1 text-[11px] text-shade leading-relaxed">
                Введите <strong className="text-peach">ID приложения (Client ID)</strong> из созданного в DonationAlerts приложения и нажмите кнопку:
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <div className="relative min-w-[160px] flex-1">
                  <input
                    type={streamerMode && !showClientId ? 'password' : 'text'}
                    value={clientIdInput}
                    onChange={(e) => setClientIdInput(e.target.value)}
                    placeholder="ID приложения (например: 14592)"
                    className="w-full rounded-xl border border-mist/[0.1] bg-dusk/90 px-3.5 py-2 pr-9 font-num text-xs text-mist outline-none focus:border-peach/50"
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
            <div className="rounded-2xl border border-mist/[0.08] bg-dusk/50 p-4">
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
                    className="w-full rounded-xl border border-mist/[0.08] bg-dusk/90 px-3.5 py-2 pr-9 text-xs font-mono text-mist outline-none focus:border-peach/40"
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
                <div className="mt-2.5 rounded-xl border border-mist/[0.06] bg-dusk/70 p-2 font-mono text-[11px] text-haze">
                  Лог: <span className="text-mist">{maskSensitiveText(connectionLog, streamerMode && !showToken)}</span>
                </div>
              )}
            </div>

            {/* Авто-создание новых лотов */}
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-mist/[0.08] bg-dusk/50 p-3 transition-colors hover:border-mist/20">
              <input
                type="checkbox"
                checked={autoCreateLots}
                onChange={(e) => setAutoCreateLots(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-peach"
              />
              <div>
                <span className="block text-xs font-semibold text-mist">{t('auction.autoCreateLotsTitle')}</span>
                <span className="block text-[11px] text-shade">{t('auction.autoCreateLotsDesc')}</span>
              </div>
            </label>

            {/* Тест донатов прямо в приложении */}
            <div className="rounded-2xl border border-mist/[0.08] bg-dusk/60 p-3.5">
              <span className="block font-num text-[10px] uppercase tracking-wider text-shade mb-2 font-bold">
                🧪 {t('auction.testDonationSection')} (Проверка в приложении)
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleTestDonation(false)}
                  className="rounded-xl border border-mist/[0.08] bg-plum px-3.5 py-1.5 text-xs font-bold text-mist hover:border-peach/30 hover:text-peach transition-all shadow-sm"
                >
                  {t('auction.testExistingLotBid')}
                </button>
                <button
                  type="button"
                  onClick={() => handleTestDonation(true)}
                  className="rounded-xl border border-mist/[0.08] bg-plum px-3.5 py-1.5 text-xs font-bold text-mist hover:border-mint/30 hover:text-mint transition-all shadow-sm"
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
              <div className="flex items-center justify-between rounded-2xl border border-lilac/30 bg-lilac/10 p-3.5 shadow-sm">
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
                    <span className="font-num text-[11px] font-semibold text-mint flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-mint animate-pulse" />
                      Twitch аккаунт подключен
                    </span>
                  </div>
                </div>
                <span className="rounded-xl bg-lilac/20 px-2.5 py-1 font-num text-[10px] font-bold uppercase tracking-wider text-lilac">
                  OAuth Active
                </span>
              </div>
            ) : null}

            {/* Ползунок приёма Twitch */}
            <div className="flex items-center justify-between rounded-2xl border border-mist/[0.08] bg-dusk/60 p-3.5">
              <div>
                <span className="block font-num text-xs font-bold uppercase tracking-wider text-shade">
                  Приём баллов и ставок из чата:
                </span>
                <span className="text-[11px] text-shade">
                  {twitchEnabled ? 'Ставки из чата и баллы канала активны' : 'Приём временно приостановлен'}
                </span>
              </div>
              <div
                onClick={() => {
                  const next = !twitchEnabled;
                  setTwitchEnabled(next);
                  toast(next ? 'Приём Twitch включён' : 'Приём Twitch выключен');
                }}
                className={`flex cursor-pointer select-none items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all ${
                  twitchEnabled
                    ? 'border-lilac/40 bg-lilac/10 text-lilac shadow-sm shadow-lilac/10'
                    : 'border-mist/[0.08] bg-dusk/70 text-shade opacity-60'
                }`}
                title="Включить или приостановить приём ставок из чата/баллов"
              >
                <span>{twitchEnabled ? 'ВКЛЮЧЕНО' : 'ВЫКЛЮЧЕНО'}</span>
                <div
                  className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ease-in-out ${
                    twitchEnabled ? 'bg-lilac' : 'bg-mist/30'
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 transform rounded-full bg-dusk shadow transition duration-200 ease-in-out ${
                      twitchEnabled ? 'translate-x-3 bg-plum' : 'translate-x-0 bg-mist'
                    }`}
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="font-num text-[10px] uppercase tracking-[0.16em] text-shade">
                  {t('auction.twitchChannelLabel')}
                </label>
                {streamer?.twitchUsername &&
                  inputChannel.trim().toLowerCase() !== streamer.twitchUsername.toLowerCase() && (
                    <button
                      type="button"
                      onClick={() => {
                        setInputChannel(streamer.twitchUsername || '');
                        setChannel(streamer.twitchUsername || '');
                        toast.success(`Установлен канал @${streamer.twitchUsername}`);
                      }}
                      className="text-[11px] text-lilac hover:underline font-semibold"
                    >
                      Использовать мой ник (@{streamer.twitchUsername})
                    </button>
                  )}
              </div>
              <div className="mt-1.5 flex gap-2">
                <input
                  type="text"
                  value={inputChannel}
                  onChange={(e) => setInputChannel(e.target.value)}
                  placeholder="twitch_streamer"
                  className="w-full rounded-2xl border border-mist/[0.08] bg-dusk/80 px-4 py-2.5 text-xs text-mist outline-none focus:border-lilac/40"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = inputChannel.trim().replace(/^@/, '');
                    setInputChannel(clean);
                    setChannel(clean);
                    toast.success(clean ? `Канал @${clean} сохранен!` : 'Канал очищен');
                  }}
                  className={`${btnPrimary} shrink-0 px-4 py-2 text-xs`}
                >
                  {t('common.save')}
                </button>
              </div>
            </div>

            <div>
              <label className="font-num text-[10px] uppercase tracking-[0.16em] text-shade">
                {t('auction.pointsRateLabel')} (1 pt аукциона =)
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  type="number"
                  value={pointsRate}
                  onChange={(e) => setPointsRate(parseInt(e.target.value) || 100)}
                  min="1"
                  step="10"
                  className="w-28 rounded-2xl border border-mist/[0.08] bg-dusk/80 px-3 py-2 font-num text-xs text-mist outline-none focus:border-lilac/40"
                />
                <span className="text-xs text-shade">баллов канала Twitch</span>
              </div>
            </div>

            <div className="rounded-2xl border border-mist/[0.08] bg-dusk/60 p-3">
              <span className="block font-num text-[10px] uppercase tracking-wider text-shade mb-1.5">
                {t('auction.chatCommandsTitle')}
              </span>
              <p className="text-[11px] text-shade leading-relaxed">
                Зрители могут ставить через чат Twitch: <code className="text-lilac font-mono">!lot 1 500</code> или{' '}
                <code className="text-lilac font-mono">!ставка Ведьмак 300</code>.
              </p>
              <div className="mt-2.5">
                <button
                  type="button"
                  onClick={handleTestPoints}
                  className="rounded-xl border border-lilac/30 bg-lilac/10 px-3 py-1.5 text-xs font-bold text-lilac hover:bg-lilac/20 transition-all"
                >
                  {t('auction.testPointsRedeem')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
