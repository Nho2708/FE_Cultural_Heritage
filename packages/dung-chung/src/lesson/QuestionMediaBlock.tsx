import { Suspense, lazy, useState, type ReactNode } from 'react';
import type { QuestionModel3D } from '../api/questions';
import { cn } from '../cn';
import { resolveFileUrl } from '../files';
import { ModelViewer, type ModelViewerLabels } from '../model3d/ModelViewer';
import { parseSceneConfigJson } from '../model3d/procedural/presets';
import type { ProceduralModelConfig } from '../model3d/procedural/types';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';

const ProceduralHeritage3D = lazy(() => import('../model3d/procedural/ProceduralHeritage3D'));

// Khối hiển thị đa phương tiện dùng chung cho câu hỏi Cấp 2 và Cấp 3 (ảnh phóng to được, âm thanh, video, mô hình 3D tải theo tương tác).
// Dùng trong làm bài của học sinh, xem lại bài làm, và khung xem trước khi giáo viên soạn câu hỏi.

export interface QuestionMediaBlockProps {
  imageUrl?: string | null;
  audioUrl?: string | null;
  videoUrl?: string | null;
  model3d?: QuestionModel3D | null;
  /** Địa chỉ gốc của API (để ghép đường dẫn `/files/...`). Bỏ trống khi đường dẫn đã đầy đủ. */
  apiBaseUrl?: string;
  /** Bố cục theo ngữ cảnh: 'default' (khi làm bài Cấp 2–3), 'compact' (xem lại và xem trước). */
  variant?: 'default' | 'compact';
  imageAlt?: string;
  className?: string;
}

function makeModelLabels(title: string | null | undefined): ModelViewerLabels {
  const subject = title?.trim() ? `Mô hình 3D: ${title.trim()}` : 'Mô hình 3D di sản';
  return {
    viewerAria: subject,
    loading: 'Đang tải mô hình 3D…',
    progress: (percent) => `Đang tải mô hình 3D: ${percent}%`,
    resetView: 'Đặt lại góc nhìn',
    hint: 'Kéo để xoay, cuộn để phóng to thu nhỏ mô hình 3D.',
  };
}

