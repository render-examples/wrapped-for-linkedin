import React from 'react';
import { LONG_VALUE } from '@components/WrappedStories/StoryCard';
import { BadgeSticker } from '@components/BadgeEmblem';
import type { ShareableCard } from '@/types/wrappedStories';
import { getSummaryMetrics } from '@utils/cardDataMapper';
import { formatAudiencePercentage, formatBadgeCount } from '@utils/formatters';

const Line: React.FC<{ delay: number; className: string; children: React.ReactNode }> = ({
  delay,
  className,
  children,
}) => (
  <p
    className={`stage-rise ${className}`}
    style={{ '--delay': `${delay}ms` } as React.CSSProperties}
  >
    <span>{children}</span>
  </p>
);

const Follow: React.FC<{ delay: number; className?: string; children: React.ReactNode }> = ({
  delay,
  className,
  children,
}) => (
  <div
    className={`stage-follow ${className ?? ''}`}
    style={{ '--delay': `${delay}ms` } as React.CSSProperties}
  >
    {children}
  </div>
);

/** The copy for a card, at stage size. */
export const StageCopy: React.FC<{ card: ShareableCard }> = ({ card }) => {
  const { data } = card;
  const long = (data.value?.length ?? 0) > LONG_VALUE;
  const value = data.value && (
    <Line delay={140} className={`stage-value ${long ? 'stage-value-long' : ''}`}>
      {data.value}
    </Line>
  );
  const label = data.label && (
    <Line delay={60} className="stage-label">
      {data.label}
    </Line>
  );

  switch (card.type) {
    case 'audience-snapshot':
      return (
        <>
          {label}
          <Line delay={140} className="stage-value stage-value-long">
            Who saw your posts
          </Line>
          <Follow delay={420} className="stage-audience">
            {card.data.sections.map((section) => (
              <div key={section.label} className="stage-audience-section">
                <p className="stage-audience-label">{section.label}</p>
                <ol>
                  {section.items.map((item) => (
                    <li key={item.name}>
                      <span>{item.name}</span>
                      <span>{formatAudiencePercentage(item.percentage)}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </Follow>
        </>
      );

    case 'badges':
      return (
        <>
          {label}
          <Line delay={140} className="stage-value stage-value-long">
            {formatBadgeCount(card.data.badges.length)}
          </Line>
          <Follow delay={420} className="stage-badges">
            <ul>
              {card.data.badges.map((badge) => (
                <li key={badge.id}>
                  <BadgeSticker id={badge.id} className="stage-badge-sticker" />
                  <span className="stage-badge-name">{badge.name}</span>
                  <span className="stage-badge-rule">{badge.description}</span>
                </li>
              ))}
            </ul>
          </Follow>
        </>
      );

    case 'year-summary':
      return (
        <>
          {label}
          {value}
          <Follow delay={420} className="stage-metrics">
            <dl>
              {getSummaryMetrics(data).map((metric) => (
                <div key={metric.label}>
                  <dt>{metric.label}</dt>
                  <dd>{metric.value}</dd>
                </div>
              ))}
            </dl>
          </Follow>
        </>
      );

    case 'top-post':
      return (
        <>
          {label}
          {value}
          <Follow delay={400}>
            <p className="stage-context">{data.context}</p>
          </Follow>
          <Follow delay={520} className="stage-metrics">
            <dl>
              {data.date && (
                <div>
                  <dt>Published</dt>
                  <dd>{data.date}</dd>
                </div>
              )}
              {data.impressions && (
                <div>
                  <dt>Impressions</dt>
                  <dd>{data.impressions}</dd>
                </div>
              )}
            </dl>
            {data.url && (
              <a className="stage-link" href={data.url} target="_blank" rel="noopener noreferrer">
                Open the post ↗
              </a>
            )}
          </Follow>
        </>
      );

    default:
      return (
        <>
          {label}
          {value}
          {data.context && (
            <Follow delay={400}>
              <p className="stage-context">{data.context}</p>
            </Follow>
          )}
        </>
      );
  }
};
