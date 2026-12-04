/**
 * Render brand colors and the colorways the story cards use.
 * Values come from the Render brand system: paper and tonal ink surfaces, the Iris accent,
 * the lights, the signal, and the warm grounds.
 */

export const BRAND = {
  paper: '#F2EFEC',
  tonalInk: '#100008',
  ink: '#200008',
  stone100: '#E7E4E0',
  stone300: '#BFB9B4',
  stone600: '#756963',
  iris300: '#B3B1FA',
  iris400: '#968DFA',
  iris600: '#6C35F5',
  iris700: '#581CCB',
  iris900: '#2E1964',
  lime: '#E1F572',
  sky: '#A2E4F4',
  pink: '#F6A9CD',
  periwinkle: '#B3B1FA',
  vermilion: '#FF553D',
  plum: '#411731',
  umber: '#511F0C',
  moss: '#393623',
  ochre: '#6F571E',
  taupe: '#6A5A4B',
} as const;

export type Rgb = [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const value = parseInt(hex.replace('#', ''), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

/** `a` with `amount` (0 to 1) of `b` mixed in, in sRGB. */
export function mixHex(a: string, b: string, amount: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const channel = (x: number, y: number) =>
    Math.round((x + (y - x) * amount) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${channel(ar, br)}${channel(ag, bg)}${channel(ab, bb)}`;
}

export type ColorwayId =
  | 'tonal'
  | 'plum'
  | 'paper'
  | 'taupe'
  | 'moss'
  | 'umber'
  | 'ochre'
  | 'ink'
  | 'periwinkle'
  | 'lime'
  | 'pink'
  | 'sky'
  | 'iris';

export interface Colorway {
  id: ColorwayId;
  ground: string;
  // Type on the ground.
  fg: string;
  // Labels and marks on the ground. Passes 4.5:1 on its ground.
  light: string;
  dark: boolean;
}

export const COLORWAYS: Record<ColorwayId, Colorway> = {
  tonal: {
    id: 'tonal',
    ground: BRAND.tonalInk,
    fg: BRAND.paper,
    light: BRAND.lime,
    dark: true,
  },
  plum: {
    id: 'plum',
    ground: BRAND.plum,
    fg: BRAND.paper,
    light: BRAND.periwinkle,
    dark: true,
  },
  paper: {
    id: 'paper',
    ground: BRAND.paper,
    fg: BRAND.ink,
    light: BRAND.iris600,
    dark: false,
  },
  taupe: {
    id: 'taupe',
    ground: BRAND.taupe,
    fg: BRAND.paper,
    light: BRAND.sky,
    dark: true,
  },
  moss: {
    id: 'moss',
    ground: BRAND.moss,
    fg: BRAND.paper,
    light: BRAND.lime,
    dark: true,
  },
  umber: {
    id: 'umber',
    ground: BRAND.umber,
    fg: BRAND.paper,
    light: BRAND.pink,
    dark: true,
  },
  ochre: {
    id: 'ochre',
    ground: BRAND.ochre,
    fg: BRAND.paper,
    light: BRAND.paper,
    dark: true,
  },
  ink: {
    id: 'ink',
    ground: BRAND.ink,
    fg: BRAND.paper,
    light: BRAND.periwinkle,
    dark: true,
  },
  // Light grounds take ink type.
  periwinkle: {
    id: 'periwinkle',
    ground: BRAND.periwinkle,
    fg: BRAND.ink,
    light: BRAND.iris900,
    dark: false,
  },
  lime: {
    id: 'lime',
    ground: BRAND.lime,
    fg: BRAND.ink,
    light: BRAND.moss,
    dark: false,
  },
  pink: {
    id: 'pink',
    ground: BRAND.pink,
    fg: BRAND.ink,
    light: BRAND.plum,
    dark: false,
  },
  sky: {
    id: 'sky',
    ground: BRAND.sky,
    fg: BRAND.ink,
    light: BRAND.iris900,
    dark: false,
  },
  iris: {
    id: 'iris',
    ground: BRAND.iris600,
    fg: '#FFFFFF',
    light: BRAND.lime,
    dark: true,
  },
};
