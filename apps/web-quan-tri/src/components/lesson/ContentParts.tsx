import { LESSON_LENGTHS, LESSON_LENGTH_LABEL, LESSON_LIMITS, cn } from '@dsvhvn/dung-chung';
import type { AiQuota, LessonFrame, LessonLength } from '@dsvhvn/dung-chung/api';
import { Button, Icon, TextAreaField, TextField } from '@dsvhvn/dung-chung/ui';
import { AiQuotaMeter } from './LessonBits';
import { moveItem } from './lessonForm';

// Hai khối của phần "Nội dung bài theo cấp": bảng điều khiển AI (độ dài Ngắn / Vừa / Chi tiết theo khoảng của cấp, nút soạn, lượt
// AI của trường) và danh sách Ý chính (1-10 ý, mỗi ý tối đa 300 ký tự, đóng khung ở cuối bài).

const TARGET_WORDS: Record<LessonLength, keyof Pick<LessonFrame, 'shortWords' | 'mediumWords' | 'detailedWords'>> = {
  SHORT: 'shortWords',
  MEDIUM: 'mediumWords',
  DETAILED: 'detailedWords',
};

interface AiPanelProps {
  frame: LessonFrame;
  quota: AiQuota;
  length: LessonLength;
  onLength: (length: LessonLength) => void;
  hasContent: boolean;
  composing: boolean;
  disabled: boolean;
  onCompose: () => void;
  /** Yêu cầu thêm cho AI (không bắt buộc, tối đa 500 ký tự). */
  instructions: string;
  onInstructions: (value: string) => void;
}

/** Gợi ý mẫu cho ô yêu cầu thêm. */
export const INSTRUCTIONS_EXAMPLE = 'Nhấn mạnh kiến trúc; liên hệ với địa phương; dùng ví dụ gần gũi';

