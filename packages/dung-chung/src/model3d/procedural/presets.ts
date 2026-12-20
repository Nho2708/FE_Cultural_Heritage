import type { ProceduralModelConfig, TemplateId, TemplateOption } from './types';

export type {
  CameraPreset,
  ProceduralModelConfig,
  ProceduralModelParams,
  SceneMaterialKind,
  ScenePart,
  ScenePrimitiveKind,
  TemplateId,
  TemplateOption,
  ToggleLayerLabels,
} from './types';

export const THREEJS_TEMPLATE_OPTIONS: readonly TemplateOption[] = [
  {
    id: 'stele-pavilion',
    label: 'Nhà bia & Bia Tiến sĩ (stele-pavilion)',
    description: 'Rùa đá đội bia khắc chữ Hán dưới nhà bia 4 cột sơn son, mái đao cong 2 tầng.',
    defaultConfig: {
      slug: '82-bia-tien-si-van-mieu-quoc-tu-giam',
      template: 'stele-pavilion',
      title: 'Nhà bia và Bia Tiến sĩ Văn Miếu – Quốc Tử Giám',
      detailLabel: 'Cận cảnh bia đá',
      toggleLayer: { hide: 'Ẩn nhà bia', show: 'Hiện nhà bia' },
      camera: {
        full: { position: [5.2, 3.6, 6.4], target: [0, 2.25, 0] },
        detail: { position: [1.55, 2.15, 3.15], target: [0, 1.75, 0.15] },
      },
      params: {
        skyColor: '#f2ece1',
        primaryColor: '#535b56',
        secondaryColor: '#8c1d18',
        roofColor: '#9e3b24',
        accentColor: '#c9a252',
        inscriptionTitle: '進 士 題 名 記',
      },
    },
  },
  {
    id: 'citadel-gate',
    label: 'Cổng thành đá vòm cuốn (citadel-gate)',
    description: 'Cổng thành đá khối xếp khít với 1 hoặc 3 cửa vòm cuốn, lan can mặt thành và cánh tường.',
    defaultConfig: {
      slug: 'thanh-nha-ho',
      template: 'citadel-gate',
      title: 'Cổng Nam Thành nhà Hồ',
      detailLabel: 'Cận cảnh cửa vòm',
      toggleLayer: { hide: 'Ẩn cánh tường thành', show: 'Hiện cánh tường thành' },
      camera: {
        full: { position: [6.8, 3.8, 8.8], target: [0, 1.85, 0] },
        detail: { position: [0.4, 2.0, 4.9], target: [0, 1.65, 0.2] },
      },
      params: {
        skyColor: '#eef1ec',
        primaryColor: '#7b847c',
        secondaryColor: '#5f6861',
        accentColor: '#9ea79c',
        archCount: 3,
      },
    },
  },
  {
    id: 'ancient-tower',
    label: 'Tháp gạch cổ giật cấp (ancient-tower)',
    description: 'Tháp gạch nung đỏ giật cấp nhiều tầng, tháp góc và hồ nước bao quanh (Tháp Vĩnh Hưng, Tháp Chăm).',
    defaultConfig: {
      slug: 'di-tich-khao-co-vinh-hung',
      template: 'ancient-tower',
      title: 'Tháp cổ Vĩnh Hưng',
      detailLabel: 'Cận cảnh cửa tháp',
      toggleLayer: { hide: 'Ẩn hồ & tường bao', show: 'Hiện hồ & tường bao' },
      camera: {
        full: { position: [5.8, 3.9, 6.8], target: [0, 2.35, 0] },
        detail: { position: [0.9, 1.9, 3.6], target: [0, 1.6, 0.4] },
      },
      params: {
        skyColor: '#f1ece2',
        primaryColor: '#9f462c',
        secondaryColor: '#7a321e',
        accentColor: '#c9a678',
        waterColor: '#4c6b5d',
        tiers: 3,
        hasPond: true,
      },
    },
  },
  {
    id: 'lake-tower',
    label: 'Tháp giữa hồ (lake-tower)',
    description: 'Tháp 3 tầng cửa vòm đứng trên gò xanh giữa mặt hồ (Tháp Rùa Hồ Hoàn Kiếm).',
    defaultConfig: {
      slug: 'ho-hoan-kiem-va-den-ngoc-son',
      template: 'lake-tower',
      title: 'Tháp Rùa – Hồ Hoàn Kiếm',
      detailLabel: 'Cận cảnh thân tháp',
      toggleLayer: { hide: 'Ẩn mặt hồ xung quanh', show: 'Hiện mặt hồ xung quanh' },
      camera: {
        full: { position: [6.0, 3.6, 7.2], target: [0, 1.95, 0] },
        detail: { position: [1.8, 2.2, 3.8], target: [0, 1.9, 0] },
      },
      params: {
        skyColor: '#eaf1ef',
        primaryColor: '#b8b09c',
        secondaryColor: '#8d8573',
        roofColor: '#7f7363',
        waterColor: '#2f6e62',
        accentColor: '#537a47',
        tiers: 3,
      },
    },
  },
  {
    id: 'pagoda-tower',
    label: 'Tháp chùa đá bát giác (pagoda-tower)',
    description: 'Tháp chùa 3–7 tầng đá bát giác vươn cao như ngòi bút, bệ sen đá và 4 đèn đá (Chùa Bút Tháp).',
    defaultConfig: {
      slug: 'chua-but-thap',
      template: 'pagoda-tower',
      title: 'Tháp Bảo Nghiêm – Chùa Bút Tháp',
      detailLabel: 'Cận cảnh đỉnh tháp bút',
      toggleLayer: { hide: 'Ẩn sân & đèn đá', show: 'Hiện sân & đèn đá' },
      camera: {
        full: { position: [5.6, 4.2, 6.8], target: [0, 2.9, 0] },
        detail: { position: [2.2, 4.6, 3.2], target: [0, 4.2, 0] },
      },
      params: {
        skyColor: '#f3efe7',
        primaryColor: '#9d9c94',
        secondaryColor: '#76766f',
        roofColor: '#86847b',
        accentColor: '#c9a65a',
        tiers: 5,
      },
    },
  },
  {
    id: 'communal-house',
    label: 'Đình làng mái cong (communal-house)',
    description: 'Kiến trúc đình làng gỗ lim sơn son với mái ngói mũi hài đồ sộ, 4 đầu đao cong vút (Đình Bảng).',
    defaultConfig: {
      slug: 'dinh-bang',
      template: 'communal-house',
      title: 'Đình Bảng – Kiến trúc đình làng Bắc Bộ',
      detailLabel: 'Cận cảnh hiên & cột gỗ',
      toggleLayer: { hide: 'Ẩn mái đình (xem hệ cột)', show: 'Hiện mái đình' },
      camera: {
        full: { position: [7.2, 4.0, 8.2], target: [0, 2.0, 0] },
        detail: { position: [2.1, 1.9, 4.6], target: [0, 1.55, 0] },
      },
      params: {
        skyColor: '#f4ede2',
        primaryColor: '#5b3220',
        secondaryColor: '#8e241b',
        roofColor: '#a23c24',
        accentColor: '#c9a252',
        bayCount: 5,
      },
    },
  },
  {
    id: 'custom-scene',
    label: 'Cảnh 3D tự do / AI dựng riêng (custom-scene)',
    description: 'Dựng hình khối 3D riêng biệt theo mô tả & ảnh của từng di sản (do AI tạo hoặc chỉnh tay JSON).',
    defaultConfig: {
      template: 'custom-scene',
      title: 'Mô hình 3D dựng theo di sản',
      detailLabel: 'Cận cảnh công trình',
      toggleLayer: { hide: 'Ẩn cảnh phụ', show: 'Hiện cảnh phụ' },
      camera: {
        full: { position: [7.5, 5.2, 8.8], target: [0, 2.2, 0] },
        detail: { position: [2.8, 2.8, 4.6], target: [0, 2.0, 0] },
      },
      params: {
        skyColor: '#f1ece2',
        primaryColor: '#c9a66b',
        secondaryColor: '#7a4b32',
        roofColor: '#9e3b24',
        accentColor: '#d4af37',
        parts: [
          { type: 'cylinder', name: 'ground', pos: [0, -0.1, 0], size: [6.4, 6.7, 0.2, 48], color: '#9c5a44', mat: 'courtyard', layer: 'toggle' },
          { type: 'box', name: 'plinth', pos: [0, 0.2, 0], size: [4.2, 0.4, 3.6], color: '#8f918c', mat: 'stone' },
          { type: 'box', name: 'body', pos: [0, 1.4, 0], size: [3.0, 2.0, 2.4], color: '#c9a66b', mat: 'brick' },
          { type: 'arch', name: 'portal', pos: [0, 0.4, 1.25], size: [1.3, 1.4, 0.28], color: '#3b2418', mat: 'plain' },
          { type: 'roof', name: 'roof', pos: [0, 3.05, 0], size: [0.9, 2.9, 1.3, 4], color: '#9e3b24', mat: 'roofTile' },
          { type: 'cone', name: 'finial', pos: [0, 3.95, 0], size: [0.22, 0.6, 12], color: '#d4af37', mat: 'gold' },
        ],
      },
    },
  },
];

