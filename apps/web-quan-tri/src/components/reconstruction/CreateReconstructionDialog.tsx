import { useQuery } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import { focusFirstInvalid, MESSAGES, RECONSTRUCTION_METHOD_LABEL, splitApiError } from '@dsvhvn/dung-chung';
import type { ReconstructionDetail, ReconstructionMethod } from '@dsvhvn/dung-chung/api';
import { Button, InlineMessage, Modal, SelectField, TextAreaField, TextField } from '@dsvhvn/dung-chung/ui';
import { queryKeys } from '../../lib/api/queryKeys';
import { adminReconstructionsApi } from '../../lib/api/reconstructionEndpoints';
import { HeritageChooser } from './HeritageChooser';

// Lập hồ sơ dựng 3D (hộp thoại): di sản, tên hồ sơ, thời điểm dựng (vd "Thời Lý, thế kỷ XI"), cách dựng, khuôn mẫu (chỉ cách dựng từ khuôn mẫu), ghi chú.
// Hồ sơ mới ở giai đoạn thu thập, có sẵn các bước theo cách dựng; cách dựng không đổi được sau khi lập.

type Field = 'heritageId' | 'title' | 'targetPeriod' | 'method' | 'templateKey' | 'note';
const FIELDS: readonly Field[] = ['heritageId', 'title', 'targetPeriod', 'method', 'templateKey', 'note'];

const METHOD_HINT: Record<ReconstructionMethod, string> = {
  FROM_PHOTOS: 'Công trình còn tồn tại: chụp quanh công trình rồi ghép ảnh thành mô hình (5 bước sẵn).',
  FROM_DRAWINGS: 'Công trình không còn: dựng tay từ bản đồ, bản vẽ, mô tả; phần không có tư liệu ghi là phỏng dựng (6 bước sẵn).',
  FROM_TEMPLATE: 'Dựng bằng khuôn mẫu kiến trúc Three.js của web học tập và tham số theo tư liệu (3 bước sẵn).',
};

interface CreateReconstructionDialogProps {
  initialHeritage?: { id: number; name: string | null } | null;
  onCreated: (detail: ReconstructionDetail, message: string | null) => void;
  onClose: () => void;
}

export function CreateReconstructionDialog({ initialHeritage, onCreated, onClose }: CreateReconstructionDialogProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [heritage, setHeritage] = useState<{ id: number | null; name: string | null }>({
    id: initialHeritage?.id ?? null,
    name: initialHeritage?.name ?? null,
  });
  const [title, setTitle] = useState('');
  const [targetPeriod, setTargetPeriod] = useState('');
  const [method, setMethod] = useState<ReconstructionMethod | ''>('');
  const [templateKey, setTemplateKey] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const templates = useQuery({
    queryKey: queryKeys.reconstructionTemplates,
    queryFn: () => adminReconstructionsApi.templates().then((r) => r.data),
    staleTime: Infinity,
    enabled: method === 'FROM_TEMPLATE',
  });

  const clear = (field: Field) => setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFailure(null);
    const found: Partial<Record<Field, string>> = {};
    if (heritage.id === null) found.heritageId = MESSAGES.required('di sản');
    if (!title.trim()) found.title = MESSAGES.required('tên hồ sơ');
    if (!targetPeriod.trim()) found.targetPeriod = MESSAGES.required('thời điểm dựng');
    if (!method) found.method = MESSAGES.required('cách dựng');
    setErrors(found);
    if (Object.keys(found).length > 0) return focusFirstInvalid(formRef.current);
    setSaving(true);
    try {
      const { data, message } = await adminReconstructionsApi.create({
        heritageId: heritage.id!,
        title: title.trim(),
        targetPeriod: targetPeriod.trim(),
        method: method as ReconstructionMethod,
        note: note.trim() || null,
        templateKey: method === 'FROM_TEMPLATE' && templateKey ? templateKey : null,
      });
      onCreated(data, message);
    } catch (error) {
      const split = splitApiError(error, FIELDS);
      setErrors(split.fields);
      setFailure(split.form);
      focusFirstInvalid(formRef.current);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open title="Lập hồ sơ dựng mô hình 3D" size="panel" busy={saving} onClose={onClose}>
      <form ref={formRef} noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
        <HeritageChooser
          label="Di sản *"
          placeholder="Chọn di sản"
          value={heritage.id}
          selectedName={heritage.name}
          error={errors.heritageId}
          onChange={(id, name) => {
            setHeritage({ id, name });
            clear('heritageId');
          }}
        />
        <TextField
          label="Tên hồ sơ *"
          name="title"
          maxLength={255}
          value={title}
          error={errors.title}
          onChange={(e) => {
            setTitle(e.target.value);
            clear('title');
          }}
        />
        <TextField
          label="Thời điểm dựng *"
          name="targetPeriod"
          maxLength={255}
          placeholder="Ví dụ: Thời Lý, thế kỷ XI"
          value={targetPeriod}
          error={errors.targetPeriod}
          onChange={(e) => {
            setTargetPeriod(e.target.value);
            clear('targetPeriod');
          }}
        />
        <SelectField
          label="Cách dựng *"
          name="method"
          value={method}
          hint={method ? METHOD_HINT[method] : 'Không đổi được sau khi lập hồ sơ.'}
          error={errors.method}
          options={[
            { value: '', label: 'Chọn cách dựng' },
            ...(Object.keys(RECONSTRUCTION_METHOD_LABEL) as ReconstructionMethod[]).map((m) => ({ value: m, label: RECONSTRUCTION_METHOD_LABEL[m] })),
          ]}
          onChange={(e) => {
            setMethod(e.target.value as ReconstructionMethod | '');
            clear('method');
          }}
        />
        {method === 'FROM_TEMPLATE' && (
          <SelectField
            label="Khuôn mẫu kiến trúc"
            name="templateKey"
            value={templateKey}
            hint="Có thể chọn sau ở giai đoạn dựng."
            error={errors.templateKey}
            options={[
              { value: '', label: templates.isPending ? 'Đang tải khuôn mẫu…' : 'Chọn sau' },
              ...(templates.data ?? []).map((t) => ({ value: t.key, label: t.name })),
            ]}
            onChange={(e) => {
              setTemplateKey(e.target.value);
              clear('templateKey');
            }}
          />
        )}
        <TextAreaField label="Ghi chú" name="note" rows={3} maxLength={2000} value={note} error={errors.note} onChange={(e) => setNote(e.target.value)} />
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Đang lập…' : 'Lập hồ sơ'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
