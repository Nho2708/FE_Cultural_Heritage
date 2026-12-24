import {
  DIFFICULTIES,
  DIFFICULTY_LABEL,
  MESSAGES,
  QUESTION_TYPES,
  QUESTION_TYPE_LABEL,
  QUESTION_TYPE_LEVELS,
  changeDraftType,
  clampLevels,
  draftFromDetail,
  draftToBody,
  emptyDraft,
  fieldError,
  syncBlanks,
  toStudentResource,
  type QuestionDraft,
} from '@dsvhvn/dung-chung';
import { ApiError, errorMessage, type QuestionDetail, type QuestionDifficulty, type QuestionType, type ValidateQuestionResult } from '@dsvhvn/dung-chung/api';
import { Button, ConfirmDialog, ErrorState, Icon, InlineMessage, LoadingState, Modal, SelectField, TextAreaField, useToast } from '@dsvhvn/dung-chung/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { questionsApi } from '../../lib/api/questionEndpoints';
import { queryKeys } from '../../lib/api/queryKeys';
import { AnswerFields } from './QuestionAnswerFields';
import { HeritageSelect, QuestionMultimediaFields } from './QuestionPickers';
import { QuestionPreviewCard, ReviewStatusBadge } from './QuestionBits';
import { applyQuestionSample, hasQuestionDraftContent } from './questionSample';

// Biểu mẫu câu hỏi theo dạng (hộp thoại lớn): dùng chung cho tạo thủ công, sửa, duyệt câu AI và xem chỉ đọc. Cấu trúc đáp án đổi
// theo dạng; mỗi lần gõ (chờ nửa giây) gọi kiểm hợp lệ của máy chủ để hiện lỗi theo ô và dựng "xem trước như học sinh" theo cấp.
// Câu đã nằm trong bài kiểm tra, câu của người khác, câu bị quản trị hệ thống ẩn chỉ xem được; có "Nhân bản để sửa" (trừ câu bị ẩn).

interface QuestionFormDialogProps {
  /** Mở câu có sẵn; bỏ trống là tạo câu mới. */
  questionId: number | null;
  /** Dạng chọn sẵn khi tạo mới (theo bộ lọc dạng của danh sách). */
  initialType?: QuestionType;
  /** Giới hạn các dạng câu được chọn (ví dụ khi tạo câu trực tiếp trong bài kiểm tra theo cấp lớp). */
  allowedTypes?: readonly QuestionType[];
  /** Cấp lớp mặc định khi tạo câu từ bài kiểm tra. */
  initialLevel?: number;
  /** Di sản chọn sẵn khi tạo mới. */
  initialHeritageId?: number | null;
  initialHeritageName?: string;
  onClose: () => void;
  /** Có thay đổi trong ngân hàng (lưu, duyệt, loại, xóa, nhân bản): danh sách cần tải lại. */
  onChanged: (message: string | null) => void;
  /** Gọi sau khi tạo/lưu thành công (ví dụ để tự thêm câu vừa tạo vào bài kiểm tra). */
  onSaved?: (saved: QuestionDetail) => void;
  /** Chuyển sang xem một câu khác (sau khi nhân bản). */
  onOpen: (id: number) => void;
}

const DIFFICULTY_OPTIONS = DIFFICULTIES.map((d) => ({ value: d, label: DIFFICULTY_LABEL[d] }));
// Hệ thống chỉ phục vụ cấp 2 và cấp 3 nên không hiện các dạng câu chỉ dành cho cấp 1 khi tạo mới.
const ACTIVE_QUESTION_TYPES = QUESTION_TYPES.filter((t) => QUESTION_TYPE_LEVELS[t].max >= 2);
const SHOWN_KEYS = [
  'questionType',
  'heritageId',
  'content',
  'explanation',
  'difficultyLevel',
  'levelMin',
  'levelMax',
  'imageUrl',
  'passage',
  'passageSource',
  'distractors',
  'options',
  'pairs',
  'steps',
  'statements',
  'blanks',
  'resourceIds',
];

