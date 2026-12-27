import { canAddResource, HERITAGE_TYPE_LABEL, type QuestionDraft } from '@dsvhvn/dung-chung';
import { errorMessage, type LearningResource, type ResourceMediaSource } from '@dsvhvn/dung-chung/api';
import { Button, EmptyState, ErrorState, Field, Icon, InlineMessage, LoadingState, Modal, TextField } from '@dsvhvn/dung-chung/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { publishedHeritagesApi } from '../../lib/api/lessonEndpoints';
import { queryKeys } from '../../lib/api/queryKeys';
import { resourcesApi } from '../../lib/api/resourceEndpoints';
import { fileUrl } from '../../lib/fileUrl';
import { ResourceDialog, type HeritageSource } from '../resource/ResourceDialog';
import { ResourcePicker } from '../resource/ResourcePicker';
import { useHeritageMultimedia } from '../resource/useHeritageMultimedia';

// Các ô chọn của biểu mẫu câu hỏi: di sản đã xuất bản (bắt buộc), hình trong thư viện ảnh của di sản đó (ảnh của di sản và ảnh
// của các sự kiện trên dòng thời gian, đúng nguồn mà máy chủ chấp nhận), và tư liệu đa phương tiện của câu (lưu bằng học liệu).

interface HeritageSelectProps {
  heritageId: number | null;
  heritageName: string;
  error?: string | null;
  disabled?: boolean;
  label?: string;
  onChange: (id: number, name: string) => void;
}

