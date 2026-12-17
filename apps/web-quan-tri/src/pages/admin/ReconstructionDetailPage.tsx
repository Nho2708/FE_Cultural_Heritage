import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { formatDateTime, MESSAGES } from '@dsvhvn/dung-chung';
import { errorMessage, type ReconstructionDetail } from '@dsvhvn/dung-chung/api';
import { Button, ConfirmDialog, ErrorState, Icon, InlineMessage, LoadingState, TextLink, useToast } from '@dsvhvn/dung-chung/ui';
import { PATHS, pathOf } from '../../access/screens';
import { AreaPage, PageHeader } from '../../components/layout/PageHeader';
import type { DossierAction } from '../../components/reconstruction/dossier';
import { permissionsOf } from '../../components/reconstruction/dossier';
import { EditReconstructionDialog } from '../../components/reconstruction/EditReconstructionDialog';
import { NoteDialog } from '../../components/reconstruction/NoteDialog';
import { ReconstructionStages } from '../../components/reconstruction/ReconstructionStages';
import { AttentionBadge, ReconstructionStatusBadge } from '../../components/reconstruction/ReconstructionStatusBadge';
import { adminHeritagesApi } from '../../lib/api/endpoints';
import { queryKeys } from '../../lib/api/queryKeys';
import { adminReconstructionsApi } from '../../lib/api/reconstructionEndpoints';

// Hồ sơ dựng mô hình 3D — quản trị hệ thống. Đầu trang: tên, di sản, cách dựng, thời điểm dựng, giai đoạn, lý do trả lại hoặc hủy gần nhất, dấu cần xem lại
// thẩm định; sửa thông tin, hủy, xóa. Thân trang chia ba giai đoạn theo sơ đồ quy trình (ReconstructionStages). Mọi lần máy chủ từ chối hiện đúng câu của máy chủ.

const backLink = <TextLink to={pathOf('reconstructions')}>← Danh sách hồ sơ dựng 3D</TextLink>;

