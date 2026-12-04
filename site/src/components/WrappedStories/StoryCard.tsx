import React from 'react';
import { BadgeSticker } from '@components/BadgeEmblem';
import { COLORWAYS } from '@/art/palette';
import { printDataUrl } from '@/wraps/prints';
import type { CardData, ShareableCard } from '@/types/wrappedStories';

interface StoryCardProps {
  card: ShareableCard;
  index: number;
  total: number;
  year: number;
  cardRef: React.RefObject<HTMLDivElement | null>;
}

// Values longer than these, in characters, set smaller so the card keeps its footer clear.
const LONG_VALUE = 7;
const XLONG_VALUE = 22;

/**
 * The 4:5 card people share, exported at 1080 × 1350. It lives off screen in the export deck;
 * the story stage shows the same content full size.
 */
export const StoryCard: React.FC<StoryCardProps> = ({ card, index, total, year, cardRef }) => {
  const colorway = COLORWAYS[card.colorway];
  const valueLength = card.data.value?.length ?? 0;
  const length =
    valueLength > XLONG_VALUE ? 'xlong' : valueLength > LONG_VALUE ? 'long' : undefined;
  return (
    <div
      ref={cardRef}
      className={`story-card story-card-${card.type}`}
      data-length={length}
      style={
        {
          '--card-ground': colorway.ground,
          '--card-fg': colorway.fg,
          '--card-light': colorway.light,
        } as React.CSSProperties
      }
      data-dark={colorway.dark || undefined}
    >
      <div className="card-head">
        <span>Wrapped for LinkedIn / {year}</span>
        <span className="card-count">
          {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
        </span>
      </div>

      <CardBody card={card} />

      <div className="card-foot">
        <span>wrappedforlinkedin.onrender.com</span>
        <img
          className="card-logo-render"
          src={
            colorway.dark
              ? '/images/render/render-logo-white-full.svg'
              : '/images/render/render-logo-black-full.svg'
          }
          alt="Render"
        />
      </div>
    </div>
  );
};

// The art band is about 1080 × 600 in the export. A calendar lays out for it; a wrap is cropped.
const BAND_WIDTH = 1080;
const BAND_HEIGHT = 600;

const CardArt: React.FC<{ card: ShareableCard }> = ({ card }) => (
  <div className="card-art">
    <img
      className="card-art-image"
      src={
        'calendar' in card.print
          ? printDataUrl(card.print, BAND_WIDTH, BAND_HEIGHT)
          : printDataUrl(card.print)
      }
      alt=""
    />
    {/* The export puts the post's screenshot here, when the screenshot service has one. */}
    {card.type === 'top-post' && card.data.url && (
      <div className="peak-post-embed-wrapper">
        <div className="peak-post-embed-container" />
      </div>
    )}
    {card.printCaption && <span className="card-art-caption">{card.printCaption}</span>}
  </div>
);

const Copy: React.FC<{ data: CardData }> = ({ data }) => {
  const long = (data.value?.length ?? 0) > LONG_VALUE;
  return (
    <div className="card-copy">
      {data.label && <p className="card-label">{data.label}</p>}
      {data.value && <p className={`card-value ${long ? 'card-value-long' : ''}`}>{data.value}</p>}
      {data.context && <p className="card-context">{data.context}</p>}
    </div>
  );
};

const CardBody: React.FC<{ card: ShareableCard }> = ({ card }) => {
  switch (card.type) {
    case 'year-summary':
      return (
        <>
          <CardArt card={card} />
          <div className="card-copy card-copy-summary">
            <p className="card-label">{card.data.label}</p>
            <p className="card-value card-value-long">{card.data.value}</p>
            <dl className="summary-metrics">
              <SummaryMetric label="Impressions" value={card.data.impressions} />
              <SummaryMetric label="People reached" value={card.data.membersReached} />
              <SummaryMetric label="Engagements" value={card.data.engagements} />
              <SummaryMetric label="New followers" value={card.data.newFollowers} />
            </dl>
          </div>
        </>
      );

    case 'audience-snapshot':
      return (
        <>
          <CardArt card={card} />
          <div className="card-copy card-copy-audience">
            <p className="card-label">{card.data.label}</p>
            <div className="audience-snapshot">
              {card.data.sections.map((section) => (
                <div key={section.label} className="audience-section">
                  <p className="audience-section-label">{section.label}</p>
                  <ol className="audience-list">
                    {section.items.map((item) => (
                      <li key={item.name} className="audience-item">
                        <span className="audience-item-name">{item.name}</span>
                        <span className="audience-item-percentage">
                          {item.percentage < 1 ? '<1' : item.percentage}%
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          </div>
        </>
      );

    case 'badges':
      return (
        <div className="card-copy card-copy-badges">
          <p className="card-label">{card.data.label}</p>
          <p className="card-value card-value-long">
            {card.data.badges.length === 1 ? '1 badge' : `${card.data.badges.length} badges`}
          </p>
          <ul className="story-badge-list">
            {card.data.badges.map((badge) => (
              <li key={badge.id} className="story-badge">
                <BadgeSticker id={badge.id} className="story-badge-disc" />
                <span className="story-badge-name">{badge.name}</span>
                <span className="story-badge-rule">{badge.description}</span>
              </li>
            ))}
          </ul>
        </div>
      );

    case 'top-post':
      return (
        <>
          <CardArt card={card} />
          <div className="card-copy card-copy-post">
            <Copy data={card.data} />
            {(card.data.impressions || card.data.date) && (
              <dl className="card-stats">
                {card.data.date && (
                  <div className="card-stat">
                    <dt className="card-stat-label">Published</dt>
                    <dd className="card-stat-value">{card.data.date}</dd>
                  </div>
                )}
                {card.data.impressions && (
                  <div className="card-stat">
                    <dt className="card-stat-label">Impressions</dt>
                    <dd className="card-stat-value">{card.data.impressions}</dd>
                  </div>
                )}
              </dl>
            )}
          </div>
        </>
      );

    default:
      return (
        <>
          <CardArt card={card} />
          <Copy data={card.data} />
        </>
      );
  }
};

const SummaryMetric: React.FC<{ label: string; value?: string }> = ({ label, value }) => (
  <div className="summary-metric">
    <dt className="summary-metric-label">{label}</dt>
    <dd className="summary-metric-value">{value}</dd>
  </div>
);
