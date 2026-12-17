export type TemplateId =
  | 'stele-pavilion'
  | 'citadel-gate'
  | 'ancient-tower'
  | 'lake-tower'
  | 'pagoda-tower'
  | 'communal-house';

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
}

export interface ToggleLayerLabels {
  hide: string;
  show: string;
}

export interface ProceduralModelParams {
  skyColor?: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  roofColor?: string;
  waterColor?: string;
  tiers?: number;
  archCount?: number;
  bayCount?: number;
  hasPond?: boolean;
  hasWatchtower?: boolean;
  inscriptionTitle?: string;
}

export interface ProceduralModelConfig {
  slug?: string;
  template: TemplateId;
  title: string;
  credit?: string;
  techNote?: string;
  detailLabel: string;
  toggleLayer?: ToggleLayerLabels;
  camera: {
    full: CameraPreset;
    detail: CameraPreset;
  };
  params: ProceduralModelParams;
}

export interface TemplateOption {
  id: TemplateId;
  label: string;
  description: string;
  defaultConfig: ProceduralModelConfig;
}
