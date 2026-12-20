import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { cn, formatDateTime, MESSAGES, SELF_REVIEW_REASON, STEP_STATUS_LABEL } from '@dsvhvn/dung-chung';
import type { HeritageReference, ReconstructionDetail, ReconstructionStep, StepStatus } from '@dsvhvn/dung-chung/api';
import { Badge, Button, ConfirmDialog, Icon, InlineMessage, SelectField, type BadgeTone } from '@dsvhvn/dung-chung/ui';
import { PATHS } from '../../access/screens';
import { adminModelsApi } from '../../lib/api/endpoints';
import { fileUrl } from '../../lib/fileUrl';
import { queryKeys } from '../../lib/api/queryKeys';
import { adminReconstructionsApi } from '../../lib/api/reconstructionEndpoints';
import { permissionsOf, reviewSummary, templateLabelOf, type DossierAction } from './dossier';
import { LinkEventsDialog } from './LinkEventsDialog';
import { MaterialDialog } from './MaterialDialog';
import { NoteDialog } from './NoteDialog';
import { StepDialog } from './StepDialog';
import { SceneResultPreview, TemplateEditor } from './TemplateEditor';
import { VerificationBadge } from './VerificationBadge';
import { VerificationDialog, type VerificationTarget } from './VerificationDialog';

// Ba giai đoạn của hồ sơ dựng 3D theo sơ đồ quy trình, mỗi giai đoạn một khối:
//   1. Thu thập và thẩm định: sự kiện căn cứ kèm nhãn thẩm định (gắn, gỡ, thẩm định ngay), tư liệu (thêm bằng đường dẫn hoặc tải ảnh, PDF; gỡ), nút "Bắt đầu dựng".
//   2. Dựng mô hình: danh sách bước (trạng thái, ghi chú, ảnh kết quả; thêm, sửa, gỡ), kết quả (mô hình 3D bản nháp của di sản: tệp .glb, hoặc mô hình Three.js dựng ngay từ khuôn mẫu), "Gửi duyệt".
//   3. Duyệt và xuất bản: xuất bản, trả lại giai đoạn dựng (bắt buộc lý do), người lập hồ sơ không tự duyệt được; người duyệt và thời điểm xuất bản, liên kết tới tab Mô hình 3D của di sản.
// Nút chuyển giai đoạn chỉ bấm được khi máy chủ báo đủ điều kiện (`readiness`); chưa đủ thì liệt kê điều kiện còn thiếu ngay dưới nút.

interface StagesProps {
  detail: ReconstructionDetail;
  references: readonly HeritageReference[];
  busy: boolean;
  act: DossierAction;
  onAdopt: (detail: ReconstructionDetail, message: string | null, fallback: string) => void;
  onVerified: (message: string | null) => void;
}

const STEP_TONE: Record<StepStatus, BadgeTone> = { TODO: 'neutral', DOING: 'warning', DONE: 'success' };

function Stage({ index, title, current, done, children }: { index: number; title: string; current: boolean; done: boolean; children: ReactNode }) {
  const id = `giai-doan-${index}`;
  return (
    <section
      aria-labelledby={id}
      aria-current={current ? 'step' : undefined}
      className={cn('flex flex-col gap-4 rounded-md border bg-surface p-4 dsvmd:p-6', current ? 'border-primary' : 'border-border')}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span
          aria-hidden="true"
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-full type-label',
            done ? 'bg-primary text-on-primary' : current ? 'bg-primary-container text-on-primary-container' : 'bg-surface-container-high text-on-surface-variant',
          )}
        >
          {done ? <Icon name="check" size={16} /> : index}
        </span>
        <h2 id={id} className="type-h3 text-on-surface">
          {`Giai đoạn ${index}: ${title}`}
        </h2>
        {current && <Badge tone="warning">Đang ở giai đoạn này</Badge>}
        {done && <Badge tone="success">Đã qua</Badge>}
      </div>
      {children}
    </section>
  );
}

