import { useCallback, useEffect, useRef, useState, type CSSProperties, type DetailedHTMLProps, type ReactNode, type Ref } from 'react';
import { cn } from '../cn';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { ModelCover } from './ModelCover';
import { loadModelViewerElement, prefersReducedMotion, supportsWebGL } from './webgl';

// Trình xem 3D dùng chung của web quản trị (xem trước ngay trong tab Mô hình 3D) và web học tập (nút "Xem 3D" ở chi tiết di sản): bọc thành
// phần `<model-viewer>` chính thức của Google (glTF 2.0 / .glb). Kéo để xoay, cuộn hoặc chụm để phóng to, thu nhỏ, phím mũi tên để xoay, nút
// "Đặt lại góc nhìn", thanh tiến trình khi tải. Chữ giao diện do nơi dùng truyền vào (web quản trị chỉ tiếng Việt, web học tập năm ngôn ngữ).
// Thiết bị không vẽ được 3D hoặc tải lỗi thì không hiện gì mà gọi `fallback`: nơi dùng quay về bộ ảnh của di sản kèm thông báo.

export interface ModelViewerLabels {
  /** Tên của khung xem cho trình đọc màn hình, ví dụ "Mô hình 3D của Hoàng thành Thăng Long". */
  viewerAria: string;
  loading: string;
  progress: (percent: number) => string;
  resetView: string;
  /** Hướng dẫn thao tác, hiện dưới khung xem. */
  hint: string;
}

export type ModelViewerFailure = 'unsupported' | 'load-error';

export interface ModelViewerProps {
  /** Địa chỉ mở được từ trình duyệt của tệp .glb. */
  src: string;
  /** Ảnh hiện trong lúc mô hình đang tải. */
  poster?: string | null;
  labels: ModelViewerLabels;
  /** Hiện thay cho trình xem khi thiết bị không hỗ trợ hoặc tải lỗi (`onFailure` cho biết lý do). */
  fallback: ReactNode;
  onFailure?: (reason: ModelViewerFailure) => void;
  onLoaded?: () => void;
  /** Tiến trình tải, 0 đến 1 (app mobile hiện thanh tiến trình riêng bên ngoài khung nhúng). */
  onProgress?: (fraction: number) => void;
  /** Lớp của khung xem (cần có chiều cao). */
  className?: string;
  /** Lớp của khối ngoài cùng (khung xem cùng dòng gợi ý và nút đặt lại); trang nhúng dùng để khung xem lấp phần chiều cao còn lại thay vì đoán trước chiều cao của chữ. */
  rootClassName?: string;
  /** 'auto' (mặc định): nạp trình xem ngay; 'interaction': chỉ hiện ảnh xem trước nhẹ, bấm nút mới nạp `@google/model-viewer` và tải tệp .glb. */
  reveal?: 'auto' | 'interaction';
  /** Nhãn nút kích hoạt khi `reveal="interaction"`. */
  activateLabel?: string;
  /** Chữ thay thế của ảnh xem trước khi chưa mở; trống thì lấy tên khung xem. */
  posterAlt?: string;
  /** Góc nhìn ban đầu theo cú pháp `camera-orbit` (giáo viên chọn cho học liệu); nút đặt lại quay về góc này. Trống là góc mặc định. */
  cameraOrbit?: string | null;
  /** Tự xoay chậm sau vài giây (mặc định có, trừ khi người dùng muốn giảm chuyển động). Học liệu tắt để giữ đúng góc giáo viên chọn. */
  autoRotate?: boolean;
}

/** Các thành phần của `<model-viewer>` mà trình xem dùng. */
interface ModelViewerElement extends HTMLElement {
  cameraOrbit: string;
  cameraTarget: string;
  fieldOfView: string;
}

const HOME_ORBIT = '0deg 75deg 105%';

const VIEWER_STYLE = { width: '100%', height: '100%', '--progress-bar-height': '0px', '--poster-color': 'transparent' } as CSSProperties;

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': DetailedHTMLProps<React.HTMLAttributes<ModelViewerElement>, ModelViewerElement> & {
        alt?: string;
        ref?: Ref<ModelViewerElement>;
        src?: string;
        poster?: string;
        'camera-controls'?: boolean;
        'touch-action'?: string;
        'interaction-prompt'?: string;
        'shadow-intensity'?: string;
        'camera-orbit'?: string;
        'auto-rotate'?: boolean;
        'auto-rotate-delay'?: string;
      };
    }
  }
}

/** Lệch góc quay ngang 0,001 độ (góc ghi bằng `auto` hay radian thì giữ nguyên các phần khác). */
function nudgeOrbit(orbit: string): string {
  const [theta = 'auto', ...rest] = orbit.split(' ');
  const match = /^(-?\d+(?:\.\d+)?)deg$/.exec(theta);
  const nudged = match ? `${Number(match[1]) + 0.001}deg` : theta === 'auto' ? '0.001deg' : theta;
  return [nudged, ...rest].join(' ');
}

/** Trình xem 3D. Đổi `src` hay góc nhìn ban đầu thì dựng lại từ đầu (tiến trình, trạng thái tải, góc nhìn). */
export function ModelViewer(props: ModelViewerProps) {
  return <Viewer key={`${props.src}|${props.cameraOrbit ?? ''}`} {...props} />;
}

