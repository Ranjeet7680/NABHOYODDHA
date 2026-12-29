export type PaintRegionId =
  | 'mainBody'
  | 'upperFuselage'
  | 'lowerFuselage'
  | 'leftWing'
  | 'rightWing'
  | 'nose'
  | 'verticalTail'
  | 'horizontalStab'
  | 'wingTips'
  | 'engineHousing'
  | 'engineNozzles'
  | 'canopyTint';

export type MaterialFinishId =
  | 'matte'
  | 'satin'
  | 'glossy'
  | 'metallic'
  | 'brushed-metal'
  | 'carbon-fiber'
  | 'pearl'
  | 'satin-stealth'
  | 'ceramic-white'
  | 'polished-titanium';

export type FlagPositionId =
  | 'dual-tail'
  | 'left-tail'
  | 'right-tail'
  | 'left-fuselage'
  | 'right-fuselage'
  | 'left-wing'
  | 'right-wing'
  | 'upper-wing'
  | 'lower-wing'
  | 'nose'
  | 'engine-housing';

export type FlagVariantId =
  | 'full-color'
  | 'tail-small'
  | 'tail-large'
  | 'low-vis'
  | 'national-stripes';

export type MarkingFontId = 'Rajdhani' | 'Orbitron' | 'Noto Sans Devanagari' | 'monospace';

export type CanopyTintId = 'Smoke' | 'Gold' | 'Clear' | 'Cyan' | 'StealthBlack';

export interface PaintRegions {
  mainBody: string;
  upperFuselage: string;
  lowerFuselage: string;
  leftWing: string;
  rightWing: string;
  nose: string;
  verticalTail: string;
  horizontalStab: string;
  wingTips: string;
  engineHousing: string;
  engineNozzles: string;
  canopyTint: string;
}

export interface AircraftCustomizationConfig {
  schemaVersion: 1;
  aircraftId: string;
  aircraftName: string;
  countryCode: string; // ISO 3166-1 alpha-2 uppercase, or '' for No Flag
  countryName: string;
  pilotName: string;
  tailNumber: string;
  squadron: string;
  customText: string;
  sanskritName: string;
  showMarkings: boolean;
  fontFamily: MarkingFontId;
  fontSize: number; // 0.6..1.5
  fontColor: string;
  fontOutline: boolean;
  letterSpacing: number; // 0..6
  textRotation: number; // -35..35 deg
  skinId: string;
  finish: MaterialFinishId;
  metallic: number; // 0..1
  roughness: number; // 0.05..1
  clearcoat: number; // 0..1
  reflectionIntensity: number; // 0..2
  weathering: number; // 0..1
  dirt: number; // 0..1
  scratches: number; // 0..1
  regions: PaintRegions;
  canopyTintPreset: CanopyTintId;
  flagEnabled: boolean;
  flagPosition: FlagPositionId;
  flagVariant: FlagVariantId;
  flagScale: number; // 0.5..1.8
  flagOffsetX: number; // -0.5..0.5
  flagOffsetY: number; // -0.5..0.5
  flagRotationDeg: number; // -45..45
  flagOpacity: number; // 0.2..1
  flagBorder: boolean;
  flagSymmetry: boolean;
  leftFlagFlipped: boolean;
  rightFlagFlipped: boolean;
  showCountryName: boolean;
  showCountryCode: boolean;
  showEmblem: boolean;
  favorite: boolean;
  updatedAt: string;
}

export interface SkinPresetDef {
  id: string;
  name: string;
  tagline: string;
  isBharatEdition?: boolean;
  finish: MaterialFinishId;
  metallic: number;
  roughness: number;
  clearcoat: number;
  weathering: number;
  canopyTintPreset: CanopyTintId;
  regions: PaintRegions;
  emblemMode?: 'none' | 'tricolor' | 'garuda-gold' | 'skyroot' | 'bharat';
}

export interface SavedCustomLivery {
  liveryId: string;
  name: string;
  favorite: boolean;
  config: AircraftCustomizationConfig;
  updatedAt: string;
}
