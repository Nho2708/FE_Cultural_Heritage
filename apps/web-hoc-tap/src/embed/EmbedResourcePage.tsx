import { readEmbedResourceParams } from '@dsvhvn/dung-chung/embed';
import { ModelViewer, ThreeJsModelViewer, type ModelViewerFailure } from '@dsvhvn/dung-chung/model3d';
import { ResourceItem } from '@dsvhvn/dung-chung/resource';
import { InlineMessage } from '@dsvhvn/dung-chung/ui';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { postToHost } from './hostMessages';

// Trang học liệu nhúng cho app mobile: một video (tệp phát trực tiếp) hoặc một mô hình 3D của câu hỏi, phần bài học, chiếm cả khung WebView. App không phát video
// và không vẽ 3D trực tiếp nên mở trang này; mọi thông tin nằm trên địa chỉ (tệp, ảnh xem trước, đoạn phát, góc nhìn, tiêu đề; cấu hình của mô hình
// Three.js ở phần sau dấu #), trang không gọi API nào.
// Mô hình 3D báo tiến trình, tải xong và lỗi cho app như trang xem 3D của di sản. Khu học của học sinh chỉ có tiếng Việt.

export function EmbedResourcePage() {
  const [params] = useSearchParams();
  const { hash } = useLocation();
  const resource = useMemo(() => readEmbedResourceParams(params, hash), [params, hash]);
  const lastProgress = useRef(-1);

  useEffect(() => {
    if (!resource) postToHost({ type: 'model-error', version: 1, reason: 'load' });
  }, [resource]);

  const onFailure = useCallback((reason: ModelViewerFailure) => postToHost({ type: 'model-error', version: 1, reason: reason === 'unsupported' ? 'webgl' : 'load' }), []);
  const onLoaded = useCallback(() => postToHost({ type: 'model-loaded', version: 1 }), []);
  const onProgress = useCallback((fraction: number) => {
    if (fraction - lastProgress.current < 0.05 && fraction < 1) return;
    lastProgress.current = fraction;
    postToHost({ type: 'model-progress', version: 1, fraction });
  }, []);

  if (!resource) {
    return (
      <div className="p-4">
        <InlineMessage tone="warning">Không mở được học liệu này.</InlineMessage>
      </div>
    );
  }

  if (resource.type === 'VIDEO') {
    return (
      <div className="flex size-full flex-col justify-center gap-2 overflow-auto p-2">
        <title>{`${resource.title} · DiViet`}</title>
        <ResourceItem resource={resource} />
      </div>
    );
  }

  const shared = {
    cameraOrbit: resource.cameraOrbit,
    autoRotate: false,
    labels: {
      viewerAria: `Mô hình 3D: ${resource.altText ?? resource.title}`,
      loading: 'Đang tải mô hình 3D…',
      progress: (percent: number) => `Đang tải mô hình 3D: ${percent}%`,
      resetView: 'Về góc nhìn ban đầu',
      hint: 'Kéo để xoay, chụm hai ngón để phóng to, thu nhỏ.',
    },
    rootClassName: 'h-full min-h-0',
    className: 'min-h-0 flex-1',
    fallback: <InlineMessage tone="warning">Máy này chưa hiện được mô hình 3D. {resource.altText}</InlineMessage>,
    onFailure,
    onLoaded,
  };
  return (
    <div className="flex size-full flex-col gap-2 p-2">
      <title>{`${resource.title} · DiViet`}</title>
      {resource.fileFormat === 'THREEJS' ? (
        <ThreeJsModelViewer {...shared} sceneConfigJson={resource.sceneConfigJson} title={resource.title} />
      ) : (
        <ModelViewer {...shared} src={resource.url} poster={resource.posterUrl} onProgress={onProgress} />
      )}
    </div>
  );
}
