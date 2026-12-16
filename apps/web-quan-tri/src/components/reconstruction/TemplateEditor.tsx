import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { templateParamRows, templateParamsJson, type TemplateParamRow } from '@dsvhvn/dung-chung';
import { ApiError, errorMessage, type ApiResult, type ReconstructionDetail } from '@dsvhvn/dung-chung/api';
import { Button, Icon, InlineMessage, SelectField, TextField } from '@dsvhvn/dung-chung/ui';
import { queryKeys } from '../../lib/api/queryKeys';
import { adminReconstructionsApi } from '../../lib/api/reconstructionEndpoints';

// Kết quả của hồ sơ dựng từ khuôn mẫu: chọn khuôn mẫu kiến trúc (lấy từ máy chủ) và sửa tham số dạng cặp tên - giá trị (ví dụ roofColor = #9e3b24, floors = 3).
// Giá trị viết như JSON (số, true/false, mảng) giữ đúng kiểu; còn lại là chữ. Gửi lên một đối tượng JSON.

interface TemplateEditorProps {
  detail: ReconstructionDetail;
  disabled: boolean;
  onSave: (action: () => Promise<ApiResult<ReconstructionDetail>>) => Promise<boolean>;
}

export function TemplateEditor({ detail, disabled, onSave }: TemplateEditorProps) {
  const [templateKey, setTemplateKey] = useState(detail.templateKey ?? '');
  const [rows, setRows] = useState<TemplateParamRow[]>(() => templateParamRows(detail.templateParams));
  const [error, setError] = useState<string | null>(null);
  const templates = useQuery({
    queryKey: queryKeys.reconstructionTemplates,
    queryFn: () => adminReconstructionsApi.templates().then((r) => r.data),
    staleTime: Infinity,
  });

  const setRow = (index: number, patch: Partial<TemplateParamRow>) => {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
    setError(null);
  };

  const save = async () => {
    setError(null);
    if (!templateKey) {
      setError('Vui lòng chọn khuôn mẫu kiến trúc.');
      return;
    }
    const { json, error: paramsError } = templateParamsJson(rows);
    if (paramsError) {
      setError(paramsError);
      return;
    }
    await onSave(async () => {
      try {
        return await adminReconstructionsApi.setTemplate(detail.id, templateKey, json);
      } catch (err) {
        if (err instanceof ApiError) setError(err.fieldErrors.templateKey ?? err.fieldErrors.templateParams ?? err.message);
        else setError(errorMessage(err));
        throw err;
      }
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <SelectField
        label="Khuôn mẫu kiến trúc"
        name="templateKey"
        value={templateKey}
        disabled={disabled}
        options={[
          { value: '', label: templates.isPending ? 'Đang tải khuôn mẫu…' : 'Chọn khuôn mẫu' },
          ...(templates.data ?? []).map((t) => ({ value: t.key, label: t.name })),
        ]}
        onChange={(e) => {
          setTemplateKey(e.target.value);
          setError(null);
        }}
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="type-label text-on-surface-variant">Tham số khuôn mẫu</legend>
        {rows.length === 0 && <p className="type-body-s text-on-surface-variant">Chưa có tham số. Khuôn mẫu dùng giá trị mặc định.</p>}
        {rows.map((row, index) => (
          <div key={index} className="flex flex-wrap items-end gap-2">
            <TextField
              label={`Tên tham số ${index + 1}`}
              value={row.key}
              disabled={disabled}
              containerClassName="min-w-40 flex-1"
              onChange={(e) => setRow(index, { key: e.target.value })}
            />
            <TextField
              label={`Giá trị ${index + 1}`}
              value={row.value}
              disabled={disabled}
              containerClassName="min-w-40 flex-[2]"
              onChange={(e) => setRow(index, { value: e.target.value })}
            />
            <Button
              size="icon"
              variant="ghost"
              aria-label={`Bỏ tham số ${row.key || index + 1}`}
              disabled={disabled}
              onClick={() => setRows((current) => current.filter((_, i) => i !== index))}
            >
              <Icon name="trash" size={20} />
            </Button>
          </div>
        ))}
        <div>
          <Button variant="link" disabled={disabled} onClick={() => setRows((current) => [...current, { key: '', value: '' }])}>
            <Icon name="plus" size={16} />
            Thêm tham số
          </Button>
        </div>
      </fieldset>
      {error && <InlineMessage tone="danger">{error}</InlineMessage>}
      <div>
        <Button variant="secondary" disabled={disabled} onClick={() => void save()}>
          Lưu khuôn mẫu
        </Button>
      </div>
    </div>
  );
}
