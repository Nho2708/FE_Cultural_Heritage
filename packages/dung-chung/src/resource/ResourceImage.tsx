import { useState } from 'react';
import { cn } from '../cn';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { useResourceUrl } from './resourceUrl';

// Ảnh của câu hỏi và phần bài học: bấm để phóng to trong hộp thoại, tải lỗi thì báo một dòng thay cho khung rỗng. Dùng cho học liệu loại ảnh và cho ảnh
// minh họa riêng (`imageUrl`) của câu hỏi cấp 2, cấp 3.

export interface ResourceImageProps {
  url: string | null | undefined;
  alt?: string | null;
  /** Tiêu đề hộp thoại phóng to; trống thì lấy chữ thay thế. */
  title?: string | null;
  /** Tên nút phóng to cho trình đọc màn hình; trống thì ghép từ chữ thay thế. */
  zoomLabel?: string;
  /** Câu báo khi ảnh tải lỗi; trống thì báo chung kèm chữ thay thế. */
  failedText?: string;
  /** Lớp của khung ảnh. */
  className?: string;
  /** Lớp của ảnh (chiều cao tối đa, cách lấp khung). */
  imageClassName?: string;
}

export function ResourceImage({ url, alt, title, zoomLabel, failedText, className, imageClassName = 'max-h-96 object-contain' }: ResourceImageProps) {
  const resolve = useResourceUrl();
  const [zoomed, setZoomed] = useState(false);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const trimmed = url?.trim();
  if (!trimmed) return null;
  const src = resolve(trimmed);
  const label = alt?.trim() ?? '';

  if (failedSrc === src) {
    return (
      <div className={cn('flex items-center gap-2 rounded-md border border-border bg-surface-container-low p-4 type-body-s text-on-surface-variant', className)}>
        <Icon name="image" size={18} />
        <span>{failedText ?? `Không tải được hình ảnh. ${label}`}</span>
      </div>
    );
  }
  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => setZoomed(true)}
        aria-label={zoomLabel ?? (label ? `Phóng to hình ảnh: ${label}` : 'Phóng to hình ảnh')}
        className="relative block w-full cursor-zoom-in overflow-hidden rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <img src={src} alt={label} loading="lazy" onError={() => setFailedSrc(src)} className={cn('w-full', imageClassName)} />
        <span aria-hidden="true" className="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-surface/90 px-2.5 py-1 type-label text-on-surface shadow-sm">
          <Icon name="eye" size={14} />
          Phóng to
        </span>
      </button>
      {zoomed && (
        <Modal open title={title?.trim() || label || 'Hình ảnh của câu hỏi'} size="wide" onClose={() => setZoomed(false)}>
          <img src={src} alt={label} className="mx-auto max-h-[75dvh] w-auto rounded-md object-contain" />
        </Modal>
      )}
    </div>
  );
}
