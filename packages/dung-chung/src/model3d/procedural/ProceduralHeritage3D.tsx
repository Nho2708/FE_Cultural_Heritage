// oxlint-disable-next-line typescript/triple-slash-reference
/// <reference path="./three.d.ts" />
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { cameraFromOrbit, frameHeight } from './orbit';
import { buildProceduralScene } from './templates';
import type { CameraPreset, ProceduralModelConfig } from './types';

export interface ProceduralHeritage3DProps {
  config: ProceduralModelConfig;
  ariaLabel: string;
  resetLabel: string;
  hint: string;
  fallback: ReactNode;
  className?: string;
  /** Lớp của khối ngoài cùng (khung xem cùng dòng gợi ý). */
  rootClassName?: string;
  /** Góc nhìn ban đầu theo cú pháp `camera-orbit`; nút đặt lại quay về góc này. Trống là góc toàn cảnh của khuôn mẫu. */
  cameraOrbit?: string | null;
  /** Tự xoay ngay khi mở (mặc định có). Học liệu tắt để giữ đúng góc giáo viên chọn. */
  initialAutoRotate?: boolean;
  onFailure?: (reason: 'unsupported') => void;
  onLoaded?: () => void;
}

export default function ProceduralHeritage3D({
  config,
  ariaLabel,
  resetLabel,
  hint,
  fallback,
  className = 'h-[min(62dvh,600px)]',
  rootClassName = '',
  cameraOrbit,
  initialAutoRotate = true,
  onFailure,
  onLoaded,
}: ProceduralHeritage3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [autoRotate, setAutoRotate] = useState(initialAutoRotate);
  const [layerVisible, setLayerVisible] = useState(true);

  const controlsRef = useRef<OrbitControls | null>(null);
  const toggleGroupRef = useRef<THREE.Group | null>(null);
  const transitionRef = useRef<{ position: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  // Tự dựng lại cảnh khi Admin đổi template/màu sắc/tham số trực tiếp trong hộp thoại xem trước.
  const configKey = useMemo(() => JSON.stringify(config), [config]);
  // Góc toàn cảnh và góc ban đầu; tính lại theo chiều cao thật của công trình mỗi lần dựng cảnh.
  const viewsRef = useRef({ full: config.camera.full, home: config.camera.full });
  const callbacks = useRef({ onFailure, onLoaded });
  useEffect(() => {
    callbacks.current = { onFailure, onLoaded };
  });

  const flyTo = useCallback((preset: CameraPreset) => {
    transitionRef.current = {
      position: new THREE.Vector3(...preset.position),
      target: new THREE.Vector3(...preset.target),
    };
  }, []);

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    if (toggleGroupRef.current) {
      toggleGroupRef.current.visible = layerVisible;
    }
  }, [layerVisible]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      callbacks.current.onFailure?.('unsupported');
      return;
    }

    const width = Math.max(container.clientWidth, 280);
    const height = Math.max(container.clientHeight, 240);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    container.appendChild(renderer.domElement);

    const built = buildProceduralScene(config);
    toggleGroupRef.current = built.toggleGroup;
    if (built.toggleGroup) {
      built.toggleGroup.visible = layerVisible;
    }

    const full = frameHeight(config.camera.full, new THREE.Box3().setFromObject(built.scene).max.y);
    const home = cameraFromOrbit(cameraOrbit, full);
    viewsRef.current = { full, home };

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 70);
    camera.position.set(...home.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...home.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 2.2;
    controls.maxDistance = 18;
    controls.minPolarAngle = 0.22;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 0.75;
    controls.update();
    controlsRef.current = controls;

    const stopTransition = () => {
      transitionRef.current = null;
    };
    renderer.domElement.addEventListener('pointerdown', stopTransition);
    renderer.domElement.addEventListener('wheel', stopTransition, { passive: true });

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const nextW = Math.max(Math.round(entry.contentRect.width), 200);
      const nextH = Math.max(Math.round(entry.contentRect.height), 200);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const goal = transitionRef.current;
      if (goal) {
        camera.position.lerp(goal.position, 0.1);
        controls.target.lerp(goal.target, 0.1);
        if (camera.position.distanceTo(goal.position) < 0.03 && controls.target.distanceTo(goal.target) < 0.03) {
          camera.position.copy(goal.position);
          controls.target.copy(goal.target);
          transitionRef.current = null;
        }
      }
      controls.update();
      renderer.render(built.scene, camera);
    };
    animate();
    callbacks.current.onLoaded?.();

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', stopTransition);
      renderer.domElement.removeEventListener('wheel', stopTransition);
      controls.dispose();
      built.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      controlsRef.current = null;
      toggleGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Dựng lại cảnh khi cấu hình thay đổi.
  }, [configKey, cameraOrbit]);

  if (webglFailed) {
    return <>{fallback}</>;
  }

  return (
    <div className={`flex flex-col gap-3 ${rootClassName}`}>
      <section aria-label={ariaLabel} className={`relative w-full overflow-hidden rounded-md border border-border bg-surface-container-low ${className}`}>
        <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" data-testid="threejs-procedural-viewer" />
      </section>
      {/* Nút điều khiển nằm dưới khung, không đè lên mô hình ở khung nhỏ (học liệu, điện thoại). */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => flyTo(viewsRef.current.full)}>
            Toàn cảnh
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => flyTo(config.camera.detail)}>
            {config.detailLabel}
          </Button>
          {config.toggleLayer && (
            <Button type="button" variant="secondary" size="sm" onClick={() => setLayerVisible((v) => !v)}>
              {layerVisible ? config.toggleLayer.hide : config.toggleLayer.show}
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => setAutoRotate((v) => !v)}>
            {autoRotate ? 'Dừng xoay' : 'Tự xoay'}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setLayerVisible(true);
              flyTo(viewsRef.current.home);
            }}
          >
            <Icon name="refresh" size={14} />
            {resetLabel}
          </Button>
        </div>
      </div>
      <p className="type-body-s text-on-surface-variant">{hint}</p>
    </div>
  );
}
