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
    <div className={`${panel} vl-rise flex flex-col items-center gap-3 py-16`}>
      <svg className="h-8 w-8 text-peach" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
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
  if (tone === 'attention') return 'border-amber-400/35 bg-amber-950/60';
  if (tone === 'calm') return 'border-line/70 bg-elevated';
  return 'border-line/80 bg-raised';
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
  const pageSize = 60;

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
    'grid h-10 w-10 place-items-center rounded-lg border border-line/70 text-haze transition-colors hover:border-kick/50 hover:text-mist disabled:opacity-25';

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

  const filters = [
    ['all', isRu ? 'Все' : 'All', totalCount, 'bg-peach text-plum'],
    ['rapid', isRu ? 'Серии' : 'Rapid', analytics.rapidFollowsCount, 'bg-amber-400 text-plum'],
    ['veterans', isRu ? 'Ветераны (1+ год)' : 'Veterans (1y+)', null, 'bg-peach text-dusk'],
    ['recent', isRu ? 'Свежие (< 1 мес)' : 'Recent (< 1m)', null, 'bg-teal-500 text-plum'],
  ] as const;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[19rem_minmax(0,1fr)]">
      <aside className="flex flex-col gap-4 lg:sticky lg:top-[86px] lg:max-h-[calc(100vh-102px)] lg:overflow-y-auto lg:pr-1 vl-scroll">
        <div className={`${panel} p-2`}>
          <div className="flex flex-wrap gap-1 font-num text-sm lg:flex-col" role="radiogroup">
            {filters.map(([key, label, count, activeCls]) => {
              const active = filterType === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setFilterType(key)}
                  className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-left font-semibold transition-colors ${
                    active ? `${activeCls} shadow-sm` : 'text-haze hover:bg-mist/[0.05] hover:text-mist'
                  }`}
                >
                  <span className="truncate">{label}</span>
                  {count !== null && (
                    <span className={`shrink-0 tabular-nums ${active ? 'opacity-70' : 'text-shade'}`}>{count}</span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center gap-2 border-t border-line/60 px-1 pt-2 font-num text-sm">
            <select
              value={sortType}
              onChange={(e) => setSortType(e.target.value as SortType)}
              className="min-w-0 flex-1 cursor-pointer rounded-lg border border-line/70 bg-veil/60 px-2.5 py-1.5 text-xs text-mist outline-none focus:border-peach/40"
            >
              <option value="newest">{isRu ? 'Сначала новые' : 'Newest first'}</option>
              <option value="oldest">{isRu ? 'Сначала старые' : 'Oldest first'}</option>
              <option value="gap_asc">{isRu ? 'По минимальной паузе' : 'Smallest gap first'}</option>
            </select>
            <button
              type="button"
              onClick={() => setShowExactDuration(!showExactDuration)}
              className="shrink-0 rounded-lg border border-line/70 px-2.5 py-1.5 text-xs text-shade transition-colors hover:border-line hover:text-mist"
            >
              {showExactDuration ? (isRu ? 'Детальный' : 'Detailed') : isRu ? 'Компактный' : 'Compact'}
            </button>
          </div>
        </div>

        {analytics.totalFollows > 1 && (
          <>
            <div className={`${panel} px-5 py-4 font-num`}>
              <p className="text-xs font-semibold text-shade">{isRu ? 'Средняя пауза' : 'Average gap'}</p>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="text-3xl font-black tabular-nums text-peach">~{analytics.averageGapDays}</span>
                <span className="text-sm text-haze">{isRu ? 'дней между шагами' : 'days between steps'}</span>
              </p>
              <p className="mt-2 text-xs text-shade">
                {isRu
                  ? `${analytics.gapCount} интервалов · ${analytics.totalFollows} каналов`
                  : `${analytics.gapCount} gaps · ${analytics.totalFollows} channels`}
              </p>
            </div>

            <div className={`${panel} p-4`}>
              <p className="font-ui text-xs font-semibold uppercase tracking-[0.14em] text-shade">
                {isRu ? 'Примеры по каналам' : 'Examples by channel'}
              </p>
              <div className="mt-3 flex flex-col gap-2.5">
                {analytics.patternReport.sections.map((section) => (
                  <PatternSection key={section.id} section={section} />
                ))}
              </div>
            </div>
          </>
        )}
      </aside>

      <div className="min-w-0">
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
            <div className="mt-6 flex items-center justify-center gap-4 border-t border-line/50 pt-5">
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
    </div>
  );
}
