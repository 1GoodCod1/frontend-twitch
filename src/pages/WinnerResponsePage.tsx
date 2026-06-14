import { useEffect, useState, type SubmitEvent } from 'react';
import { useParams, Link } from 'react-router-dom';
import { publicApi } from '../api/public.api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '../utils/errors';
import { useTranslation } from 'react-i18next';

const WinnerResponsePage = () => {
  const { t } = useTranslation();
  const { token } = useParams<{ token: string }>();
  const [info, setInfo] = useState<{ twitchUsername: string; giveawayTitle: string } | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    publicApi
      .getWinnerByToken(token)
      .then((data) => {
        if (data) setInfo(data);
      })
      .catch(() => {
        toast.error(t('winnerResponse.invalidToast'));
      })
      .finally(() => setLoading(false));
  }, [token, t]);

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!token || !message.trim()) return;
    setSubmitting(true);
    try {
      await publicApi.winnerRespond(token, message.trim());
      setSubmitted(true);
      toast.success(t('winnerResponse.sentToast'));
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t('winnerResponse.sendError')));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-twitch-dark flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-twitch-purple" />
      </div>
    );
  }

  if (!token || !info) {
    return (
      <div className="min-h-screen bg-twitch-dark flex items-center justify-center p-4">
        <div className="bg-twitch-dark-hover rounded-lg p-8 max-w-md w-full text-center">
          <p className="text-gray-400">{t('winnerResponse.invalidPage')}</p>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-twitch-dark flex items-center justify-center p-4">
        <div className="bg-twitch-dark-hover rounded-lg p-8 max-w-md w-full text-center">
          <h2 className="text-2xl font-bold text-white mb-2">{t('winnerResponse.successTitle')}</h2>
          <p className="text-gray-400">{t('winnerResponse.successBody')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-twitch-dark flex items-center justify-center p-4">
      <div className="bg-twitch-dark-hover rounded-lg p-8 max-w-md w-full">
        <h1 className="text-2xl font-bold text-white mb-2">{t('winnerResponse.title')}</h1>
        <p className="text-gray-400 mb-2">
          {t('winnerResponse.giveawayLabel')} <span className="text-white">{info.giveawayTitle}</span>
        </p>
        <p className="text-gray-400 mb-6 text-sm">{t('winnerResponse.hint')}</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t('winnerResponse.placeholder')}
            className="w-full px-4 py-3 bg-twitch-dark border border-gray-700 rounded-md text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-twitch-purple min-h-[120px]"
            maxLength={500}
            required
          />
          <button
            type="submit"
            disabled={submitting || !message.trim()}
            className="w-full px-4 py-3 bg-twitch-purple hover:bg-purple-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white rounded-md font-medium transition-colors"
          >
            {submitting ? t('winnerResponse.submitting') : t('winnerResponse.submit')}
          </button>
        </form>
        <p className="mt-6 text-center text-xs text-gray-500">
          <Link to="/privacy" className="text-gray-400 hover:text-white transition-colors">
            {t('winnerResponse.privacy')}
          </Link>
        </p>
      </div>
    </div>
  );
};

export default WinnerResponsePage;
