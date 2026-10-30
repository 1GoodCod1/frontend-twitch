import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FollowedChannelsGrid } from '../FollowedChannelsGrid';
import { panel } from '../../theme/publicUi';
import type {
  FollowsAnalytics,
  EnrichedFollowedChannel,
  PatternInsightSection,
} from '../../utils/followPatterns';

function EmptyState({ message }: { message: string }) {
  return (
    <div className={`${panel} vl-rise flex flex-col items-center gap-4 py-16`}>
      <span className="grid h-14 w-14 place-items-center rounded-full bg-lilac/12 text-lilac">
        <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </span>
      <p className="mx-auto max-w-xs text-center text-sm text-shade">{message}</p>
    </div>
  );
}

type FilterType = 'all' | 'rapid' | 'veterans' | 'recent';
type SortType = 'newest' | 'oldest' | 'gap_asc';

type Props = {
  enriched: EnrichedFollowedChannel[];
  analytics: FollowsAnalytics;
  isLoading?: boolean;
  error?: string | null;
};

function insightToneClass(tone: PatternInsightSection['tone']): string {
  if (tone === 'attention') return 'border-amber-400/40 bg-amber-500/[0.07]';
  if (tone === 'calm') return 'border-line/55 bg-elevated/40';
  return 'border-line/65 bg-plum/35';
}

