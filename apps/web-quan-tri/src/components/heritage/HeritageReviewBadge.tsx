import type { HeritageReviewStatus } from '@dsvhvn/dung-chung/api';
import { HERITAGE_NOT_SUBMITTED_LABEL, HERITAGE_REVIEW_STATUS_LABEL } from '@dsvhvn/dung-chung';
import { Badge, type BadgeTone } from '@dsvhvn/dung-chung/ui';

const TONE: Record<HeritageReviewStatus, BadgeTone> = {
  SUBMITTED: 'warning',
  NEEDS_REVISION: 'warning',
  REJECTED: 'danger',
  VERIFIED: 'success',
  OUTDATED: 'warning',
};

/** Trạng thái hồ sơ thẩm định của di sản. */
export function HeritageReviewBadge({ status }: { status: HeritageReviewStatus | null | undefined }) {
  return status ? <Badge tone={TONE[status]}>{HERITAGE_REVIEW_STATUS_LABEL[status]}</Badge> : <Badge tone="neutral">{HERITAGE_NOT_SUBMITTED_LABEL}</Badge>;
}
