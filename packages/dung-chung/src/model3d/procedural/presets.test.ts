import { describe, expect, it } from 'vitest';
import { parseSceneConfigJson, presetForSlug, THREEJS_TEMPLATE_OPTIONS } from './presets';

describe('procedural3d shared presets', () => {
  it('cung cấp đủ 7 khuôn mẫu kiến trúc Three.js (gồm custom-scene) với tham số mặc định hợp lệ', () => {
    expect(THREEJS_TEMPLATE_OPTIONS).toHaveLength(7);
    for (const opt of THREEJS_TEMPLATE_OPTIONS) {
      expect(opt.defaultConfig.template).toBe(opt.id);
      expect(opt.defaultConfig.camera.full.position).toHaveLength(3);
      expect(opt.defaultConfig.camera.detail.position).toHaveLength(3);
    }
  });

  it('parseSceneConfigJson giữ nguyên mảng parts của custom-scene', () => {
    const raw = JSON.stringify({
      template: 'custom-scene',
      title: 'Chùa Cổ Lễ',
      params: {
        skyColor: '#eef2f5',
        parts: [{ type: 'cylinder', pos: [0, 1, 0], size: [1.2, 1.4, 2, 8], color: '#c8a962', mat: 'stone' }],
      },
    });
    const parsed = parseSceneConfigJson(raw, 'Fallback');
    expect(parsed?.template).toBe('custom-scene');
    expect(parsed?.title).toBe('Chùa Cổ Lễ');
    expect(parsed?.params.parts).toHaveLength(1);
    expect(parsed?.params.parts?.[0]?.type).toBe('cylinder');
  });

  it('parseSceneConfigJson đọc đúng JSON lưu từ DB và tự điền mặc định khi thiếu trường phụ', () => {
    const parsed = parseSceneConfigJson(JSON.stringify({ template: 'citadel-gate', params: { archCount: 1 } }), 'Cổng thành cổ');
    expect(parsed).not.toBeNull();
    expect(parsed?.template).toBe('citadel-gate');
    expect(parsed?.title).toBe('Cổng thành cổ');
    expect(parsed?.params.archCount).toBe(1);
    expect(parsed?.camera.full.position).toHaveLength(3);

    expect(parseSceneConfigJson('{"template":"khong-hop-le"}')).toBeNull();
    expect(parseSceneConfigJson('not-json')).toBeNull();
  });

  it('gợi ý đúng preset theo slug cho 6 di sản mẫu', () => {
    expect(presetForSlug('thanh-nha-ho')?.template).toBe('citadel-gate');
    expect(presetForSlug('82-bia-tien-si-van-mieu-quoc-tu-giam')?.template).toBe('stele-pavilion');
    expect(presetForSlug('di-san-khac')).toBeNull();
  });
});
