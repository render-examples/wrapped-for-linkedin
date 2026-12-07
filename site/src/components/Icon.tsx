import React from 'react';
import { PushPin, X, XCircle, type Icon as PhosphorIcon } from '@phosphor-icons/react';

// Components pick an icon by name.
const ICONS = {
  pin: PushPin,
  close: X,
  error: XCircle,
} satisfies Record<string, PhosphorIcon>;

export type IconName = keyof typeof ICONS;

interface IconProps {
  name: IconName;
  className?: string;
}

/**
 * A solid icon in the current text color. It fills its parent, so set the size on the parent.
 */
export const Icon: React.FC<IconProps> = ({ name, className }) => {
  const Component = ICONS[name];
  return (
    <Component weight="fill" width="100%" height="100%" className={className} aria-hidden="true" />
  );
};
