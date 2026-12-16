import type { ReconstructionStatus } from '@dsvhvn/dung-chung/api';
import { RECONSTRUCTION_STATUS_LABEL } from '@dsvhvn/dung-chung';
import { Badge, type BadgeTone } from '@dsvhvn/dung-chung/ui';

// Nhãn giai đoạn của hồ sơ dựng 3D.

const TONE: Record<ReconstructionStatus, BadgeTone> = {
  COLLECTING: 'neutral',
  MODELING: 'neutral',
  REVIEWING: 'warning',
  PUBLISHED: 'success',
  CANCELLED: 'danger',
};

export function ReconstructionStatusBadge({ status, label }: { status: ReconstructionStatus; label?: string | null }) {
  return <Badge tone={TONE[status]}>{label || RECONSTRUCTION_STATUS_LABEL[status]}</Badge>;
}

/** Dấu cần xem lại: sự kiện căn cứ không còn được xác nhận sau khi hồ sơ đã qua giai đoạn thu thập. */
export function AttentionBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return <Badge tone="warning">{count === 1 ? 'Cần xem lại 1 sự kiện' : `Cần xem lại ${count} sự kiện`}</Badge>;
}