export function AiPanel({ frame, quota, length, onLength, hasContent, composing, disabled, onCompose, instructions, onInstructions }: AiPanelProps) {
  const noPlan = !quota.hasEffectivePlan;
  const exhausted = quota.hasEffectivePlan && (quota.remaining ?? 0) <= 0;
  const blocked = disabled || noPlan || exhausted;
  const reason = noPlan
    ? 'Trường chưa có gói còn hiệu lực nên chưa dùng được AI.'
    : exhausted
      ? 'Trường đã dùng hết lượt AI trong kỳ của gói. Thầy cô vẫn nhập nội dung bằng tay được.'
      : null;

  return (
    <div className="grid gap-4 dsvmd:grid-cols-[1fr_260px]">
      <div className="flex flex-col gap-3">
        <fieldset className="flex flex-wrap items-center gap-3">
          <legend className="sr-only">Độ dài</legend>
          <span className="type-label text-on-surface" aria-hidden="true">
            Độ dài
          </span>
          <div className="inline-flex rounded-full border border-border-strong bg-surface p-0.5">
            {LESSON_LENGTHS.map((value) => (
              <label key={value} className="relative cursor-pointer">
                <input
                  type="radio"
                  name="do-dai"
                  value={value}
                  checked={length === value}
                  disabled={disabled || composing}
                  onChange={() => onLength(value)}
                  className="peer sr-only"
                />
                <span
                  className={cn(
                    'block rounded-full px-4 py-1.5 type-label peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2',
                    length === value ? 'bg-primary text-on-primary' : 'text-on-surface hover:bg-surface-container',
                  )}
                >
                  {LESSON_LENGTH_LABEL[value]}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="type-body-s text-on-surface-variant">
          {LESSON_LENGTHS.map((value) => `${LESSON_LENGTH_LABEL[value]} khoảng ${frame[TARGET_WORDS[value]]}`).join(' · ')} từ
        </p>
        <div>
          <TextAreaField
            label="Yêu cầu thêm cho AI (không bắt buộc)"
            name="instructions"
            rows={2}
            maxLength={LESSON_LIMITS.aiInstructionsMaxLength}
            value={instructions}
            readOnly={disabled || composing}
            placeholder={`Ví dụ: ${INSTRUCTIONS_EXAMPLE}`}
            hint="AI làm theo về trọng tâm, cách kể và ví dụ, miễn không trái khung của cấp và không thêm dữ kiện ngoài tư liệu của di sản."
            onChange={(e) => onInstructions(e.target.value)}
          />
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            {instructions.trim() === '' && !disabled && !composing ? (
              <Button variant="ghost" size="sm" className="text-link" onClick={() => onInstructions(INSTRUCTIONS_EXAMPLE)}>
                Dùng gợi ý mẫu
              </Button>
            ) : (
              <span />
            )}
            <span className="type-body-s text-on-surface-variant" aria-live="polite">
              {instructions.length}/{LESSON_LIMITS.aiInstructionsMaxLength}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant={hasContent ? 'secondary' : 'primary'} loading={composing} disabled={blocked} onClick={onCompose}>
            <Icon name="sparkles" size={16} />
            {hasContent ? 'Tạo lại' : 'Soạn nội dung bằng AI'}
          </Button>
          <p className="min-w-0 flex-1 type-body-s text-on-surface-variant">
            {reason ?? 'Mỗi lần soạn hoặc tạo lại tính một lượt AI của trường.'}
          </p>
        </div>
        {composing && (
          <output className="block type-body-s text-(--dsv-ai-panel-fg)">
            AI đang xử lý, vui lòng đợi trong giây lát. Nội dung tạm khóa đến khi có kết quả.
          </output>
        )}
        {!hasContent && !composing && <p className="type-body-s text-on-surface-variant">Bài chưa có nội dung thì nút là "Soạn nội dung bằng AI".</p>}
      </div>
      <AiQuotaMeter quota={quota} />
    </div>
  );
}

interface ManualGuideProps {
  frame: LessonFrame;
  disabled: boolean;
  onApplyTemplate: () => void;
}

/** Hướng dẫn nhanh cấu trúc chuẩn theo cấp và nút điền khung mẫu soạn tay (không tốn lượt AI). */
export function ManualGuide({ frame, disabled, onApplyTemplate }: ManualGuideProps) {
  const levelGuide =
    frame.level === 1
      ? 'Tiêu đề · Tóm tắt · Kể chuyện (1-3 bước, mỗi bước cần chọn hình ảnh) · 1-10 Ý chính.'
      : frame.level === 2
        ? 'Tiêu đề · Tóm tắt · Nội dung đọc (2-4 phần) · ít nhất 1 Mốc thời gian · 1-10 Ý chính.'
        : 'Tiêu đề · Tóm tắt · Nội dung đọc (3-6 phần) · ít nhất 1 Mốc thời gian · ít nhất 1 Đoạn trích tư liệu (có Nguồn) · 1-10 Ý chính.';

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface-container/60 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="type-label text-on-surface">Soạn bài thủ công (không dùng AI · không tốn lượt)</p>
        <p className="mt-0.5 type-body-s text-on-surface-variant">
          Cấu trúc chuẩn Cấp {frame.level} khi xuất bản: {levelGuide}
        </p>
      </div>
      <Button variant="secondary" size="sm" disabled={disabled} onClick={onApplyTemplate}>
        Điền khung mẫu soạn tay
      </Button>
    </div>
  );
}

interface KeyPointsEditorProps {
  points: string[];
  readOnly: boolean;
  error?: string;
  itemErrors?: Map<number, string>;
  onChange: (points: string[]) => void;
}

export function KeyPointsEditor({ points, readOnly, error, itemErrors, onChange }: KeyPointsEditorProps) {
  const set = (index: number, value: string) => onChange(points.map((p, i) => (i === index ? value : p)));
  const hasAnyError = Boolean(error) || (itemErrors !== undefined && itemErrors.size > 0);
  return (
    <section
      aria-labelledby="y-chinh"
      className={cn('rounded-md border bg-surface p-4', hasAnyError ? 'border-danger' : 'border-border')}
    >
      <div className="flex flex-wrap items-baseline gap-2">
        <h4 id="y-chinh" className="type-label text-on-surface">
          Ý chính
        </h4>
        <span className="type-body-s text-on-surface-variant">
          đóng khung ở cuối bài · {LESSON_LIMITS.minKeyPoints}-{LESSON_LIMITS.maxKeyPoints} ý · mỗi ý tối đa {LESSON_LIMITS.keyPointMaxLength} ký tự
        </span>
      </div>
      {error && (
        <p role="alert" className="mt-2 type-body-s text-danger">
          {error}
        </p>
      )}
      <ul className="mt-3 flex flex-col gap-2">
        {points.map((point, index) => (
          <li key={index} className="flex items-start gap-2">
            <TextField
              label={`Ý chính ${index + 1}`}
              readOnly={readOnly}
              value={point}
              error={
                itemErrors?.get(index) ??
                (index === 0 && error && points.every((p) => p.trim() === '') ? 'Vui lòng nhập ít nhất 1 ý chính.' : undefined)
              }
              maxLength={LESSON_LIMITS.keyPointMaxLength}
              containerClassName="min-w-0 flex-1 [&>label]:sr-only"
              onChange={(e) => set(index, e.target.value)}
            />
            {!readOnly && (
              <div className="flex items-center gap-1 pt-0.5">
                <Button variant="ghost" size="icon" disabled={index === 0} aria-label={`Đưa ý chính ${index + 1} lên trên`} onClick={() => onChange(moveItem(points, index, -1))}>
                  <Icon name="arrow-up" size={18} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={index === points.length - 1}
                  aria-label={`Đưa ý chính ${index + 1} xuống dưới`}
                  onClick={() => onChange(moveItem(points, index, 1))}
                >
                  <Icon name="arrow-down" size={18} />
                </Button>
                <Button variant="ghost" size="icon" aria-label={`Xóa ý chính ${index + 1}`} onClick={() => onChange(points.filter((_, i) => i !== index))}>
                  <Icon name="trash" size={18} />
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {!readOnly && (
        <Button
          variant="ghost"
          size="sm"
          className="mt-2 text-link"
          disabled={points.length >= LESSON_LIMITS.maxKeyPoints}
          onClick={() => onChange([...points, ''])}
        >
          <Icon name="plus" size={16} />
          Thêm ý chính
        </Button>
      )}
    </section>
  );
}
