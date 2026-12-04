import React from 'react';
import type { Badge } from '@utils/badges';
import { BRAND } from '@/art/palette';
import { stickerDataUrl } from '@/wraps/stickers';
import type { ReactionId } from '@/wraps/glyphs';
import '@styles/BadgeEmblem.css';

// Each badge is a reaction sticker on a ground.
const STICKERS: Record<Badge['id'], [ReactionId, string]> = {
  millionaire: ['celebrate', BRAND.plum],
  viral: ['love', BRAND.periwinkle],
  'community-builder': ['support', BRAND.lime],
  'thought-leader': ['insightful', BRAND.ink],
  grindset: ['like', BRAND.vermilion],
};

interface BadgeStickerProps {
  id: Badge['id'];
  className?: string;
}

/** A badge: a round sticker with a reaction on it. Set the size with `className`. */
export const BadgeSticker: React.FC<BadgeStickerProps> = ({ id, className }) => {
  const [reaction, ground] = STICKERS[id];
  return (
    <img
      className={`badge-sticker ${className ?? ''}`}
      src={stickerDataUrl(reaction, ground)}
      alt=""
      aria-hidden="true"
    />
  );
};
