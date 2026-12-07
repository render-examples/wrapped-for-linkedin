import React from 'react';
import { Icon } from '@components/Icon';
import { getLinkedInEmbedUrl } from '@utils/linkedinEmbed';

// The story card and the dashboard list style the embed with different classes.
interface EmbedClasses {
  frame: string;
  iframe: string;
  footer: string;
  noEmbed: string;
  icon: string;
  link: string;
}

const CLASS_NAMES: Record<'card' | 'list', EmbedClasses> = {
  card: {
    frame: 'peak-post-embed-container',
    iframe: 'peak-post-iframe',
    footer: 'peak-post-footer',
    noEmbed: 'peak-post-fallback',
    icon: 'peak-post-fallback-icon',
    link: 'peak-post-link',
  },
  list: {
    frame: 'post-embed-frame',
    iframe: 'linkedin-iframe',
    footer: 'post-embed-footer',
    noEmbed: 'post-fallback',
    icon: 'fallback-icon',
    link: 'fallback-link',
  },
};

interface PostEmbedProps {
  url: string;
  title: string;
  variant: keyof typeof CLASS_NAMES;
}

/**
 * Show the LinkedIn embed and a link to the post.
 * The link lets people reach a post that is not public, because LinkedIn then shows an error in the embed.
 * For a URL with no post ID, show a pin and the link.
 */
export const PostEmbed: React.FC<PostEmbedProps> = ({ url, title, variant }) => {
  const classes = CLASS_NAMES[variant];
  const embedUrl = getLinkedInEmbedUrl(url);
  const link = (
    <a href={url} target="_blank" rel="noopener noreferrer" className={classes.link}>
      Open post
    </a>
  );

  if (!embedUrl) {
    return (
      <div className={classes.noEmbed}>
        <div className={classes.icon}>
          <Icon name="pin" />
        </div>
        {link}
      </div>
    );
  }

  return (
    <>
      <div className={classes.frame}>
        {/* Check the sandbox tokens in a browser after a change. The embed needs scripts,
            its own origin for LinkedIn cookies, and popups for links to linkedin.com. */}
        <iframe
          src={embedUrl}
          title={title}
          className={classes.iframe}
          loading="lazy"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        />
      </div>
      <div className={classes.footer}>{link}</div>
    </>
  );
};
