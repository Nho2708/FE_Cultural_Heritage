import { describe, expect, it } from 'vitest';
import { parseSceneConfigJson, presetForSlug, THREEJS_TEMPLATE_OPTIONS } from './presets';

describe('procedural3d shared presets', () => {
  it('cung cấp đủ 6 khuôn mẫu kiến trúc Three.js với tham số mặc định hợp lệ', () => {
    expect(THREEJS_TEMPLATE_OPTIONS).toHaveLength(6);
    for (const opt of THREEJS_TEMPLATE_OPTIONS) {
      expect(opt.defaultConfig.template).toBe(opt.id);
      expect(opt.defaultConfig.camera.full.position).toHaveLength(3);
      expect(opt.defaultConfig.camera.detail.position).toHaveLength(3);
    }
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
