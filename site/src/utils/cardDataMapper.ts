/**
 * Map parsed Excel data to shareable story cards.
 */

import type { AudienceSection, CardData, ShareableCard } from '@/types/wrappedStories';
import type { DemographicInsights, DemographicItem, ParsedExcelData } from '@utils/excel/types';
import { calculateBestMonth } from '@utils/bestMonthCalculator';
import { formatVenueComparison } from '@utils/venueComparison';
import {
  formatBadgeCount,
  formatDateString,
  formatNumber,
  getWrappedYear,
} from '@utils/formatters';
import { getEarnedBadges, type Badge } from '@utils/badges';
import { getMonthlySeries, type MonthPoint } from '@utils/monthlySeries';

const AUDIENCE_ITEMS_PER_SECTION = 3;

// Convert a fraction from 0 to 1 to a whole-number percentage.
function toPercent(fraction: number | undefined): number {
  return Math.round((fraction || 0) * 100);
}

/**
 * Get the top companies, locations, and seniority levels of the people who saw the posts.
 * Empty categories are skipped.
 */
export function getAudienceSections(demographics?: DemographicInsights): AudienceSection[] {
  const categories: [string, DemographicItem[] | undefined][] = [
    ['Top companies', demographics?.companies],
    ['Top locations', demographics?.locations],
    ['Top seniority levels', demographics?.seniority],
  ];

  return categories.flatMap(([label, items]) =>
    items && items.length > 0
      ? [
          {
            label,
            items: items.slice(0, AUDIENCE_ITEMS_PER_SECTION).map((item) => ({
              name: item.name,
              percentage: toPercent(item.percentage),
            })),
          },
        ]
      : [],
  );
}

/** The metrics on the year summary card, in display order. */
export function getSummaryMetrics(data: CardData): { label: string; value?: string }[] {
  return [
    { label: 'Impressions', value: data.impressions },
    { label: 'People reached', value: data.membersReached },
    { label: 'Engagements', value: data.engagements },
    { label: 'New followers', value: data.newFollowers },
  ];
}

/**
 * Make the shareable cards from parsed Excel data.
 * The cards are in story order. Cards without data are skipped.
 * Pass the earned badges if the caller already has them.
 */
export function generateShareableCards(
  data: ParsedExcelData,
  badges: Badge[] = getEarnedBadges(data),
): ShareableCard[] {
  const cards: ShareableCard[] = [];
  const discovery = data.discovery_data;
  const year = getWrappedYear(discovery);

  if (discovery?.total_impressions) {
    cards.push({
      id: 'total-impressions',
      type: 'total-impressions',
      title: 'Impressions',
      colorway: 'tonal',
      print: { wrap: 'posts' },
      data: {
        value: formatNumber(discovery.total_impressions),
        label: 'Impressions',
        context: `Your posts were seen ${discovery.total_impressions.toLocaleString('en-US')} times.`,
      },
    });
  }

  if (discovery?.members_reached) {
    const membersReached = discovery.members_reached;
    const venue = formatVenueComparison(membersReached);
    cards.push({
      id: 'members-reached',
      type: 'members-reached',
      title: 'Reach',
      colorway: 'paper',
      print: { wrap: 'people' },
      data: {
        value: formatNumber(membersReached),
        label: 'People reached',
        context: venue ? `${venue}.` : 'That many different people saw your posts.',
      },
    });
  }

  if (data.top_posts && data.top_posts.length > 0) {
    const topPost = data.top_posts[0];
    cards.push({
      id: 'top-post',
      type: 'top-post',
      title: 'Top post',
      colorway: 'periwinkle',
      print: { wrap: 'hearts' },
      data: {
        value: formatNumber(topPost.engagements),
        impressions: topPost.impressions ? formatNumber(topPost.impressions) : undefined,
        label: 'Top post',
        context: 'Engagements on your best post of the year.',
        url: topPost.url,
        date: topPost.publish_date ? formatDateString(topPost.publish_date) : undefined,
      },
    });
  }

  if (data.demographics?.industries && data.demographics.industries.length > 0) {
    const topIndustry = data.demographics.industries[0];
    const percentage = toPercent(topIndustry.percentage);
    cards.push({
      id: 'top-industry',
      type: 'audience-industry',
      title: 'Top industry',
      colorway: 'lime',
      print: { wrap: 'briefcases' },
      data: {
        value: topIndustry.name,
        label: 'Top industry',
        context: `${percentage}% of your audience works in it.`,
      },
    });
  }

  const audienceSections = getAudienceSections(data.demographics);
  if (audienceSections.length > 0) {
    cards.push({
      id: 'audience-snapshot',
      type: 'audience-snapshot',
      title: 'Your audience',
      colorway: 'ink',
      print: { wrap: 'globes' },
      data: {
        label: 'Your audience',
        context: 'The people who saw your posts',
        sections: audienceSections,
      },
    });
  }

  const bestMonth = calculateBestMonth(data.engagement_by_day ?? []);
  if (bestMonth) {
    const bestYear = bestMonth.monthYear.split(' ')[1];
    const isBest = (month: MonthPoint) =>
      `${month.short} ${month.key.slice(0, 4)}` === bestMonth.monthYear;
    // Search every month, because the best month can be older than the months the calendar shows.
    const match = getMonthlySeries(data.engagement_by_day, Infinity).find(isBest);
    const fullMonth = match ? match.long.split(' ')[0] : bestMonth.month;
    const months = getMonthlySeries(data.engagement_by_day);
    cards.push({
      id: 'best-month',
      type: 'best-month',
      title: 'Best month',
      colorway: 'pink',
      print: {
        calendar: {
          months: months.map((month) => ({
            label: month.short,
            value: month.engagements,
            display: formatNumber(month.engagements),
          })),
          best: months.findIndex(isBest),
        },
      },
      printCaption: 'Engagements by month',
      data: {
        value: fullMonth,
        label: 'Best month',
        context: `${bestMonth.engagements.toLocaleString('en-US')} engagements in ${fullMonth} ${bestYear}.`,
      },
    });
  }

  if (discovery?.new_followers) {
    cards.push({
      id: 'new-followers',
      type: 'new-followers',
      title: 'New followers',
      colorway: 'sky',
      print: { wrap: 'bells' },
      data: {
        value: `+${formatNumber(discovery.new_followers)}`,
        label: 'New followers',
        context:
          discovery.new_followers === 1
            ? 'One person followed you this year.'
            : `${discovery.new_followers.toLocaleString('en-US')} people followed you this year.`,
      },
    });
  }

  if (badges.length > 0) {
    cards.push({
      id: 'badges',
      type: 'badges',
      title: 'Badges',
      colorway: 'taupe',
      print: { wrap: 'thumbs' },
      data: {
        label: 'Badges',
        context: `You earned ${formatBadgeCount(badges.length)} this year.`,
        badges: badges.map(({ id, name, description }) => ({ id, name, description })),
      },
    });
  }

  // Year summary. This card is always last.
  cards.push({
    id: 'year-summary',
    type: 'year-summary',
    title: 'Your year',
    colorway: 'iris',
    print: { wrap: 'reactions' },
    data: {
      value: "That's a wrap",
      label: `Your ${year}`,
      impressions: formatNumber(discovery?.total_impressions || 0),
      membersReached: formatNumber(discovery?.members_reached || 0),
      engagements: formatNumber(discovery?.total_engagements || 0),
      newFollowers: formatNumber(discovery?.new_followers || 0),
    },
  });

  return cards;
}