function QuestionThreeJsViewer({
  config,
  poster,
  labels,
  viewerHeightClass,
  fallback,
}: {
  config: ProceduralModelConfig;
  poster: string | null;
  labels: ModelViewerLabels;
  viewerHeightClass: string;
  fallback: ReactNode;
}) {
  const [activated, setActivated] = useState(false);

  if (!activated) {
    return (
      <div className="flex flex-col gap-2">
        <div className={cn('relative overflow-hidden rounded-md bg-surface-container-high', viewerHeightClass)}>
          {poster ? (
            <img src={poster} alt={labels.viewerAria} className="h-full w-full object-cover" loading="lazy" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-surface-container-high">
              <Icon name="box" size={40} className="text-on-surface-variant" />
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface/90 px-4 py-2.5 backdrop-blur-xs">
            <span className="inline-flex items-center gap-1.5 type-label text-on-surface">
              <Icon name="box" size={16} className="text-primary" />
              Mô hình 3D Three.js nhẹ (tải khi mở)
            </span>
            <Button type="button" size="sm" onClick={() => setActivated(true)}>
              <Icon name="box" size={16} />
              Mở & xoay mô hình 3D
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          className={cn(
            'flex items-center justify-center rounded-md bg-surface-container-high type-body-s text-on-surface-variant',
            viewerHeightClass,
          )}
        >
          {labels.loading}
        </div>
      }
    >
      <ProceduralHeritage3D
        config={config}
        ariaLabel={labels.viewerAria}
        resetLabel={labels.resetView}
        hint={labels.hint}
        className={viewerHeightClass}
        fallback={fallback}
      />
    </Suspense>
  );
}

/** Khối tư liệu đa phương tiện đính kèm câu hỏi (ảnh + zoom, âm thanh, video, 3D mở theo bấm nút). */
export function QuestionMediaBlock({
  imageUrl,
  audioUrl,
  videoUrl,
  model3d,
  apiBaseUrl,
  variant = 'default',
  imageAlt = '',
  className,
}: QuestionMediaBlockProps) {
  const [zoomOpen, setZoomOpen] = useState(false);
  const [failedImageSrc, setFailedImageSrc] = useState<string | null>(null);

  const resolve = (url: string | null | undefined): string | null => {
    const trimmed = url?.trim();
    if (!trimmed) return null;
    return apiBaseUrl ? resolveFileUrl(trimmed, apiBaseUrl) : trimmed;
  };

  const resolvedImage = resolve(imageUrl);
  const resolvedAudio = resolve(audioUrl);
  const resolvedVideo = resolve(videoUrl);
  const resolvedModelSrc = resolve(model3d?.fileUrl);
  const resolvedModelPoster = resolve(model3d?.posterUrl) ?? resolvedImage;
  const proceduralConfig =
    model3d?.fileFormat === 'THREEJS' ? parseSceneConfigJson(model3d.sceneConfigJson, model3d.title) : null;
  const hasGlbModel = Boolean(resolvedModelSrc && model3d?.fileFormat !== 'THREEJS');
  const has3dModel = Boolean(proceduralConfig || hasGlbModel);
  const imageFailed = resolvedImage !== null && failedImageSrc === resolvedImage;

  if (!resolvedImage && !resolvedAudio && !resolvedVideo && !has3dModel) {
    return null;
  }

  const radiusClass = 'rounded-md';
  const imageHeightClass = variant === 'compact' ? 'max-h-56' : 'max-h-80';
  const viewerHeightClass = variant === 'compact' ? 'h-56' : 'h-72';

  return (
    <div className={cn('flex flex-col gap-3', className)} data-testid="question-media-block">
      {resolvedImage && (
        <div className={cn('group relative overflow-hidden border border-border bg-surface-container-low', radiusClass)}>
          {imageFailed ? (
            <div className="flex items-center gap-2 p-4 type-body-s text-on-surface-variant">
              <Icon name="image" size={18} />
              Không tải được hình ảnh minh họa.
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                aria-label="Phóng to hình ảnh minh họa"
                className="block w-full cursor-zoom-in text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <img
                  src={resolvedImage}
                  alt={imageAlt}
                  loading="lazy"
                  onError={() => setFailedImageSrc(resolvedImage)}
                  className={cn('w-full object-cover transition-transform duration-200 group-hover:scale-[1.01]', imageHeightClass)}
                />
                <span className="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-surface/90 px-2.5 py-1 type-label text-on-surface shadow-sm backdrop-blur-xs">
                  <Icon name="eye" size={14} />
                  Phóng to
                </span>
              </button>

              {zoomOpen && (
                <Modal
                  open
                  title={imageAlt.trim() || 'Hình ảnh tư liệu câu hỏi'}
                  size="wide"
                  onClose={() => setZoomOpen(false)}
                >
                  <div className="flex justify-center">
                    <img
                      src={resolvedImage}
                      alt={imageAlt || 'Hình ảnh tư liệu phóng to'}
                      className="max-h-[75dvh] w-auto rounded-md object-contain"
                    />
                  </div>
                </Modal>
              )}
            </>
          )}
        </div>
      )}

      {resolvedAudio && (
        <div className={cn('flex flex-col gap-2 border border-border bg-surface-container-low p-3', radiusClass)}>
          <p className="inline-flex items-center gap-1.5 type-label text-on-surface">
            <Icon name="headphones" size={16} className="text-primary" />
            Tư liệu âm thanh minh họa
          </p>
          <audio controls preload="metadata" src={resolvedAudio} className="w-full" aria-label="Tư liệu âm thanh minh họa">
            <track kind="captions" srcLang="vi" label="Phụ đề tiếng Việt" />
            Trình duyệt không hỗ trợ phát âm thanh.
          </audio>
        </div>
      )}

      {resolvedVideo && (
        <div className={cn('flex flex-col gap-2 border border-border bg-surface-container-low p-3', radiusClass)}>
          <p className="inline-flex items-center gap-1.5 type-label text-on-surface">
            <Icon name="play" size={16} className="text-primary" />
            Video tư liệu di sản
          </p>
          <video
            controls
            playsInline
            preload="metadata"
            poster={resolvedImage ?? undefined}
            src={resolvedVideo}
            className="max-h-72 w-full rounded bg-surface-container-highest"
            aria-label="Video tư liệu di sản"
          >
            <track kind="captions" srcLang="vi" label="Phụ đề tiếng Việt" />
            Trình duyệt không hỗ trợ phát video.
          </video>
        </div>
      )}

      {has3dModel && (
        <div className={cn('flex flex-col gap-2 border border-border bg-surface-container-low p-3', radiusClass)}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 type-label text-on-surface">
              <Icon name="box" size={16} className="text-primary" />
              {model3d?.title?.trim() ? `Mô hình 3D: ${model3d.title.trim()}` : 'Mô hình 3D di sản'}
            </p>
            {model3d?.credit?.trim() && (
              <span className="type-label text-on-surface-variant">{model3d.credit.trim()}</span>
            )}
          </div>
          {(() => {
            const labels = makeModelLabels(model3d?.title);
            const fallback = (
              <div className="flex flex-col gap-2 rounded-md border border-border bg-surface p-3 type-body-s text-on-surface-variant">
                {resolvedModelPoster && (
                  <img
                    src={resolvedModelPoster}
                    alt={model3d?.title ?? 'Ảnh xem trước mô hình 3D'}
                    className="max-h-48 w-full rounded object-cover"
                    loading="lazy"
                  />
                )}
                <p>Thiết bị chưa hỗ trợ WebGL hoặc chưa tải được tệp 3D. Em quan sát ảnh minh họa để làm bài nhé.</p>
              </div>
            );
            if (proceduralConfig) {
              return (
                <QuestionThreeJsViewer
                  key={model3d?.sceneConfigJson ?? model3d?.fileUrl}
                  config={proceduralConfig}
                  poster={resolvedModelPoster}
                  labels={labels}
                  viewerHeightClass={viewerHeightClass}
                  fallback={fallback}
                />
              );
            }
            return (
              <ModelViewer
                src={resolvedModelSrc!}
                poster={resolvedModelPoster}
                reveal="interaction"
                activateLabel="Mở & xoay mô hình 3D"
                className={viewerHeightClass}
                labels={labels}
                fallback={fallback}
              />
            );
          })()}
        </div>
      )}
    </div>
  );
}
