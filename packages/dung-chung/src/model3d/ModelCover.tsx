import { cn } from '../cn';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';

// Bìa của mô hình 3D khi chưa mở: ảnh xem trước nhẹ và nút mở. Trình xem 3D (thư viện nặng) cùng tệp mô hình chỉ nạp sau khi người học bấm nút,
// dùng chung cho mô hình tệp .glb và mô hình dựng từ khuôn mẫu Three.js.

export interface ModelCoverProps {
  poster?: string | null;
  alt: string;
  openLabel?: string;
  onOpen: () => void;
  /** Lớp của khung bìa (cần có chiều cao hoặc tỉ lệ). */
  className?: string;
}

export function ModelCover({ poster, alt, openLabel = 'Xem mô hình 3D', onOpen, className = 'aspect-video w-full' }: ModelCoverProps) {
  return (
    <div className={cn('relative overflow-hidden rounded-md border border-border bg-surface-container-high', className)}>
      {poster ? (
        <img src={poster} alt={alt} loading="lazy" className="size-full object-cover" />
      ) : (
        <div className="flex size-full items-center justify-center text-on-surface-variant">
          <Icon name="box" size={40} />
          <span className="sr-only">{alt}</span>
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface/90 px-4 py-2.5">
        <span className="type-label text-on-surface">Mô hình 3D tương tác (tải khi mở)</span>
        <Button type="button" size="sm" onClick={onOpen}>
          <Icon name="box" size={16} />
          {openLabel}
        </Button>
      </div>
    </div>
  );
}
