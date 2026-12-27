import { HERITAGE_TYPE_LABEL } from '@dsvhvn/dung-chung';
import { Button, EmptyState, ErrorState, Field, Icon, LoadingState, Modal, TextField } from '@dsvhvn/dung-chung/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { publishedHeritagesApi } from '../../lib/api/lessonEndpoints';
import { queryKeys } from '../../lib/api/queryKeys';

// Bộ chọn nhiều di sản đã xuất bản (dùng chung cho Sinh câu hỏi AI và Hộp chọn câu của Bài kiểm tra tổng hợp).
// Cho phép tìm kiếm và đánh dấu chọn nhiều di sản cùng lúc, hiện các nhãn di sản đã chọn kèm nút gỡ nhanh.

export interface HeritageChoice {
  id: number;
  name: string;
}

interface MultiHeritagePickerProps {
  label?: string;
  title?: string;
  buttonLabel?: string;
  hint?: string;
  emptyLabel?: string;
  /** Chỉ hiện di sản được cấp phép giảng dạy cho cấp học này. */
  level?: number;
  selected: HeritageChoice[];
  max?: number;
  disabled?: boolean;
  onChange: (next: HeritageChoice[]) => void;
}

export function MultiHeritagePicker({
  label = 'Chọn nhiều di sản',
  title = 'Chọn nhiều di sản',
  buttonLabel = 'Chọn nhiều di sản',
  hint,
  emptyLabel = 'Chưa chọn di sản nào.',
  level,
  selected,
  max,
  disabled = false,
  onChange,
}: MultiHeritagePickerProps) {
  const [open, setOpen] = useState(false);
  const [keyword, setKeyword] = useState('');
  const trimmed = keyword.trim();

  const list = useQuery({
    queryKey: queryKeys.publishedHeritages({ keyword: trimmed, multiPicker: true, teachingLevel: level }),
    queryFn: ({ signal }) =>
      publishedHeritagesApi.search({ keyword: trimmed.length >= 2 ? trimmed : undefined, teachingLevel: level }, { page: 1, pageSize: 30 }, { signal }),
    enabled: open,
  });

  const selectedIds = new Set(selected.map((item) => item.id));
  const atLimit = max !== undefined && selected.length >= max;

  const toggle = (item: HeritageChoice) => {
    if (selectedIds.has(item.id)) {
      onChange(selected.filter((current) => current.id !== item.id));
    } else if (!atLimit) {
      onChange([...selected, item]);
    }
  };

  return (
    <Field label={label} hint={hint}>
      {({ describedBy }) => (
        <div className="flex flex-col gap-2" aria-describedby={describedBy}>
          <div className="flex flex-wrap items-center gap-2">
            {!disabled && (
              <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
                <Icon name="map-pin" size={16} />
                {selected.length > 0 ? `${buttonLabel} (${selected.length})` : buttonLabel}
              </Button>
            )}
            {selected.length > 0 && !disabled && (
              <Button variant="ghost" size="sm" onClick={() => onChange([])}>
                Bỏ chọn tất cả
              </Button>
            )}
            {selected.length === 0 && <span className="type-body-s text-on-surface-variant">{emptyLabel}</span>}
          </div>

          {selected.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="Danh sách di sản đã chọn">
              {selected.map((item) => (
                <li key={item.id} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-container-low px-3 py-1 type-body-s text-on-surface">
                  <span>{item.name}</span>
                  {!disabled && (
                    <button
                      type="button"
                      className="rounded-full p-0.5 text-on-surface-variant hover:text-on-surface"
                      aria-label={`Bỏ di sản ${item.name}`}
                      onClick={() => onChange(selected.filter((current) => current.id !== item.id))}
                    >
                      <Icon name="x" size={14} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {open && (
            <Modal
              open
              title={title}
              description={max ? `Chọn tối đa ${max} di sản đã xuất bản.` : 'Chọn các di sản đã xuất bản muốn dùng.'}
              size="panel"
              onClose={() => setOpen(false)}
              footer={
                <Button onClick={() => setOpen(false)}>Xong ({selected.length} di sản)</Button>
              }
            >
              <TextField
                label="Tìm di sản theo tên"
                // Danh sách tự lọc khi gõ: Enter ở ô tìm không được gửi biểu mẫu đang chứa nó.
                onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                type="search"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Nhập ít nhất 2 ký tự"
              />
              <div className="mt-4 max-h-80 overflow-y-auto">
                {list.isPending ? (
                  <LoadingState rows={3} />
                ) : list.isError ? (
                  <ErrorState error={list.error} onRetry={() => void list.refetch()} />
                ) : list.data.items.length === 0 ? (
                  <EmptyState icon="search" title="Không tìm thấy di sản đã xuất bản phù hợp." />
                ) : (
                  <ul className="flex flex-col gap-2">
                    {list.data.items.map((card) => {
                      const checked = selectedIds.has(card.id);
                      const rowDisabled = !checked && atLimit;
                      return (
                        <li key={card.id}>
                          <label className="flex cursor-pointer items-center gap-3 rounded-md border border-border p-3 hover:bg-surface-container-low">
                            <input
                              type="checkbox"
                              className="size-4 accent-primary"
                              checked={checked}
                              disabled={rowDisabled}
                              onChange={() => toggle({ id: card.id, name: card.name })}
                              aria-label={`Chọn di sản ${card.name}`}
                            />
                            <span className="min-w-0 flex-1 type-label text-on-surface">{card.name}</span>
                            <span className="type-body-s text-on-surface-variant">
                              {[card.provinceName, card.heritageType ? HERITAGE_TYPE_LABEL[card.heritageType] : null].filter(Boolean).join(' · ')}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </Modal>
          )}
        </div>
      )}
    </Field>
  );
}
