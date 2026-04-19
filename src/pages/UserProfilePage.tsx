import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { publicApi, TwitchUserStats } from '../api/public.api';
import { format, formatDistanceToNow } from 'date-fns';
import { ru } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { getErrorMessage } from '../utils/errors';

interface StreamStatus {
    live: boolean;
    title?: string;
    viewerCount?: number;
    gameName?: string;
    startedAt?: string;
}

const UserProfilePage = () => {
    const { username } = useParams<{ username: string }>();
    const [userStats, setUserStats] = useState<TwitchUserStats | null>(null);
    const [streamStatus, setStreamStatus] = useState<StreamStatus | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const loadUserProfile = async () => {
            if (!username) {
                setError('Имя пользователя не указано');
                setIsLoading(false);
                return;
            }

            try {
                setIsLoading(true);
                setError(null);

                // Сначала находим пользователя по username
                const user = await publicApi.findTwitchUser(username);
                if (!user || !user.id) {
                    throw new Error('Пользователь не найден в Twitch');
                }

                // Параллельно получаем статистику и статус стрима
                const [stats, stream] = await Promise.all([
                    publicApi.getTwitchUserStats(user.id),
                    publicApi.getStreamLive(user.id).catch(() => ({ live: false })),
                ]);

                setUserStats(stats);
                setStreamStatus(stream);
            } catch (err: unknown) {
                console.error('Error loading user profile:', err);
                const errorMessage = getErrorMessage(err, 'Не удалось загрузить профиль пользователя');
                setError(errorMessage);
                toast.error(errorMessage);
            } finally {
                setIsLoading(false);
            }
        };

        loadUserProfile();
    }, [username]);

    const formatAccountAge = (days: number) => {
        const years = Math.floor(days / 365);
        const months = Math.floor((days % 365) / 30);
        const remainingDays = days % 30;

        const parts = [];
        if (years > 0) parts.push(`${years} ${years === 1 ? 'год' : years < 5 ? 'года' : 'лет'}`);
        if (months > 0) parts.push(`${months} ${months === 1 ? 'месяц' : months < 5 ? 'месяца' : 'месяцев'}`);
        if (remainingDays > 0 || parts.length === 0) parts.push(`${remainingDays} ${remainingDays === 1 ? 'день' : remainingDays < 5 ? 'дня' : 'дней'}`);

        return parts.join(' ');
    };

    return (
        <div className="min-h-screen bg-twitch-dark">
            {/* Навигация */}
            <nav className="bg-twitch-dark-hover border-b border-gray-800">
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between items-center h-16">
                        <div className="flex items-center space-x-4">
                            <Link to="/" className="text-xl font-bold text-white hover:text-twitch-purple transition-colors">
                                Twitch Giveaways
                            </Link>
                            <span className="text-gray-500">/</span>
                            <span className="text-gray-400">Профиль пользователя</span>
                        </div>
                    </div>
                </div>
            </nav>

            <div className="container mx-auto px-4 py-8 max-w-4xl">
                {isLoading ? (
                    <div className="flex flex-col items-center justify-center h-64">
                        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-twitch-purple mb-4"></div>
                        <p className="text-gray-400">Загрузка профиля...</p>
                    </div>
                ) : error ? (
                    <div className="bg-red-900/20 border border-red-500/50 rounded-lg p-8 text-center">
                        <div className="text-red-400 text-6xl mb-4">😔</div>
                        <h2 className="text-2xl font-bold text-red-400 mb-2">Пользователь не найден</h2>
                        <p className="text-gray-400 mb-4">{error}</p>
                        <Link
                            to="/"
                            className="inline-block px-6 py-2 bg-twitch-purple hover:bg-purple-700 text-white rounded-md font-medium transition-colors"
                        >
                            Вернуться к поиску
                        </Link>
                    </div>
                ) : userStats ? (
                    <div className="space-y-6">
                        {/* Шапка профиля */}
                        <div className="bg-gradient-to-br from-twitch-purple/20 via-twitch-dark-hover to-twitch-dark-hover rounded-2xl p-8 border border-gray-800">
                            <div className="flex flex-col md:flex-row items-center md:items-start space-y-4 md:space-y-0 md:space-x-6">
                                {/* Аватар */}
                                <div className="relative">
                                    {getTwitchAvatarUrl(userStats.avatar, 300) ? (
                                        <img
                                            src={getTwitchAvatarUrl(userStats.avatar, 300)}
                                            alt={userStats.displayName}
                                            className="h-32 w-32 rounded-full object-cover ring-4 ring-twitch-purple/50 shadow-lg shadow-twitch-purple/20"
                                        />
                                    ) : (
                                        <div className="h-32 w-32 rounded-full bg-twitch-purple/30 flex items-center justify-center ring-4 ring-twitch-purple/50">
                                            <span className="text-4xl text-white font-bold">
                                                {userStats.displayName?.charAt(0)?.toUpperCase() || '?'}
                                            </span>
                                        </div>
                                    )}
                                    <div className="absolute -bottom-2 -right-2 bg-twitch-purple rounded-full p-2">
                                        <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                                            <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                                        </svg>
                                    </div>
                                </div>

                                {/* Информация */}
                                <div className="flex-1 text-center md:text-left">
                                    <div className="flex items-center justify-center md:justify-start gap-3 mb-1">
                                        <h1 className="text-3xl font-bold text-white">{userStats.displayName}</h1>
                                        {streamStatus?.live && (
                                            <span className="flex items-center gap-1.5 px-3 py-1 bg-red-500 rounded-full text-xs font-bold text-white animate-pulse">
                                                <span className="w-2 h-2 bg-white rounded-full"></span>
                                                LIVE
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-gray-400 text-lg mb-3">@{userStats.username}</p>

                                    {/* Статус стрима */}
                                    {streamStatus?.live && (
                                        <div className="bg-twitch-dark/50 rounded-lg p-4 mb-4 border border-red-500/30">
                                            <div className="flex flex-wrap items-center gap-4 text-sm">
                                                {streamStatus.gameName && (
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-gray-400">🎮 Играет в:</span>
                                                        <span className="text-white font-medium">{streamStatus.gameName}</span>
                                                    </div>
                                                )}
                                                {streamStatus.viewerCount !== undefined && (
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-gray-400">👁 Зрителей:</span>
                                                        <span className="text-white font-medium">{streamStatus.viewerCount.toLocaleString()}</span>
                                                    </div>
                                                )}
                                                {streamStatus.startedAt && (
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-gray-400">⏱ Стрим:</span>
                                                        <span className="text-white font-medium">
                                                            {formatDistanceToNow(new Date(streamStatus.startedAt), { locale: ru })}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                            {streamStatus.title && (
                                                <p className="text-gray-300 mt-2 text-sm line-clamp-2">{streamStatus.title}</p>
                                            )}
                                        </div>
                                    )}

                                    <div className="flex flex-wrap justify-center md:justify-start gap-3">
                                        <a
                                            href={`https://twitch.tv/${userStats.username}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={`inline-flex items-center px-4 py-2 ${streamStatus?.live ? 'bg-red-500 hover:bg-red-600' : 'bg-twitch-purple hover:bg-purple-700'} text-white rounded-lg font-medium transition-colors`}
                                        >
                                            <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 24 24">
                                                <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                                            </svg>
                                            {streamStatus?.live ? 'Смотреть стрим' : 'Открыть Twitch'}
                                        </a>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Основная статистика */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="bg-twitch-dark-hover rounded-xl p-5 border border-gray-800 hover:border-gray-700 transition-colors">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-gray-400 text-sm">Возраст аккаунта</span>
                                    <span className="text-2xl">📅</span>
                                </div>
                                <p className="text-xl font-bold text-white">{formatAccountAge(userStats.accountAgeDays)}</p>
                                {userStats.createdAt && (
                                    <p className="text-xs text-gray-500 mt-1">
                                        с {format(new Date(userStats.createdAt), 'dd MMM yyyy', { locale: ru })}
                                    </p>
                                )}
                            </div>

                            <div className="bg-twitch-dark-hover rounded-xl p-5 border border-gray-800 hover:border-gray-700 transition-colors">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-gray-400 text-sm">Участий</span>
                                    <span className="text-2xl">🎯</span>
                                </div>
                                <p className="text-xl font-bold text-white">{userStats.participationCount || 0}</p>
                                <p className="text-xs text-gray-500 mt-1">в розыгрышах</p>
                            </div>

                            <div className="bg-twitch-dark-hover rounded-xl p-5 border border-gray-800 hover:border-green-500/30 transition-colors">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-gray-400 text-sm">Побед</span>
                                    <span className="text-2xl">🏆</span>
                                </div>
                                <p className="text-xl font-bold text-green-400">{userStats.winsHistory?.length || 0}</p>
                                <p className="text-xs text-gray-500 mt-1">выигрышей</p>
                            </div>

                            <div className="bg-twitch-dark-hover rounded-xl p-5 border border-gray-800 hover:border-gray-700 transition-colors">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-gray-400 text-sm">Сообщений</span>
                                    <span className="text-2xl">💬</span>
                                </div>
                                <p className="text-xl font-bold text-white">{userStats.messageCount || 0}</p>
                                <p className="text-xs text-gray-500 mt-1">в чате</p>
                            </div>
                        </div>

                        {/* Частота побед */}
                        {userStats.participationCount && userStats.participationCount > 0 && (
                            <div className="bg-twitch-dark-hover rounded-xl p-6 border border-gray-800">
                                <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
                                    <span className="mr-2">📊</span>
                                    Частота побед
                                </h3>
                                <div className="flex items-center space-x-4">
                                    <div className="flex-1 bg-gray-700/50 rounded-full h-6 overflow-hidden">
                                        <div
                                            className="bg-gradient-to-r from-green-500 to-emerald-400 h-full rounded-full transition-all duration-500 flex items-center justify-end pr-2"
                                            style={{ width: `${Math.max((userStats.winFrequency || 0) * 100, 5)}%` }}
                                        >
                                            {(userStats.winFrequency || 0) * 100 >= 15 && (
                                                <span className="text-xs font-medium text-white">
                                                    {((userStats.winFrequency || 0) * 100).toFixed(1)}%
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    {(userStats.winFrequency || 0) * 100 < 15 && (
                                        <span className="text-white font-medium min-w-[60px]">
                                            {((userStats.winFrequency || 0) * 100).toFixed(1)}%
                                        </span>
                                    )}
                                </div>
                                <p className="text-gray-500 text-sm mt-2">
                                    Выиграл {userStats.winsHistory?.length || 0} из {userStats.participationCount} розыгрышей
                                </p>
                            </div>
                        )}

                        {/* История побед */}
                        {userStats.winsHistory && userStats.winsHistory.length > 0 && (
                            <div className="bg-twitch-dark-hover rounded-xl p-6 border border-gray-800">
                                <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
                                    <span className="mr-2">🏆</span>
                                    История побед
                                </h3>
                                <div className="space-y-3">
                                    {userStats.winsHistory.map((win, index) => (
                                        <div
                                            key={index}
                                            className="bg-twitch-dark rounded-lg p-4 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 hover:bg-gray-800/50 transition-colors"
                                        >
                                            <div>
                                                <p className="text-white font-medium">{win.giveawayTitle}</p>
                                                <p className="text-gray-400 text-sm flex items-center mt-1">
                                                    <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 24 24">
                                                        <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                                                    </svg>
                                                    {win.streamerName}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <span className="text-gray-500 text-sm">
                                                    {formatDistanceToNow(new Date(win.wonAt), { addSuffix: true, locale: ru })}
                                                </span>
                                                <span className="px-3 py-1 bg-green-500/20 border border-green-500/30 rounded-full text-xs font-medium text-green-400">
                                                    Победитель
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Пустое состояние */}
                        {(!userStats.winsHistory || userStats.winsHistory.length === 0) &&
                            (!userStats.participationCount || userStats.participationCount === 0) && (
                                <div className="bg-twitch-dark-hover rounded-xl p-12 text-center border border-gray-800">
                                    <div className="text-6xl mb-4">🎮</div>
                                    <h3 className="text-xl font-semibold text-white mb-2">Нет истории участия</h3>
                                    <p className="text-gray-400">
                                        Этот пользователь ещё не участвовал в розыгрышах на нашей платформе
                                    </p>
                                </div>
                            )}
                    </div>
                ) : null}
            </div>

            <footer className="mt-12 pt-8 border-t border-gray-800 text-center text-sm text-gray-500">
                <Link to="/privacy" className="text-gray-400 hover:text-white transition-colors">
                    Политика конфиденциальности
                </Link>
            </footer>
        </div>
    );
};

export default UserProfilePage;