function isShown(key: string) {
  return SHOWN_KEYS.some((k) => key === k || key.startsWith(`${k}[`) || key.startsWith(`${k}.`));
}

export function QuestionFormDialog({
  questionId,
  initialType,
  allowedTypes,
  initialLevel,
  initialHeritageId,
  initialHeritageName,
  onClose,
  onChanged,
  onSaved,
  onOpen,
}: QuestionFormDialogProps) {
  const detail = useQuery({
    queryKey: queryKeys.questionDetail(questionId ?? 0),
    queryFn: () => questionsApi.get(questionId!).then((r) => r.data),
    enabled: questionId !== null,
    gcTime: 0,
  });

  const title = questionId === null ? 'Tạo câu hỏi' : 'Câu hỏi';
  if (questionId !== null && !detail.data) {
    return (
      <Modal open title={title} size="wide" onClose={onClose}>
        {detail.isError ? <ErrorState error={detail.error} onRetry={() => void detail.refetch()} /> : <LoadingState rows={3} />}
      </Modal>
    );
  }
  return (
    <QuestionForm
      key={detail.data?.id ?? 'moi'}
      detail={detail.data ?? null}
      initialType={initialType}
      allowedTypes={allowedTypes}
      initialLevel={initialLevel}
      initialHeritageId={initialHeritageId}
      initialHeritageName={initialHeritageName}
      onClose={onClose}
      onChanged={onChanged}
      onSaved={onSaved}
      onOpen={onOpen}
    />
  );
}

