import type { Settings } from '@/lib/store';

/** Pages are black and white only, like a printed mushaf: white paper, or night mode's black page. */
export const LIGHT: PageColors = { paper: '#FFFFFF', ink: '#000000', frame: '#000000', band: '#EBEBEB' };
export const NIGHT: PageColors = { paper: '#000000', ink: '#FFFFFF', frame: '#FFFFFF', band: '#262626' };

/** The page overlay is a neutral dim: black at the chosen strength, never a colour tint. */
export const OVERLAY_DIM = '#000000';

/** Page colours: `frame` is used for the borders and rules, `band` behind surah headers and para openings. */
export type PageColors = { paper: string; ink: string; frame: string; band: string };

export function pageColors(s: Settings): PageColors {
  return s.night ? NIGHT : LIGHT;
}

/** Colours for the app's own screens (home, lists, settings). */
export function uiColors(night: boolean) {
  return night
    ? {
        bg: '#0E0F0D', card: '#1B1D1A', text: '#ECE7DA', muted: '#9A968B', accent: '#D4B25C', border: '#2C2F2A',
        primary: '#1F5A2A', onPrimary: '#F1EEE4', onPrimaryMuted: '#C9D6C6', header: '#10301A', frame: '#3F7F4A',
        heading: '#D4B25C',
      }
    : {
        bg: '#F4F4F2', card: '#FFFFFF', text: '#1D2420', muted: '#6B6F69', accent: '#A8852F', border: '#DADDD5',
        primary: '#17561E', onPrimary: '#FFFFFF', onPrimaryMuted: '#D3E4D2', header: '#1E5E24', frame: '#1B6B23',
        heading: '#17561E',
      };
}
export type UIColors = ReturnType<typeof uiColors>;