function Dossier({ id }: { id: number }) {
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [removing, setRemoving] = useState(false);

  const detail = useQuery({
    queryKey: queryKeys.reconstruction(id),
    queryFn: () => adminReconstructionsApi.get(id).then((r) => r.data),
  });
  const heritageId = detail.data?.heritageId;
  const heritage = useQuery({
    queryKey: queryKeys.heritage(heritageId ?? 0),
    queryFn: () => adminHeritagesApi.get(heritageId!).then((r) => r.data),
    enabled: heritageId !== undefined,
  });

  /** Nhận chi tiết mới nhất từ máy chủ và làm mới những gì đọc từ hồ sơ (danh sách, mô hình của di sản, thẩm định). */
  const adopt = (next: ReconstructionDetail, message: string | null, fallback: string) => {
    queryClient.setQueryData(queryKeys.reconstruction(next.id), next);
    void queryClient.invalidateQueries({ queryKey: [...queryKeys.reconstructions, 'list'] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.heritageModels(next.heritageId) });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'verifications'] });
    toast.success(message ?? fallback);
  };

  const act: DossierAction = async (action, fallback) => {
    setBusy(true);
    try {
      const { data, message } = await action();
      adopt(data, message, fallback);
      return true;
    } catch (error) {
      toast.error(errorMessage(error));
      void detail.refetch();
      return false;
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setRemoving(false);
    setBusy(true);
    try {
      const { message } = await adminReconstructionsApi.remove(id);
      toast.success(message ?? MESSAGES.success('Xóa hồ sơ'));
      queryClient.removeQueries({ queryKey: queryKeys.reconstruction(id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reconstructions });
      void navigate(pathOf('reconstructions'));
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  if (detail.isPending) {
    return (
      <AreaPage>
        <PageHeader title="Hồ sơ dựng mô hình 3D" before={backLink} />
        <LoadingState />
      </AreaPage>
    );
  }
  if (detail.isError) {
    return (
      <AreaPage>
        <PageHeader title="Hồ sơ dựng mô hình 3D" before={backLink} />
        <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
      </AreaPage>
    );
  }

  const data = detail.data;
  const can = permissionsOf(data.status);

  return (
    <AreaPage>
      <PageHeader
        title={data.title}
        before={backLink}
        description={
          <div className="flex flex-col gap-2">
            <p className="flex flex-wrap items-center gap-2">
              <ReconstructionStatusBadge status={data.status} label={data.statusLabel} />
              <AttentionBadge count={data.attentionCount} />
              <span>
                {'Di sản '}
                <Link to={PATHS.heritage(data.heritageId)} className="text-link underline underline-offset-4">
                  {data.heritageName ?? `#${data.heritageId}`}
                </Link>
              </span>
            </p>
            <p>{`${data.methodLabel} · Thời điểm dựng: ${data.targetPeriod}`}</p>
            <p className="type-body-s">
              {`Lập bởi ${data.creatorName ?? 'quản trị hệ thống'} lúc ${formatDateTime(data.createdAt)}`}
              {data.publishedAt ? ` · Xuất bản lúc ${formatDateTime(data.publishedAt)}` : ''}
            </p>
            {data.note && <p className="type-body-s text-on-surface">{`Ghi chú: ${data.note}`}</p>}
          </div>
        }
        actions={
          <>
            {can.editInfo && (
              <Button variant="secondary" disabled={busy} onClick={() => setEditing(true)}>
                <Icon name="pencil" size={16} />
                Sửa thông tin
              </Button>
            )}
            {can.cancel && (
              <Button variant="secondary" disabled={busy} onClick={() => setCancelling(true)}>
                Hủy hồ sơ
              </Button>
            )}
            {can.remove && (
              <Button variant="danger" disabled={busy} onClick={() => setRemoving(true)}>
                <Icon name="trash" size={16} />
                Xóa hồ sơ
              </Button>
            )}
          </>
        }
      />

      {data.statusNote && data.status !== 'PUBLISHED' && (
        <InlineMessage tone={data.status === 'CANCELLED' ? 'danger' : 'info'}>
          {`${data.status === 'CANCELLED' ? 'Lý do hủy' : 'Lý do trả lại'}: ${data.statusNote}`}
        </InlineMessage>
      )}
      {data.attentionCount > 0 && (
        <InlineMessage tone="danger">
          {`Có ${data.attentionCount} sự kiện căn cứ không còn được xác nhận sau lần thẩm định lại. Hồ sơ không tự gỡ xuất bản; hãy xem lại các sự kiện có dấu "Cần xem lại".`}
        </InlineMessage>
      )}

      <ReconstructionStages
        detail={data}
        references={heritage.data?.references ?? []}
        busy={busy}
        act={act}
        onAdopt={adopt}
        onVerified={(message) => {
          toast.success(message ?? MESSAGES.success('Ghi kết quả thẩm định'));
          void queryClient.invalidateQueries({ queryKey: ['admin', 'verifications'] });
          void queryClient.invalidateQueries({ queryKey: queryKeys.reconstructions });
        }}
      />

      {editing && (
        <EditReconstructionDialog
          detail={data}
          onSaved={(next, message) => {
            setEditing(false);
            adopt(next, message, MESSAGES.success('Lưu hồ sơ'));
          }}
          onClose={() => setEditing(false)}
        />
      )}
      {cancelling && (
        <NoteDialog
          title="Hủy hồ sơ dựng 3D"
          description="Hồ sơ đã hủy không mở lại được; muốn dựng lại thì lập hồ sơ mới."
          label="Lý do hủy"
          confirmLabel="Hủy hồ sơ"
          tone="danger"
          required={false}
          onSubmit={async (note) => {
            const { data: next, message } = await adminReconstructionsApi.cancel(id, note || null);
            setCancelling(false);
            adopt(next, message, MESSAGES.success('Hủy hồ sơ'));
          }}
          onClose={() => setCancelling(false)}
        />
      )}
      <ConfirmDialog
        open={removing}
        title="Xóa hồ sơ dựng 3D"
        confirmLabel="Xóa hồ sơ"
        tone="danger"
        onConfirm={() => void remove()}
        onClose={() => setRemoving(false)}
      >
        <p>{MESSAGES.confirm('xóa hồ sơ', data.title)}</p>
        <p className="mt-2 type-body-s">Sự kiện, tư liệu đã gắn và mô hình 3D của di sản vẫn giữ nguyên.</p>
      </ConfirmDialog>
    </AreaPage>
  );
}

export default function ReconstructionDetailPage() {
  const { hoSo } = useParams();
  const id = Number(hoSo);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return (
      <AreaPage>
        <PageHeader title="Hồ sơ dựng mô hình 3D" before={backLink} />
        <InlineMessage tone="danger">{MESSAGES.blocked('xem hồ sơ', 'Không tìm thấy hồ sơ.')}</InlineMessage>
      </AreaPage>
    );
  }
  return <Dossier key={id} id={id} />;
}
