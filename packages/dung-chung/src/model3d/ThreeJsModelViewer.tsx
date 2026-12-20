import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { cn } from '../cn';
import { ModelCover } from './ModelCover';
import type { ModelViewerFailure } from './ModelViewer';
import { parseSceneConfigJson } from './procedural/presets';

// Trình xem mô hình dựng bằng Three.js từ khuôn mẫu (cấu hình JSON, không có tệp .glb). Thư viện Three.js chỉ nạp khi vẽ khung xem; `reveal="interaction"`
// hoãn tới lúc người học bấm mở, giống trình xem tệp .glb. Cấu hình hỏng thì hiện nội dung thay thế và báo lỗi như trình xem tệp .glb.

const ProceduralHeritage3D = lazy(() => import('./procedural/ProceduralHeritage3D'));

export interface ThreeJsModelViewerProps {
  sceneConfigJson: string | null | undefined;
  title: string;
  labels: { viewerAria: string; loading: string; resetView: string; hint: string };
  fallback: ReactNode;
  /** Góc nhìn ban đầu theo cú pháp `camera-orbit`; trống là góc toàn cảnh của khuôn mẫu. */
  cameraOrbit?: string | null;
  autoRotate?: boolean;
  onFailure?: (reason: ModelViewerFailure) => void;
  onLoaded?: () => void;
  /** Lớp của khung xem (cần có chiều cao). */
  className?: string;
  rootClassName?: string;
  /** 'interaction': chỉ hiện ảnh xem trước nhẹ, bấm nút mới nạp Three.js và vẽ mô hình. */
  reveal?: 'auto' | 'interaction';
  activateLabel?: string;
  poster?: string | null;
  /** Chữ thay thế của ảnh xem trước khi chưa mở; trống thì lấy tên khung xem. */
  posterAlt?: string;
}

export function ThreeJsModelViewer({
  sceneConfigJson,
  title,
  labels,
  fallback,
  cameraOrbit,
  autoRotate,
  onFailure,
  onLoaded,
  className,
  rootClassName,
  reveal = 'auto',
  activateLabel = 'Mở & xoay mô hình 3D',
  poster,
  posterAlt,
}: ThreeJsModelViewerProps) {
  const [activated, setActivated] = useState(false);
  const isActivated = reveal !== 'interaction' || activated;
  const config = useMemo(() => parseSceneConfigJson(sceneConfigJson, title), [sceneConfigJson, title]);
  const failure = useRef(onFailure);
  useEffect(() => {
    failure.current = onFailure;
  });
  useEffect(() => {
    if (isActivated && !config) failure.current?.('load-error');
  }, [isActivated, config]);

  if (!isActivated) {
    return <ModelCover poster={poster} alt={posterAlt ?? labels.viewerAria} openLabel={activateLabel} onOpen={() => setActivated(true)} className={className ?? 'h-64'} />;
  }
  if (!config) return <>{fallback}</>;
  return (
    <Suspense
      fallback={
        <div aria-busy="true" className={cn('flex items-center justify-center rounded-md bg-surface-container-high', className)}>
          <p className="type-body-s text-on-surface-variant">{labels.loading}</p>
        </div>
      }
    >
      <ProceduralHeritage3D
        config={config}
        ariaLabel={labels.viewerAria}
        resetLabel={labels.resetView}
        hint={labels.hint}
        fallback={fallback}
        className={className}
        rootClassName={rootClassName}
        cameraOrbit={cameraOrbit}
        initialAutoRotate={autoRotate}
        onFailure={onFailure}
        onLoaded={onLoaded}
      />
    </Suspense>
  );
}
