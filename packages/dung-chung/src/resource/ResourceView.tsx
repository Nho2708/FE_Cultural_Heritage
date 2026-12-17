import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import type { StudentResource } from '../api/resources';
import { cn } from '../cn';
import { ModelViewer, type ModelViewerLabels } from '../model3d/ModelViewer';
import { ThreeJsModelViewer } from '../model3d/ThreeJsModelViewer';
import { embedPlayerUrl, mediaFragmentUrl, RESOURCE_TYPE_LABEL, resourceClipLabel, resourceLabel, resourcesOf } from '../resources';
import { ResourceImage } from './ResourceImage';
import { ResourceUrlContext, useResourceUrl } from './resourceUrl';

// Học liệu của câu hỏi và phần bài học trên web (web học tập cho học sinh, web quản trị khi giáo viên xem trước và quản trị hệ thống kiểm duyệt):
// ảnh có chữ thay thế và phóng to được, trình phát âm thanh và video phát đúng đoạn giáo viên chọn, khung nhúng cho video trang ngoài, trình xem 3D (tệp .glb hoặc dựng bằng Three.js) đúng góc nhìn đã chọn.
// Không gì tự phát: âm thanh, video chờ em bấm phát; trình xem 3D chỉ nạp khi em bấm "Xem mô hình 3D" (thư viện nặng). Tiêu đề và ghi công nằm dưới học liệu.

export function ResourceUrlProvider({ resolve, children }: { resolve: (url: string) => string; children: ReactNode }) {
  return <ResourceUrlContext value={resolve}>{children}</ResourceUrlContext>;
}

const VIEWER_HINT = 'Kéo để xoay, cuộn hoặc chụm hai ngón để phóng to, thu nhỏ. Dùng phím mũi tên để xoay.';

function viewerLabels(title: string): ModelViewerLabels {
  return {
    viewerAria: `Mô hình 3D: ${title}`,
    loading: 'Đang tải mô hình 3D…',
    progress: (percent) => `Đang tải mô hình 3D: ${percent}%`,
    resetView: 'Về góc nhìn ban đầu',
    hint: VIEWER_HINT,
  };
}

/**
 * Giữ trình phát trong đoạn giáo viên chọn: bấm phát ở ngoài đoạn thì về giây bắt đầu, tới giây kết thúc thì dừng. Đoạn mã thời gian `#t=` của địa chỉ đã lo
 * phần lớn việc này; phần canh thêm cho trình duyệt không hiểu đoạn mã và cho lần phát lại sau khi đã dừng ở cuối đoạn.
 */
function useClip(ref: RefObject<HTMLMediaElement | null>, start: number | null, end: number | null) {
  useEffect(() => {
    const media = ref.current;
    if (!media || (start === null && end === null)) return;
    const from = start ?? 0;
    const onPlay = () => {
      if (media.currentTime < from - 0.25 || (end !== null && media.currentTime >= end - 0.05)) media.currentTime = from;
    };
    const onTime = () => {
      if (end !== null && media.currentTime >= end) {
        media.pause();
        media.currentTime = end;
      }
    };
    media.addEventListener('play', onPlay);
    media.addEventListener('timeupdate', onTime);
    return () => {
      media.removeEventListener('play', onPlay);
      media.removeEventListener('timeupdate', onTime);
    };
  }, [ref, start, end]);
}

