import { LESSON_LIMITS, LESSON_SECTION_LABEL, LESSON_STATUS_LABEL, MESSAGES, QUIZ_STATUS_LABEL, formatDateTime, splitApiError } from '@dsvhvn/dung-chung';
import { ApiError, errorMessage, type LessonDetail, type LessonImageOption, type LessonLength, type LessonSectionType } from '@dsvhvn/dung-chung/api';
import {
  Button,
  ButtonLink,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Icon,
  InlineMessage,
  LoadingState,
  TextAreaField,
  TextField,
  TextLink,
  useToast,
} from '@dsvhvn/dung-chung/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useBlocker, useLocation, useNavigate, useParams } from 'react-router';
import { PATHS, pathOf } from '../../access/screens';
import { AssignLessonDialog } from '../../components/lesson/AssignLessonDialog';
import { AiPanel, KeyPointsEditor, ManualGuide } from '../../components/lesson/ContentParts';
import { DuplicateLessonDialog } from '../../components/lesson/DuplicateLessonDialog';
import { GradeSubjectSelect } from '../../components/lesson/GradeSubjectSelect';
import { gradeSubjectLabel } from '../../components/lesson/gradeSubjects';
import { ImagePickerDialog } from '../../components/lesson/ImagePickerDialog';
import { CodeDisplay, LessonStatusBadge, PlanNotice } from '../../components/lesson/LessonBits';
import { LessonCodeDialog, type CodeTarget } from '../../components/lesson/LessonCodeDialog';
import { CreateQuizDialog } from '../../components/quiz/CreateQuizDialog';
import {
  addLabel,
  addableTypes,
  applyDraft,
  bodyOf,
  checkForm,
  formOf,
  isDirty,
  mainWordCount,
  manualTemplateFor,
  moveItem,
  newSection,
  publishFieldErrors,
  sectionFieldErrors,
  type LessonFormState,
  type SectionFieldErrors,
  type SectionState,
} from '../../components/lesson/lessonForm';
import { SampleLibraryBlock } from '../../components/lesson/SampleLibraryBlock';
import { SectionCard } from '../../components/lesson/SectionCard';
import { TopicLabels } from '../../components/lesson/TopicLabels';
import { TopicPicker } from '../../components/lesson/TopicPicker';
import { useGradeSubjectTopics } from '../../components/lesson/topics';
import { StudentPreviewDialog } from '../../components/lesson/StudentPreviewDialog';
import { AreaPage, PageHeader } from '../../components/layout/PageHeader';
import { lessonsApi } from '../../lib/api/lessonEndpoints';
import { queryKeys } from '../../lib/api/queryKeys';
import { quizzesApi } from '../../lib/api/quizEndpoints';
import { assignmentsApi } from '../../lib/api/teachingPlanEndpoints';

// Soạn bài học — giáo viên. Bài soạn cho một môn học của khối; cấp của bài là cấp của khối, khung nội dung đổi theo cấp: cấp 1 các bước câu
// chuyện mỗi bước một hình; cấp 2 bài đọc, hình có chú thích, mốc thời gian lấy từ dòng thời gian của di sản; cấp 3 bài phân tích, trích
// tư liệu gốc (bắt buộc nguồn), câu hỏi gợi suy nghĩ. AI soạn bản nháp đúng cấp (không tự lưu hay xuất bản); thầy cô sửa, đọc lại
// rồi mới Lưu và Xuất bản. Môn học của khối đổi được khi bài chưa giao lớp nào; chủ đề chương trình chính đổi được lúc nào cũng được.
// Xuất bản không sinh mã: bấm "Giao cho lớp" để giao bài cho các lớp cùng khối, mỗi lớp một mã bài học (xuất bản bài chưa giao lớp nào thì
// hộp "Giao cho lớp" tự mở). Khối bên phải liệt kê các lớp đã giao kèm mã. Bài Lưu trữ chỉ xem; phải xuất bản lại mới sửa tiếp.

function ProblemMessage({ text }: { text: string }) {
  return <InlineMessage tone="danger">{text}</InlineMessage>;
}

export default function LessonEditorPage() {
  const lessonId = Number(useParams().baiHoc);
  const validId = Number.isInteger(lessonId) && lessonId > 0;
  const detail = useQuery({
    queryKey: queryKeys.lessonDetail(lessonId),
    queryFn: () => lessonsApi.get(lessonId).then((r) => r.data),
    enabled: validId,
    gcTime: 0,
    staleTime: 0,
  });

  const back = <TextLink to={pathOf('lessons')}>← Bài học</TextLink>;

  if (!validId || (detail.isError && detail.error instanceof ApiError && detail.error.status === 404)) {
    return (
      <AreaPage>
        <PageHeader title="Soạn bài học" before={back} />
        <EmptyState icon="info" title="Không tìm thấy bài học.">
          Bài học không tồn tại, đã bị xóa hoặc không phải bài do thầy cô tạo.
        </EmptyState>
      </AreaPage>
    );
  }
  if (detail.isError) {
    return (
      <AreaPage>
        <PageHeader title="Soạn bài học" before={back} />
        <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
      </AreaPage>
    );
  }
  if (!detail.data) {
    return (
      <AreaPage>
        <PageHeader title="Soạn bài học" before={back} />
        <LoadingState />
      </AreaPage>
    );
  }
  // Mỗi bài một bản soạn riêng: đổi sang bài khác thì dựng lại từ dữ liệu máy chủ.
  return <LessonEditor key={detail.data.id} initial={detail.data} />;
}

