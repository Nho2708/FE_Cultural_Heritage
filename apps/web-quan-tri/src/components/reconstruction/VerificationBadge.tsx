import { NOT_VERIFIED_LABEL, VERIFICATION_RESULT_LABEL } from '@dsvhvn/dung-chung';
import type { VerificationResult, VerificationSummary } from '@dsvhvn/dung-chung/api';
import { Badge, type BadgeTone } from '@dsvhvn/dung-chung/ui';

// Nhãn thẩm định của một sự kiện: lần thẩm định mới nhất, hoặc "Chưa thẩm định".

const TONE: Record<VerificationResult, BadgeTone> = { CONFIRMED: 'success', REJECTED: 'danger', NEEDS_MORE_SOURCES: 'warning' };

export function VerificationBadge({ latest }: { latest: VerificationSummary | null | undefined }) {
  if (!latest) return <Badge tone="neutral">{NOT_VERIFIED_LABEL}</Badge>;
  return <Badge tone={TONE[latest.result]}>{latest.resultLabel || VERIFICATION_RESULT_LABEL[latest.result]}</Badge>;
}
