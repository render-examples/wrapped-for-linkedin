import React from 'react';
import type { TopPost } from '@types';
import { PostEmbed } from '@components/PostEmbed';
import { formatDateString, formatNumber } from '@utils/formatters';
import '@styles/TopPostsDisplay.css';

interface TopPostsDisplayProps {
  posts: TopPost[];
}

const MAX_DISPLAYED_POSTS = 6;

export const TopPostsDisplay: React.FC<TopPostsDisplayProps> = ({ posts }) => {
  if (posts.length === 0) {
    return null;
  }

  return (
    <section className="container wrapped-section top-posts-section" aria-labelledby="posts-title">
      <div className="section-head section-head-split">
        <div className="section-head">
          <h2 className="section-title" id="posts-title">
            Your top posts
          </h2>
        </div>

        <details className="metrics-faq">
          <summary className="faq-summary">Why the numbers differ from LinkedIn</summary>
          <div className="faq-content">
            <p>
              <strong>Time window.</strong> The export covers the last 365 days. Older posts show
              what they earned inside that window, not their all-time totals.
            </p>
            <p>
              <strong>Engagement types.</strong> The export counts reactions, comments, shares,
              reposts, and clicks. A post on LinkedIn shows only reactions and comments.
            </p>
            <p>
              <strong>Missing posts.</strong> LinkedIn only embeds public posts. For the rest, the
              embed shows an error, but you still get the numbers and a link to the post.
            </p>
          </div>
        </details>
      </div>

      <ol className="posts-container">
        {posts.slice(0, MAX_DISPLAYED_POSTS).map((post) => (
          <li key={post.url} className="post-card">
            <div className="post-header">
              <span className="post-rank">{String(post.rank).padStart(2, '0')}</span>
              <span className="post-date overline">{formatDateString(post.publish_date)}</span>
            </div>

            <div className="post-embed-wrapper">
              <PostEmbed url={post.url} title={`LinkedIn post #${post.rank}`} variant="list" />
            </div>

            <dl className="top-post-stats">
              <div>
                <dt className="overline">Engagements</dt>
                <dd>{formatNumber(post.engagements)}</dd>
              </div>
              {post.impressions !== undefined && post.impressions > 0 && (
                <div>
                  <dt className="overline">Impressions</dt>
                  <dd>{formatNumber(post.impressions)}</dd>
                </div>
              )}
            </dl>
          </li>
        ))}
      </ol>
    </section>
  );
};