function QuestionForm({
  detail,
  initialType,
  allowedTypes,
  initialLevel,
  initialHeritageId,
  initialHeritageName,
  onClose,
  onChanged,
  onSaved,
  onOpen,
}: { detail: QuestionDetail | null } & Omit<QuestionFormDialogProps, 'questionId'>) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const typeOptions = useMemo(() => {
    const base = allowedTypes && allowedTypes.length > 0 ? allowedTypes : ACTIVE_QUESTION_TYPES;
    const list = detail && !base.includes(detail.questionType) ? [detail.questionType, ...base] : base;
    return list.map((t) => ({ value: t, label: QUESTION_TYPE_LABEL[t] }));
  }, [allowedTypes, detail]);
  const [draft, setDraft] = useState<QuestionDraft>(() => {
    if (detail) return draftFromDetail(detail);
    const type = initialType && ACTIVE_QUESTION_TYPES.includes(initialType) ? initialType : (allowedTypes?.[0] ?? 'SINGLE_CHOICE');
    const base = emptyDraft(type);
    const rangeOfType = QUESTION_TYPE_LEVELS[type];
    const minLevel = Math.max(2, rangeOfType.min);
    const maxLevel = Math.max(minLevel, rangeOfType.max);
    const levels = initialLevel !== undefined ? clampLevels(type, Math.max(2, initialLevel), Math.max(2, initialLevel)) : clampLevels(type, minLevel, maxLevel);
    return {
      ...base,
      ...levels,
      ...(initialHeritageId ? { heritageId: initialHeritageId, heritageName: initialHeritageName ?? '' } : {}),
    };
  });
  const [dirty, setDirty] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [checked, setChecked] = useState<ValidateQuestionResult | null>(null);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pick, setPick] = useState<number | null>(null);
  const [previewLevel, setPreviewLevel] = useState<number>(draft.levelMin);
  const [busy, setBusy] = useState<'save' | 'approve' | 'reject' | 'delete' | 'duplicate' | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmSample, setConfirmSample] = useState(false);
  const [sampleApplied, setSampleApplied] = useState(false);

  const access = detail?.access ?? null;
  const readOnly = detail !== null && (access?.isReadOnly === true || !access?.canEdit);
  const typeLocked = detail !== null && detail.source === 'AI';
  const range = QUESTION_TYPE_LEVELS[draft.questionType];
  // Chỉ cho chọn từ cấp 2 trở lên (giữ nguyên nếu là câu cũ cấp 1 đã lưu).
  const minAllowedLevel = detail && detail.levelMin < 2 ? range.min : Math.max(2, range.min);
  const maxAllowedLevel = Math.max(minAllowedLevel, range.max);
  const level = Math.min(Math.max(previewLevel, draft.levelMin), draft.levelMax);

  const edit = (next: QuestionDraft) => {
    setDraft(next);
    setPick(null);
    setDirty(true);
    setServerErrors({});
    setFormError(null);
  };

  const fillSample = () => {
    setConfirmSample(false);
    setSampleApplied(true);
    edit(applyQuestionSample(draft));
  };

  // Bản xem trước của máy chủ kèm ảnh và học liệu đang soạn (chưa lưu) để thấy ngay như học sinh.
  const previewWithMedia = checked?.preview
    ? {
        ...checked.preview,
        imageUrl: checked.preview.imageUrl ?? (draft.imageUrl.trim() || null),
        resources: draft.resources?.map(toStudentResource).filter((r) => r !== null) ?? checked.preview.resources,
      }
    : null;

  // Kiểm hợp lệ không lưu, chờ nửa giây sau lần gõ cuối; bỏ kết quả của yêu cầu đã cũ.
  const body = useMemo(() => draftToBody(draft), [draft]);
  const sequence = useRef(0);
  useEffect(() => {
    const id = ++sequence.current;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      questionsApi
        .validate(body, { previewLevel: level, submission: pick === null ? undefined : { selectedIndex: pick } }, controller.signal)
        .then((r) => {
          if (id === sequence.current) setChecked(r.data);
        })
        .catch(() => undefined);
    }, 500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [body, level, pick]);

  const showErrors = dirty || attempted;
  const errors: Record<string, string> = readOnly ? {} : { ...(showErrors ? (checked?.errors ?? {}) : {}), ...serverErrors };
  const unplaced = Object.entries(errors).filter(([key]) => !isShown(key));

  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.questions });

  const fail = (error: unknown) => {
    if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) setServerErrors(error.fieldErrors);
    setFormError(errorMessage(error));
  };

  /** Lưu câu (tạo hoặc sửa); trả về câu đã lưu hoặc null khi lỗi. */
  const save = async (): Promise<QuestionDetail | null> => {
    setAttempted(true);
    if (checked && !checked.isValid && !detail) {
      setFormError('Câu hỏi chưa hợp lệ. Thầy cô xem các ô báo lỗi bên dưới.');
    }
    setBusy('save');
    try {
      const { data, message } = detail ? await questionsApi.update(detail.id, body) : await questionsApi.create(body);
      setDirty(false);
      toast.success(message ?? MESSAGES.success(detail ? 'Lưu câu hỏi' : 'Tạo câu hỏi'));
      await refresh();
      onChanged(message);
      return data;
    } catch (error) {
      fail(error);
      return null;
    } finally {
      setBusy(null);
    }
  };

  const act = async (kind: 'approve' | 'reject' | 'delete' | 'duplicate') => {
    if (!detail) return;
    setBusy(kind);
    try {
      if (kind === 'approve' && dirty) {
        const saved = await save();
        if (!saved) return;
        setBusy(kind);
      }
      const result =
        kind === 'approve'
          ? await questionsApi.approve(detail.id)
          : kind === 'reject'
            ? await questionsApi.reject(detail.id)
            : kind === 'duplicate'
              ? await questionsApi.duplicate(detail.id)
              : await questionsApi.remove(detail.id);
      toast.success(result.message ?? MESSAGES.success(kind === 'approve' ? 'Duyệt câu hỏi' : kind === 'reject' ? 'Loại câu hỏi' : kind === 'duplicate' ? 'Nhân bản câu hỏi' : 'Xóa câu hỏi'));
      await refresh();
      onChanged(result.message);
      if (kind === 'duplicate') onOpen((result.data as QuestionDetail).id);
      else onClose();
    } catch (error) {
      fail(error);
      setDeleting(false);
    } finally {
      setBusy(null);
    }
  };

  const canApprove = detail?.reviewStatus === 'PENDING' && access?.canApprove === true;
  const pageTitle = detail === null ? 'Tạo câu hỏi' : readOnly ? 'Xem câu hỏi' : canApprove ? 'Duyệt câu hỏi' : 'Sửa câu hỏi';
  const levelChoices = Array.from({ length: draft.levelMax - draft.levelMin + 1 }, (_, i) => draft.levelMin + i);
  const levelOptions = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => ({ value: String(from + i), label: `Cấp ${from + i}` }));

  return (
    <Modal open title={pageTitle} size="wide" busy={busy !== null} onClose={onClose}>
      <div className="flex flex-col gap-4">
        {detail && (
          <p className="flex flex-wrap items-center gap-2 type-body-s text-on-surface-variant">
            <ReviewStatusBadge status={detail.reviewStatus} hidden={detail.reviewStatus === 'REJECTED' && access?.reason === 'HIDDEN_BY_ADMIN'} />
            <span>{detail.source === 'AI' ? 'Do AI sinh' : 'Tự tạo'}</span>
            {detail.creatorName && <span>· {detail.creatorName}</span>}
            {detail.organizationName && <span>· {detail.organizationName}</span>}
            {detail.quizCount > 0 && <span>· dùng trong {detail.quizCount} bài kiểm tra</span>}
          </p>
        )}
        {readOnly && access?.message && <InlineMessage tone="info">{access.message}</InlineMessage>}
        {sampleApplied && !readOnly && (
          <InlineMessage tone="warning">
            Đã điền nội dung mẫu theo dạng <strong>{QUESTION_TYPE_LABEL[draft.questionType]}</strong> (không tốn lượt AI). Thầy cô sửa lại thành câu hỏi thật trước khi lưu.
          </InlineMessage>
        )}
        {formError && <InlineMessage tone="danger">{formError}</InlineMessage>}
        {unplaced.length > 0 && (
          <InlineMessage tone="danger">
            <ul>
              {unplaced.map(([key, message]) => (
                <li key={key}>{message}</li>
              ))}
            </ul>
          </InlineMessage>
        )}

        <div className="grid gap-6 dsvmd:grid-cols-[3fr_2fr]">
          <form
            className="flex min-w-0 flex-col gap-5"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (!readOnly) void save().then((saved) => saved && (onSaved ? onSaved(saved) : onClose()));
            }}
          >
            <fieldset disabled={readOnly || busy !== null} className="flex flex-col gap-5">
              {!readOnly && detail === null && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface-container/60 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="type-label text-on-surface">Chưa quen cách điền dạng này?</p>
                    <p className="mt-0.5 type-body-s text-on-surface-variant">
                      Điền sẵn ví dụ chuẩn cho dạng <strong>{QUESTION_TYPE_LABEL[draft.questionType]}</strong> (không tốn lượt AI) để xem cách nhập từng ô.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => (hasQuestionDraftContent(draft) ? setConfirmSample(true) : fillSample())}
                  >
                    <Icon name="file-text" size={16} />
                    Điền câu hỏi mẫu
                  </Button>
                </div>
              )}
              <div className="grid gap-4 dsvsm:grid-cols-2">
                <SelectField
                  label="Dạng câu"
                  value={draft.questionType}
                  options={typeOptions}
                  disabled={typeLocked || readOnly}
                  hint={
                    typeLocked
                      ? 'Câu do AI sinh không đổi dạng được.'
                      : allowedTypes && allowedTypes.length > 0 && initialLevel !== undefined
                        ? `Gồm ${typeOptions.length} dạng câu dùng được ở cấp ${initialLevel}.`
                        : undefined
                  }
                  error={fieldError(errors, 'questionType')}
                  onChange={(e) => {
                    const nextType = e.target.value as QuestionType;
                    const changed = changeDraftType(draft, nextType);
                    const nextRange = QUESTION_TYPE_LEVELS[nextType];
                    const nextMin = Math.max(2, nextRange.min);
                    const nextMax = Math.max(nextMin, nextRange.max);
                    setSampleApplied(false);
                    edit(
                      initialLevel !== undefined
                        ? { ...changed, ...clampLevels(nextType, Math.max(2, initialLevel), Math.max(2, initialLevel)) }
                        : { ...changed, ...clampLevels(nextType, nextMin, nextMax) },
                    );
                  }}
                />
                <SelectField
                  label="Độ khó"
                  value={draft.difficultyLevel}
                  options={DIFFICULTY_OPTIONS}
                  error={fieldError(errors, 'difficultyLevel')}
                  onChange={(e) => edit({ ...draft, difficultyLevel: e.target.value as QuestionDifficulty })}
                />
                <SelectField
                  label="Từ cấp"
                  value={String(draft.levelMin)}
                  options={levelOptions(minAllowedLevel, maxAllowedLevel)}
                  hint={`Dạng này dùng được ở cấp ${minAllowedLevel === maxAllowedLevel ? minAllowedLevel : `${minAllowedLevel}-${maxAllowedLevel}`}.`}
                  error={fieldError(errors, 'levelMin')}
                  onChange={(e) => edit({ ...draft, ...clampLevels(draft.questionType, Number(e.target.value), Math.max(draft.levelMax, Number(e.target.value))) })}
                />
                <SelectField
                  label="Đến cấp"
                  value={String(draft.levelMax)}
                  options={levelOptions(minAllowedLevel, maxAllowedLevel)}
                  error={fieldError(errors, 'levelMax')}
                  onChange={(e) => edit({ ...draft, ...clampLevels(draft.questionType, Math.min(draft.levelMin, Number(e.target.value)), Number(e.target.value)) })}
                />
              </div>

              <HeritageSelect
                heritageId={draft.heritageId}
                heritageName={draft.heritageName}
                error={fieldError(errors, 'heritageId')}
                disabled={readOnly}
                onChange={(id, name) =>
                  // Đổi di sản thì gỡ học liệu lấy từ di sản cũ (máy chủ chỉ nhận học liệu của di sản của câu hoặc tệp tải lên).
                  edit({ ...draft, heritageId: id, heritageName: name, resources: draft.resources?.filter((r) => r.heritageId === null || r.heritageId === id) ?? null })
                }
              />

              <TextAreaField
                label={draft.questionType === 'FILL_BLANK' ? 'Lời câu (đánh dấu chỗ trống bằng ___)' : draft.questionType === 'SOURCE_READING' ? 'Câu hỏi về tư liệu' : draft.questionType === 'MULTI_TRUE_FALSE' ? 'Đoạn dẫn' : 'Lời câu'}
                rows={3}
                value={draft.content}
                maxLength={1000}
                error={fieldError(errors, 'content')}
                onChange={(e) => {
                  const content = e.target.value;
                  edit({ ...draft, content, blanks: draft.questionType === 'FILL_BLANK' ? syncBlanks(draft.blanks, content) : draft.blanks });
                }}
              />

              <QuestionMultimediaFields draft={draft} disabled={readOnly} error={fieldError(errors, 'resourceIds')} onChange={edit} />

              <AnswerFields draft={draft} errors={errors} disabled={readOnly || busy !== null} onChange={edit} />

              <TextAreaField
                label="Giải thích đáp án"
                rows={3}
                value={draft.explanation}
                maxLength={2000}
                error={fieldError(errors, 'explanation')}
                onChange={(e) => edit({ ...draft, explanation: e.target.value })}
              />
            </fieldset>
            <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
          </form>

          <aside className="flex min-w-0 flex-col gap-3 dsvmd:sticky dsvmd:top-0 dsvmd:self-start" aria-label="Xem trước như học sinh">
            <h3 className="type-h4 text-on-surface">Xem trước như học sinh</h3>
            {levelChoices.length > 1 && (
              <SelectField
                label="Cấp xem trước"
                value={String(level)}
                options={levelChoices.map((l) => ({ value: String(l), label: `Cấp ${l}` }))}
                onChange={(e) => setPreviewLevel(Number(e.target.value))}
              />
            )}
            {previewWithMedia ? (
              <QuestionPreviewCard
                preview={previewWithMedia}
                selectedIndex={pick}
                onSelectOption={previewWithMedia.options.length > 0 && checked?.isValid ? setPick : undefined}
              />
            ) : (
              <p className="rounded-md border border-dashed border-border p-4 type-body-s text-on-surface-variant">
                Điền lời câu và đáp án để xem câu như học sinh thấy.
              </p>
            )}
            {checked?.trial && pick !== null && (
              <output className="block type-body-s" data-testid="cham-thu">
                Chấm thử: {checked.trial.isCorrect ? 'đúng' : 'chưa đúng'} ({checked.trial.partsCorrect}/{checked.trial.partsTotal} phần).
              </output>
            )}
            {checked && (
              <p className="type-body-s text-on-surface-variant" data-testid="trang-thai-hop-le">
                {checked.isValid ? (
                  <span className="inline-flex items-center gap-1 text-success">
                    <Icon name="check" size={16} />
                    Câu hợp lệ, chấm {checked.partsTotal} phần.
                  </span>
                ) : (
                  'Câu chưa hợp lệ, xem các ô báo lỗi.'
                )}
              </p>
            )}
          </aside>
        </div>

        <div className="flex flex-wrap justify-end gap-3">
          {detail && access?.canDelete && !readOnly && (
            <Button variant="danger" className="mr-auto" disabled={busy !== null} onClick={() => setDeleting(true)}>
              Xóa câu hỏi
            </Button>
          )}
          <Button variant="secondary" onClick={onClose} disabled={busy !== null}>
            {readOnly ? 'Đóng' : 'Hủy'}
          </Button>
          {readOnly && access?.canDuplicate && (
            <Button loading={busy === 'duplicate'} onClick={() => void act('duplicate')}>
              <Icon name="copy" size={16} />
              Nhân bản để sửa
            </Button>
          )}
          {!readOnly && canApprove && access?.canReject && (
            <Button variant="secondary" loading={busy === 'reject'} onClick={() => void act('reject')}>
              Loại
            </Button>
          )}
          {!readOnly && (
            <Button variant={canApprove ? 'secondary' : 'primary'} loading={busy === 'save'} onClick={() => void save().then((saved) => saved && (onSaved ? onSaved(saved) : onClose()))}>
              {detail ? 'Lưu' : onSaved ? 'Tạo và thêm vào bài' : 'Tạo câu hỏi'}
            </Button>
          )}
          {!readOnly && canApprove && (
            <Button loading={busy === 'approve'} onClick={() => void act('approve')}>
              Duyệt
            </Button>
          )}
        </div>
      </div>

      <ConfirmDialog open={deleting} title="Xóa câu hỏi" confirmLabel="Xóa" tone="danger" confirming={busy === 'delete'} onConfirm={() => void act('delete')} onClose={() => setDeleting(false)}>
        {MESSAGES.confirm('xóa câu hỏi', detail?.content ?? '')} Xóa là xóa mềm; câu đã nằm trong bài kiểm tra không xóa được.
      </ConfirmDialog>
      <ConfirmDialog
        open={confirmSample}
        title="Điền câu hỏi mẫu?"
        confirmLabel="Điền mẫu"
        onConfirm={fillSample}
        onClose={() => setConfirmSample(false)}
      >
        Nội dung mẫu của dạng <strong>{QUESTION_TYPE_LABEL[draft.questionType]}</strong> sẽ thay thế lời câu, đáp án và giải thích thầy cô đang gõ (không tốn lượt AI). Di sản và học liệu đã chọn vẫn được giữ nguyên.
      </ConfirmDialog>
    </Modal>
  );
}
