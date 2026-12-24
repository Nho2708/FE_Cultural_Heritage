import {
  CAMERA_PRESETS,
  RESOURCE_TYPE_LABEL,
  RESOURCE_UPLOAD,
  RESOURCE_UPLOAD_ACCEPT,
  cn,
  formatFileSize,
  formatSeconds,
  hasClip,
  parseSeconds,
  requiresAltText,
  resourceTypeOfFile,
  validateResourceDetails,
  validateResourceFile,
} from '@dsvhvn/dung-chung';
import {
  ApiError,
  errorMessage,
  resourceUploadForm,
  type LearningResource,
  type LearningResourceType,
  type ResourceMediaSource,
  type ResourceModelSource,
} from '@dsvhvn/dung-chung/api';
import { ResourceItem } from '@dsvhvn/dung-chung/resource';
import { Button, EmptyState, ErrorState, Icon, InlineMessage, LoadingState, Modal, SelectField, TabPanel, Tabs, TextAreaField, TextField } from '@dsvhvn/dung-chung/ui';
import { useId, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { resourcesApi } from '../../lib/api/resourceEndpoints';
import { fileUrl } from '../../lib/fileUrl';
import { useHeritageMultimedia } from './useHeritageMultimedia';

// Hộp thoại thêm hoặc sửa một học liệu: chọn ảnh, âm thanh, video, mô hình 3D trong thư viện của di sản (bốn tab theo loại) hoặc tải tệp lên, rồi đặt tiêu đề,
// chữ thay thế (bắt buộc với ảnh và mô hình 3D), đoạn phát (âm thanh, video), góc nhìn (mô hình 3D, kèm xem trước đúng góc). Bấm lưu là tạo học liệu trên máy chủ
// và trả về cho khối "Học liệu" của câu hỏi hay phần bài học; câu hỏi chỉ gắn học liệu khi thầy cô lưu câu. Vẽ qua cổng ra `body` để không lồng trong biểu mẫu ngoài.

type SourceTab = LearningResourceType | 'UPLOAD';

const TAB_ITEMS: ReadonlyArray<{ id: SourceTab; label: string }> = [
  { id: 'IMAGE', label: 'Ảnh' },
  { id: 'AUDIO', label: 'Âm thanh' },
  { id: 'VIDEO', label: 'Video' },
  { id: 'MODEL_3D', label: 'Mô hình 3D' },
  { id: 'UPLOAD', label: 'Tải tệp lên' },
];

const CUSTOM_ORBIT = 'tu-nhap';

/** Nguồn đã chọn trong thư viện di sản hoặc tệp đã chọn để tải lên. */
type Picked =
  | { kind: 'media'; type: LearningResourceType; media: ResourceMediaSource }
  | { kind: 'model'; model: ResourceModelSource }
  | { kind: 'file'; type: Exclude<LearningResourceType, 'MODEL_3D'>; file: File; previewUrl: string };

/** Nguồn trong thư viện di sản đã chọn sẵn từ ngoài hộp thoại. */
export type HeritageSource = Exclude<Picked, { kind: 'file' }>;

interface FormValues {
  title: string;
  altText: string;
  credit: string;
  start: string;
  end: string;
  orbitChoice: string;
  orbit: string;
}

export interface ResourceHeritage {
  id: number;
  name: string | null;
}

interface ResourceDialogProps {
  /** Di sản lấy nguồn: di sản của câu hỏi, hoặc các di sản của bài với phần bài học. Rỗng thì chỉ tải tệp lên được. */
  heritages: ResourceHeritage[];
  /** Có thì sửa học liệu này (không đổi nguồn); không có là thêm mới. */
  editing?: LearningResource | null;
  /** Nguồn đã chọn ở hộp thoại chọn tư liệu của di sản: chỉ còn điền thông tin (ví dụ ảnh chưa có chú thích nên thiếu chữ thay thế). */
  source?: HeritageSource | null;
  /** Chỉ tải tệp lên: nơi gọi đã có hộp thoại riêng để chọn tư liệu của di sản. */
  uploadOnly?: boolean;
  /** Tab mở sẵn khi thêm mới (vd: mở thẳng tab tải tệp ảnh/âm thanh/video). */
  initialTab?: SourceTab;
  /** Tên nơi gắn, cho chữ trên nút: "câu hỏi", "phần bài học". */
  target: string;
  onDone: (resource: LearningResource) => void;
  onClose: () => void;
}

function valuesOf(resource: LearningResource | null | undefined): FormValues {
  const orbit = resource?.cameraOrbit ?? '';
  return {
    title: resource?.title ?? '',
    altText: resource?.altText ?? '',
    credit: resource?.credit ?? '',
    start: resource?.startSecond !== null && resource?.startSecond !== undefined ? formatSeconds(resource.startSecond) : '',
    end: resource?.endSecond !== null && resource?.endSecond !== undefined ? formatSeconds(resource.endSecond) : '',
    orbitChoice: orbit === '' ? '' : CAMERA_PRESETS.some((p) => p.value === orbit) ? orbit : CUSTOM_ORBIT,
    orbit,
  };
}

function captionOf(source: HeritageSource): string {
  return (source.kind === 'media' ? source.media.caption : source.model.title) ?? '';
}

function typeOfPicked(picked: Picked): LearningResourceType {
  return picked.kind === 'model' ? 'MODEL_3D' : picked.type;
}

/** Học liệu tạm để xem trước như học sinh trước khi lưu. */
function previewOf(picked: Picked | null, editing: LearningResource | null | undefined, values: FormValues, orbit: string) {
  const type = picked ? typeOfPicked(picked) : editing?.type;
  const url = picked
    ? picked.kind === 'media'
      ? picked.media.url
      : picked.kind === 'model'
        ? picked.model.fileUrl
        : picked.previewUrl
    : editing?.url;
  if (!type || !url) return null;
  const start = parseSeconds(values.start);
  const end = parseSeconds(values.end);
  return {
    id: editing?.id ?? 0,
    type,
    url,
    posterUrl: picked ? (picked.kind === 'media' ? picked.media.previewUrl : picked.kind === 'model' ? picked.model.posterUrl : null) : (editing?.posterUrl ?? null),
    altText: values.altText.trim() || null,
    startSecond: start !== null && !Number.isNaN(start) ? start : null,
    endSecond: end !== null && !Number.isNaN(end) ? end : null,
    cameraOrbit: orbit || null,
    title: values.title.trim() || RESOURCE_TYPE_LABEL[type],
    credit: picked ? (picked.kind === 'media' ? picked.media.credit : picked.kind === 'model' ? picked.model.credit : values.credit.trim() || null) : (editing?.credit ?? null),
    embed: picked ? picked.kind === 'media' && picked.media.embed : (editing?.embed ?? false),
    fileFormat: (picked ? (picked.kind === 'model' ? picked.model.fileFormat : null) : editing?.fileFormat) ?? null,
    sceneConfigJson: (picked ? (picked.kind === 'model' ? picked.model.sceneConfigJson : null) : editing?.sceneConfigJson) ?? null,
  };
}

function safeObjectUrl(file: File): string {
  if (typeof URL.createObjectURL !== 'function') return '';
  try {
    return URL.createObjectURL(file);
  } catch {
    return '';
  }
}

export function ResourceDialog({ heritages, editing, source, uploadOnly = false, initialTab, target, onDone, onClose }: ResourceDialogProps) {
  const idPrefix = useId().replace(/:/g, '');
  const [heritageId, setHeritageId] = useState<number | null>(heritages[0]?.id ?? null);
  const [tab, setTab] = useState<SourceTab>(
    heritages.length > 0 && !uploadOnly ? (initialTab ?? 'IMAGE') : 'UPLOAD',
  );
  const [picked, setPicked] = useState<Picked | null>(source ?? null);
  const [values, setValues] = useState<FormValues>(() => ({ ...valuesOf(editing), ...(source ? { title: captionOf(source).slice(0, 255), altText: captionOf(source).slice(0, 500) } : {}) }));
  const [fileError, setFileError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);

  const sources = useHeritageMultimedia(heritageId, !editing && !source && !uploadOnly);

  const type: LearningResourceType | null = editing ? editing.type : picked ? typeOfPicked(picked) : null;
  const orbit = values.orbitChoice === CUSTOM_ORBIT ? values.orbit.trim() : values.orbitChoice;
  const preview = useMemo(() => previewOf(picked, editing, values, orbit), [picked, editing, values, orbit]);
  const isFile = editing ? editing.source === 'FILE' : picked?.kind === 'file';

  const set = (patch: Partial<FormValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setErrors({});
    setFormError(null);
  };

  const choose = (next: Picked) => {
    setPicked(next);
    setErrors({});
    setFormError(null);
    const caption = next.kind === 'file' ? next.file.name.replace(/\.[^.]+$/, '') : captionOf(next);
    setValues((current) => ({ ...current, title: current.title.trim() === '' ? caption.slice(0, 255) : current.title, altText: current.altText || (next.kind !== 'file' ? caption.slice(0, 500) : '') }));
  };

  const chooseFile = (file: File | null) => {
    const problem = validateResourceFile(file);
    setFileError(problem);
    if (problem || !file) return;
    const fileType = resourceTypeOfFile(file)!;
    const previewUrl = safeObjectUrl(file);
    choose({ kind: 'file', type: fileType, file, previewUrl });
  };

  const submit = async () => {
    if (!type) {
      setFormError('Thầy cô chọn một học liệu trong thư viện của di sản hoặc tải một tệp lên trước.');
      return;
    }
    const start = hasClip(type) ? parseSeconds(values.start) : null;
    const end = hasClip(type) ? parseSeconds(values.end) : null;
    const found = validateResourceDetails({ type, title: values.title, altText: values.altText, startSecond: start, endSecond: end, cameraOrbit: orbit, credit: isFile ? values.credit : '' });
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }
    const altText = values.altText.trim() || null;
    const cameraOrbit = type === 'MODEL_3D' ? orbit || null : null;
    setBusy(true);
    try {
      let saved: LearningResource;
      if (editing) {
        saved = (
          await resourcesApi.update(editing.id, {
            title: values.title.trim(),
            altText,
            startSecond: start,
            endSecond: end,
            cameraOrbit,
            credit: isFile ? values.credit.trim() || null : undefined,
          })
        ).data;
      } else if (picked?.kind === 'file') {
        const form = resourceUploadForm(picked.file, { type: picked.type, title: values.title, altText, credit: values.credit, startSecond: start, endSecond: end }, picked.file.name);
        setProgress(0);
        saved = (await resourcesApi.upload(form, setProgress)).data;
      } else {
        saved = (
          await resourcesApi.create({
            mediaId: picked?.kind === 'media' ? picked.media.mediaId : null,
            heritageModelId: picked?.kind === 'model' ? picked.model.heritageModelId : null,
            title: values.title.trim(),
            altText,
            startSecond: start,
            endSecond: end,
            cameraOrbit,
          })
        ).data;
      }
      onDone(saved);
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) {
        const fields = { ...error.fieldErrors };
        if (fields.file) setFileError(fields.file);
        setErrors(fields);
      }
      setFormError(errorMessage(error));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const heritageOptions = heritages.map((h) => ({ value: String(h.id), label: h.name ?? `Di sản ${h.id}` }));
  const known = new Set(['title', 'altText', 'credit', 'startSecond', 'endSecond', 'cameraOrbit', 'file']);
  const otherErrors = Object.entries(errors).filter(([key]) => !known.has(key));

  const dialog = (
    <Modal
      open
      size="wide"
      busy={busy}
      title={editing ? 'Sửa học liệu' : uploadOnly ? 'Tải học liệu lên' : 'Thêm học liệu'}
      description={
        editing
          ? `${RESOURCE_TYPE_LABEL[editing.type]} · ${editing.heritageName ?? 'tệp tải lên'}`
          : source
            ? 'Điền tiêu đề và chữ thay thế rồi gắn.'
            : `${uploadOnly ? 'Tải tệp của thầy cô lên' : 'Chọn từ thư viện của di sản hoặc tải tệp lên'}. Tối đa 3 học liệu cho một ${target}.`
      }
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" disabled={busy} onClick={onClose}>
            Hủy
          </Button>
          <Button loading={busy} disabled={!type} onClick={() => void submit()}>
            {editing ? 'Lưu học liệu' : `Thêm vào ${target}`}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {formError && <InlineMessage tone="danger">{formError}</InlineMessage>}
        {otherErrors.length > 0 && (
          <InlineMessage tone="danger">
            <ul>
              {otherErrors.map(([key, message]) => (
                <li key={key}>{message}</li>
              ))}
            </ul>
          </InlineMessage>
        )}

        {!editing && !source && uploadOnly && (
          <section aria-label="Nguồn học liệu">
            <UploadPanel picked={picked?.kind === 'file' ? picked : null} error={fileError ?? errors.file ?? null} progress={progress} onFile={chooseFile} />
          </section>
        )}
        {!editing && !source && !uploadOnly && (
          <section aria-label="Nguồn học liệu" className="flex flex-col gap-3">
            {heritages.length > 1 && (
              <SelectField
                label="Di sản"
                value={heritageId === null ? '' : String(heritageId)}
                options={heritageOptions}
                onChange={(e) => {
                  setHeritageId(Number(e.target.value));
                  if (picked?.kind !== 'file') setPicked(null);
                }}
              />
            )}
            {heritages.length === 0 && (
              <InlineMessage tone="info">Chưa chọn di sản nên chỉ tải tệp lên được. Chọn di sản để lấy ảnh, âm thanh, video, mô hình 3D của di sản.</InlineMessage>
            )}
            <Tabs idPrefix={idPrefix} label="Loại nguồn" items={heritages.length > 0 ? TAB_ITEMS : TAB_ITEMS.filter((t) => t.id === 'UPLOAD')} value={tab} onChange={setTab} />
            <TabPanel idPrefix={idPrefix} id={tab}>
              {tab === 'UPLOAD' ? (
                <UploadPanel picked={picked?.kind === 'file' ? picked : null} error={fileError ?? errors.file ?? null} progress={progress} onFile={chooseFile} />
              ) : sources.isPending ? (
                <LoadingState rows={2} />
              ) : sources.isError ? (
                <ErrorState error={sources.error} onRetry={() => void sources.refetch()} />
              ) : tab === 'MODEL_3D' ? (
                sources.data.model ? (
                  <ModelChoice model={sources.data.model} selected={picked?.kind === 'model'} onPick={() => choose({ kind: 'model', model: sources.data.model! })} />
                ) : (
                  <EmptyState title="Di sản này chưa có mô hình 3D đang xuất bản." />
                )
              ) : (
                <MediaChoices
                  type={tab}
                  items={tab === 'IMAGE' ? sources.data.images : tab === 'AUDIO' ? sources.data.audios : sources.data.videos}
                  selectedId={picked?.kind === 'media' ? picked.media.mediaId : null}
                  onPick={(media) => choose({ kind: 'media', type: tab, media })}
                  onUploadClick={() => setTab('UPLOAD')}
                />
              )}
            </TabPanel>
          </section>
        )}

        {type && (
          <section aria-label="Thông tin học liệu" className="grid gap-5 dsvmd:grid-cols-[3fr_2fr]">
            <div className="flex min-w-0 flex-col gap-4">
              <TextField label="Tiêu đề" value={values.title} maxLength={255} error={errors.title} onChange={(e) => set({ title: e.target.value })} />
              <TextAreaField
                label={requiresAltText(type) ? 'Chữ thay thế (bắt buộc)' : 'Chữ thay thế'}
                rows={2}
                maxLength={500}
                value={values.altText}
                error={errors.altText}
                hint="Mô tả ngắn điều học sinh thấy, để trình đọc màn hình đọc cho học sinh không xem được hình."
                onChange={(e) => set({ altText: e.target.value })}
              />
              {isFile && <TextField label="Ghi công" value={values.credit} maxLength={500} error={errors.credit} hint="Tác giả, nguồn của tệp." onChange={(e) => set({ credit: e.target.value })} />}
              {hasClip(type) && (
                <fieldset className="grid gap-3 dsvsm:grid-cols-2">
                  <legend className="mb-2 type-label text-on-surface">Đoạn phát (để trống là phát cả tệp)</legend>
                  <TextField label="Bắt đầu" inputMode="numeric" placeholder="0:30" value={values.start} error={errors.startSecond} hint="Số giây hoặc phút:giây." onChange={(e) => set({ start: e.target.value })} />
                  <TextField label="Kết thúc" inputMode="numeric" placeholder="1:05" value={values.end} error={errors.endSecond} onChange={(e) => set({ end: e.target.value })} />
                </fieldset>
              )}
              {type === 'MODEL_3D' && (
                <div className="flex flex-col gap-3">
                  <SelectField
                    label="Góc nhìn ban đầu"
                    value={values.orbitChoice}
                    options={[{ value: '', label: 'Mặc định của trình xem' }, ...CAMERA_PRESETS.map((p) => ({ value: p.value, label: p.label })), { value: CUSTOM_ORBIT, label: 'Tự nhập góc nhìn' }]}
                    error={values.orbitChoice === CUSTOM_ORBIT ? undefined : errors.cameraOrbit}
                    hint="Học sinh mở mô hình sẽ thấy đúng góc này; xem trước bên cạnh."
                    onChange={(e) => set({ orbitChoice: e.target.value })}
                  />
                  {values.orbitChoice === CUSTOM_ORBIT && (
                    <TextField label="Góc nhìn" placeholder="45deg 75deg 105%" value={values.orbit} error={errors.cameraOrbit} hint="Góc quay ngang, góc nghiêng, khoảng cách." onChange={(e) => set({ orbit: e.target.value })} />
                  )}
                </div>
              )}
            </div>
            <aside aria-label="Xem trước như học sinh" className="flex min-w-0 flex-col gap-2">
              <h3 className="type-label text-on-surface">Xem trước như học sinh</h3>
              {preview && <ResourceItem key={`${preview.type}-${preview.cameraOrbit ?? ''}`} resource={preview} autoLoadModel />}
            </aside>
          </section>
        )}
      </div>
    </Modal>
  );
  return typeof document === 'undefined' ? dialog : createPortal(dialog, document.body);
}

function MediaChoices({
  type,
  items,
  selectedId,
  onPick,
  onUploadClick,
}: {
  type: Exclude<LearningResourceType, 'MODEL_3D'>;
  items: ResourceMediaSource[];
  selectedId: number | null;
  onPick: (media: ResourceMediaSource) => void;
  onUploadClick: () => void;
}) {
  const usable = items.filter((i) => i.url);
  if (usable.length === 0)
    return (
      <EmptyState
        title={`Di sản này chưa có ${RESOURCE_TYPE_LABEL[type].toLowerCase()} trong thư viện.`}
        action={
          <Button variant="secondary" size="sm" onClick={onUploadClick}>
            <Icon name="upload" size={16} />
            Tải tệp từ máy lên
          </Button>
        }
      >
        Thầy cô vẫn có thể tải trực tiếp {RESOURCE_TYPE_LABEL[type].toLowerCase()} từ máy tính lên.
      </EmptyState>
    );
  return (
    <ul className={cn('max-h-80 overflow-y-auto', type === 'IMAGE' ? 'grid grid-cols-2 gap-3 dsvsm:grid-cols-4' : 'flex flex-col gap-2')} aria-label={`${RESOURCE_TYPE_LABEL[type]} của di sản`}>
      {usable.map((item) => {
        const selected = item.mediaId === selectedId;
        const name = item.caption ?? `${RESOURCE_TYPE_LABEL[type]} ${item.mediaId}`;
        return (
          <li key={item.mediaId}>
            <button
              type="button"
              aria-pressed={selected}
              aria-label={`Chọn ${RESOURCE_TYPE_LABEL[type].toLowerCase()}: ${name}`}
              onClick={() => onPick(item)}
              className={cn(
                'flex w-full gap-3 rounded-md border p-2 text-left hover:bg-surface-container-low',
                type === 'IMAGE' ? 'flex-col' : 'items-center',
                selected ? 'border-2 border-primary' : 'border-border',
              )}
            >
              {type === 'IMAGE' ? (
                <img src={fileUrl(item.previewUrl ?? item.url) ?? ''} alt="" loading="lazy" className="h-24 w-full rounded-sm object-cover" />
              ) : (
                item.previewUrl && <img src={fileUrl(item.previewUrl) ?? ''} alt="" loading="lazy" className="h-12 w-20 shrink-0 rounded-sm object-cover" />
              )}
              <span className="min-w-0 flex-1 type-body-s">
                <span className="line-clamp-2 text-on-surface">{name}</span>
                {item.eventName && <span className="block text-on-surface-variant">Sự kiện: {item.eventName}</span>}
                {item.embed && <span className="block text-on-surface-variant">Trang nhúng (phát trong khung)</span>}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function ModelChoice({ model, selected, onPick }: { model: ResourceModelSource; selected: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`Chọn mô hình 3D: ${model.title ?? 'mô hình của di sản'}`}
      onClick={onPick}
      className={cn('flex w-full items-center gap-3 rounded-md border p-3 text-left hover:bg-surface-container-low', selected ? 'border-2 border-primary' : 'border-border')}
    >
      {model.posterUrl && <img src={fileUrl(model.posterUrl) ?? ''} alt="" className="h-20 w-28 shrink-0 rounded-sm object-cover" />}
      <span className="min-w-0 flex-1 type-body-s">
        <span className="block text-on-surface">{model.title ?? 'Mô hình 3D của di sản'}</span>
        <span className="block text-on-surface-variant">
          {model.fileFormat === 'THREEJS' ? 'Dựng từ khuôn mẫu Three.js' : formatFileSize(model.fileSizeBytes)} · {model.credit}
        </span>
      </span>
    </button>
  );
}

function UploadPanel({
  picked,
  error,
  progress,
  onFile,
}: {
  picked: Extract<Picked, { kind: 'file' }> | null;
  error: string | null;
  progress: number | null;
  onFile: (file: File | null) => void;
}) {
  const inputId = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="type-label text-on-surface">
        Tệp học liệu
      </label>
      <input
        id={inputId}
        type="file"
        accept={RESOURCE_UPLOAD_ACCEPT}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${inputId}-goi-y`}
        className="block w-full cursor-pointer rounded-sm border border-dashed border-border-strong bg-surface-container-low p-2 type-body-s text-on-surface file:mr-3 file:cursor-pointer file:rounded-sm file:border file:border-border-strong file:bg-surface file:px-3 file:py-1.5 file:type-control file:text-on-surface hover:file:bg-surface-container"
        onChange={(e) => onFile(e.target.files?.[0] ?? null)}
      />
      <p id={`${inputId}-goi-y`} className="type-body-s text-on-surface-variant">
        Ảnh {RESOURCE_UPLOAD.IMAGE.formats} tối đa {RESOURCE_UPLOAD.IMAGE.maxLabel}; âm thanh {RESOURCE_UPLOAD.AUDIO.formats} tối đa {RESOURCE_UPLOAD.AUDIO.maxLabel}; video{' '}
        {RESOURCE_UPLOAD.VIDEO.formats} tối đa {RESOURCE_UPLOAD.VIDEO.maxLabel}. Mô hình 3D chỉ lấy từ thư viện của di sản.
      </p>
      {error && (
        <p role="alert" className="type-body-s text-danger">
          {error}
        </p>
      )}
      {picked && !error && (
        <p className="type-body-s text-on-surface">
          {RESOURCE_TYPE_LABEL[picked.type]}: {picked.file.name} ({formatFileSize(picked.file.size)})
        </p>
      )}
      {progress !== null && <progress aria-label="Đang tải tệp lên" max={100} value={Math.round(progress * 100)} className="h-1.5 w-full" />}
    </div>
  );
}
