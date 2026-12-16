import { describe, expect, it } from 'vitest';
import { getProceduralModelConfig, hasProceduralModel, listProceduralModels } from './registry';

const VALID_TEMPLATES = new Set(['stele-pavilion', 'citadel-gate', 'ancient-tower', 'lake-tower', 'pagoda-tower', 'communal-house']);

describe('procedural3d JSON registry', () => {
  it('chứa đủ 6 di sản mẫu với slug duy nhất và template hợp lệ', () => {
    const models = listProceduralModels();
    expect(models.length).toBe(6);

    const slugs = new Set<string>();
    for (const model of models) {
      expect(model.slug).toBeTruthy();
      expect(slugs.has(model.slug)).toBe(false);
      slugs.add(model.slug);
      expect(VALID_TEMPLATES.has(model.template)).toBe(true);
      expect(model.camera.full.position).toHaveLength(3);
      expect(model.camera.detail.position).toHaveLength(3);
    }
  });

  it('tra cứu đúng 6 di sản đã cấu hình và trả về null với di sản chưa khai báo', () => {
    const expectedSlugs = [
      '82-bia-tien-si-van-mieu-quoc-tu-giam',
      'thanh-nha-ho',
      'di-tich-khao-co-vinh-hung',
      'ho-hoan-kiem-va-den-ngoc-son',
      'chua-but-thap',
      'dinh-bang',
    ];
    for (const slug of expectedSlugs) {
      expect(hasProceduralModel(slug)).toBe(true);
      expect(getProceduralModelConfig(slug)?.slug).toBe(slug);
    }
    expect(hasProceduralModel('di-san-khong-ton-tai')).toBe(false);
    expect(getProceduralModelConfig('di-san-khong-ton-tai')).toBeNull();
  });
});