function LessonEditor({ initial }: { initial: LessonDetail }) {
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const lessonId = initial.id;

  const materials = useQuery({
    queryKey: queryKeys.lessonMaterials(lessonId),
    queryFn: () => lessonsApi.materials(lessonId).then((r) => r.data),
  });

  const quizzes = useQuery({
    queryKey: queryKeys.quizList({ lessonId, page: 1, pageSize: 50 }),
    queryFn: () => quizzesApi.list({ lessonId, page: 1, pageSize: 50 }).then((r) => r.data),
  });

  const [lesson, setLesson] = useState<LessonDetail>(initial);
  const [form, setForm] = useState<LessonFormState>(() => formOf(initial));
  const [saved, setSaved] = useState<LessonFormState>(() => formOf(initial));
  const [length, setLength] = useState<LessonLength>('MEDIUM');
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [composing, setComposing] = useState(false);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [errorsBySection, setErrorsBySection] = useState<Map<number, SectionFieldErrors>>(new Map());
  const [publishAttempted, setPublishAttempted] = useState(false);
  const [serverFieldErrors, setServerFieldErrors] = useState<Partial<Record<'title' | 'summary' | 'keyPoints', string>>>({});
  const formRef = useRef<HTMLDivElement>(null);
  const [aiWarnings, setAiWarnings] = useState<string[]>([]);
  const [pickingKey, setPickingKey] = useState<string | null>(null);
  const [codeTarget, setCodeTarget] = useState<CodeTarget | null>(null);
  // Môn học của khối và chủ đề chính: sửa riêng với nội dung, gửi kèm khi lưu nếu đã đổi.
  const metaOf = (l: LessonDetail) => ({ gradeSubjectId: l.gradeSubjectId ?? 0, topicId: l.curriculumTopicId ?? null });
  const [meta, setMeta] = useState(() => metaOf(initial));
  const [savedMeta, setSavedMeta] = useState(() => metaOf(initial));
  const [subjectInfo, setSubjectInfo] = useState<{ grade: number; subjectName: string | null }>({
    grade: initial.grade,
    subjectName: initial.subjectName ?? null,
  });
  const [assigning, setAssigning] = useState<{ notice: string | null } | null>(null);
  const [copying, setCopying] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [creatingQuiz, setCreatingQuiz] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [confirmCompose, setConfirmCompose] = useState(false);
  const [confirmTemplate, setConfirmTemplate] = useState(false);
  const [instructions, setInstructions] = useState('');
  // Bài đang ở thư viện bài mẫu: lưu thay đổi sẽ đưa bài về chờ duyệt lại nên hỏi trước.
  const [confirmSave, setConfirmSave] = useState<'save' | 'publish' | null>(null);
  const location = useLocation();
  const [sampleNotice, setSampleNotice] = useState<string[]>(() => {
    const notice = (location.state as { sampleNotice?: unknown } | null)?.sampleNotice;
    return Array.isArray(notice) ? notice.filter((n): n is string => typeof n === 'string') : [];
  });

  const adopt = (next: LessonDetail) => {
    const state = formOf(next);
    setLesson(next);
    setForm(state);
    setSaved(state);
    setMeta(metaOf(next));
    setSavedMeta(metaOf(next));
    setSubjectInfo({ grade: next.grade, subjectName: next.subjectName ?? null });
    setErrorsBySection(new Map());
    setPublishAttempted(false);
    setServerFieldErrors({});
    queryClient.setQueryData(queryKeys.lessonDetail(next.id), next);
    void queryClient.invalidateQueries({ queryKey: ['teacher', 'lessons', 'list'] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.classes });
  };

  const metaDirty = meta.gradeSubjectId !== savedMeta.gradeSubjectId || meta.topicId !== savedMeta.topicId;
  const dirty = isDirty(form, saved) || metaDirty;
  const blocker = useBlocker(dirty);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const check = useMemo(() => checkForm(form, lesson.frame), [form, lesson.frame]);

  const frame = lesson.frame;
  const readOnly = lesson.status === 'ARCHIVED';
  const busy = saving || publishing || composing || archiveBusy;
  const hasContent = form.summary.trim() !== '' || form.sections.length > 0;
  const publishedHeritages = lesson.heritages.filter((h) => h.status === 'PUBLISHED').length;
  const resourceHeritages = lesson.heritages.filter((h) => h.status === 'PUBLISHED').map((h) => ({ id: h.id, name: h.name }));
  const words = mainWordCount(form, frame);
  const wordsOutside = words > 0 && (words < frame.minWords || words > frame.maxWords);
  const planOk = lesson.aiQuota.hasEffectivePlan;
  const images = materials.data?.images ?? [];
  const events = materials.data?.events ?? [];
  const title = form.title.trim() || lesson.title || 'Bài học chưa có tiêu đề';

  const clientFieldErrors = useMemo(
    () =>
      publishAttempted
        ? publishFieldErrors(form, frame)
        : {
            keyPointIndexes: new Map<number, string>(),
            sectionSourceCitations: new Map<number, string>(),
            sectionImages: new Map<number, string>(),
          },
    [publishAttempted, form, frame],
  );
  const titleError = serverFieldErrors.title ?? clientFieldErrors.title;
  const summaryError = serverFieldErrors.summary ?? clientFieldErrors.summary;
  const keyPointsError = serverFieldErrors.keyPoints ?? clientFieldErrors.keyPoints;
  const sectionsError = clientFieldErrors.sections;

  const applyManualTemplate = () => {
    setConfirmTemplate(false);
    setProblem(null);
    setPublishAttempted(false);
    setServerFieldErrors({});
    setErrorsBySection(new Map());
    setForm(manualTemplateFor(form, frame, lesson.heritages));
  };

  const focusFirstIssue = () => {
    requestAnimationFrame(() => {
      const container = formRef.current;
      if (!container) return;
      const invalid = container.querySelector<HTMLElement>('[aria-invalid="true"]');
      if (invalid) {
        invalid.focus();
        invalid.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
        return;
      }
      container.querySelector<HTMLElement>('[role="alert"]')?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    });
  };

  const setSection = (key: string, patch: Partial<SectionState>) =>
    setForm({ ...form, sections: form.sections.map((s) => (s.key === key ? { ...s, ...patch } : s)) });

  const save = async (silent = false): Promise<boolean> => {
    setSaving(true);
    setProblem(null);
    setErrorsBySection(new Map());
    setServerFieldErrors({});
    try {
      const body = {
        ...bodyOf(form),
        ...(meta.gradeSubjectId !== savedMeta.gradeSubjectId && meta.gradeSubjectId > 0 ? { gradeSubjectId: meta.gradeSubjectId } : {}),
        ...(meta.topicId !== savedMeta.topicId ? { curriculumTopicId: meta.topicId ?? 0 } : {}),
      };
      const { data, message } = await lessonsApi.update(lessonId, body);
      adopt(data);
      if (!silent) toast.success(message ?? MESSAGES.success('Lưu bài học'));
      return true;
    } catch (err) {
      const failure = splitApiError<'title' | 'summary' | 'keyPoints' | 'gradeSubjectId' | 'curriculumTopicId'>(err, [
        'title',
        'summary',
        'keyPoints',
        'gradeSubjectId',
        'curriculumTopicId',
      ]);
      const sectionIssues = err instanceof ApiError ? sectionFieldErrors(err.fieldErrors) : new Map<number, SectionFieldErrors>();
      setErrorsBySection(sectionIssues);
      setServerFieldErrors({
        title: failure.fields.title,
        summary: failure.fields.summary,
        keyPoints: failure.fields.keyPoints,
      });
      const firstSectionErr = [...sectionIssues.values()]
        .map((e) => e.body ?? e.imageUrl ?? e.milestoneYear ?? e.sourceCitation ?? e.title ?? e.resourceIds ?? e.general)
        .find((m): m is string => Boolean(m));
      const first = Object.values(failure.fields)[0] ?? failure.form ?? firstSectionErr ?? null;
      setProblem(first ?? errorMessage(err));
      focusFirstIssue();
      return false;
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    setProblem(null);
    const missing = [...check.missing, ...(publishedHeritages === 0 ? ['ít nhất một di sản đã xuất bản'] : [])];
    if (!readOnly && missing.length > 0) {
      setPublishAttempted(true);
      setProblem(`Chưa thể xuất bản. Bài học còn thiếu: ${missing.join('; ')}.`);
      focusFirstIssue();
      return;
    }
    setPublishing(true);
    try {
      if (dirty && !readOnly && !(await save(true))) return;
      const { data: result } = await lessonsApi.publish(lessonId);
      adopt(result.lesson);
      void queryClient.invalidateQueries({ queryKey: queryKeys.lessonAssignments(lessonId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.teachingPlans });
      // Bài chưa giao lớp nào: mở ngay hộp "Giao cho lớp" kèm câu báo của máy chủ thay cho thông báo nổi.
      if ((result.lesson.assignments ?? []).length === 0) setAssigning({ notice: result.message });
      else toast.success(result.message);
    } catch (err) {
      setProblem(errorMessage(err));
    } finally {
      setPublishing(false);
    }
  };

  const archive = async () => {
    setArchiveBusy(true);
    try {
      const { data, message } = await lessonsApi.archive(lessonId);
      adopt(data);
      toast.success(message ?? MESSAGES.success('Lưu trữ bài học'));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setArchiveBusy(false);
      setConfirmArchive(false);
    }
  };

  const compose = async () => {
    setConfirmCompose(false);
    setComposing(true);
    setProblem(null);
    try {
      const { data } = await lessonsApi.compose(lessonId, length, instructions);
      setForm(applyDraft(form, data));
      setErrorsBySection(new Map());
      setAiWarnings(data.warnings);
      setLesson({ ...lesson, aiQuota: data.aiQuota });
      void queryClient.invalidateQueries({ queryKey: queryKeys.aiQuota });
      toast.success(data.message);
    } catch (err) {
      toast.error(errorMessage(err));
      void lessonsApi.aiQuota().then((r) => setLesson((current) => (current ? { ...current, aiQuota: r.data } : current)));
    } finally {
      setComposing(false);
    }
  };

  const inLibrary = lesson.sample?.status === 'APPROVED';
  /** Lưu hoặc xuất bản (có lưu): bài đang ở thư viện thì nhắc bài sẽ chờ duyệt lại, rồi mới làm. */
  const guarded = (kind: 'save' | 'publish') => {
    if (inLibrary && dirty && !readOnly) setConfirmSave(kind);
    else if (kind === 'save') void save();
    else void publish();
  };

  const addSection = (type: LessonSectionType) => setForm({ ...form, sections: [...form.sections, newSection(type)] });

  const pickImage = (image: LessonImageOption) => {
    if (pickingKey === null || !image.url) return;
    const target = form.sections.find((s) => s.key === pickingKey);
    setSection(pickingKey, {
      imageUrl: image.url,
      image: { caption: image.caption, credit: image.credit, author: image.author, license: image.license, source: image.source },
      ...(target?.type === 'IMAGE' && target.body.trim() === '' ? { body: image.caption ?? '' } : {}),
    });
    setPickingKey(null);
  };

  const ordinalOf = (section: SectionState, index: number) =>
    form.sections.slice(0, index + 1).filter((s) => s.type === section.type).length;

  const saveLabel = lesson.status === 'PUBLISHED' ? 'Lưu thay đổi' : 'Lưu nháp';
  const publishLabel = lesson.status === 'PUBLISHED' ? 'Xuất bản các thay đổi' : lesson.status === 'ARCHIVED' ? 'Xuất bản lại' : 'Xuất bản';
  const pageTitle = form.title.trim() || 'Soạn bài học';
  const assignments = lesson.assignments ?? [];
  const canChangeSubject = !readOnly && assignments.length === 0;
  const subject = gradeSubjectLabel(subjectInfo.grade, subjectInfo.subjectName);
  const subjectTopics = useGradeSubjectTopics(meta.gradeSubjectId > 0 ? meta.gradeSubjectId : null);
  const topicChoices = subjectTopics.data ?? [];
  const classNames = assignments.map((a) => a.className).filter(Boolean).join(', ');
  const assignedText = assignments.length === 0 ? 'chưa giao lớp nào' : `giao cho lớp ${classNames}`;

  return (
    <AreaPage>
      <PlanNotice quota={lesson.aiQuota} />
      <PageHeader
        before={
          <span className="type-body-s text-on-surface-variant">
            <TextLink to={pathOf('lessons')}>Bài học</TextLink> / {title}
          </span>
        }
        title={pageTitle}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <LessonStatusBadge status={lesson.status} />
            <span>
              {gradeSubjectLabel(lesson.grade, lesson.subjectName)} · {assignedText} · sửa {formatDateTime(lesson.updatedAt)}
            </span>
            {dirty && <span className="text-on-warning-container">Có thay đổi chưa lưu</span>}
          </span>
        }
        actions={
          <>
            <ButtonLink variant="secondary" to={PATHS.lessonAiQuestions(lesson.id)}>
              <Icon name="sparkles" size={16} />
              Sinh câu hỏi bằng AI
            </ButtonLink>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => (dirty ? toast.error('Hãy lưu bài học trước khi xem như học sinh.') : setPreviewing(true))}
            >
              <Icon name="eye" size={16} />
              Xem như học sinh
            </Button>
            <Button
              variant="secondary"
              disabled={busy || !planOk}
              onClick={() => (dirty ? toast.error('Hãy lưu bài học trước khi nhân bản.') : setCopying(true))}
            >
              <Icon name={planOk ? 'copy' : 'lock'} size={16} />
              Nhân bản
            </Button>
            {lesson.status === 'PUBLISHED' && (
              <Button variant="secondary" disabled={busy} onClick={() => setAssigning({ notice: null })}>
                <Icon name="users" size={16} />
                Giao cho lớp
              </Button>
            )}
            {lesson.status === 'PUBLISHED' && (
              <Button variant="secondary" disabled={busy} onClick={() => setConfirmArchive(true)}>
                <Icon name="archive" size={16} />
                Lưu trữ
              </Button>
            )}
            {!readOnly && (
              <Button variant="secondary" loading={saving} disabled={busy || !dirty} onClick={() => guarded('save')}>
                {saveLabel}
              </Button>
            )}
            <Button loading={publishing} disabled={busy || (lesson.status === 'PUBLISHED' && !dirty)} onClick={() => guarded('publish')}>
              {publishLabel}
            </Button>
          </>
        }
      />

      {problem && <ProblemMessage text={problem} />}
      {sampleNotice.length > 0 && (
        <InlineMessage
          tone="info"
          action={
            <Button variant="ghost" size="sm" className="text-link" onClick={() => setSampleNotice([])}>
              Đã hiểu
            </Button>
          }
        >
          {sampleNotice.join(' ')}
        </InlineMessage>
      )}
      {readOnly && (
        <InlineMessage tone="info">
          Bài học đã lưu trữ nên học sinh không mở được bằng mã nữa và thầy cô chưa sửa được. Bấm "Xuất bản lại" để mở lại cho các lớp đã giao và sửa
          tiếp; mã bài học của từng lớp vẫn giữ nguyên.
        </InlineMessage>
      )}

      <div className="grid gap-6 dsvlg:grid-cols-[minmax(0,1fr)_320px]">
        <div ref={formRef} className="flex min-w-0 flex-col gap-6">
          <section aria-labelledby="thong-tin" className="rounded-md border border-border bg-surface p-5">
            <h2 id="thong-tin" className="type-h3 text-on-surface">
              Thông tin bài học
            </h2>
            <div className="mt-4 flex flex-col gap-4">
              {canChangeSubject ? (
                <GradeSubjectSelect
                  value={meta.gradeSubjectId > 0 ? meta.gradeSubjectId : null}
                  keep={lesson.gradeSubjectId ? { id: lesson.gradeSubjectId, grade: lesson.grade, subjectName: lesson.subjectName ?? null } : null}
                  disabled={busy}
                  hint={`Bài chưa giao lớp nào nên còn đổi được môn học của khối. Đổi sang khối khác cấp thì khung nội dung theo cấp mới sau khi lưu. Hiện ${lesson.schoolLevelName.toLocaleLowerCase('vi-VN')}.`}
                  onChange={(id, info) => {
                    if (id === null) return;
                    setMeta({ gradeSubjectId: id, topicId: null });
                    if (info) setSubjectInfo({ grade: info.grade, subjectName: info.subjectName });
                  }}
                />
              ) : (
                <TextField
                  label="Môn học của khối"
                  readOnly
                  value={`${subject} · ${lesson.schoolLevelName}`}
                  hint={
                    readOnly
                      ? 'Bài đã lưu trữ.'
                      : 'Bài đã giao cho lớp nên không đổi được môn học của khối. Cần bài cho môn hoặc khối khác thì hãy nhân bản.'
                  }
                />
              )}
              {topicChoices.length > 0 && (
                <TopicPicker
                  label={subject}
                  topics={topicChoices}
                  value={meta.topicId}
                  disabled={readOnly || busy}
                  hint="Chủ đề chính của bài theo Chương trình giáo dục phổ thông 2018, không bắt buộc."
                  onChange={(t) => setMeta({ ...meta, topicId: t?.id ?? null })}
                />
              )}
              <TopicLabels topics={lesson.curriculumTopics} />
              <TextField
                label="Tiêu đề"
                name="title"
                value={form.title}
                error={titleError}
                maxLength={LESSON_LIMITS.titleMaxLength}
                readOnly={readOnly}
                autoComplete="off"
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                hint={`Tối đa ${LESSON_LIMITS.titleMaxLength} ký tự.`}
              />
              <div>
                <p className="type-label text-on-surface-variant">Di sản của bài</p>
                <ul className="mt-2 grid gap-2 dsvsm:grid-cols-2">
                  {lesson.heritages.map((h) => (
                    <li key={h.id} className="flex items-center gap-3 rounded-sm bg-surface-container-low p-2">
                      {h.thumbnailUrl ? (
                        <img src={h.thumbnailUrl} alt="" className="size-10 shrink-0 rounded-xs object-cover" />
                      ) : (
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-xs bg-image-placeholder text-on-surface-variant">
                          <Icon name="book-open" size={18} />
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="block truncate type-label text-on-surface">{h.name}</span>
                        {h.status !== 'PUBLISHED' && <span className="type-body-s text-on-warning-container">Di sản đã ẩn</span>}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 type-body-s text-on-surface-variant">
                  Di sản được chọn khi tạo bài; bài đã xuất bản nên không thêm, bớt di sản được.
                </p>
              </div>
            </div>
          </section>

          <section
            aria-labelledby="noi-dung-cap"
            data-cap={frame.level}
            className="rounded-md border border-(--dsv-ai-panel-border) bg-(--dsv-ai-panel-bg) p-5 text-(--dsv-ai-panel-fg)"
          >
            <div className="flex flex-wrap items-center gap-3">
              <Icon name="sparkles" size={20} />
              <h2 id="noi-dung-cap" className="type-h3">
                Nội dung bài theo cấp — Cấp {frame.level}
              </h2>
              <span className="rounded-xs bg-surface px-2 py-0.5 type-label text-on-surface-variant">
                Theo khối {lesson.grade} · {lesson.subjectName ?? 'môn học của bài'}
              </span>
            </div>
            <p className="mt-3 type-body-s">
              Cấp của bài theo cấp của khối, không chọn tay; AI soạn dựa trên nội dung di sản của Cục Di sản văn hóa. Khung cấp {frame.level}:{' '}
              {frame.level === 1
                ? `câu chuyện ${frame.minWords}-${frame.maxWords} từ chia ${LESSON_LIMITS.level1MinSteps}-${LESSON_LIMITS.level1MaxSteps} bước; mỗi bước một đoạn truyện, một hình của di sản và một câu ngắn để đọc to.`
                : frame.level === 2
                  ? `bài đọc ${frame.minWords}-${frame.maxWords} từ kèm hình có chú thích, ý chính đóng khung và ${LESSON_LIMITS.level2MinMilestones}-${LESSON_LIMITS.level2MaxMilestones} mốc thời gian lấy từ dòng thời gian của di sản.`
                  : `bài phân tích ${frame.minWords}-${frame.maxWords} từ về bối cảnh và ý nghĩa, 1-${LESSON_LIMITS.level3MaxExcerpts} đoạn trích tư liệu gốc (bắt buộc ghi nguồn) và 1-5 câu hỏi gợi suy nghĩ (không chấm điểm).`}
            </p>

            <div className="mt-4 rounded-md bg-surface p-4 text-on-surface">
              <AiPanel
                frame={frame}
                quota={lesson.aiQuota}
                length={length}
                onLength={setLength}
                hasContent={hasContent}
                composing={composing}
                disabled={readOnly || busy}
                onCompose={() => (hasContent ? setConfirmCompose(true) : void compose())}
                instructions={instructions}
                onInstructions={setInstructions}
              />
              {!readOnly && (
                <ManualGuide
                  frame={frame}
                  disabled={busy}
                  onApplyTemplate={() => (hasContent ? setConfirmTemplate(true) : applyManualTemplate())}
                />
              )}
            </div>

            {aiWarnings.length > 0 && (
              <InlineMessage tone="warning" className="mt-4">
                {aiWarnings.join(' ')}
              </InlineMessage>
            )}
            {check.warnings.length > 0 && (
              <InlineMessage tone="warning" className="mt-4">
                {check.warnings.join(' ')}
              </InlineMessage>
            )}

            <div className="mt-5 flex flex-col gap-5 text-on-surface">
              <div>
                <TextAreaField
                  label="Tóm tắt"
                  name="summary"
                  rows={frame.level === 3 ? 8 : 6}
                  value={form.summary}
                  error={summaryError}
                  readOnly={readOnly || composing}
                  maxLength={LESSON_LIMITS.summaryMaxLength}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  hint="Hiện ở đầu bài cho học sinh; thầy cô sửa trực tiếp được."
                />
                <p className={`mt-2 type-body-s ${wordsOutside ? 'text-on-warning-container' : 'text-on-surface-variant'}`} aria-live="polite">
                  {words} từ trong nội dung chính · khoảng của cấp {frame.level}: {frame.minWords}-{frame.maxWords} từ
                </p>
              </div>

              <div>
                <div className="flex flex-wrap items-baseline gap-2">
                  <h3 className="type-h4">{frame.level === 1 ? 'Các bước câu chuyện' : 'Các phần của bài'}</h3>
                  <span className="type-body-s text-on-surface-variant">
                    {form.sections.length} phần
                    {frame.level === 1 && ` · cấp 1 thường ${LESSON_LIMITS.level1MinSteps}-${LESSON_LIMITS.level1MaxSteps} bước`}
                  </span>
                </div>
                {sectionsError && (
                  <p role="alert" className="mt-2 type-body-s text-danger">
                    {sectionsError}
                  </p>
                )}
                {form.sections.length === 0 ? (
                  <p
                    className={`mt-3 rounded-md border border-dashed p-4 type-body-s ${
                      sectionsError ? 'border-danger text-danger' : 'border-border-strong text-on-surface-variant'
                    }`}
                  >
                    Chưa có phần nào. Thêm một phần nội dung (hoặc bấm "Điền khung mẫu soạn tay") để tải ảnh, âm thanh, video và gắn mô hình 3D.
                  </p>
                ) : (
                  <ol className="mt-3 flex flex-col gap-3">
                    {form.sections.map((section, index) => (
                      <SectionCard
                        key={section.key}
                        section={section}
                        ordinal={ordinalOf(section, index)}
                        position={index}
                        total={form.sections.length}
                        frame={frame}
                        readOnly={readOnly || composing}
                        fieldErrors={{
                          ...errorsBySection.get(index),
                          ...(clientFieldErrors.sectionImages.get(index) ? { imageUrl: clientFieldErrors.sectionImages.get(index) } : {}),
                          ...(clientFieldErrors.sectionSourceCitations.get(index)
                            ? { sourceCitation: clientFieldErrors.sectionSourceCitations.get(index) }
                            : {}),
                        }}
                        events={events}
                        images={images}
                        heritages={resourceHeritages}
                        onChange={(patch) => setSection(section.key, patch)}
                        onMove={(delta) => setForm({ ...form, sections: moveItem(form.sections, index, delta) })}
                        onRemove={() => setForm({ ...form, sections: form.sections.filter((s) => s.key !== section.key) })}
                        onPickImage={() => setPickingKey(section.key)}
                        rewrite={{
                          lessonId: lesson.id,
                          quota: lesson.aiQuota,
                          disabled: busy,
                          onQuota: (aiQuota) => {
                            setLesson((current) => ({ ...current, aiQuota }));
                            void queryClient.invalidateQueries({ queryKey: queryKeys.aiQuota });
                          },
                        }}
                      />
                    ))}
                  </ol>
                )}
                {!readOnly && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {addableTypes(frame).map((type) => (
                      <Button
                        key={type}
                        variant="secondary"
                        size="sm"
                        disabled={composing || form.sections.length >= LESSON_LIMITS.maxSections}
                        onClick={() => addSection(type)}
                      >
                        <Icon name="plus" size={16} />
                        {addLabel(type, frame.level)}
                      </Button>
                    ))}
                    <span className="type-body-s text-on-surface-variant">
                      Thêm {frame.allowedTypes.map((t) => LESSON_SECTION_LABEL[t].toLocaleLowerCase('vi-VN')).join(', ')}; dùng nút mũi tên để sắp xếp.
                    </span>
                  </div>
                )}
              </div>

              <KeyPointsEditor
                points={form.keyPoints}
                readOnly={readOnly || composing}
                error={keyPointsError}
                itemErrors={clientFieldErrors.keyPointIndexes}
                onChange={(keyPoints) => setForm({ ...form, keyPoints })}
              />
            </div>
          </section>
        </div>

        <aside className="flex min-w-0 flex-col gap-6" aria-label="Lớp đã giao và bài kiểm tra">
          <section aria-labelledby="lop-da-giao" className="rounded-md border border-border bg-surface p-5">
            <h2 id="lop-da-giao" className="type-h3 text-on-surface">
              Lớp đã giao
            </h2>
            {assignments.length > 0 ? (
              <ul className="mt-3 flex flex-col gap-2" aria-label="Các lớp đã giao bài">
                {assignments.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 rounded-sm bg-surface-container-low px-3 py-2">
                    <span className="min-w-0">
                      <span className="block type-label text-on-surface">Lớp {a.className}</span>
                      <span className="block type-body-s text-on-surface-variant">
                        {a.openAt ? `Mở lúc ${formatDateTime(a.openAt)}` : 'Mở ngay'}
                        {a.dueAt ? ` · hạn ${formatDateTime(a.dueAt)}` : ''}
                      </span>
                    </span>
                    {a.accessCode ? (
                      <button
                        type="button"
                        className="shrink-0 rounded-xs px-1 hover:bg-surface-container-high"
                        aria-label={`Mã bài học của lớp ${a.className}`}
                        onClick={() =>
                          setCodeTarget({
                            title: lesson.title,
                            className: a.className,
                            accessCode: a.accessCode!,
                            notify: lesson.status === 'PUBLISHED' && a.canManage ? (message) => assignmentsApi.notify(a.id, message) : undefined,
                          })
                        }
                      >
                        <CodeDisplay code={a.accessCode} className="type-mono-label text-on-surface" />
                      </button>
                    ) : (
                      <span className="shrink-0 type-body-s text-on-surface-variant">Chưa có mã</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 type-body-s text-on-surface-variant">
                {lesson.status === 'PUBLISHED'
                  ? 'Bài đã xuất bản nhưng chưa giao lớp nào nên học sinh chưa mở được. Bấm "Giao cho lớp" để giao cho các lớp cùng khối; mỗi lớp có mã bài học riêng.'
                  : 'Sau khi xuất bản, thầy cô giao bài cho các lớp cùng khối; mỗi lớp có mã bài học riêng, giữ nguyên dù sửa bài hay lưu trữ rồi xuất bản lại.'}
              </p>
            )}
            {lesson.status === 'PUBLISHED' && (
              <Button variant="secondary" fullWidth className="mt-3" disabled={busy} onClick={() => setAssigning({ notice: null })}>
                <Icon name="users" size={16} />
                {assignments.length > 0 ? 'Quản lý lớp đã giao' : 'Giao cho lớp'}
              </Button>
            )}
          </section>

          <section aria-labelledby="dieu-kien" className="rounded-md border border-border bg-surface p-5">
            <h2 id="dieu-kien" className="type-h3 text-on-surface">
              Trước khi xuất bản
            </h2>
            {check.missing.length === 0 && publishedHeritages > 0 ? (
              <p className="mt-3 flex items-start gap-2 type-body-s text-on-surface">
                <Icon name="check" size={16} className="mt-0.5 shrink-0 text-success" />
                Bài đã đủ điều kiện xuất bản.
              </p>
            ) : (
              <div className="mt-3">
                <p className="type-body-s text-on-surface-variant">Bài còn thiếu:</p>
                <ul className="mt-1 list-disc pl-5 type-body-s text-on-surface">
                  {check.missing.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                  {publishedHeritages === 0 && <li>ít nhất một di sản đã xuất bản</li>}
                </ul>
              </div>
            )}
            <p className="mt-3 type-body-s text-on-surface-variant">
              Số từ, số bước, số mốc ngoài khoảng của cấp chỉ nhắc, không chặn xuất bản. Thầy cô nên đọc lại nội dung AI soạn trước khi dùng.
            </p>
          </section>

          <SampleLibraryBlock
            lesson={lesson}
            dirty={dirty}
            busy={busy}
            onChanged={(next, message) => {
              adopt(next);
              toast.success(message);
            }}
          />

          <section aria-labelledby="bai-kiem-tra" className="rounded-md border border-border bg-surface p-5">
            <h2 id="bai-kiem-tra" className="type-h3 text-on-surface">
              Bài kiểm tra của bài
            </h2>
            <p className="mt-3 type-body-m text-on-surface">
              {lesson.quizCount === 0 ? 'Bài học chưa có bài kiểm tra nào.' : `${lesson.quizCount} bài kiểm tra.`}
            </p>
            {quizzes.data && quizzes.data.items.length > 0 && (
              <ul className="mt-3 flex flex-col gap-2" aria-label="Các bài kiểm tra của bài">
                {quizzes.data.items.map((quiz) => (
                  <li key={quiz.id} className="flex items-center justify-between gap-3 type-body-s">
                    <TextLink to={PATHS.quiz(quiz.id)} className="min-w-0 font-medium">
                      {quiz.name}
                    </TextLink>
                    <span className="shrink-0 text-on-surface-variant">{quiz.status ? QUIZ_STATUS_LABEL[quiz.status] : ''}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3">
              <Button
                variant="secondary"
                size="sm"
                disabled={lesson.status === 'ARCHIVED' || !lesson.aiQuota.hasEffectivePlan}
                onClick={() => (dirty ? toast.error('Hãy lưu bài học trước khi tạo bài kiểm tra.') : setCreatingQuiz(true))}
              >
                <Icon name="plus" size={16} />
                Tạo bài kiểm tra
              </Button>
            </div>
            <p className="mt-2 type-body-s text-on-surface-variant">
              Bài đã có bài kiểm tra thì chỉ lưu trữ được, không xóa. Bài học còn bài kiểm tra đang mở thì chưa lưu trữ được.
            </p>
          </section>

          <p className="type-body-s text-on-surface-variant">
            Trạng thái: {lesson.status ? LESSON_STATUS_LABEL[lesson.status] : ''}.
          </p>
        </aside>
      </div>

      {pickingKey !== null && (
        <ImagePickerDialog
          materials={materials}
          currentUrl={form.sections.find((s) => s.key === pickingKey)?.imageUrl ?? ''}
          onPick={pickImage}
          onClose={() => setPickingKey(null)}
        />
      )}
      {codeTarget && <LessonCodeDialog target={codeTarget} onClose={() => setCodeTarget(null)} />}
      {assigning && (
        <AssignLessonDialog
          lesson={{
            id: lesson.id,
            title: lesson.title,
            grade: lesson.grade,
            subjectName: lesson.subjectName,
            gradeSubjectId: lesson.gradeSubjectId,
            status: lesson.status,
          }}
          notice={assigning.notice}
          onClose={() => {
            setAssigning(null);
            // Lấy lại chi tiết để khối "Lớp đã giao" và mô tả đầu trang theo các lớp mới.
            void lessonsApi.get(lessonId).then((r) => {
              if (!isDirty(form, saved) && !metaDirty) adopt(r.data);
              else setLesson((current) => ({ ...current, assignments: r.data.assignments, classId: r.data.classId, className: r.data.className }));
            });
          }}
        />
      )}
      <StudentPreviewDialog lessonId={lesson.id} open={previewing} onClose={() => setPreviewing(false)} />
      {creatingQuiz && (
        <CreateQuizDialog
          fixedLessonId={lesson.id}
          onCreated={(quiz, message) => {
            setCreatingQuiz(false);
            toast.success(message ?? MESSAGES.success('Tạo bài kiểm tra'));
            void queryClient.invalidateQueries({ queryKey: queryKeys.quizzes });
            void navigate(PATHS.quiz(quiz.id));
          }}
          onClose={() => setCreatingQuiz(false)}
        />
      )}
      {copying && (
        <DuplicateLessonDialog
          source={{
            id: lesson.id,
            title: lesson.title,
            gradeSubjectId: lesson.gradeSubjectId ?? 0,
            grade: lesson.grade,
            subjectName: lesson.subjectName ?? null,
            schoolLevel: lesson.schoolLevel,
            heritageCount: lesson.heritages.length,
            quizCount: lesson.quizCount,
            isPublished: lesson.status === 'PUBLISHED',
          }}
          onDone={(result) => {
            setCopying(false);
            toast.success(result.message);
            void queryClient.invalidateQueries({ queryKey: ['teacher', 'lessons', 'list'] });
            void navigate(`/giao-vien/bai-hoc/${result.lesson.id}`);
          }}
          onClose={() => setCopying(false)}
        />
      )}
      <ConfirmDialog
        open={confirmArchive}
        title={`Lưu trữ bài học "${lesson.title ?? ''}"?`}
        confirmLabel="Lưu trữ"
        confirming={archiveBusy}
        onConfirm={() => void archive()}
        onClose={() => setConfirmArchive(false)}
      >
        Bạn có chắc muốn lưu trữ bài học này? Học sinh {assignments.length > 0 ? `các lớp ${classNames}` : 'các lớp đã giao'} không mở được bài học bằng mã nữa;
        kết quả các bài đã làm vẫn được giữ.
      </ConfirmDialog>
      <ConfirmDialog
        open={confirmSave !== null}
        title="Bài đang ở thư viện bài mẫu"
        confirmLabel={confirmSave === 'publish' ? publishLabel : saveLabel}
        onConfirm={() => {
          const kind = confirmSave;
          setConfirmSave(null);
          if (kind === 'publish') void publish();
          else void save();
        }}
        onClose={() => setConfirmSave(null)}
      >
        Bài này đang ở thư viện bài mẫu. Nếu lưu thay đổi nội dung, bài sẽ chờ quản trị hệ thống duyệt lại và tạm thời giáo viên khác không thấy trong thư viện.
      </ConfirmDialog>
      <ConfirmDialog
        open={confirmCompose}
        title="Soạn lại nội dung bằng AI"
        confirmLabel="Soạn lại"
        confirming={composing}
        onConfirm={() => void compose()}
        onClose={() => setConfirmCompose(false)}
      >
        AI sẽ thay tóm tắt, ý chính và các phần đang có bằng một bản nháp mới; bản nháp chỉ được lưu khi thầy cô bấm "{saveLabel}". Mỗi lần soạn tính
        một lượt AI của trường.
      </ConfirmDialog>
      <ConfirmDialog
        open={confirmTemplate}
        title="Điền khung mẫu soạn tay"
        confirmLabel="Điền khung mẫu"
        onConfirm={applyManualTemplate}
        onClose={() => setConfirmTemplate(false)}
      >
        Khung mẫu sẽ thay tóm tắt, ý chính và các phần đang có bằng bộ khung chuẩn theo cấp (không tốn lượt AI). Thầy cô sửa tiếp nội dung rồi bấm
        "{saveLabel}".
      </ConfirmDialog>
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Rời khỏi trang soạn bài?"
        confirmLabel="Rời đi"
        tone="danger"
        onConfirm={() => blocker.state === 'blocked' && blocker.proceed()}
        onClose={() => blocker.state === 'blocked' && blocker.reset()}
      >
        Bài học còn thay đổi chưa lưu. Nếu rời đi, những thay đổi này sẽ mất.
      </ConfirmDialog>
    </AreaPage>
  );
}
