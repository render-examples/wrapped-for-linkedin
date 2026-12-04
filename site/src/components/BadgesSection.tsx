import React from 'react';
import type { Badge } from '@utils/badges';
import { BadgeSticker } from '@components/BadgeEmblem';
import '@styles/BadgesSection.css';

interface BadgesSectionProps {
  badges: Badge[];
}

/**
 * Show the badges the user earned. Renders nothing if they earned none.
 */
export const BadgesSection: React.FC<BadgesSectionProps> = ({ badges }) => {
  if (badges.length === 0) {
    return null;
  }

  return (
    <section className="container wrapped-section" aria-labelledby="badges-title">
      <div className="section-head">
        <h2 className="section-title" id="badges-title">
          Add these to your headline
        </h2>
        <p className="section-lede">
          {badges.length === 1 ? 'One badge' : `${badges.length} badges`} earned this year.
        </p>
      </div>
      <ul className="badges-grid">
        {badges.map((badge) => (
          <li key={badge.id} className="badge-card">
            <BadgeSticker id={badge.id} className="badge-card-disc" />
            <div className="badge-text">
              <h3 className="badge-name">{badge.name}</h3>
              <p className="badge-rule">{badge.description}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};
