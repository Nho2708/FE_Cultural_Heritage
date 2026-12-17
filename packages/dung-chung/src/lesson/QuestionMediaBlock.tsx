import type { LearningResourceType, StudentResource } from '../api/resources';
import { cn } from '../cn';
import { resolveFileUrl } from '../files';
import { ResourceImage } from '../resource/ResourceImage';
import { ResourceMedia, ResourceUrlProvider } from '../resource/ResourceView';
import { resourceClipLabel, resourceLabel, resourcesOf } from '../resources';
import { Icon, type IconName } from '../ui/Icon';

// Khối hiển thị đa phương tiện dùng chung cho câu hỏi (ảnh phóng to được, âm thanh, video, mô hình 3D tải theo tương tác).
// Dùng trong làm bài của học sinh, xem lại bài làm, và khung xem trước khi giáo viên soạn câu hỏi. Âm thanh, video, mô hình 3D lấy từ học liệu
// đã lưu của câu (`resources`), theo đúng thứ tự, đoạn phát và góc nhìn giáo viên chọn; `imageUrl` là ảnh minh họa riêng của câu.

export interface QuestionMediaBlockProps {
  /** Ảnh minh họa riêng của câu (câu đúng sai, câu cũ). */
  imageUrl?: string | null;
  imageAlt?: string;
  /** Học liệu của câu; vắng ở máy chủ cũ. */
  resources?: StudentResource[] | null;
  /** Tên của nhóm học liệu cho trình đọc màn hình. */
  label?: string;
  /** Địa chỉ gốc của API (để ghép đường dẫn `/files/...`). Bỏ trống thì theo cách ghép chung của ứng dụng (`ResourceUrlProvider`). */
  apiBaseUrl?: string;
  /** Bố cục theo ngữ cảnh: 'default' (khi làm bài), 'compact' (xem lại và xem trước). */
  variant?: 'default' | 'compact';
  className?: string;
}

const TYPE_ICON: Record<LearningResourceType, IconName> = { IMAGE: 'image', AUDIO: 'headphones', VIDEO: 'play', MODEL_3D: 'box' };

const MODEL_FAILED_TEXT = 'Thiết bị chưa hỗ trợ WebGL hoặc chưa tải được mô hình 3D.';

function MediaCard({ resource, variant }: { resource: StudentResource; variant: 'default' | 'compact' }) {
  const clip = resourceClipLabel(resource);
  const credit = resource.credit?.trim();
  return (
    <figure className="flex min-w-0 flex-col gap-2 rounded-md border border-border bg-surface-container-low p-3" data-loai-hoc-lieu={resource.type}>
      <figcaption className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 type-label text-on-surface">
          <Icon name={TYPE_ICON[resource.type]} size={16} className="shrink-0 text-primary" />
          <span className="min-w-0 break-words">{resourceLabel(resource)}</span>
        </span>
        {clip && <span className="type-label text-on-surface-variant">{clip}</span>}
        {credit && (
          <span className="type-label text-on-surface-variant">
            Nguồn: <span>{credit}</span>
          </span>
        )}
      </figcaption>
      <ResourceMedia
        resource={resource}
        imageClassName={cn('object-contain', variant === 'compact' ? 'max-h-56' : 'max-h-96')}
        modelOpenLabel="Mở & xoay mô hình 3D"
        modelClassName={cn('w-full', variant === 'compact' ? 'h-56' : 'h-72')}
        modelFailedText={MODEL_FAILED_TEXT}
      />
    </figure>
  );
}

/** Khối tư liệu đa phương tiện đính kèm câu hỏi (ảnh + zoom, âm thanh, video, 3D mở theo bấm nút). */
export function QuestionMediaBlock({ imageUrl, imageAlt = '', resources, label = 'Học liệu của câu', apiBaseUrl, variant = 'default', className }: QuestionMediaBlockProps) {
  const items = resourcesOf({ resources });
  const image = imageUrl?.trim();
  if (!image && items.length === 0) return null;

  const block = (
    <div className={cn('flex flex-col gap-3', className)} data-testid="question-media-block">
      {image && (
        <ResourceImage
          url={image}
          alt={imageAlt}
          title={imageAlt.trim() || 'Hình ảnh tư liệu câu hỏi'}
          zoomLabel="Phóng to hình ảnh minh họa"
          failedText="Không tải được hình ảnh minh họa."
          imageClassName={cn('object-cover', variant === 'compact' ? 'max-h-56' : 'max-h-80')}
        />
      )}
      {items.length > 0 && (
        <ul aria-label={label} className="flex flex-col gap-3">
          {items.map((resource) => (
            <li key={resource.id}>
              <MediaCard resource={resource} variant={variant} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
  return apiBaseUrl ? <ResourceUrlProvider resolve={(url) => resolveFileUrl(url, apiBaseUrl) ?? url}>{block}</ResourceUrlProvider> : block;
}
