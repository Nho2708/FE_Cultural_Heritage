import { MAX_RESOURCES, RESOURCE_TYPE_LABEL, cameraOrbitLabel, canAddResource, clipLabel, hasClip, moveResource, toStudentResource } from '@dsvhvn/dung-chung';
import type { LearningResource } from '@dsvhvn/dung-chung/api';
import { ResourceItem } from '@dsvhvn/dung-chung/resource';
import { Badge, Button, Icon } from '@dsvhvn/dung-chung/ui';
import { useId, useState } from 'react';
import { ResourceDialog, type ResourceHeritage } from './ResourceDialog';

// Khối "Học liệu" của trình soạn câu hỏi và của từng phần bài học: tối đa 3 học liệu (ảnh, âm thanh, video, mô hình 3D) theo thứ tự hiển thị cho học sinh.
// Thêm từ thư viện của di sản hoặc tải tệp lên, sửa thông tin (học liệu của mình, chưa nằm trong bài kiểm tra), đổi thứ tự, gỡ khỏi câu. Danh sách chỉ đổi trên
// biểu mẫu; câu hỏi, bài học gắn học liệu khi thầy cô bấm lưu.

export interface ResourcePickerProps {
  /** Tiêu đề khối, ví dụ "Học liệu của câu hỏi". */
  title: string;
  /** Tên nơi gắn cho chữ trong hộp thoại: "câu hỏi", "phần bài học". */
  target: string;
  heritages: ResourceHeritage[];
  value: LearningResource[];
  onChange: (next: LearningResource[]) => void;
  readOnly?: boolean;
  /** Lỗi của máy chủ cho danh sách học liệu (`resourceIds`). */
  error?: string | null;
  /** Câu nhắc thêm dưới tiêu đề. */
  hint?: string;
  /**
   * Nơi dùng có hộp thoại riêng để chọn tư liệu của di sản (câu hỏi): hiện nút "Chọn từ di sản" mở hộp thoại đó, còn hộp thoại của khối chỉ để tải tệp lên.
   * `disabledReason` là lý do chưa chọn được (chưa có di sản).
   */
  heritagePicker?: { disabledReason: string | null; onOpen: () => void };
}

function details(resource: LearningResource): string {
  const parts: string[] = [];
  if (resource.heritageName) parts.push(resource.heritageName);
  else if (resource.source === 'FILE') parts.push('Tệp tải lên');
  if (hasClip(resource.type)) parts.push(clipLabel(resource.startSecond, resource.endSecond) ?? 'Phát cả tệp');
  if (resource.type === 'MODEL_3D') parts.push(`Góc nhìn: ${cameraOrbitLabel(resource.cameraOrbit)}`);
  if (resource.altText) parts.push(`Chữ thay thế: ${resource.altText}`);
  return parts.join(' · ');
}