const TEMPLATE_BY_ID = new Map<TemplateId, TemplateOption>(THREEJS_TEMPLATE_OPTIONS.map((t) => [t.id, t]));

export function getTemplateOption(id: TemplateId): TemplateOption {
  return TEMPLATE_BY_ID.get(id) ?? THREEJS_TEMPLATE_OPTIONS[0]!;
}

/** Gợi ý preset theo slug di sản (nếu trùng 1 trong 6 di sản mẫu). */
export function presetForSlug(slug: string | null | undefined): ProceduralModelConfig | null {
  if (!slug) return null;
  const found = THREEJS_TEMPLATE_OPTIONS.find((item) => item.defaultConfig.slug === slug);
  return found ? structuredClone(found.defaultConfig) : null;
}

/**
 * Đọc chuỗi `sceneConfigJson` lưu trong Database thành `ProceduralModelConfig` đầy đủ (tự điền mặc định camera/nhãn từ template nếu thiếu).
 */
export function parseSceneConfigJson(raw: string | null | undefined, fallbackTitle?: string | null): ProceduralModelConfig | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ProceduralModelConfig>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.template !== 'string') return null;
    const option = TEMPLATE_BY_ID.get(parsed.template as TemplateId);
    if (!option) return null;
    const base = option.defaultConfig;
    return {
      slug: typeof parsed.slug === 'string' ? parsed.slug : base.slug,
      template: option.id,
      title: (typeof parsed.title === 'string' && parsed.title.trim()) || fallbackTitle?.trim() || base.title,
      detailLabel: (typeof parsed.detailLabel === 'string' && parsed.detailLabel.trim()) || base.detailLabel,
      toggleLayer: parsed.toggleLayer ?? base.toggleLayer,
      camera: {
        full: parsed.camera?.full ?? base.camera.full,
        detail: parsed.camera?.detail ?? base.camera.detail,
      },
      params: {
        ...base.params,
        ...(parsed.params ?? {}),
      },
    };
  } catch {
    return null;
  }
}
