import { useState } from 'react';
import type { HeritageModel, ReconstructionDetail } from '@dsvhvn/dung-chung/api';
import { MESSAGES } from '@dsvhvn/dung-chung';
import { ModelCover, ThreeJsModelViewer } from '@dsvhvn/dung-chung/model3d';
import { Button, Icon, InlineMessage } from '@dsvhvn/dung-chung/ui';
import { adminReconstructionsApi } from '../../lib/api/reconstructionEndpoints';
import { fileUrl } from '../../lib/fileUrl';
import { ThreeJsModelDialog } from '../model/ThreeJsModelDialog';

// Kết quả của hồ sơ dựng từ khuôn mẫu: một mô hình Three.js bản nháp của di sản, dựng và sửa bằng đúng trình soạn khuôn mẫu của tab Mô hình 3D (chọn khuôn mẫu,
// màu, tham số, ghi công, xem trước ngay). Lưu thì máy chủ tạo hoặc sửa mô hình rồi gắn vào hồ sơ; mô hình chỉ hiện với khách khi hồ sơ được xuất bản.

/** Xem thử mô hình Three.js; chỉ nạp trình xem khi bấm mở. */
export function SceneResultPreview({ model }: { model: HeritageModel }) {
  const [open, setOpen] = useState(false);
  const name = model.title?.trim() || 'Mô hình chưa đặt tên';
  if (!open) return <ModelCover poster={fileUrl(model.posterUrl)} alt={`Mô hình 3D ${name}`} openLabel="Xem thử mô hình" onOpen={() => setOpen(true)} className="h-56 w-full" />;
  return (
    <ThreeJsModelViewer
      sceneConfigJson={model.sceneConfigJson}
      title={name}
      labels={{
        viewerAria: `Mô hình 3D ${name}`,
        loading: 'Đang tải mô hình 3D…',
        resetView: 'Đặt lại góc nhìn',
        hint: 'Kéo để xoay, cuộn hoặc chụm hai ngón để phóng to, thu nhỏ.',
      }}
      className="h-[min(60dvh,440px)]"
      fallback={<InlineMessage tone="warning">Không hiện được mô hình 3D: cấu hình khuôn mẫu hỏng hoặc trình duyệt không hỗ trợ WebGL.</InlineMessage>}
    />
  );
}

interface TemplateEditorProps {
  detail: ReconstructionDetail;
  disabled: boolean;
  onSaved: (detail: ReconstructionDetail, message: string | null, fallback: string) => void;
}

export function TemplateEditor({ detail, disabled, onSaved }: TemplateEditorProps) {
  const [open, setOpen] = useState(false);
  const model = detail.model?.fileFormat === 'THREEJS' ? detail.model : null;
  return (
    <div>
      <Button variant="secondary" disabled={disabled} onClick={() => setOpen(true)}>
        <Icon name={model ? 'pencil' : 'box'} size={16} />
        {model ? 'Sửa mô hình khuôn mẫu' : 'Dựng từ khuôn mẫu'}
      </Button>
      {open && (
        <ThreeJsModelDialog
          heritageId={detail.heritageId}
          heritageName={detail.heritageName ?? ''}
          heritageSlug={detail.heritageSlug}
          model={model}
          hasVisible={false}
          heritagePublished={false}
          saveToDossier={async (input) => {
            const result = await adminReconstructionsApi.setTemplate(detail.id, input);
            onSaved(result.data, result.message, MESSAGES.success('Lưu mô hình khuôn mẫu'));
            return result;
          }}
          onSaved={() => setOpen(false)}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