function AudioPlayer({ resource, src }: { resource: StudentResource; src: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  useClip(ref, resource.startSecond, resource.endSecond);
  return (
    // Học liệu không kèm tệp phụ đề; tiêu đề, đoạn phát và ghi công nằm ở chú thích ngay dưới trình phát.
    // oxlint-disable-next-line jsx-a11y/media-has-caption
    <audio ref={ref} controls preload="metadata" src={mediaFragmentUrl(src, resource.startSecond, resource.endSecond)} aria-label={resourceLabel(resource)} className="w-full">
      <a href={src}>Tải tệp âm thanh</a>
    </audio>
  );
}

function VideoPlayer({ resource, src, poster }: { resource: StudentResource; src: string; poster: string | undefined }) {
  const ref = useRef<HTMLVideoElement>(null);
  useClip(ref, resource.startSecond, resource.endSecond);
  return (
    // Học liệu không kèm tệp phụ đề; tiêu đề, đoạn phát và ghi công nằm ở chú thích ngay dưới trình phát.
    // oxlint-disable-next-line jsx-a11y/media-has-caption
    <video
      ref={ref}
      controls
      playsInline
      preload="metadata"
      poster={poster}
      src={mediaFragmentUrl(src, resource.startSecond, resource.endSecond)}
      aria-label={resourceLabel(resource)}
      className="aspect-video w-full rounded-md bg-black"
    >
      <a href={src}>Tải tệp video</a>
    </video>
  );
}

function EmbedPlayer({ resource }: { resource: StudentResource }) {
  const src = embedPlayerUrl(resource.url, resource.startSecond, resource.endSecond);
  if (!src) return <p className="type-body-s text-on-surface-variant">Không mở được {RESOURCE_TYPE_LABEL[resource.type].toLowerCase()} này.</p>;
  return (
    <div className={cn('overflow-hidden rounded-md bg-black', resource.type === 'VIDEO' ? 'aspect-video' : 'h-40')}>
      {/* Trang nhúng luôn ở nguồn gốc khác (YouTube…) và trình phát của nó cần cả chạy mã lẫn nguồn gốc riêng; khung vẫn bị chặn điều hướng trang ngoài và biểu mẫu. */}
      <iframe
        src={src}
        title={resourceLabel(resource)}
        loading="lazy"
        allow="encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        // oxlint-disable-next-line react/iframe-missing-sandbox
        sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
        className="size-full border-0"
      />
    </div>
  );
}

export interface ResourceMediaProps {
  resource: StudentResource;
  /** Nạp trình xem 3D ngay; mặc định chờ bấm nút. */
  autoLoadModel?: boolean;
  /** Nhãn nút mở mô hình 3D. */
  modelOpenLabel?: string;
  /** Lớp chiều cao của khung 3D. */
  modelClassName?: string;
  /** Câu báo khi máy không hiện được mô hình 3D (chữ thay thế của mô hình luôn đi kèm). */
  modelFailedText?: string;
  /** Lớp của ảnh (chiều cao tối đa, cách lấp khung). */
  imageClassName?: string;
}

function ModelPlayer({
  resource,
  src,
  poster,
  autoLoadModel = false,
  modelOpenLabel = 'Xem mô hình 3D',
  modelClassName = 'aspect-video w-full',
  modelFailedText = 'Máy này chưa hiện được mô hình 3D.',
}: ResourceMediaProps & { src: string; poster: string | undefined }) {
  const alt = resource.altText ?? resource.title;
  const shared = {
    poster,
    posterAlt: alt,
    reveal: autoLoadModel ? 'auto' : 'interaction',
    activateLabel: modelOpenLabel,
    cameraOrbit: resource.cameraOrbit,
    autoRotate: false,
    labels: viewerLabels(resource.title),
    className: modelClassName,
    fallback: (
      <div className="flex flex-col gap-2 rounded-md border border-border p-3">
        {poster && <img src={poster} alt={alt} loading="lazy" className="aspect-video w-full rounded-sm object-cover" />}
        <p className="type-body-s text-on-surface-variant">
          {modelFailedText} {alt}
        </p>
      </div>
    ),
  } as const;
  // Khóa theo mô hình và góc nhìn: đổi sang học liệu khác thì quay về ảnh xem trước.
  return resource.fileFormat === 'THREEJS' ? (
    <ThreeJsModelViewer key={`${resource.sceneConfigJson ?? ''}|${resource.cameraOrbit ?? ''}`} sceneConfigJson={resource.sceneConfigJson} title={resource.title} {...shared} />
  ) : (
    <ModelViewer src={src} {...shared} />
  );
}

/** Ảnh, trình phát hoặc trình xem 3D của một học liệu, không kèm tiêu đề: phần dùng chung của học liệu trong bài học và tư liệu của câu hỏi. */
export function ResourceMedia(props: ResourceMediaProps) {
  const { resource, imageClassName } = props;
  const resolve = useResourceUrl();
  const src = resolve(resource.url);
  const poster = resource.posterUrl ? resolve(resource.posterUrl) : undefined;
  if (resource.type === 'IMAGE') return <ResourceImage url={resource.url} alt={resource.altText} title={resource.title} imageClassName={imageClassName} />;
  if (resource.embed && (resource.type === 'AUDIO' || resource.type === 'VIDEO')) return <EmbedPlayer resource={resource} />;
  if (resource.type === 'AUDIO') return <AudioPlayer resource={resource} src={src} />;
  if (resource.type === 'VIDEO') return <VideoPlayer resource={resource} src={src} poster={poster} />;
  return <ModelPlayer {...props} src={src} poster={poster} />;
}

export interface ResourceItemProps {
  resource: StudentResource;
  /** Nạp trình xem 3D ngay (xem trước của giáo viên khi chọn góc nhìn); mặc định chờ bấm nút. */
  autoLoadModel?: boolean;
  className?: string;
}

/** Một học liệu kèm tiêu đề, đoạn phát và ghi công. */
export function ResourceItem({ resource, autoLoadModel = false, className }: ResourceItemProps) {
  const clip = resourceClipLabel(resource);
  return (
    <figure className={cn('flex min-w-0 flex-col gap-2', className)} data-loai-hoc-lieu={resource.type}>
      <ResourceMedia resource={resource} autoLoadModel={autoLoadModel} />
      <figcaption className="type-body-s text-on-surface-variant break-words">
        <span className="font-medium text-on-surface">{resource.title}</span>
        {clip && <span> · {clip}</span>}
        {resource.credit && <span className="block">Nguồn: {resource.credit}</span>}
      </figcaption>
    </figure>
  );
}

export interface ResourceListProps {
  /** Câu hỏi hay phần bài học có trường `resources` (có thể vắng ở dữ liệu cũ). */
  resources: StudentResource[] | null | undefined;
  autoLoadModel?: boolean;
  className?: string;
  /** Tên của nhóm cho trình đọc màn hình. */
  label?: string;
}

/** Các học liệu theo thứ tự; không có học liệu thì không vẽ gì. */
export function ResourceList({ resources, autoLoadModel, className, label = 'Học liệu' }: ResourceListProps) {
  const items = resourcesOf({ resources });
  if (items.length === 0) return null;
  return (
    <ul aria-label={label} className={cn('flex flex-col gap-4', className)} data-testid="hoc-lieu">
      {items.map((resource) => (
        <li key={resource.id}>
          <ResourceItem resource={resource} autoLoadModel={autoLoadModel} />
        </li>
      ))}
    </ul>
  );
}
