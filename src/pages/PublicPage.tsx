import { useState } from 'react';
import { Link } from 'react-router-dom';
import { publicApi, TwitchUser, TwitchUserStats } from '../api/public.api';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { getErrorMessage } from '../utils/errors';
import { StrogoBotLogo } from '../components/StrogoBotLogo';

const PublicPage = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<TwitchUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<TwitchUser | null>(null);
  const [userStats, setUserStats] = useState<TwitchUserStats | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingStats, setIsLoadingStats] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim() || searchQuery.length < 3) {
      toast.error('Введите минимум 3 символа для поиска');
      return;
    }

    try {
      setIsSearching(true);
      const results = await publicApi.searchTwitchUsers(searchQuery.trim());
      setSearchResults(results);
      if (results.length === 0) {
        toast.error('Пользователи не найдены');
      }
    } catch (error: unknown) {
      console.error('Search error:', error);
      toast.error(getErrorMessage(error, 'Ошибка при поиске пользователей'));
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectUser = async (user: TwitchUser) => {
    try {
      setIsLoadingStats(true);
      setSelectedUser(user);
      if (!user || !user.id) {
        throw new Error('Неверные данные пользователя');
      }
      const stats = await publicApi.getTwitchUserStats(user.id);
      setUserStats(stats);
    } catch (error: unknown) {
      console.error('Stats error:', error);
      toast.error(getErrorMessage(error, 'Ошибка при загрузке статистики'));
      setUserStats(null);
    } finally {
      setIsLoadingStats(false);
    }
  };

  const handleUsernameSearch = async (username: string) => {
    try {
      setIsLoadingStats(true);
      const user = await publicApi.findTwitchUser(username);
      if (!user || !user.id) {
        throw new Error('Пользователь не найден в Twitch');
      }
      setSelectedUser(user);
      const stats = await publicApi.getTwitchUserStats(user.id);
      setUserStats(stats);
      setSearchResults([]);
      setSearchQuery(user.display_name || user.login);
    } catch (error: unknown) {
      console.error('User search error:', error);
      toast.error(getErrorMessage(error, 'Пользователь не найден'));
      setSelectedUser(null);
      setUserStats(null);
    } finally {
      setIsLoadingStats(false);
    }
  };

  return (
    <div className="min-h-screen bg-twitch-dark">
      {/* Навигация */}
      <nav className="bg-twitch-dark-hover border-b border-gray-800">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <StrogoBotLogo to="/" size="md" />
            </div>
          </div>
        </div>
      </nav>

      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">
            Статистика пользователя Twitch
          </h1>
          <p className="text-gray-400">
            Найдите пользователя по никнейму и посмотрите его статистику в розыгрышах
          </p>
        </div>

        {/* Поиск */}
        <div className="bg-twitch-dark-hover rounded-lg p-6 mb-6">
          <form onSubmit={handleSearch} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Поиск по никнейму Twitch
              </label>
              <div className="flex space-x-3">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searchQuery.trim().length >= 3) {
                      e.preventDefault();
                      handleSearch(e);
                    }
                  }}
                  placeholder="Введите никнейм (минимум 3 символа)"
                  className="flex-1 px-4 py-2 bg-twitch-dark border border-gray-700 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-twitch-purple"
                  minLength={3}
                />
                <button
                  type="submit"
                  disabled={isSearching || searchQuery.length < 3}
                  className="px-6 py-2 bg-twitch-purple hover:bg-purple-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white rounded-md font-medium transition-colors"
                >
                  {isSearching ? 'Поиск...' : 'Поиск'}
                </button>
                {searchQuery.trim().length >= 1 && (
                  <button
                    type="button"
                    onClick={() => handleUsernameSearch(searchQuery.trim())}
                    disabled={isLoadingStats || searchQuery.trim().length < 1}
                    className="px-6 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white rounded-md font-medium transition-colors"
                  >
                    {isLoadingStats ? 'Загрузка...' : 'Найти напрямую'}
                  </button>
                )}
              </div>
            </div>
          </form>

          {/* Результаты поиска */}
          {searchResults.length > 0 && (
            <div className="mt-4 space-y-2 max-h-60 overflow-y-auto">
              {searchResults.map((user) => (
                <div
                  key={user.id}
                  className="flex items-center justify-between p-3 bg-twitch-dark hover:bg-gray-800 rounded-lg transition-colors"
                >
                  <button
                    onClick={() => handleSelectUser(user)}
                    className="flex items-center space-x-3 flex-1 text-left"
                  >
                    {getTwitchAvatarUrl(user.profile_image_url, 70) && (
                      <img
                        src={getTwitchAvatarUrl(user.profile_image_url, 70)}
                        alt={user.display_name}
                        className="h-10 w-10 rounded-full object-cover"
                      />
                    )}
                    <div>
                      <p className="text-white font-medium">{user.display_name}</p>
                      <p className="text-gray-400 text-sm">@{user.login}</p>
                    </div>
                  </button>
                  <Link
                    to={`/user/${user.login}`}
                    className="ml-3 px-4 py-2 bg-twitch-purple/20 hover:bg-twitch-purple/40 text-twitch-purple hover:text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    Профиль
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Статистика пользователя */}
        {selectedUser && (
          <div className="bg-twitch-dark-hover rounded-lg p-6">
            {isLoadingStats ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-twitch-purple"></div>
              </div>
            ) : userStats ? (
              <div className="space-y-6">
                {/* Информация о пользователе */}
                <div className="flex items-center justify-between pb-4 border-b border-gray-700">
                  <div className="flex items-center space-x-4">
                    {getTwitchAvatarUrl(userStats.avatar, 150) && (
                      <img
                        src={getTwitchAvatarUrl(userStats.avatar, 150)}
                        alt={userStats.displayName}
                        className="h-16 w-16 rounded-full object-cover"
                      />
                    )}
                    <div>
                      <h2 className="text-2xl font-bold text-white">{userStats.displayName}</h2>
                      <p className="text-gray-400">@{userStats.username}</p>
                    </div>
                  </div>
                  <Link
                    to={`/user/${userStats.username}`}
                    className="px-4 py-2 bg-twitch-purple hover:bg-purple-700 text-white rounded-lg font-medium transition-colors flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    Полный профиль
                  </Link>
                </div>

                {/* Основная статистика */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-twitch-dark rounded-lg p-4">
                    <h3 className="text-sm text-gray-400 mb-1">Возраст аккаунта</h3>
                    <p className="text-2xl font-bold text-white">{userStats.accountAgeDays} дн.</p>
                  </div>
                  <div className="bg-twitch-dark rounded-lg p-4">
                    <h3 className="text-sm text-gray-400 mb-1">Участий в розыгрышах</h3>
                    <p className="text-2xl font-bold text-white">
                      {userStats.participationCount || 0}
                    </p>
                  </div>
                  <div className="bg-twitch-dark rounded-lg p-4">
                    <h3 className="text-sm text-gray-400 mb-1">Побед</h3>
                    <p className="text-2xl font-bold text-green-400">
                      {userStats.winsHistory?.length || 0}
                    </p>
                  </div>
                </div>

                {userStats.winFrequency !== undefined && (
                  <div className="bg-twitch-dark rounded-lg p-4">
                    <h3 className="text-sm text-gray-400 mb-2">Частота побед</h3>
                    <div className="flex items-center space-x-3">
                      <div className="flex-1 bg-gray-700 rounded-full h-4 overflow-hidden">
                        <div
                          className="bg-green-500 h-full transition-all"
                          style={{ width: `${(userStats.winFrequency * 100).toFixed(1)}%` }}
                        />
                      </div>
                      <span className="text-white font-medium">
                        {(userStats.winFrequency * 100).toFixed(1)}%
                      </span>
                    </div>
                  </div>
                )}

                {/* История побед */}
                {userStats.winsHistory && userStats.winsHistory.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold text-white mb-4">История побед</h3>
                    <div className="space-y-3">
                      {userStats.winsHistory.map((win, index) => (
                        <div
                          key={index}
                          className="bg-twitch-dark rounded-lg p-4 flex justify-between items-center"
                        >
                          <div>
                            <p className="text-white font-medium">{win.giveawayTitle}</p>
                            <p className="text-gray-400 text-sm">
                              Стример: {win.streamerName}
                            </p>
                            <p className="text-gray-500 text-xs mt-1">
                              {format(new Date(win.wonAt), 'dd MMM yyyy HH:mm', { locale: ru })}
                            </p>
                          </div>
                          <span className="px-3 py-1 bg-green-500 rounded-full text-xs font-medium text-white">
                            Победитель
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(!userStats.winsHistory || userStats.winsHistory.length === 0) &&
                  (!userStats.participationCount || userStats.participationCount === 0) && (
                    <div className="text-center py-8 text-gray-400">
                      <p>У пользователя нет истории участия в розыгрышах</p>
                    </div>
                  )}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-400">
                <p>Не удалось загрузить статистику</p>
              </div>
            )}
          </div>
        )}

        {!selectedUser && !isLoadingStats && (
          <div className="bg-twitch-dark-hover rounded-lg p-12 text-center">
            <p className="text-gray-400 text-lg">
              Введите никнейм пользователя Twitch для поиска и просмотра статистики
            </p>
          </div>
        )}

        <footer className="mt-12 pt-8 border-t border-gray-800 text-center text-sm text-gray-500">
          <Link to="/privacy" className="text-gray-400 hover:text-white transition-colors">
            Политика конфиденциальности
          </Link>
        </footer>
      </div>
    </div>
  );
};

export default PublicPage;
