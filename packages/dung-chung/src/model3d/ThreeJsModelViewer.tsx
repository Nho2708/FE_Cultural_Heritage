import { lazy, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { cn } from '../cn';
import type { ModelViewerFailure } from './ModelViewer';
import { parseSceneConfigJson } from './procedural/presets';

// Trình xem mô hình dựng bằng Three.js từ khuôn mẫu (cấu hình JSON, không có tệp .glb). Thư viện Three.js chỉ nạp khi thành phần này được vẽ; nơi dùng tự hoãn
// tới lúc người học bấm mở. Cấu hình hỏng thì hiện nội dung thay thế và báo lỗi như trình xem tệp .glb.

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
}: ThreeJsModelViewerProps) {
  const config = useMemo(() => parseSceneConfigJson(sceneConfigJson, title), [sceneConfigJson, title]);
  const failure = useRef(onFailure);
  useEffect(() => {
    failure.current = onFailure;
  });
  useEffect(() => {
    if (!config) failure.current?.('load-error');
  }, [config]);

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
