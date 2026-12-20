import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { errorMessage, ApiError, type ReconstructionDetail } from '@dsvhvn/dung-chung/api';
import { Button, CheckboxField, EmptyState, ErrorState, InlineMessage, LoadingState, Modal } from '@dsvhvn/dung-chung/ui';
import { queryKeys } from '../../lib/api/queryKeys';
import { adminReconstructionsApi, adminVerificationsApi } from '../../lib/api/reconstructionEndpoints';
import { VerificationBadge } from './VerificationBadge';

// Gắn sự kiện căn cứ (hộp thoại): các sự kiện của dòng thời gian của chính di sản, chưa gắn vào hồ sơ, kèm nhãn thẩm định. Chỉ khi hồ sơ đang thu thập.

interface LinkEventsDialogProps {
  detail: ReconstructionDetail;
  onSaved: (detail: ReconstructionDetail, message: string | null) => void;
  onClose: () => void;
}

export function LinkEventsDialog({ detail, onSaved, onClose }: LinkEventsDialogProps) {
  const [picked, setPicked] = useState<number[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const events = useQuery({
    queryKey: queryKeys.eventVerifications(detail.heritageId),
    queryFn: () => adminVerificationsApi.forHeritage(detail.heritageId).then((r) => r.data),
  });
  const linked = new Set(detail.events.map((e) => e.eventId));
  const candidates = (events.data ?? []).filter((e) => !linked.has(e.eventId));

  const submit = async () => {
    setFailure(null);
    if (picked.length === 0) {
      setFailure('Vui lòng chọn ít nhất một sự kiện.');
      return;
    }
    setSaving(true);
    try {
      const { data, message } = await adminReconstructionsApi.linkEvents(detail.id, picked);
      onSaved(data, message);
    } catch (error) {
      setFailure(error instanceof ApiError ? (error.fieldErrors.eventIds ?? error.message) : errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title="Gắn sự kiện căn cứ"
      description={`Sự kiện trên dòng thời gian của ${detail.heritageName ?? 'di sản'}. Chỉ bắt đầu dựng được khi mọi sự kiện đã được thẩm định xác nhận.`}
      size="panel"
      busy={saving}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" disabled={saving} onClick={onClose}>
            Hủy
          </Button>
          <Button disabled={saving || candidates.length === 0} onClick={() => void submit()}>
            {picked.length > 0 ? `Gắn ${picked.length} sự kiện` : 'Gắn sự kiện'}
          </Button>
        </>
      }
    >
      {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
      {events.isPending ? (
        <LoadingState rows={3} />
      ) : events.isError ? (
        <ErrorState error={events.error} onRetry={() => void events.refetch()} />
      ) : candidates.length === 0 ? (
        <EmptyState icon="clock" title="Không còn sự kiện nào để gắn.">
          Thêm sự kiện ở tab Dòng thời gian của biên tập di sản.
        </EmptyState>
      ) : (
        <ul className="mt-2 flex flex-col">
          {candidates.map((event) => (
            <li key={event.eventId} className="flex flex-wrap items-center gap-3 border-b border-border last:border-b-0">
              <CheckboxField
                containerClassName="min-w-0 flex-1"
                label={`${event.timeText} · ${event.eventName ?? 'Sự kiện'}`}
                checked={picked.includes(event.eventId)}
                onChange={(e) => setPicked((current) => (e.target.checked ? [...current, event.eventId] : current.filter((id) => id !== event.eventId)))}
              />
              <VerificationBadge latest={event.latest} />
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