function PatternSection({ section }: { section: PatternInsightSection }) {
  const lines = section.body.split('\n').filter(Boolean);
  return (
    <div className={`rounded-xl border px-4 py-3 ${insightToneClass(section.tone)}`}>
      <h4 className="font-ui text-xs font-semibold uppercase tracking-[0.12em] text-mist">{section.title}</h4>
      {lines.length <= 1 ? (
        <p className="mt-2 text-sm leading-relaxed text-haze">{section.body}</p>
      ) : (
        <ul className="mt-2 space-y-2.5 text-sm leading-relaxed text-haze">
          {lines.map((line) => (
            <li key={line} className="flex gap-2">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-peach/90" aria-hidden />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function UserFollowsExplorer({ enriched, analytics, isLoading, error }: Props) {
  const { t, i18n } = useTranslation();
  const isRu = i18n.language.startsWith('ru');

  const [filterType, setFilterType] = useState<FilterType>('all');
  const [sortType, setSortType] = useState<SortType>('newest');
  const [showExactDuration, setShowExactDuration] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  const totalCount = enriched.length;

  const processedEdges = useMemo(() => {
    let list: EnrichedFollowedChannel[] = [...enriched];

    if (filterType === 'rapid') {
      list = list.filter((ch) => ch.isRapidFollow);
    } else if (filterType === 'veterans') {
      list = list.filter((ch) => ch.duration.totalDays >= 365);
    } else if (filterType === 'recent') {
      list = list.filter((ch) => ch.duration.totalDays < 30);
    }

    if (sortType === 'newest') {
      list.sort((a, b) => new Date(b.followedAt).getTime() - new Date(a.followedAt).getTime());
    } else if (sortType === 'oldest') {
      list.sort((a, b) => new Date(a.followedAt).getTime() - new Date(b.followedAt).getTime());
    } else if (sortType === 'gap_asc') {
      list.sort((a, b) => (a.gapSeconds ?? 9999999) - (b.gapSeconds ?? 9999999));
    }

    return list;
  }, [enriched, filterType, sortType]);

  const totalPages = Math.ceil(processedEdges.length / pageSize);
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedEdges = processedEdges.slice(startIndex, startIndex + pageSize);
  const filterMiss = totalCount > 0 && processedEdges.length === 0;

  useEffect(() => {
    setCurrentPage(1);
  }, [filterType, sortType]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    document.getElementById('channels')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const arrow =
    'grid h-10 w-10 place-items-center rounded-full border border-mist/[0.08] text-haze transition-colors hover:border-mist/20 hover:text-mist disabled:opacity-25';

  if (isLoading) {
    return <FollowedChannelsGrid isLoading edges={[]} />;
  }

  if (error) {
    return (
      <div className={`${panel} py-12 text-center text-sm text-rose`}>{error}</div>
    );
  }

  if (totalCount === 0) {
    return (
      <div className={`${panel} py-12 text-center text-sm text-haze`}>{t('userProfile.noChannels')}</div>
    );
  }

  return (
    <div className="space-y-6">
      {analytics.totalFollows > 1 && (
        <div className="grid gap-4 lg:grid-cols-[minmax(11rem,14rem)_1fr]">
          <div className="flex flex-col justify-center rounded-2xl border border-line/60 bg-plum/40 p-5 backdrop-blur-xl font-num">
            <p className="text-xs font-semibold text-shade sm:text-sm">{isRu ? 'Средняя пауза' : 'Average gap'}</p>
            <p className="mt-2 text-3xl font-black tabular-nums text-peach sm:text-[2rem]">
              ~{analytics.averageGapDays}
            </p>
            <p className="text-sm text-haze">{isRu ? 'дней между шагами' : 'days between steps'}</p>
            <p className="mt-3 text-xs leading-relaxed text-shade">
              {isRu
                ? `${analytics.gapCount} интервалов · ${analytics.totalFollows} каналов`
                : `${analytics.gapCount} gaps · ${analytics.totalFollows} channels`}
            </p>
          </div>

          <div className="rounded-2xl border border-line/60 bg-plum/40 p-5 backdrop-blur-xl">
            <p className="font-ui text-xs font-semibold uppercase tracking-[0.14em] text-shade">
              {isRu ? 'Примеры по каналам' : 'Examples by channel'}
            </p>
            <div className="mt-4 flex flex-col gap-3">
              {analytics.patternReport.sections.map((section) => (
                <PatternSection key={section.id} section={section} />
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/50 pb-5 font-num text-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', isRu ? `Все (${totalCount})` : `All (${totalCount})`, 'bg-peach text-plum'],
              ['rapid', isRu ? `Серии (${analytics.rapidFollowsCount})` : `Rapid (${analytics.rapidFollowsCount})`, 'bg-amber-400 text-plum'],
              ['veterans', isRu ? 'Ветераны (1+ год)' : 'Veterans (1y+)', 'bg-peach text-dusk'],
              ['recent', isRu ? 'Свежие (< 1 мес)' : 'Recent (< 1m)', 'bg-teal-500 text-plum'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilterType(key)}
              className={`rounded-xl px-3.5 py-2 font-semibold transition-colors ${
                filterType === key
                  ? `${key === 'all' ? 'bg-peach text-plum' : key === 'rapid' ? 'bg-amber-400 text-plum' : key === 'veterans' ? 'bg-peach text-dusk' : 'bg-teal-500 text-plum'} shadow-sm`
                  : 'bg-mist/[0.05] text-haze hover:bg-mist/[0.09] hover:text-mist'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={sortType}
            onChange={(e) => setSortType(e.target.value as SortType)}
            className="cursor-pointer rounded-xl border border-line/70 bg-plum/70 px-3 py-1.5 text-xs text-mist outline-none focus:border-peach/30"
          >
            <option value="newest">{isRu ? 'Сначала новые' : 'Newest first'}</option>
            <option value="oldest">{isRu ? 'Сначала старые' : 'Oldest first'}</option>
            <option value="gap_asc">{isRu ? 'По минимальной паузе' : 'Smallest gap first'}</option>
          </select>

          <button
            type="button"
            onClick={() => setShowExactDuration(!showExactDuration)}
            className="rounded-xl border border-line/70 bg-mist/[0.04] px-2.5 py-1.5 text-shade transition-colors hover:text-mist"
          >
            {showExactDuration ? (isRu ? 'Детальный' : 'Detailed') : isRu ? 'Компактный' : 'Compact'}
          </button>
        </div>
      </div>

      {filterMiss ? (
        <EmptyState
          message={
            isRu ? 'По выбранному фильтру каналы не найдены.' : 'No channels match the selected filter.'
          }
        />
      ) : (
        <>
          <FollowedChannelsGrid
            isLoading={false}
            edges={paginatedEdges}
            layout="grid"
            showExactDuration={showExactDuration}
          />

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-4 pt-4">
              <button
                type="button"
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                className={arrow}
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <span className="font-num text-[13px] tabular-nums text-haze">
                <span className="text-mist">{currentPage}</span>
                <span className="mx-1.5 text-shade">/</span>
                {totalPages}
              </span>
              <button
                type="button"
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                className={arrow}
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
