import type {
  EventVerification,
  EventVerificationState,
  ReconstructionDetail,
  ReconstructionEvent,
  ReconstructionMaterial,
  ReconstructionRow,
  ReconstructionStep,
  VerificationSummary,
} from '@dsvhvn/dung-chung/api';

// Dữ liệu giả cho thẩm định sự kiện và hồ sơ dựng mô hình 3D, theo đúng khuôn trả về của máy chủ.

export function verificationSummaryOf(result: VerificationSummary['result'], overrides: Partial<VerificationSummary> = {}): VerificationSummary {
  const label = { CONFIRMED: 'Đã xác nhận', REJECTED: 'Không xác nhận', NEEDS_MORE_SOURCES: 'Cần thêm nguồn' }[result];
  return { id: 1, result, resultLabel: label, reviewerName: 'PGS. Nguyễn Văn Kiên', verifiedAt: '2026-12-10T03:00:00Z', ...overrides };
}

export function eventStateOf(eventId: number, overrides: Partial<EventVerificationState> = {}): EventVerificationState {
  return {
    eventId,
    eventName: `Sự kiện số ${eventId}`,
    timelineId: 10,
    timelineName: 'Giai đoạn số 10',
    startYear: 1800 + eventId,
    timeText: String(1800 + eventId),
    latest: null,
    verificationCount: 0,
    reconstructionCount: 0,
    ...overrides,
  };
}

export function verificationOf(id: number, overrides: Partial<EventVerification> = {}): EventVerification {
  return {
    id,
    eventId: 101,
    reviewerName: 'TS. Trần Thị Hoa',
    result: 'NEEDS_MORE_SOURCES',
    resultLabel: 'Cần thêm nguồn',
    note: 'Thiếu bản đồ thời Nguyễn.',
    verifiedAt: '2026-12-01T05:00:00Z',
    createdAt: '2026-12-01T05:00:00Z',
    recordedBy: 1,
    recorderName: 'Quản trị hệ thống',
    references: [],
    ...overrides,
  };
}

export function reconstructionRowOf(id: number, overrides: Partial<ReconstructionRow> = {}): ReconstructionRow {
  return {
    id,
    heritageId: 1,
    heritageName: 'Quần thể di tích Cố đô Huế',
    heritageSlug: 'quan-the-di-tich-co-do-hue',
    title: `Dựng lại Ngọ Môn ${id}`,
    targetPeriod: 'Thời Nguyễn, năm 1833',
    method: 'FROM_DRAWINGS',
    methodLabel: 'Dựng tay từ bản đồ, bản vẽ, mô tả',
    status: 'COLLECTING',
    statusLabel: 'Thu thập tư liệu',
    eventCount: 2,
    materialCount: 1,
    stepCount: 6,
    stepsDone: 0,
    hasResult: false,
    attentionCount: 0,
    createdAt: '2026-12-15T02:00:00Z',
    updatedAt: '2026-12-16T02:00:00Z',
    publishedAt: null,
    ...overrides,
  };
}

export function dossierEventOf(eventId: number, overrides: Partial<ReconstructionEvent> = {}): ReconstructionEvent {
  return {
    eventId,
    name: `Sự kiện số ${eventId}`,
    timelineId: 10,
    timelineName: 'Giai đoạn số 10',
    startYear: 1800 + eventId,
    timeText: String(1800 + eventId),
    latest: verificationSummaryOf('CONFIRMED'),
    confirmed: true,
    needsAttention: false,
    ...overrides,
  };
}

export function materialOf(id: number, overrides: Partial<ReconstructionMaterial> = {}): ReconstructionMaterial {
  return {
    id,
    materialType: 'MAP',
    materialTypeLabel: 'Bản đồ',
    title: 'Bản đồ Kinh thành Huế 1909',
    fileUrl: null,
    previewUrl: null,
    isPdf: false,
    sourceUrl: 'https://example.org/ban-do-1909',
    sourceName: 'Thư viện Quốc gia',
    licenseName: 'Phạm vi công cộng',
    note: null,
    createdAt: '2026-12-15T02:00:00Z',
    ...overrides,
  };
}

export function stepOf(id: number, overrides: Partial<ReconstructionStep> = {}): ReconstructionStep {
  return {
    id,
    sortOrder: id,
    name: `Bước số ${id}`,
    status: 'TODO',
    statusLabel: 'Chưa làm',
    resultImageUrl: null,
    note: null,
    completedAt: null,
    ...overrides,
  };
}

export function reconstructionDetailOf(overrides: Partial<ReconstructionDetail> = {}): ReconstructionDetail {
  return {
    id: 7,
    heritageId: 1,
    heritageName: 'Quần thể di tích Cố đô Huế',
    heritageSlug: 'quan-the-di-tich-co-do-hue',
    title: 'Dựng lại Ngọ Môn',
    targetPeriod: 'Thời Nguyễn, năm 1833',
    method: 'FROM_DRAWINGS',
    methodLabel: 'Dựng tay từ bản đồ, bản vẽ, mô tả',
    status: 'COLLECTING',
    statusLabel: 'Thu thập tư liệu',
    note: null,
    statusNote: null,
    templateKey: null,
    templateName: null,
    templateParams: null,
    model: null,
    createdBy: 1,
    creatorName: 'Quản trị hệ thống',
    createdAt: '2026-12-15T02:00:00Z',
    updatedAt: '2026-12-16T02:00:00Z',
    publishedAt: null,
    attentionCount: 0,
    events: [],
    materials: [],
    steps: [stepOf(1), stepOf(2)],
    readiness: { startModeling: [], submitForReview: [], publish: [] },
    ...overrides,
  };
}