function Viewer({
  src,
  poster,
  labels,
  fallback,
  onFailure,
  onLoaded,
  onProgress,
  className,
  rootClassName,
  reveal = 'auto',
  activateLabel = 'Mở & xoay mô hình 3D',
  posterAlt,
  cameraOrbit,
  autoRotate: rotate = true,
}: ModelViewerProps) {
  const [activated, setActivated] = useState(false);
  const isActivated = reveal !== 'interaction' || activated;
  const homeOrbit = cameraOrbit?.trim() || HOME_ORBIT;
  const [defined, setDefined] = useState(false);
  const [unsupported] = useState(() => !supportsWebGL());
  const [loadFailed, setLoadFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [progress, setProgress] = useState(0);
  const [element, setElement] = useState<ModelViewerElement | null>(null);
  const elementRef = useRef<ModelViewerElement | null>(null);
  const resets = useRef(0);
  const callbacks = useRef({ onFailure, onLoaded, onProgress });
  const failure: ModelViewerFailure | null = unsupported ? 'unsupported' : loadFailed ? 'load-error' : null;

  useEffect(() => {
    callbacks.current = { onFailure, onLoaded, onProgress };
  });

  const fail = useCallback(() => {
    setLoadFailed(true);
    callbacks.current.onFailure?.('load-error');
  }, []);

  // Nạp thành phần `<model-viewer>`; thiết bị không có WebGL thì không nạp (thư viện nặng, vô ích).
  // Khi `reveal="interaction"`, hoãn nạp thư viện và tệp .glb tới khi người học bấm mở.
  useEffect(() => {
    if (unsupported) {
      callbacks.current.onFailure?.('unsupported');
      return;
    }
    if (!isActivated) return;
    let cancelled = false;
    loadModelViewerElement().then(
      () => {
        if (!cancelled) setDefined(true);
      },
      () => {
        if (!cancelled) fail();
      },
    );
    return () => {
      cancelled = true;
    };
  }, [unsupported, isActivated, fail]);

  // Nghe tiến trình, tải xong và lỗi của phần tử. Phần tử có thể đã tải xong trước khi kịp nghe (tệp có sẵn trong bộ nhớ đệm).
  useEffect(() => {
    if (!element) return;
    const done = () => {
      setProgress(1);
      setLoaded(true);
      callbacks.current.onLoaded?.();
    };
    const trackProgress = (event: Event) => {
      const total = (event as CustomEvent<{ totalProgress?: number }>).detail?.totalProgress;
      if (typeof total === 'number') {
        const fraction = Math.max(0, Math.min(1, total));
        setProgress(fraction);
        callbacks.current.onProgress?.(fraction);
      }
    };
    element.addEventListener('progress', trackProgress);
    element.addEventListener('load', done);
    element.addEventListener('error', fail);
    if ((element as { loaded?: boolean }).loaded === true) done();
    return () => {
      element.removeEventListener('progress', trackProgress);
      element.removeEventListener('load', done);
      element.removeEventListener('error', fail);
    };
  }, [element, fail]);

  const attach = useCallback((node: ModelViewerElement | null) => {
    elementRef.current = node;
    setElement(node);
  }, []);

  /** Về góc nhìn ban đầu. Đặt cùng một chuỗi hai lần liên tiếp thì thư viện không đổi gì nên xen kẽ góc gốc với góc lệch 0,001 độ. */
  const resetView = () => {
    const target = elementRef.current;
    if (!target) return;
    resets.current += 1;
    target.cameraOrbit = resets.current % 2 === 1 ? nudgeOrbit(homeOrbit) : homeOrbit;
    target.cameraTarget = 'auto auto auto';
    target.fieldOfView = 'auto';
  };

  if (failure) return <>{fallback}</>;

  if (!isActivated) {
    return <ModelCover poster={poster} alt={posterAlt ?? labels.viewerAria} openLabel={activateLabel} onOpen={() => setActivated(true)} className={className ?? 'h-64'} />;
  }

  const percent = Math.round(progress * 100);
  const autoRotate = rotate && !prefersReducedMotion();

  return (
    <div className={cn('flex flex-col gap-3', rootClassName)}>
      <div className={cn('relative overflow-hidden rounded-md bg-surface-container-high', className)}>
        {defined && (
          <model-viewer
            ref={attach}
            src={src}
            alt={labels.viewerAria}
            poster={poster ?? undefined}
            camera-controls
            touch-action="pan-y"
            interaction-prompt="none"
            shadow-intensity="1"
            camera-orbit={homeOrbit}
            auto-rotate={autoRotate ? true : undefined}
            auto-rotate-delay={autoRotate ? '4000' : undefined}
            style={VIEWER_STYLE}
          />
        )}
        {!loaded && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-surface/85 px-4 py-3">
            <p aria-live="polite" className="type-label text-on-surface">
              {defined && progress > 0 ? labels.progress(percent) : labels.loading}
            </p>
            <progress
              aria-label={labels.loading}
              max={100}
              value={percent}
              className="h-1.5 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-surface-container-highest [&::-webkit-progress-value]:bg-primary"
            />
          </div>
        )}
      </div>
      <div className="flex flex-col gap-3 dsvsm:flex-row dsvsm:items-center dsvsm:justify-between">
        <p className="min-w-0 flex-1 type-body-s text-on-surface-variant">{labels.hint}</p>
        <Button variant="secondary" size="sm" className="self-start" onClick={resetView} disabled={!loaded}>
          <Icon name="refresh" size={16} />
          {labels.resetView}
        </Button>
      </div>
    </div>
  );
}
