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
  // New ASCII Settings
  asciiBgColor: string;
  asciiColor: string;
  asciiInvert: boolean;
  asciiMode: 'charset' | 'shape';
  asciiRotation: number;
  asciiAutoRotate: boolean;
  asciiRotationInterval: number;
  // Retro Presets
  retroPreset: 'none' | 'cyber' | 'vivid' | 'dreamy' | 'halftone';
  // Preset Specific Settings
  bloomIntensity: number;
  gridOverlay: number;
  sharpness: number;
  shadowTint: string;
  grainSize: number;
  vignetteBlur: number;
  warmth: number;
  dotScale: number;
  patternAngle: number;
  cmykOffset: number;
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
  // ASCII Defaults
  asciiBgColor: '#0a0a0a',
  asciiColor: '#00ff41',
  asciiInvert: false,
  asciiMode: 'charset',
  asciiRotation: 0,
  asciiAutoRotate: false,
  asciiRotationInterval: 100,
  // Retro Defaults
  retroPreset: 'none',
  bloomIntensity: 0,
  gridOverlay: 0,
  sharpness: 0,
  shadowTint: '#000000',
  grainSize: 1,
  vignetteBlur: 0,
  warmth: 0,
  dotScale: 4,
  patternAngle: 45,
  cmykOffset: 0,
};

export const RETRO_PRESETS: Record<string, Partial<FilterSettings>> = {
  cyber: {
    brightness: 110,
    contrast: 140,
    saturation: 180,
    aberration: 8,
    scanlines: 40,
    noise: 15,
    glitch: 25,
    bloomIntensity: 40,
    gridOverlay: 30,
    retroPreset: 'cyber',
  },
  vivid: {
    brightness: 130,
    contrast: 160,
    saturation: 200,
    aberration: 2,
    scanlines: 5,
    noise: 10,
    pixelation: 1,
    sharpness: 40,
    shadowTint: '#1a0033',
    retroPreset: 'vivid',
  },
  dreamy: {
    brightness: 115,
    contrast: 90,
    saturation: 80,
    blur: 4,
    aberration: 12,
    noise: 15,
    scanlines: 2,
    grainSize: 4,
    vignetteBlur: 30,
    warmth: 20,
    retroPreset: 'dreamy',
  },
  halftone: {
    brightness: 100,
    contrast: 180,
    saturation: 0,
    pixelation: 1,
    scanlines: 0,
    noise: 20,
    dotScale: 6,
    patternAngle: 45,
    cmykOffset: 2,
    retroPreset: 'halftone',
  }
};
