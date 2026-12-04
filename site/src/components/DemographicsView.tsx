import React from 'react';
import type { DemographicInsights, DemographicItem } from '@types';
import '@styles/Demographics.css';

interface DemographicsViewProps {
  demographics: DemographicInsights;
}

const MAX_ITEMS_PER_CATEGORY = 5;

const DemographicCategory: React.FC<{ title: string; items: DemographicItem[] }> = ({
  title,
  items,
}) => {
  const topItems = items.slice(0, MAX_ITEMS_PER_CATEGORY);
  if (topItems.length === 0) return null;
  // Bars are scaled to the category's top item, so the leader always fills the row.
  const max = Math.max(...topItems.map((item) => item.percentage), 0.0001);

  return (
    <div className="demographic-category">
      <h3 className="overline">{title}</h3>
      <ol className="category-items">
        {topItems.map((item, index) => (
          <li key={item.name} className="demographic-item">
            <span className="item-name">{item.name}</span>
            <span className="item-percentage">
              {Math.max(1, Math.round(item.percentage * 100))}%
            </span>
            <span className="item-bar" aria-hidden="true">
              <span
                className={`item-bar-fill ${index === 0 ? 'is-primary' : ''}`}
                style={{ width: `${Math.min((item.percentage / max) * 100, 100)}%` }}
              />
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
};

const CATEGORIES: { key: keyof DemographicInsights; title: string }[] = [
  { key: 'job_titles', title: 'Job titles' },
  { key: 'locations', title: 'Locations' },
  { key: 'industries', title: 'Industries' },
  { key: 'seniority', title: 'Seniority' },
  { key: 'company_size', title: 'Company size' },
  { key: 'companies', title: 'Companies' },
];

export const DemographicsView: React.FC<DemographicsViewProps> = ({ demographics }) => {
  const hasData = CATEGORIES.some(({ key }) => (demographics[key]?.length ?? 0) > 0);
  if (!hasData) return null;

  return (
    <section className="container wrapped-section" aria-labelledby="audience-title">
      <div className="section-head">
        <h2 className="section-title" id="audience-title">
          Who saw your posts
        </h2>
      </div>

      <div className="demographics-grid">
        {CATEGORIES.map(({ key, title }) => (
          <DemographicCategory key={key} title={title} items={demographics[key] ?? []} />
        ))}
      </div>
    </section>
  );
};