/** Nút chuyển giai đoạn kèm điều kiện còn thiếu. */
function Gate({ label, reasons, visible, busy, onClick }: { label: string; reasons: readonly string[]; visible: boolean; busy: boolean; onClick: () => void }) {
  if (!visible) return null;
  return (
    <div className="flex flex-col gap-2 border-t border-border pt-4">
      <div>
        <Button disabled={busy || reasons.length > 0} onClick={onClick}>
          {label}
        </Button>
      </div>
      {reasons.length > 0 && (
        <div className="type-body-s text-on-surface-variant">
          <p>Chưa đủ điều kiện:</p>
          <ul className="ml-5 list-disc">
            {reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function SourceLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-link underline underline-offset-4">
      {children}
      <Icon name="external-link" size={14} />
    </a>
  );
}

type Removal =
  | { kind: 'event'; id: number; name: string }
  | { kind: 'material'; id: number; name: string }
  | { kind: 'step'; id: number; name: string };

export function ReconstructionStages({ detail, references, busy, act, onAdopt, onVerified }: StagesProps) {
  const can = permissionsOf(detail.status);
  const [linking, setLinking] = useState(false);
  const [addingMaterial, setAddingMaterial] = useState(false);
  const [stepForm, setStepForm] = useState<{ step: ReconstructionStep | null } | null>(null);
  const [verifying, setVerifying] = useState<VerificationTarget | null>(null);
  const [removal, setRemoval] = useState<Removal | null>(null);
  const [returning, setReturning] = useState(false);
  const status = detail.status;
  const stageIndex = status === 'COLLECTING' ? 1 : status === 'MODELING' ? 2 : 3;
  // Máy chủ cũ không trả `canReview`: vẫn cho bấm, máy chủ quyết định.
  const selfReview = detail.canReview === false;
  const usesTemplate = detail.method === 'FROM_TEMPLATE';

  const models = useQuery({
    queryKey: queryKeys.heritageModels(detail.heritageId),
    queryFn: () => adminModelsApi.list(detail.heritageId).then((r) => r.data),
  });
  const draftModels = (models.data ?? []).filter(
    (m) =>
      (m.fileFormat === 'THREEJS') === usesTemplate &&
      m.status !== 'PUBLISHED' && (m.reconstructionId == null || m.reconstructionId === detail.id) && m.id !== detail.model?.id,
  );
  const [modelChoice, setModelChoice] = useState('');

  const confirmRemoval = async () => {
    if (!removal) return;
    const target = removal;
    setRemoval(null);
    if (target.kind === 'event') await act(() => adminReconstructionsApi.unlinkEvent(detail.id, target.id), MESSAGES.success('Gỡ sự kiện'));
    else if (target.kind === 'material') await act(() => adminReconstructionsApi.removeMaterial(detail.id, target.id), MESSAGES.success('Gỡ tư liệu'));
    else await act(() => adminReconstructionsApi.removeStep(detail.id, target.id), MESSAGES.success('Xóa bước'));
  };

  const changeStepStatus = (step: ReconstructionStep, next: StepStatus) =>
    void act(
      () =>
        adminReconstructionsApi.updateStep(detail.id, step.id, {
          name: step.name,
          status: next,
          note: step.note,
          resultImageUrl: step.resultImageUrl,
        }),
      MESSAGES.success('Cập nhật bước'),
    );

  const saved = (fallback: string, close: () => void) => (next: ReconstructionDetail, message: string | null) => {
    close();
    onAdopt(next, message, fallback);
  };

  return (
    <div className="flex flex-col gap-6">
      <Stage index={1} title="Thu thập và thẩm định" current={stageIndex === 1} done={stageIndex > 1 && status !== 'CANCELLED'}>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="type-h4 text-on-surface">{`Sự kiện căn cứ (${detail.events.length})`}</h3>
            {can.linkEvents && (
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => setLinking(true)}>
                <Icon name="plus" size={16} />
                Gắn sự kiện
              </Button>
            )}
          </div>
          {detail.events.length === 0 ? (
            <p className="type-body-s text-on-surface-variant">Chưa gắn sự kiện nào. Gắn các sự kiện trên dòng thời gian mà mô hình tái hiện.</p>
          ) : (
            <ul className="flex flex-col rounded-sm border border-border">
              {detail.events.map((event) => {
                const name = event.name ?? 'Sự kiện';
                return (
                  <li key={event.eventId} className="flex flex-wrap items-center gap-3 border-b border-border px-3 py-2 last:border-b-0">
                    <span className="w-32 shrink-0 type-mono-label text-on-surface-variant">{event.timeText}</span>
                    <span className="min-w-0 flex-1 type-body-m text-on-surface">
                      {name}
                      {event.timelineName && <span className="type-body-s text-on-surface-variant">{` · ${event.timelineName}`}</span>}
                    </span>
                    <VerificationBadge latest={event.latest} />
                    {event.needsAttention && (
                      <Badge tone="danger">
                        <Icon name="alert-triangle" size={14} />
                        Cần xem lại
                      </Badge>
                    )}
                    <Button size="sm" variant="secondary" aria-label={`Thẩm định sự kiện ${name}`} onClick={() => setVerifying({ eventId: event.eventId, name: event.name, timeText: event.timeText })}>
                      Thẩm định
                    </Button>
                    {can.editBasis && (
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Gỡ sự kiện ${name}`}
                        disabled={busy}
                        onClick={() => setRemoval({ kind: 'event', id: event.eventId, name })}
                      >
                        <Icon name="x" size={20} />
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="type-h4 text-on-surface">{`Tư liệu (${detail.materials.length})`}</h3>
            {can.editBasis && (
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => setAddingMaterial(true)}>
                <Icon name="plus" size={16} />
                Thêm tư liệu
              </Button>
            )}
          </div>
          {detail.materials.length === 0 ? (
            <p className="type-body-s text-on-surface-variant">Chưa có tư liệu. Thêm bản đồ, bản vẽ, ảnh hoặc văn bản làm căn cứ dựng.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {detail.materials.map((material) => {
                const file = fileUrl(material.fileUrl);
                const preview = fileUrl(material.previewUrl);
                return (
                  <li key={material.id} className="flex flex-wrap items-start gap-3 rounded-sm border border-border p-3">
                    <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-surface-container-high text-on-surface-muted">
                      {preview ? <img src={preview} alt="" loading="lazy" className="size-full object-cover" /> : <Icon name={material.isPdf ? 'file-text' : 'map'} size={24} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 type-body-m text-on-surface">
                        <Badge tone="neutral">{material.materialTypeLabel}</Badge>
                        <span className="font-medium">{material.title}</span>
                      </p>
                      <p className="type-body-s text-on-surface-variant">
                        {[material.sourceName, material.licenseName].filter(Boolean).join(' · ') || 'Chưa ghi nguồn, giấy phép'}
                      </p>
                      {material.note && <p className="type-body-s text-on-surface">{material.note}</p>}
                      <p className="flex flex-wrap gap-x-4 type-body-s">
                        {file && <SourceLink href={file}>{material.isPdf ? 'Mở tệp PDF' : 'Mở tệp'}</SourceLink>}
                        {material.sourceUrl && <SourceLink href={material.sourceUrl}>Xem nguồn</SourceLink>}
                      </p>
                    </div>
                    {can.editBasis && (
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Gỡ tư liệu ${material.title}`}
                        disabled={busy}
                        onClick={() => setRemoval({ kind: 'material', id: material.id, name: material.title })}
                      >
                        <Icon name="trash" size={20} />
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <Gate
          label="Bắt đầu dựng"
          reasons={detail.readiness.startModeling}
          visible={status === 'COLLECTING'}
          busy={busy}
          onClick={() => void act(() => adminReconstructionsApi.startModeling(detail.id), MESSAGES.success('Bắt đầu dựng'))}
        />
      </Stage>

      <Stage index={2} title="Dựng mô hình" current={stageIndex === 2} done={stageIndex > 2 && status !== 'CANCELLED'}>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="type-h4 text-on-surface">
              {`Các bước (${detail.steps.filter((s) => s.status === 'DONE').length}/${detail.steps.length} đã xong)`}
            </h3>
            {can.editBasis && (
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => setStepForm({ step: null })}>
                <Icon name="plus" size={16} />
                Thêm bước
              </Button>
            )}
          </div>
          {status === 'COLLECTING' && <p className="type-body-s text-on-surface-variant">Trạng thái bước đổi được khi hồ sơ đã sang giai đoạn dựng.</p>}
          {detail.steps.length === 0 ? (
            <p className="type-body-s text-on-surface-variant">Chưa có bước nào.</p>
          ) : (
            <ol className="flex flex-col rounded-sm border border-border">
              {detail.steps.map((step, index) => (
                <li key={step.id} className="flex flex-wrap items-center gap-3 border-b border-border px-3 py-2 last:border-b-0">
                  <span className="w-6 shrink-0 type-mono-label text-on-surface-variant">{index + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="type-body-m text-on-surface">{step.name}</p>
                    {step.note && <p className="type-body-s text-on-surface-variant">{step.note}</p>}
                    {step.resultImageUrl && <SourceLink href={fileUrl(step.resultImageUrl) ?? step.resultImageUrl}>Ảnh kết quả</SourceLink>}
                  </div>
                  {can.changeStepStatus ? (
                    <SelectField
                      label={`Trạng thái bước ${step.name}`}
                      value={step.status}
                      disabled={busy}
                      containerClassName="w-40 [&>label]:sr-only"
                      options={(Object.keys(STEP_STATUS_LABEL) as StepStatus[]).map((s) => ({ value: s, label: STEP_STATUS_LABEL[s] }))}
                      onChange={(e) => changeStepStatus(step, e.target.value as StepStatus)}
                    />
                  ) : (
                    <Badge tone={STEP_TONE[step.status]}>{step.statusLabel || STEP_STATUS_LABEL[step.status]}</Badge>
                  )}
                  {can.editBasis && (
                    <>
                      <Button size="icon" variant="ghost" aria-label={`Sửa bước ${step.name}`} disabled={busy} onClick={() => setStepForm({ step })}>
                        <Icon name="pencil" size={20} />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Xóa bước ${step.name}`}
                        disabled={busy}
                        onClick={() => setRemoval({ kind: 'step', id: step.id, name: step.name })}
                      >
                        <Icon name="trash" size={20} />
                      </Button>
                    </>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <h3 className="type-h4 text-on-surface">Kết quả</h3>
          {detail.model ? (
            <>
                <div className="flex flex-wrap items-center gap-3 rounded-sm border border-border p-3">
                  <Icon name="box" size={24} className="text-on-surface-muted" />
                  <div className="min-w-0 flex-1">
                    <p className="type-body-m font-medium text-on-surface">{detail.model.title || 'Mô hình chưa đặt tên'}</p>
                    <p className="type-body-s text-on-surface-variant">{`${detail.model.statusLabel} · ${detail.model.credit}`}</p>
                    {usesTemplate && templateLabelOf(detail.model) && (
                      <p className="type-body-s text-on-surface-variant">{`Khuôn mẫu: ${templateLabelOf(detail.model)}`}</p>
                    )}
                  </div>
                  {can.editBasis && (
                    <Button size="sm" variant="secondary" disabled={busy} onClick={() => void act(() => adminReconstructionsApi.attachModel(detail.id, null), MESSAGES.success('Gỡ kết quả'))}>
                      Gỡ kết quả
                    </Button>
                  )}
                </div>
              {detail.model.fileFormat === 'THREEJS' && <SceneResultPreview key={detail.model.sceneConfigJson} model={detail.model} />}
            </>
          ) : (
            <p className="type-body-s text-on-surface-variant">
              {usesTemplate ? 'Chưa có mô hình. Dựng từ khuôn mẫu hoặc chọn mô hình khuôn mẫu bản nháp của di sản.' : 'Chưa gắn mô hình 3D làm kết quả.'}
            </p>
          )}
          {usesTemplate && can.editBasis && <TemplateEditor detail={detail} disabled={busy} onSaved={onAdopt} />}
              {can.editBasis && (
                <div className="flex flex-wrap items-end gap-3">
                  <SelectField
                    label={detail.model ? 'Đổi sang mô hình bản nháp khác' : 'Mô hình 3D bản nháp của di sản'}
                    value={modelChoice}
                    disabled={busy || models.isPending}
                    containerClassName="min-w-64 flex-1"
                    hint="Chỉ mô hình chưa hiển thị và chưa là kết quả của hồ sơ khác. Mô hình tải lên hoặc dựng thêm ở tab Mô hình 3D của di sản."
                    options={[
                      { value: '', label: models.isPending ? 'Đang tải mô hình…' : draftModels.length === 0 ? 'Không có mô hình bản nháp' : 'Chọn mô hình' },
                      ...draftModels.map((m) => ({ value: String(m.id), label: `${m.title || 'Mô hình chưa đặt tên'} · ${m.statusLabel}` })),
                    ]}
                    onChange={(e) => setModelChoice(e.target.value)}
                  />
                  <Button
                    variant="secondary"
                    disabled={busy || modelChoice === ''}
                    onClick={() =>
                      void act(() => adminReconstructionsApi.attachModel(detail.id, Number(modelChoice)), MESSAGES.success('Gắn kết quả')).then((ok) => {
                        if (ok) setModelChoice('');
                      })
                    }
                  >
                    Gắn làm kết quả
                  </Button>
                </div>
              )}
              <p className="type-body-s">
                <Link to={PATHS.heritageModels(detail.heritageId)} className="text-link underline underline-offset-4">
                  Mở tab Mô hình 3D của di sản
                </Link>
              </p>
        </div>

        <Gate
          label="Gửi duyệt"
          reasons={detail.readiness.submitForReview}
          visible={status === 'MODELING'}
          busy={busy}
          onClick={() => void act(() => adminReconstructionsApi.submit(detail.id), MESSAGES.success('Gửi duyệt'))}
        />
      </Stage>

      <Stage index={3} title="Duyệt, xuất bản và dùng lại" current={status === 'REVIEWING'} done={status === 'PUBLISHED'}>
        {status === 'PUBLISHED' && (
          <InlineMessage tone="success">
            {`Đã xuất bản lúc ${formatDateTime(detail.publishedAt)}. Mô hình kết quả đang hiển thị ở tab Mô hình 3D của di sản.`}
          </InlineMessage>
        )}
        {reviewSummary(detail) && <p className="type-body-s text-on-surface">{reviewSummary(detail)}</p>}
        {status === 'CANCELLED' && <InlineMessage tone="info">Hồ sơ đã hủy. Muốn dựng lại thì lập hồ sơ mới.</InlineMessage>}
        {(status === 'COLLECTING' || status === 'MODELING') && (
          <p className="type-body-s text-on-surface-variant">Gửi duyệt ở giai đoạn dựng thì hồ sơ sang bước này để xuất bản hoặc trả lại.</p>
        )}
        {status === 'REVIEWING' && (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-3">
              <Button
                disabled={busy || selfReview || detail.readiness.publish.length > 0}
                aria-describedby={selfReview ? 'ly-do-khong-duyet' : undefined}
                onClick={() => void act(() => adminReconstructionsApi.publish(detail.id), MESSAGES.success('Xuất bản hồ sơ'))}
              >
                Xuất bản
              </Button>
              <Button
                variant="secondary"
                disabled={busy || selfReview}
                aria-describedby={selfReview ? 'ly-do-khong-duyet' : undefined}
                onClick={() => setReturning(true)}
              >
                Trả lại giai đoạn dựng
              </Button>
            </div>
            {selfReview && (
              <p id="ly-do-khong-duyet" className="type-body-s text-on-surface-variant">
                {SELF_REVIEW_REASON}
              </p>
            )}
            {detail.readiness.publish.length > 0 && (
              <div className="type-body-s text-on-surface-variant">
                <p>Chưa đủ điều kiện xuất bản:</p>
                <ul className="ml-5 list-disc">
                  {detail.readiness.publish.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
        <p className="type-body-s">
          <Link to={PATHS.heritageModels(detail.heritageId)} className="text-link underline underline-offset-4">
            {`Xem tab Mô hình 3D của ${detail.heritageName ?? 'di sản'}`}
          </Link>
        </p>
      </Stage>

      {linking && <LinkEventsDialog detail={detail} onSaved={saved(MESSAGES.success('Gắn sự kiện'), () => setLinking(false))} onClose={() => setLinking(false)} />}
      {addingMaterial && (
        <MaterialDialog
          reconstructionId={detail.id}
          onSaved={saved(MESSAGES.success('Thêm tư liệu'), () => setAddingMaterial(false))}
          onClose={() => setAddingMaterial(false)}
        />
      )}
      {stepForm && (
        <StepDialog
          reconstructionId={detail.id}
          step={stepForm.step}
          canChangeStatus={can.changeStepStatus}
          onSaved={saved(MESSAGES.success(stepForm.step ? 'Lưu bước' : 'Thêm bước'), () => setStepForm(null))}
          onClose={() => setStepForm(null)}
        />
      )}
      {verifying && (
        <VerificationDialog
          event={verifying}
          references={references}
          onSaved={(message) => {
            setVerifying(null);
            onVerified(message);
          }}
          onClose={() => setVerifying(null)}
        />
      )}
      {returning && (
        <NoteDialog
          title="Trả lại giai đoạn dựng"
          label="Lý do trả lại"
          confirmLabel="Trả lại"
          required
          requiredMessage="Vui lòng nhập lý do trả lại."
          onSubmit={async (note) => {
            const { data, message } = await adminReconstructionsApi.returnToModeling(detail.id, note);
            setReturning(false);
            onAdopt(data, message, MESSAGES.success('Trả lại hồ sơ'));
          }}
          onClose={() => setReturning(false)}
        />
      )}
      <ConfirmDialog
        open={removal !== null}
        title={removal?.kind === 'event' ? 'Gỡ sự kiện' : removal?.kind === 'material' ? 'Gỡ tư liệu' : 'Xóa bước'}
        confirmLabel={removal?.kind === 'step' ? 'Xóa bước' : 'Gỡ'}
        tone="danger"
        onConfirm={() => void confirmRemoval()}
        onClose={() => setRemoval(null)}
      >
        {removal && <p>{MESSAGES.confirm(removal.kind === 'step' ? 'xóa bước' : removal.kind === 'event' ? 'gỡ sự kiện' : 'gỡ tư liệu', removal.name)}</p>}
      </ConfirmDialog>
    </div>
  );
}
