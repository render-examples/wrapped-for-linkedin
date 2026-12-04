import React, { useMemo, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { YearSummary } from '@components/YearSummary';
import { TopPostsDisplay } from '@components/TopPostsDisplay';
import { DemographicsView } from '@components/DemographicsView';
import { WrappedStoriesContainer } from '@components/WrappedStories/WrappedStoriesContainer';
import { FinalMessage } from '@components/FinalMessage';
import { BadgesSection } from '@components/BadgesSection';
import { getEarnedBadges } from '@utils/badges';
import { generateShareableCards } from '@utils/cardDataMapper';
import { formatNumber, getWrappedYear } from '@utils/formatters';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import type { ParsedExcelData } from '@utils/excel/types';
import type { ShareInfo } from '@/types/wrappedStories';
import '@styles/UnifiedDashboard.css';

interface UnifiedDashboardProps {
  data: ParsedExcelData;
  onUploadNewData?: () => void;
}

export const UnifiedDashboard: React.FC<UnifiedDashboardProps> = ({ data, onUploadNewData }) => {
  const { discovery_data: discoveryData, demographics, engagement_by_day: engagementByDay } = data;
  const topPosts = data.top_posts ?? [];
  const topPostUrl = topPosts[0]?.url;
  const hasAnyData = Boolean(discoveryData || demographics || topPosts.length > 0);
  // Below 1024px the stories play full screen, and open as soon as the cards load.
  const compact = useMediaQuery('(max-width: 1023px)');
  const [storiesOpen, setStoriesOpen] = useState(true);

  const wrappedCards = useMemo(
    () => (discoveryData ? generateShareableCards(data) : []),
    [data, discoveryData],
  );

  const earnedBadges = useMemo(() => getEarnedBadges(data), [data]);
  const year = getWrappedYear(discoveryData);

  const shareInfo = useMemo<ShareInfo>(
    () => ({
      impressions: formatNumber(discoveryData?.total_impressions || 0),
      membersReached: formatNumber(discoveryData?.members_reached || 0),
      year,
      topPostUrl,
      topBadgeSentence: earnedBadges[0]?.shareSentence,
    }),
    [discoveryData, topPostUrl, earnedBadges, year],
  );

  const showStories = wrappedCards.length > 0 && (!compact || storiesOpen);

  return (
    <div className="dashboard">
      {showStories && (
        // A story error closes the stories and keeps the dashboard.
        <ErrorBoundary
          fallback={null}
          onError={(error) => console.error('Stories render error:', error)}
        >
          <WrappedStoriesContainer
            cards={wrappedCards}
            shareInfo={shareInfo}
            overlay={compact}
            onClose={() => setStoriesOpen(false)}
          />
        </ErrorBoundary>
      )}

      {compact && wrappedCards.length > 0 && (
        <section className="container dashboard-replay">
          <div>
            <h1 className="dashboard-replay-title">Your {year}, wrapped</h1>
            <p className="dashboard-replay-text">{wrappedCards.length} cards to watch and share.</p>
          </div>
          <button className="button primary" onClick={() => setStoriesOpen(true)}>
            Play your year
          </button>
        </section>
      )}

      {discoveryData && <YearSummary discovery={discoveryData} engagementByDay={engagementByDay} />}

      <BadgesSection badges={earnedBadges} />

      {topPosts.length > 0 && <TopPostsDisplay posts={topPosts} />}

      {demographics && <DemographicsView demographics={demographics} />}

      {!hasAnyData && (
        <section className="container wrapped-section">
          <div className="section-head">
            <h2 className="section-title">This file has no analytics in it</h2>
            <p className="section-lede">
              Export your LinkedIn analytics for the past 365 days, then upload that file.
            </p>
          </div>
        </section>
      )}

      <FinalMessage onUploadNewData={onUploadNewData} />
    </div>
  );
};
