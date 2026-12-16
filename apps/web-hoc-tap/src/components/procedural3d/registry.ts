import rawConfigs from './heritageModels.json';
import type { ProceduralModelConfig } from './types';

/**
 * Sổ đăng ký mô hình 3D Three.js đọc trực tiếp từ `heritageModels.json`.
 * Tệp này KHÔNG import Three.js nên không làm tăng dung lượng bundle chính.
 * Khi muốn thêm di sản mới: chỉ cần thêm 1 object vào `heritageModels.json`.
 */

const CONFIGS = rawConfigs as ProceduralModelConfig[];

const BY_SLUG = new Map<string, ProceduralModelConfig>(CONFIGS.map((item) => [item.slug, item]));

export function hasProceduralModel(slug: string): boolean {
  return BY_SLUG.has(slug);
}

export function getProceduralModelConfig(slug: string): ProceduralModelConfig | null {
  return BY_SLUG.get(slug) ?? null;
}

export function listProceduralModels(): readonly ProceduralModelConfig[] {
  return CONFIGS;
}