export function HeritageSelect({ heritageId, heritageName, error, disabled, label = 'Di sản', onChange }: HeritageSelectProps) {
  const [open, setOpen] = useState(false);
  const [keyword, setKeyword] = useState('');
  const trimmed = keyword.trim();
  const list = useQuery({
    queryKey: queryKeys.publishedHeritages({ keyword: trimmed, picker: true }),
    queryFn: ({ signal }) =>
      publishedHeritagesApi.search({ keyword: trimmed.length >= 2 ? trimmed : undefined }, { page: 1, pageSize: 12 }, { signal }),
    enabled: open,
  });

  return (
    <Field label={label} error={error} hint={label === 'Di sản' ? 'Chỉ chọn được di sản đã xuất bản.' : undefined}>
      {({ describedBy }) => (
        <div className="flex flex-wrap items-center gap-3" aria-describedby={describedBy}>
          <span className="type-body-m text-on-surface" data-testid="di-san-da-chon">
            {heritageId ? heritageName || `Di sản #${heritageId}` : 'Chưa chọn di sản'}
          </span>
          {!disabled && (
            <Button variant="secondary" size="sm" aria-invalid={error ? true : undefined} onClick={() => setOpen(true)}>
              <Icon name="map-pin" size={16} />
              {heritageId ? 'Đổi di sản' : 'Chọn di sản'}
            </Button>
          )}
          {open && (
            <Modal open title="Chọn di sản" size="panel" onClose={() => setOpen(false)}>
              <TextField
                label="Tìm di sản theo tên"
                // Danh sách tự lọc khi gõ: Enter ở ô tìm không được gửi biểu mẫu đang chứa nó.
                onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                type="search"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Nhập ít nhất 2 ký tự"
              />
              <div className="mt-4">
                {list.isPending ? (
                  <LoadingState rows={2} />
                ) : list.isError ? (
                  <ErrorState error={list.error} onRetry={() => void list.refetch()} />
                ) : list.data.items.length === 0 ? (
                  <EmptyState icon="search" title="Không tìm thấy di sản đã xuất bản phù hợp." />
                ) : (
                  <ul className="flex flex-col gap-2">
                    {list.data.items.map((card) => (
                      <li key={card.id}>
                        <button
                          type="button"
                          className="flex w-full items-center justify-between gap-3 rounded-md border border-border p-3 text-left hover:bg-surface-container-low"
                          onClick={() => {
                            onChange(card.id, card.name);
                            setOpen(false);
                          }}
                        >
                          <span className="type-label text-on-surface">{card.name}</span>
                          <span className="type-body-s text-on-surface-variant">
                            {[card.provinceName, card.heritageType ? HERITAGE_TYPE_LABEL[card.heritageType] : null].filter(Boolean).join(' · ')}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Modal>
          )}
        </div>
      )}
    </Field>
  );
}

export interface LibraryImage {
  url: string;
  caption: string | null;
  credit: string | null;
}

/** Ảnh trong thư viện của di sản: ảnh của di sản và ảnh của các sự kiện trên dòng thời gian. */
function useHeritageImages(heritageId: number | null, heritageName: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.heritageImages(heritageId ?? 0),
    enabled: enabled && heritageId !== null,
    queryFn: async ({ signal }): Promise<LibraryImage[]> => {
      const found = await publishedHeritagesApi.search({ keyword: heritageName.trim().length >= 2 ? heritageName.trim() : undefined }, { page: 1, pageSize: 100 }, { signal });
      const card = found.items.find((c) => c.id === heritageId);
      if (!card) return [];
      const [detail, timeline] = await Promise.all([publishedHeritagesApi.detail(card.slug, { signal }), publishedHeritagesApi.timeline(card.slug, { signal })]);
      const all = [...detail.media, ...timeline.phases.flatMap((p) => p.events.flatMap((e) => e.media))];
      const seen = new Set<string>();
      const images: LibraryImage[] = [];
      for (const m of all) {
        if (m.mediaType !== 'IMAGE' || !m.url || seen.has(m.url)) continue;
        seen.add(m.url);
        images.push({ url: m.url, caption: m.caption, credit: m.credit ?? m.author ?? m.source });
      }
      return images;
    },
  });
}

interface ImageFieldProps {
  label: string;
  value: string;
  heritageId: number | null;
  heritageName: string;
  error?: string | null;
  hint?: string;
  disabled?: boolean;
  onChange: (url: string) => void;
}

/** Hình của câu: chọn trong thư viện ảnh của di sản (không nhập đường dẫn tự do vì máy chủ chỉ nhận ảnh trong thư viện). */
export function ImageField({ label, value, heritageId, heritageName, error, hint, disabled, onChange }: ImageFieldProps) {
  const [open, setOpen] = useState(false);
  const images = useHeritageImages(heritageId, heritageName, open);

  return (
    <Field label={label} error={error} hint={hint}>
      {({ describedBy }) => (
        <div className="flex flex-wrap items-center gap-3" aria-describedby={describedBy}>
          {value ? <img src={fileUrl(value) ?? value} alt="" className="h-16 w-24 rounded-sm object-cover" /> : <span className="type-body-s text-on-surface-variant">Chưa chọn hình</span>}
          {!disabled && (
            <>
              <Button variant="secondary" size="sm" disabled={heritageId === null} aria-label={`${label}: chọn từ thư viện ảnh`} onClick={() => setOpen(true)}>
                <Icon name="image" size={16} />
                {value ? 'Đổi hình' : 'Chọn hình'}
              </Button>
              {value && (
                <Button variant="ghost" size="sm" aria-label={`${label}: bỏ hình`} onClick={() => onChange('')}>
                  <Icon name="x" size={16} />
                  Bỏ hình
                </Button>
              )}
            </>
          )}
          {heritageId === null && !disabled && <span className="type-body-s text-on-surface-variant">Chọn di sản trước để xem thư viện ảnh.</span>}
          {open && (
            <Modal open title="Chọn hình trong thư viện ảnh của di sản" size="panel" onClose={() => setOpen(false)}>
              {images.isPending ? (
                <LoadingState rows={2} />
              ) : images.isError ? (
                <ErrorState error={images.error} onRetry={() => void images.refetch()} />
              ) : images.data.length === 0 ? (
                <EmptyState icon="image" title="Di sản này chưa có ảnh trong thư viện." />
              ) : (
                <ul className="grid grid-cols-2 gap-3 dsvsm:grid-cols-3">
                  {images.data.map((image) => (
                    <li key={image.url}>
                      <button
                        type="button"
                        aria-label={image.caption || 'Ảnh không có chú thích'}
                        className="block w-full overflow-hidden rounded-md border border-border text-left hover:border-primary"
                        onClick={() => {
                          onChange(image.url);
                          setOpen(false);
                        }}
                      >
                        <img src={fileUrl(image.url) ?? image.url} alt="" loading="lazy" className="h-24 w-full object-cover" />
                        <span className="block p-2 type-body-s text-on-surface-variant">{image.caption || 'Không có chú thích'}</span>
                        {image.credit && <span className="block px-2 pb-2 type-body-s text-on-surface-variant">Nguồn: {image.credit}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Modal>
          )}
        </div>
      )}
    </Field>
  );
}

interface QuestionMultimediaFieldsProps {
  draft: QuestionDraft;
  disabled?: boolean;
  /** Lỗi của máy chủ cho danh sách học liệu (`resourceIds`). */
  error?: string | null;
  onChange: (next: QuestionDraft) => void;
}

/**
 * Gắn tư liệu đa phương tiện (ảnh, âm thanh, video, mô hình 3D) cho mọi dạng câu hỏi: danh sách học liệu của câu (đổi thứ tự, sửa, gỡ, tải tệp lên) và
 * hộp thoại chọn nhanh từ di sản của câu. Chọn một mục là tạo học liệu trên máy chủ nên lưu câu rồi mở lại vẫn còn.
 */
export function QuestionMultimediaFields({ draft, disabled, error, onChange }: QuestionMultimediaFieldsProps) {
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [incomplete, setIncomplete] = useState<HeritageSource | null>(null);
  // Máy chủ cũ không trả học liệu: không hiện khối, lưu câu thì giữ nguyên.
  if (draft.resources === null) return null;
  const resources = draft.resources;

  const attach = (resource: LearningResource) => {
    onChange({ ...draft, resources: [...resources, resource] });
    setLibraryOpen(false);
    setIncomplete(null);
  };

  return (
    <>
      <ResourcePicker
        title="Học liệu của câu hỏi"
        target="câu hỏi"
        heritages={draft.heritageId === null ? [] : [{ id: draft.heritageId, name: draft.heritageName || null }]}
        value={resources}
        readOnly={disabled}
        error={error}
        hint="Ảnh, âm thanh, video hoặc mô hình 3D của di sản của câu, hoặc tệp thầy cô tải lên. Gắn xong bấm Sửa để chọn đoạn phát, góc nhìn, chữ thay thế. Đổi di sản thì học liệu của di sản cũ được gỡ khỏi câu."
        heritagePicker={{ disabledReason: draft.heritageId === null ? 'Chọn di sản trước để lấy tư liệu của di sản.' : null, onOpen: () => setLibraryOpen(true) }}
        onChange={(next) => onChange({ ...draft, resources: next })}
      />
      {libraryOpen && draft.heritageId !== null && (
        <HeritageMultimediaDialog
          heritageId={draft.heritageId}
          heritageName={draft.heritageName}
          attached={resources}
          onAttach={attach}
          onIncomplete={(source) => {
            setLibraryOpen(false);
            setIncomplete(source);
          }}
          onClose={() => setLibraryOpen(false)}
        />
      )}
      {incomplete && <ResourceDialog heritages={[]} source={incomplete} target="câu hỏi" onDone={attach} onClose={() => setIncomplete(null)} />}
    </>
  );
}

interface HeritageMultimediaDialogProps {
  heritageId: number;
  heritageName: string;
  /** Học liệu câu đang có: ảnh, mô hình 3D đã gắn thì không gắn lại; âm thanh, video gắn lại được (mỗi lần một đoạn phát). */
  attached: LearningResource[];
  onAttach: (resource: LearningResource) => void;
  /** Ảnh chưa có chú thích: cần thầy cô viết chữ thay thế trước khi tạo học liệu. */
  onIncomplete: (source: HeritageSource) => void;
  onClose: () => void;
}

function HeritageMultimediaDialog({ heritageId, heritageName, attached, onAttach, onIncomplete, onClose }: HeritageMultimediaDialogProps) {
  const media = useHeritageMultimedia(heritageId);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const choose = async (source: HeritageSource) => {
    if (busy || !canAddResource(attached.length)) return;
    const caption = source.kind === 'media' ? source.media.caption?.trim() : source.model.title?.trim() || `Mô hình 3D của ${heritageName}`;
    if (source.kind === 'media' && source.type === 'IMAGE' && !caption) {
      onIncomplete(source);
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      const needsAlt = source.kind === 'model' || source.type === 'IMAGE';
      const { data } = await resourcesApi.create({
        mediaId: source.kind === 'media' ? source.media.mediaId : null,
        heritageModelId: source.kind === 'model' ? source.model.heritageModelId : null,
        // Không có chú thích thì máy chủ đặt tiêu đề theo loại và tên di sản.
        title: caption ? caption.slice(0, 255) : null,
        altText: needsAlt ? caption!.slice(0, 500) : null,
      });
      onAttach(data);
    } catch (error) {
      setFailure(errorMessage(error));
      setBusy(false);
    }
  };

  const playable = (type: 'AUDIO' | 'VIDEO', title: string, items: ResourceMediaSource[], empty: string, action: string) => {
    const usable = items.filter((item) => item.url);
    return (
      <section className="flex flex-col gap-2">
        <h4 className="type-label text-on-surface">
          {title} ({usable.length})
        </h4>
        {usable.length === 0 ? (
          <p className="type-body-s text-on-surface-variant">{empty}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {usable.map((item) => {
              const name = item.caption || `${title} ${item.mediaId}`;
              const note = [item.eventName ? `Sự kiện: ${item.eventName}` : null, item.credit ? `Nguồn: ${item.credit}` : null, item.embed ? 'Trang nhúng (phát trong khung)' : null].filter(Boolean).join(' · ');
              return (
                <li key={item.mediaId} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-2.5">
                  <span className="min-w-0 flex-1 type-body-s text-on-surface">
                    <span className="block truncate">{name}</span>
                    {note && <span className="block text-on-surface-variant">{note}</span>}
                  </span>
                  <Button size="sm" variant="secondary" disabled={busy} aria-label={`${action}: ${name}`} onClick={() => void choose({ kind: 'media', type, media: item })}>
                    {action}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    );
  };

  const model = media.data?.model ?? null;
  const modelAttached = model !== null && attached.some((r) => r.heritageModelId === model.heritageModelId);
  const images = media.data?.images.filter((item) => item.url) ?? [];

  return (
    <Modal open title="Chọn tư liệu đa phương tiện từ di sản" size="panel" busy={busy} onClose={onClose}>
      {media.isPending ? (
        <LoadingState rows={3} />
      ) : media.isError ? (
        <ErrorState error={media.error} onRetry={() => void media.refetch()} />
      ) : (
        <div className="flex flex-col gap-5">
          {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
          <section className="flex flex-col gap-2">
            <h4 className="type-label text-on-surface">Mô hình 3D của di sản</h4>
            {model ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface-container-low p-3">
                <div>
                  <p className="type-body-m text-on-surface">{model.title ?? heritageName}</p>
                  <p className="type-body-s text-on-surface-variant">
                    {model.fileFormat === 'THREEJS' ? 'Three.js (JSON nhẹ)' : 'Tệp .glb'}
                    {model.credit ? ` · ${model.credit}` : ''}
                  </p>
                </div>
                <Button size="sm" disabled={busy || modelAttached} onClick={() => void choose({ kind: 'model', model })}>
                  <Icon name="box" size={16} />
                  {modelAttached ? 'Đã gắn mô hình 3D' : 'Gắn mô hình 3D này'}
                </Button>
              </div>
            ) : (
              <p className="type-body-s text-on-surface-variant">Di sản này hiện chưa có mô hình 3D đang xuất bản.</p>
            )}
          </section>

          {playable('AUDIO', 'Âm thanh', media.data.audios, 'Chưa có tệp âm thanh trong thư viện di sản.', 'Chọn âm thanh')}
          {playable('VIDEO', 'Video', media.data.videos, 'Chưa có tệp video trong thư viện di sản.', 'Chọn video')}

          <section className="flex flex-col gap-2">
            <h4 className="type-label text-on-surface">Ảnh di sản ({images.length})</h4>
            {images.length === 0 ? (
              <p className="type-body-s text-on-surface-variant">Chưa có ảnh trong thư viện di sản.</p>
            ) : (
              <ul className="grid grid-cols-2 gap-3 dsvsm:grid-cols-3">
                {images.map((image) => {
                  const taken = attached.some((r) => r.mediaId === image.mediaId);
                  return (
                    <li key={image.mediaId}>
                      <button
                        type="button"
                        disabled={busy || taken}
                        aria-label={`Chọn ảnh: ${image.caption || `Ảnh ${image.mediaId}`}`}
                        className="block w-full overflow-hidden rounded-md border border-border text-left hover:border-primary disabled:opacity-50"
                        onClick={() => void choose({ kind: 'media', type: 'IMAGE', media: image })}
                      >
                        <img src={fileUrl(image.previewUrl ?? image.url) ?? ''} alt="" loading="lazy" className="h-20 w-full object-cover" />
                        <span className="block truncate p-2 type-body-s text-on-surface-variant">{taken ? 'Đã gắn' : image.caption || 'Chưa có chú thích'}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </Modal>
  );
}
