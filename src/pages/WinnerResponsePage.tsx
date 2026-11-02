import { useEffect, useState, type SubmitEvent } from 'react';
import { useParams, Link } from 'react-router-dom';
import { publicApi } from '../api/public.api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '../utils/errors';
import { useTranslation } from 'react-i18next';
import { PublicBackdrop } from '../components/public/PublicChrome';
import { VibeLootLogo } from '../components/VibeLootLogo';
import { btnPrimary } from '../theme/publicUi';

/**
 * Билет победителя: верхний корешок с призом и нижняя часть с формой,
 * между ними — вырубка и пунктир, как на отрывном талоне.
 */
function Ticket({ stub, children }: { stub: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="vl relative flex min-h-screen items-center justify-center overflow-hidden p-4 sm:p-6">
      <PublicBackdrop />
      <div className="vl-rise relative z-10 w-full max-w-md">
        <div className="relative overflow-hidden rounded-xl bg-plum shadow-[0_40px_90px_-40px_rgba(0,0,0,0.9)] ring-1 ring-mist/[0.08]">
          <div className="bg-peach/[0.09] px-7 py-7 sm:px-9">{stub}</div>

          {/* Линия отрыва */}
          <div className="relative h-6">
            <span className="vl-notch -left-3" aria-hidden />
            <span className="vl-notch -right-3" aria-hidden />
            <span
              className="absolute left-6 right-6 top-1/2 border-t-2 border-dashed border-mist/15"
              aria-hidden
            />
          </div>

          <div className="px-7 pb-8 pt-2 sm:px-9">{children}</div>
        </div>
      </div>
    </div>
  );
}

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
      <div className="vl relative flex min-h-screen items-center justify-center overflow-hidden">
        <PublicBackdrop />
        <div className="relative z-10 h-12 w-12 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
      </div>
    );
  }

  if (!token || !info) {
    return (
      <Ticket
        stub={
          <div className="flex items-center justify-between gap-4">
            <VibeLootLogo to="/" size="sm" tone="soft" />
          </div>
        }
      >
        <p className="py-6 text-center text-sm leading-relaxed text-haze">{t('winnerResponse.invalidPage')}</p>
      </Ticket>
    );
  }

  if (submitted) {
    return (
      <Ticket
        stub={
          <div className="flex items-center justify-between gap-4">
            <VibeLootLogo to="/" size="sm" tone="soft" />
            <span className="rounded-full bg-mint/15 px-3.5 py-1 font-num text-[10px] uppercase tracking-[0.14em] text-mint">
              ✓
            </span>
          </div>
        }
      >
        <div className="py-6 text-center">
          <h2 className="vl-display text-[1.6rem] font-semibold text-mist">{t('winnerResponse.successTitle')}</h2>
          <p className="mt-3 text-sm leading-relaxed text-haze">{t('winnerResponse.successBody')}</p>
        </div>
      </Ticket>
    );
  }

  return (
    <Ticket
      stub={
        <>
          <div className="flex items-center justify-between gap-4">
            <VibeLootLogo to="/" size="sm" tone="soft" />
            <span className="rounded-full bg-peach/20 px-3.5 py-1 font-num text-[10px] uppercase tracking-[0.14em] text-peach">
              🏆 {t('winnerResponse.title')}
            </span>
          </div>

          <p className="mt-6 font-num text-[10px] uppercase tracking-[0.16em] text-shade">
            {t('winnerResponse.giveawayLabel')}
          </p>
          <p className="vl-display mt-2 text-[1.5rem] font-semibold text-mist">{info.giveawayTitle}</p>
          <p className="mt-1.5 font-num text-[12px] text-haze">@{info.twitchUsername}</p>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-haze">{t('winnerResponse.hint')}</p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={t('winnerResponse.placeholder')}
          className="vl-ruled min-h-[140px] w-full resize-y rounded-2xl border border-mist/[0.07] bg-veil/60 px-4 py-3 text-[15px] text-mist outline-none transition-colors placeholder:text-shade focus:border-lilac/45"
          maxLength={500}
          required
        />
        <button type="submit" disabled={submitting || !message.trim()} className={`${btnPrimary} w-full px-4 py-3.5`}>
          {submitting ? t('winnerResponse.submitting') : t('winnerResponse.submit')}
        </button>
      </form>

      <p className="mt-6 text-center text-xs">
        <Link to="/privacy" className="text-shade transition-colors hover:text-peach">
          {t('winnerResponse.privacy')}
        </Link>
      </p>
    </Ticket>
  );
};

export default WinnerResponsePage;
