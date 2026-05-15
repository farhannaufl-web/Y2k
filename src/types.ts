export interface FilterSettings {
  brightness: number;
  contrast: number;
  saturation: number;
  blur: number;
  noise: number;
  asciiScale: number;
  asciiChars: string;
  pixelation: number;
  glitch: number;
  aberration: number;
  scanlines: number;
}

export type TabType = 'ascii' | 'retro';

export interface AppState {
  file: File | null;
  mediaType: 'image' | 'video' | null;
  previewUrl: string | null;
  activeTab: TabType;
  settings: FilterSettings;
}

export const INITIAL_SETTINGS: FilterSettings = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  blur: 0,
  noise: 0,
  asciiScale: 4,
  asciiChars: '@%#*+=-:. ',
  pixelation: 1,
  glitch: 0,
  aberration: 2,
  scanlines: 10,
};
