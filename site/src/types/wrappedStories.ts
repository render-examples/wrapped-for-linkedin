/**
 * Types for the story cards.
 */

import type { Badge } from '@utils/badges';
import type { ColorwayId } from '@/art/palette';
import type { Print } from '@/wraps/prints';

type CardType =
  | 'total-impressions'
  | 'members-reached'
  | 'best-month'
  | 'top-post'
  | 'audience-industry'
  | 'audience-snapshot'
  | 'badges'
  | 'new-followers'
  | 'year-summary';

// Fields shared by most cards. Each card sets only the fields it shows.
export interface CardData {
  // The big value, such as "868.2K".
  value?: string;
  // The label above the value.
  label?: string;
  // One sentence under the value.
  context?: string;
  // Top post card.
  impressions?: string;
  url?: string;
  date?: string;
  // Top industry card. A fraction from 0 to 1.
  percentage?: number;
  // Year summary card.
  membersReached?: string;
  engagements?: string;
  newFollowers?: string;
}

export interface AudienceSection {
  label: string;
  items: { name: string; percentage: number }[];
}

type StoryBadge = Pick<Badge, 'id' | 'name' | 'description' | 'icon'>;

interface CardBase {
  id: string;
  // A short name, for the story index and screen readers.
  title: string;
  // The card's ground and type.
  colorway: ColorwayId;
  // The sheet the card shows: a wrapping paper, or the calendar of the user's year.
  print: Print;
  // What the print shows, in a few words. Only prints of the user's data have one.
  printCaption?: string;
}

export type ShareableCard = CardBase &
  (
    | { type: 'audience-snapshot'; data: CardData & { sections: AudienceSection[] } }
    | { type: 'badges'; data: CardData & { badges: StoryBadge[] } }
    | { type: Exclude<CardType, 'audience-snapshot' | 'badges'>; data: CardData }
  );

/**
 * Values the share button needs for file names and the LinkedIn share text.
 */
export interface ShareInfo {
  impressions: string;
  membersReached: string;
  year: number;
  // URL of the top post, used for the Peak Performer screenshot in exports.
  topPostUrl?: string;
  // Share sentence of the user's top badge, if they earned one.
  topBadgeSentence?: string;
}
