import { HERITAGE_TYPE_LABEL, fieldError, type QuestionDraft } from '@dsvhvn/dung-chung';
import type { QuestionModel3D } from '@dsvhvn/dung-chung/api';
import { Button, EmptyState, ErrorState, Field, Icon, LoadingState, Modal, TextField } from '@dsvhvn/dung-chung/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { publishedHeritagesApi } from '../../lib/api/lessonEndpoints';
import { queryKeys } from '../../lib/api/queryKeys';
import { fileUrl } from '../../lib/fileUrl';

// Hai ô chọn của biểu mẫu câu hỏi: di sản đã xuất bản (bắt buộc) và hình trong thư viện ảnh của di sản đó (ảnh của di sản và ảnh
// của các sự kiện trên dòng thời gian, đúng nguồn mà máy chủ chấp nhận).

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

export interface HeritageMultimediaBundle {
  images: LibraryImage[];
  audios: LibraryImage[];
  videos: LibraryImage[];
  model3d: QuestionModel3D | null;
}

/** Tải ảnh, âm thanh, video và mô hình 3D đang hiển thị của di sản đã chọn. */
function useHeritageMultimedia(heritageId: number | null, heritageName: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.heritageMultimedia(heritageId ?? 0),
    enabled: enabled && heritageId !== null,
    queryFn: async ({ signal }): Promise<HeritageMultimediaBundle> => {
      const found = await publishedHeritagesApi.search(
        { keyword: heritageName.trim().length >= 2 ? heritageName.trim() : undefined },
        { page: 1, pageSize: 100 },
        { signal },
      );
      const card = found.items.find((c) => c.id === heritageId);
      if (!card) return { images: [], audios: [], videos: [], model3d: null };
      const [detail, timeline, model] = await Promise.all([
        publishedHeritagesApi.detail(card.slug, { signal }),
        publishedHeritagesApi.timeline(card.slug, { signal }),
        publishedHeritagesApi.model(card.slug, { signal }).catch(() => null),
      ]);
      const all = [...detail.media, ...timeline.phases.flatMap((p) => p.events.flatMap((e) => e.media))];
      const seen = new Set<string>();
      const images: LibraryImage[] = [];
      const audios: LibraryImage[] = [];
      const videos: LibraryImage[] = [];
      for (const m of all) {
        if (!m.url || seen.has(m.url)) continue;
        seen.add(m.url);
        const item: LibraryImage = { url: m.url, caption: m.caption, credit: m.credit ?? m.author ?? m.source };
        if (m.mediaType === 'IMAGE') images.push(item);
        else if (m.mediaType === 'AUDIO') audios.push(item);
        else if (m.mediaType === 'VIDEO') videos.push(item);
      }
      const hasModel = Boolean(model && (model.fileUrl || (model.fileFormat === 'THREEJS' && model.sceneConfigJson)));
      const model3d: QuestionModel3D | null =
        hasModel && model
          ? {
              id: model.id,
              title: model.title ?? detail.name,
              fileUrl: model.fileUrl ?? '',
              fileFormat: model.fileFormat,
              sceneConfigJson: model.sceneConfigJson ?? null,
              posterUrl: model.posterUrl ?? images[0]?.url ?? null,
              credit: model.credit ?? null,
            }
          : null;
      return { images, audios, videos, model3d };
    },
  });
}

interface QuestionMultimediaFieldsProps {
  draft: QuestionDraft;
  errors?: Record<string, string>;
  disabled?: boolean;
  onChange: (next: QuestionDraft) => void;
}

