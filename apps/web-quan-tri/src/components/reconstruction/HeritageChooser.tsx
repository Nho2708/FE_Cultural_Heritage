import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { SelectField, TextField } from '@dsvhvn/dung-chung/ui';
import { adminHeritagesApi } from '../../lib/api/endpoints';
import { queryKeys } from '../../lib/api/queryKeys';

// Chọn một di sản (mọi trạng thái) cho hồ sơ dựng 3D: ô tìm theo tên lọc danh sách, ô chọn liệt kê tối đa 50 di sản khớp. Di sản đang chọn
// mà không nằm trong kết quả tìm vẫn được giữ trong ô chọn.

interface HeritageChooserProps {
  value: number | null;
  /** Tên di sản đang chọn (khi đọc từ URL hoặc từ hồ sơ). */
  selectedName?: string | null;
  label: string;
  placeholder: string;
  error?: string | null;
  disabled?: boolean;
  onChange: (id: number | null, name: string | null) => void;
}

export function HeritageChooser({ value, selectedName, label, placeholder, error, disabled, onChange }: HeritageChooserProps) {
  const [keyword, setKeyword] = useState('');
  const trimmed = keyword.trim();
  const query = { keyword: trimmed.length >= 2 ? trimmed : undefined, page: 1, pageSize: 50 };
  const list = useQuery({
    queryKey: queryKeys.heritageList(query),
    queryFn: () => adminHeritagesApi.list(query).then((r) => r.data.items),
    placeholderData: keepPreviousData,
  });
  const items = list.data ?? [];
  const options = [
    { value: '', label: list.isPending ? 'Đang tải di sản…' : placeholder },
    ...(value !== null && !items.some((h) => h.id === value) ? [{ value: String(value), label: selectedName || `Di sản #${value}` }] : []),
    ...items.map((h) => ({ value: String(h.id), label: h.name ?? `Di sản #${h.id}` })),
  ];

  return (
    <div className="grid gap-3 dsvsm:grid-cols-2">
      <TextField
        label={`Tìm ${label.toLowerCase()}`}
        type="search"
        value={keyword}
        placeholder="Nhập ít nhất 2 ký tự"
        disabled={disabled}
        onChange={(e) => setKeyword(e.target.value)}
      />
      <SelectField
        label={label}
        value={value === null ? '' : String(value)}
        options={options}
        error={error}
        disabled={disabled}
        onChange={(e) => {
          const id = e.target.value ? Number(e.target.value) : null;
          const name = id === null ? null : (items.find((h) => h.id === id)?.name ?? selectedName ?? null);
          onChange(id, name);
        }}
      />
    </div>
  );
}