export function ResourcePicker({ title, target, heritages, value, onChange, readOnly = false, error, hint, heritagePicker }: ResourcePickerProps) {
  const headingId = useId();
  const [dialog, setDialog] = useState<{ editing: LearningResource | null; initialTab?: 'IMAGE' | 'UPLOAD' } | null>(null);
  const full = !canAddResource(value.length);

  const done = (saved: LearningResource) => {
    const index = value.findIndex((r) => r.id === saved.id);
    onChange(index >= 0 ? value.map((r) => (r.id === saved.id ? saved : r)) : [...value, saved]);
    setDialog(null);
  };

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3 rounded-md border border-border p-4" data-testid="khoi-hoc-lieu">
      <div className="flex flex-wrap items-center gap-2">
        <h4 id={headingId} className="type-label text-on-surface">
          {title}
        </h4>
        <span className="type-body-s text-on-surface-variant">
          {value.length}/{MAX_RESOURCES} học liệu
        </span>
        {!readOnly && (
          <div className="ml-auto flex flex-wrap gap-2">
            {heritagePicker ? (
              <>
                <Button variant="secondary" size="sm" disabled={full || heritagePicker.disabledReason !== null} onClick={heritagePicker.onOpen}>
                  <Icon name="box" size={16} />
                  Chọn từ di sản
                </Button>
                <Button variant="secondary" size="sm" disabled={full} onClick={() => setDialog({ editing: null, initialTab: 'UPLOAD' })}>
                  <Icon name="upload" size={16} />
                  Tải tệp lên
                </Button>
              </>
            ) : (
              <>
                <Button variant="secondary" size="sm" disabled={full} onClick={() => setDialog({ editing: null, initialTab: 'IMAGE' })}>
                  <Icon name="box" size={16} />
                  Chọn từ di sản
                </Button>
                <Button variant="secondary" size="sm" disabled={full} onClick={() => setDialog({ editing: null, initialTab: 'UPLOAD' })}>
                  <Icon name="upload" size={16} />
                  Tải ảnh / âm thanh / video
                </Button>
              </>
            )}
          </div>
        )}
      </div>
      {!readOnly && !full && heritagePicker?.disabledReason && <p className="type-body-s text-on-surface-variant">{heritagePicker.disabledReason}</p>}
      {!readOnly && (
        <p className="type-body-s text-on-surface-variant">
          {full ? `Đã đủ ${MAX_RESOURCES} học liệu. Gỡ bớt một học liệu để thêm học liệu khác.` : (hint ?? 'Ảnh, âm thanh, video hoặc mô hình 3D của di sản, hoặc tệp thầy cô tải lên. Học sinh thấy học liệu ngay trong bài.')}
        </p>
      )}
      {error && (
        <p role="alert" className="type-body-s text-danger">
          {error}
        </p>
      )}
      {value.length > 0 && (
        <ol className="flex flex-col gap-3" aria-label={title}>
          {value.map((resource, index) => {
            const preview = toStudentResource(resource);
            const name = `${RESOURCE_TYPE_LABEL[resource.type].toLowerCase()} ${resource.title}`;
            const editable = !readOnly && resource.isMine && resource.canEdit !== false && !resource.isDeleted;
            return (
              <li key={resource.id} className="flex flex-col gap-3 rounded-md bg-surface-container-low p-3 dsvsm:flex-row">
                <div className="dsvsm:w-56 dsvsm:shrink-0">{preview ? <ResourceItem resource={preview} /> : <p className="type-body-s text-on-surface-variant">Không còn tệp để xem.</p>}</div>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="type-mono-label">{index + 1}.</span>
                    <Badge>{RESOURCE_TYPE_LABEL[resource.type]}</Badge>
                    <span className="type-body-m font-medium text-on-surface">{resource.title}</span>
                  </p>
                  <p className="type-body-s text-on-surface-variant">{details(resource)}</p>
                  {resource.isDeleted && <p className="type-body-s text-warning">Học liệu đã bị xóa khỏi thư viện; câu đã gắn vẫn hiện, không gắn thêm được.</p>}
                  {!resource.available && <p className="type-body-s text-warning">Mô hình 3D nguồn đã bị gỡ hoặc ẩn: học sinh không thấy học liệu này.</p>}
                  {resource.inQuiz && !readOnly && <p className="type-body-s text-on-surface-variant">Đang dùng trong bài kiểm tra nên không sửa được thông tin.</p>}
                  {!readOnly && (
                    <div className="flex flex-wrap items-center gap-1">
                      <Button variant="ghost" size="icon" disabled={index === 0} aria-label={`Đưa ${name} lên trên`} onClick={() => onChange(moveResource(value, index, -1))}>
                        <Icon name="arrow-up" size={18} />
                      </Button>
                      <Button variant="ghost" size="icon" disabled={index === value.length - 1} aria-label={`Đưa ${name} xuống dưới`} onClick={() => onChange(moveResource(value, index, 1))}>
                        <Icon name="arrow-down" size={18} />
                      </Button>
                      {editable && (
                        <Button variant="ghost" size="sm" aria-label={`Sửa ${name}`} onClick={() => setDialog({ editing: resource })}>
                          <Icon name="pencil" size={16} />
                          Sửa
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" aria-label={`Gỡ ${name}`} onClick={() => onChange(value.filter((r) => r.id !== resource.id))}>
                        <Icon name="trash" size={16} />
                        Gỡ
                      </Button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {dialog && (
        <ResourceDialog
          heritages={heritages}
          editing={dialog.editing}
          uploadOnly={heritagePicker !== undefined}
          initialTab={dialog.initialTab}
          target={target}
          onDone={done}
          onClose={() => setDialog(null)}
        />
      )}
    </section>
  );
}