/** Gắn tư liệu đa phương tiện (Ảnh, Âm thanh, Video, Mô hình 3D từ di sản) cho mọi dạng câu hỏi để xem trước như học sinh. */
export function QuestionMultimediaFields({ draft, errors = {}, disabled, onChange }: QuestionMultimediaFieldsProps) {
  const [libraryOpen, setLibraryOpen] = useState(false);
  const media = useHeritageMultimedia(draft.heritageId, draft.heritageName, libraryOpen);
  const showQuestionImage = draft.questionType !== 'TRUE_FALSE';
  const model3dError = fieldError(errors, 'model3dId');
  const hasPreviewOnlyMedia = Boolean(
    (showQuestionImage && draft.imageUrl.trim()) || draft.audioUrl.trim() || draft.videoUrl.trim() || draft.model3d,
  );

  return (
    <section aria-label="Tư liệu đa phương tiện của câu hỏi" className="flex flex-col gap-3 rounded-md border border-border bg-surface-container-low p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="type-label text-on-surface">Tư liệu đa phương tiện câu hỏi</h3>
          <p className="type-body-s text-on-surface-variant">
            Đính kèm ảnh minh họa, âm thanh dân ca/thuyết minh, video hoặc mô hình 3D của di sản cho câu hỏi.
          </p>
        </div>
        {!disabled && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={draft.heritageId === null}
            onClick={() => setLibraryOpen(true)}
          >
            <Icon name="box" size={16} />
            Chọn từ di sản
          </Button>
        )}
      </div>

      {showQuestionImage && (
        <ImageField
          label="Ảnh minh họa câu hỏi"
          value={draft.imageUrl}
          heritageId={draft.heritageId}
          heritageName={draft.heritageName}
          error={fieldError(errors, 'imageUrl')}
          disabled={disabled}
          onChange={(imageUrl) => onChange({ ...draft, imageUrl })}
        />
      )}

      <div className="grid gap-3 dsvsm:grid-cols-2">
        <TextField
          label="Đường dẫn âm thanh (MP3/WAV)"
          value={draft.audioUrl}
          placeholder="https://... hoặc chọn từ di sản"
          error={fieldError(errors, 'audioUrl')}
          disabled={disabled}
          onChange={(e) => onChange({ ...draft, audioUrl: e.target.value })}
        />
        <TextField
          label="Đường dẫn video tư liệu (MP4)"
          value={draft.videoUrl}
          placeholder="https://... hoặc chọn từ di sản"
          error={fieldError(errors, 'videoUrl')}
          disabled={disabled}
          onChange={(e) => onChange({ ...draft, videoUrl: e.target.value })}
        />
      </div>

      <Field label="Mô hình 3D của câu hỏi" error={model3dError}>
        {() => (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border bg-surface px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <Icon name="box" size={16} className="shrink-0 text-primary" />
              <span className="truncate type-body-s text-on-surface">
                {draft.model3d
                  ? `Đang gắn 3D: ${draft.model3d.title ?? draft.heritageName ?? 'Mô hình di sản'}`
                  : 'Chưa gắn mô hình 3D cho câu hỏi'}
              </span>
            </div>
            {!disabled && draft.model3d && (
              <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ ...draft, model3d: null })}>
                <Icon name="x" size={16} />
                Gỡ 3D
              </Button>
            )}
          </div>
        )}
      </Field>

      {hasPreviewOnlyMedia && (
        <p className="type-body-s text-on-surface-variant">
          Khung bên phải hiển thị trực tiếp hình ảnh, âm thanh, video và mô hình 3D đúng như học sinh thấy khi làm bài.
        </p>
      )}

      {libraryOpen && (
        <Modal open title="Chọn tư liệu đa phương tiện từ di sản" size="panel" onClose={() => setLibraryOpen(false)}>
          {media.isPending ? (
            <LoadingState rows={3} />
          ) : media.isError ? (
            <ErrorState error={media.error} onRetry={() => void media.refetch()} />
          ) : (
            <div className="flex flex-col gap-5">
              <section className="flex flex-col gap-2">
                <h4 className="type-label text-on-surface">Mô hình 3D của di sản</h4>
                {media.data.model3d ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface-container-low p-3">
                    <div>
                      <p className="type-body-m text-on-surface">{media.data.model3d.title ?? draft.heritageName}</p>
                      <p className="type-body-s text-on-surface-variant">
                        {media.data.model3d.fileFormat === 'THREEJS' ? 'Three.js (JSON nhẹ)' : 'Tệp .glb'}
                        {media.data.model3d.credit ? ` · ${media.data.model3d.credit}` : ''}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        onChange({ ...draft, model3d: media.data.model3d });
                        setLibraryOpen(false);
                      }}
                    >
                      <Icon name="box" size={16} />
                      Gắn mô hình 3D này
                    </Button>
                  </div>
                ) : (
                  <p className="type-body-s text-on-surface-variant">Di sản này hiện chưa có mô hình 3D đang xuất bản.</p>
                )}
              </section>

              <section className="flex flex-col gap-2">
                <h4 className="type-label text-on-surface">Âm thanh ({media.data.audios.length})</h4>
                {media.data.audios.length === 0 ? (
                  <p className="type-body-s text-on-surface-variant">Chưa có tệp âm thanh trong thư viện di sản.</p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {media.data.audios.map((item) => (
                      <li key={item.url} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-2.5">
                        <span className="min-w-0 flex-1 truncate type-body-s text-on-surface">{item.caption || item.url}</span>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            onChange({ ...draft, audioUrl: item.url });
                            setLibraryOpen(false);
                          }}
                        >
                          Chọn âm thanh
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="flex flex-col gap-2">
                <h4 className="type-label text-on-surface">Video ({media.data.videos.length})</h4>
                {media.data.videos.length === 0 ? (
                  <p className="type-body-s text-on-surface-variant">Chưa có tệp video trong thư viện di sản.</p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {media.data.videos.map((item) => (
                      <li key={item.url} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-2.5">
                        <span className="min-w-0 flex-1 truncate type-body-s text-on-surface">{item.caption || item.url}</span>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            onChange({ ...draft, videoUrl: item.url });
                            setLibraryOpen(false);
                          }}
                        >
                          Chọn video
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {showQuestionImage && (
                <section className="flex flex-col gap-2">
                  <h4 className="type-label text-on-surface">Ảnh di sản ({media.data.images.length})</h4>
                  {media.data.images.length === 0 ? (
                    <p className="type-body-s text-on-surface-variant">Chưa có ảnh trong thư viện di sản.</p>
                  ) : (
                    <ul className="grid grid-cols-2 gap-3 dsvsm:grid-cols-3">
                      {media.data.images.map((image) => (
                        <li key={image.url}>
                          <button
                            type="button"
                            className="block w-full overflow-hidden rounded-md border border-border text-left hover:border-primary"
                            onClick={() => {
                              onChange({ ...draft, imageUrl: image.url });
                              setLibraryOpen(false);
                            }}
                          >
                            <img src={fileUrl(image.url) ?? image.url} alt="" loading="lazy" className="h-20 w-full object-cover" />
                            <span className="block truncate p-2 type-body-s text-on-surface-variant">{image.caption || 'Chọn ảnh này'}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}
            </div>
          )}
        </Modal>
      )}
    </section>
  );
}
