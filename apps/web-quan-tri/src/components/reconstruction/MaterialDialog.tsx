import { useRef, useState, type FormEvent } from 'react';
import {
  focusFirstInvalid,
  formatFileSize,
  MATERIAL_TYPE_LABEL,
  MATERIAL_UPLOAD,
  splitApiError,
  validateMaterial,
  validateMaterialFile,
  type MaterialField,
  type MaterialValues,
} from '@dsvhvn/dung-chung';
import type { MaterialType, ReconstructionDetail } from '@dsvhvn/dung-chung/api';
import { Button, Field, InlineMessage, Modal, SelectField, TabPanel, Tabs, TextAreaField, TextField } from '@dsvhvn/dung-chung/ui';
import { adminReconstructionsApi } from '../../lib/api/reconstructionEndpoints';

// Thêm tư liệu cho hồ sơ dựng 3D (hộp thoại): bản đồ, bản vẽ, ảnh hoặc văn bản; bằng đường dẫn nguồn (bắt buộc) hoặc tải tệp lên (ảnh JPG/PNG/WEBP tối đa 5 MB,
// PDF tối đa 10 MB; kiểm trước khi gửi). Ghi nguồn và giấy phép để ghi công; phần không có tư liệu phải ghi là phỏng dựng ở ghi chú bước.

type Source = 'duong-dan' | 'tai-len';
const FIELDS: readonly MaterialField[] = ['materialType', 'title', 'sourceUrl', 'sourceName', 'licenseName', 'note', 'file'];

const TYPE_OPTIONS = [
  { value: '', label: 'Chọn loại tư liệu' },
  ...(Object.keys(MATERIAL_TYPE_LABEL) as MaterialType[]).map((t) => ({ value: t, label: MATERIAL_TYPE_LABEL[t] })),
];

interface MaterialDialogProps {
  reconstructionId: number;
  onSaved: (detail: ReconstructionDetail, message: string | null) => void;
  onClose: () => void;
}

export function MaterialDialog({ reconstructionId, onSaved, onClose }: MaterialDialogProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [source, setSource] = useState<Source>('duong-dan');
  const [values, setValues] = useState<MaterialValues>({ materialType: '', title: '', sourceUrl: '', sourceName: '', licenseName: '', note: '' });
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Partial<Record<MaterialField, string>>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const uploading = source === 'tai-len';

  const set = (field: keyof MaterialValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFailure(null);
    const found = validateMaterial(values, uploading);
    if (uploading) {
      const fileError = validateMaterialFile(file);
      if (fileError) found.file = fileError;
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return focusFirstInvalid(formRef.current);
    setSaving(true);
    try {
      const optional = {
        sourceName: values.sourceName.trim() || null,
        licenseName: values.licenseName.trim() || null,
        note: values.note.trim() || null,
      };
      if (uploading) {
        const form = new FormData();
        form.append('file', file!);
        form.append('materialType', values.materialType);
        form.append('title', values.title.trim());
        if (values.sourceUrl.trim()) form.append('sourceUrl', values.sourceUrl.trim());
        for (const [key, value] of Object.entries(optional)) if (value) form.append(key, value);
        const { data, message } = await adminReconstructionsApi.uploadMaterial(reconstructionId, form, { onProgress: setProgress });
        onSaved(data, message);
      } else {
        const { data, message } = await adminReconstructionsApi.addMaterial(reconstructionId, {
          materialType: values.materialType as MaterialType,
          title: values.title.trim(),
          sourceUrl: values.sourceUrl.trim(),
          ...optional,
        });
        onSaved(data, message);
      }
    } catch (error) {
      const split = splitApiError(error, FIELDS);
      setErrors(split.fields);
      setFailure(split.form);
      focusFirstInvalid(formRef.current);
    } finally {
      setSaving(false);
      setProgress(null);
    }
  };

  return (
    <Modal open title="Thêm tư liệu" size="panel" busy={saving} onClose={onClose}>
      <Tabs
        idPrefix="nguon-tu-lieu"
        label="Cách thêm tư liệu"
        items={[
          { id: 'duong-dan', label: 'Đường dẫn nguồn' },
          { id: 'tai-len', label: 'Tải tệp lên' },
        ]}
        value={source}
        onChange={(next) => {
          setSource(next);
          setErrors({});
        }}
      />
      <TabPanel idPrefix="nguon-tu-lieu" id={source}>
      <form ref={formRef} noValidate onSubmit={(e) => void submit(e)} className="mt-4 flex flex-col gap-4">
        {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
        {uploading && (
          <Field label="Tệp tư liệu *" hint="Ảnh JPG, PNG, WEBP tối đa 5 MB hoặc PDF tối đa 10 MB." error={errors.file}>
            {({ inputId, describedBy, invalid }) => (
              <div className="flex flex-col gap-1">
                <input
                  id={inputId}
                  type="file"
                  accept={MATERIAL_UPLOAD.accept}
                  aria-invalid={invalid || undefined}
                  aria-describedby={describedBy}
                  className="type-body-m text-on-surface"
                  onChange={(e) => {
                    const picked = e.target.files?.[0] ?? null;
                    setFile(picked);
                    setErrors((current) => ({ ...current, file: picked ? (validateMaterialFile(picked) ?? undefined) : undefined }));
                  }}
                />
                {file && <span className="type-mono-label text-on-surface-variant">{`${file.name} · ${formatFileSize(file.size)}`}</span>}
              </div>
            )}
          </Field>
        )}
        <div className="grid gap-4 dsvsm:grid-cols-2">
          <SelectField
            label="Loại tư liệu *"
            name="materialType"
            value={values.materialType}
            options={TYPE_OPTIONS}
            error={errors.materialType}
            onChange={(e) => set('materialType', e.target.value)}
          />
          <TextField label="Tên tư liệu *" name="title" maxLength={255} value={values.title} error={errors.title} onChange={(e) => set('title', e.target.value)} />
        </div>
        <TextField
          label={uploading ? 'Đường dẫn nguồn' : 'Đường dẫn nguồn *'}
          name="sourceUrl"
          type="url"
          maxLength={500}
          placeholder="https://"
          value={values.sourceUrl}
          error={errors.sourceUrl}
          onChange={(e) => set('sourceUrl', e.target.value)}
        />
        <div className="grid gap-4 dsvsm:grid-cols-2">
          <TextField
            label="Nguồn (nơi lưu, tác giả)"
            name="sourceName"
            maxLength={255}
            value={values.sourceName}
            error={errors.sourceName}
            onChange={(e) => set('sourceName', e.target.value)}
          />
          <TextField
            label="Giấy phép"
            name="licenseName"
            maxLength={100}
            placeholder="Ví dụ: CC BY 4.0, Phạm vi công cộng"
            value={values.licenseName}
            error={errors.licenseName}
            onChange={(e) => set('licenseName', e.target.value)}
          />
        </div>
        <TextAreaField label="Ghi chú" name="note" rows={2} maxLength={2000} value={values.note} error={errors.note} onChange={(e) => set('note', e.target.value)} />
        {progress !== null && <p className="type-body-s text-on-surface-variant" aria-live="polite">{`Đang tải lên: ${Math.round(progress * 100)}%`}</p>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Đang lưu…' : 'Thêm tư liệu'}
          </Button>
        </div>
      </form>
      </TabPanel>
    </Modal>
  );
}
