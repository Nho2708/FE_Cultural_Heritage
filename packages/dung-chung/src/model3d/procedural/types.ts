export type TemplateId =
  | 'stele-pavilion'
  | 'citadel-gate'
  | 'ancient-tower'
  | 'lake-tower'
  | 'pagoda-tower'
  | 'communal-house'
  | 'custom-scene';

export type ScenePrimitiveKind = 'box' | 'cylinder' | 'cone' | 'sphere' | 'torus' | 'arch' | 'roof';
export type SceneMaterialKind = 'plain' | 'stone' | 'brick' | 'courtyard' | 'roofTile' | 'water' | 'wood' | 'gold' | 'grass';

export interface ScenePart {
  type: ScenePrimitiveKind;
  name?: string;
  pos: [number, number, number];
  size: number[];
  rot?: [number, number, number];
  scale?: [number, number, number];
  color: string;
  mat?: SceneMaterialKind;
  opacity?: number;
  emissive?: string;
  layer?: 'main' | 'toggle';
}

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
  /** Danh sách khối hình học tự do dùng cho khuôn mẫu `custom-scene` (do AI hoặc người dùng tạo). */
  parts?: ScenePart[];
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
