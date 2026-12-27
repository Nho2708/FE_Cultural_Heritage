import { cn, focusFirstInvalid, splitApiError } from '@dsvhvn/dung-chung';
import { HERITAGE_TYPE_LABEL } from '@dsvhvn/dung-chung';
import type { ClassRoom, CurriculumTopic, HeritageCard, HeritageType, LessonDetail } from '@dsvhvn/dung-chung/api';
import { Button, EmptyState, ErrorState, Icon, InlineMessage, LoadingState, Modal, Pagination, SelectField, TextField } from '@dsvhvn/dung-chung/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import { teacherCurriculumApi } from '../../lib/api/curriculumEndpoints';
import { lessonsApi, publishedHeritagesApi } from '../../lib/api/lessonEndpoints';
import { queryKeys } from '../../lib/api/queryKeys';
import { LevelBadge } from '../classroom/ClassFields';
import { fileUrl } from '../../lib/fileUrl';
import { GradeSubjectSelect } from './GradeSubjectSelect';
import { defaultGradeSubject, findGradeSubject, useGradeCatalog } from './gradeSubjects';
import { TopicPicker } from './TopicPicker';
import { useGradeSubjectTopics } from './topics';

// Tạo bài học (hộp thoại hai bước): chọn môn học của khối, rồi chọn 1-10 di sản đã xuất bản và đặt tiêu đề. Bài soạn một lần cho một môn
// của một khối rồi giao cho nhiều lớp sau khi xuất bản (mỗi lớp một mã); cấp của bài là cấp của khối nên không có ô chọn cấp.
// Mở từ Chi tiết lớp hoặc gợi ý ôn tập của lớp thì môn của khối của lớp được chọn sẵn (vẫn đổi được).
// Bước chọn di sản có ô "Chủ đề chương trình" của môn học của khối đã chọn: chọn chủ đề thì danh sách di sản là di sản của chủ đề và chủ đề
// được lưu làm chủ đề chính của bài; chủ đề "Địa phương em" nhắc chọn tỉnh và giữ danh sách thường; môn không có chủ đề thì ẩn ô.
// Tạo xong chuyển sang màn hình Soạn bài học. Trường hết gói thì máy chủ từ chối (422) và câu đó hiện ngay trong hộp thoại.

const MAX_HERITAGES = 10;
const PAGE_SIZE = 12;

interface CreateLessonDialogProps {
  /** Lớp đang xem (Chi tiết lớp, gợi ý ôn tập): chọn sẵn môn của khối của lớp và nhắc giao bài cho lớp sau khi xuất bản. */
  forClass?: ClassRoom;
  /** Di sản chọn sẵn (tạo bài ôn tập từ gợi ý cho lớp); giáo viên vẫn bỏ hoặc thêm được. */
  initialHeritages?: HeritageCard[];
  /** Tiêu đề điền sẵn (ví dụ "Ôn tập: …"). */
  initialTitle?: string;
  onCreated: (lesson: LessonDetail, message: string | null) => void;
  onClose: () => void;
}

type Step = 'subject' | 'heritage';

function Steps({ step }: { step: Step }) {
  const items: Array<{ id: Step; label: string }> = [
    { id: 'subject', label: 'Chọn môn học của khối' },
    { id: 'heritage', label: 'Chọn di sản' },
  ];
  return (
    <ol className="mb-5 flex items-center gap-3 type-body-s" aria-label="Các bước">
      {items.map((item, index) => {
        const done = item.id === 'subject' && step === 'heritage';
        const current = item.id === step;
        return (
          <li key={item.id} className="flex items-center gap-3" aria-current={current ? 'step' : undefined}>
            {index > 0 && <span aria-hidden="true" className="h-px w-10 bg-border-strong" />}
            <span
              className={cn(
                'flex size-7 items-center justify-center rounded-full type-label',
                done ? 'bg-success text-on-success' : current ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-on-surface-variant',
              )}
            >
              {done ? <Icon name="check" size={14} /> : index + 1}
            </span>
            <span className={current ? 'type-label text-on-surface' : 'text-on-surface-variant'}>{item.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function HeritageOption({ card, checked, onToggle }: { card: HeritageCard; checked: boolean; onToggle: (card: HeritageCard) => void }) {
  return (
    <li>
      <label
        htmlFor={`di-san-${card.id}`}
        className={cn(
          'flex h-full cursor-pointer flex-col overflow-hidden rounded-md border',
          checked ? 'border-2 border-primary' : 'border-border hover:bg-surface-container-low',
        )}
      >
        {card.thumbnailUrl ? (
          <img src={fileUrl(card.thumbnailUrl) ?? ''} alt="" loading="lazy" className="h-28 w-full object-cover" />
        ) : (
          <span className="flex h-28 w-full items-center justify-center bg-image-placeholder text-on-surface-variant">
            <Icon name="book-open" size={28} />
          </span>
        )}
        <span className="flex flex-1 flex-col gap-1 p-3">
          <span className="flex items-start gap-2">
            <input id={`di-san-${card.id}`} type="checkbox" checked={checked} onChange={() => onToggle(card)} className="mt-1" aria-label={card.name} />
            <span className="type-label text-on-surface">{card.name}</span>
          </span>
          <span className="type-body-s text-on-surface-variant">
            {[card.provinceName, card.heritageType ? HERITAGE_TYPE_LABEL[card.heritageType] : null].filter(Boolean).join(' · ')}
          </span>
        </span>
      </label>
    </li>
  );
}

/** Di sản đã xuất bản của một chủ đề: tải một lần, lọc theo tên ngay trên trang. */
function TopicHeritageList({
  topic,
  selected,
  onToggle,
}: {
  topic: CurriculumTopic;
  selected: Map<number, HeritageCard>;
  onToggle: (card: HeritageCard) => void;
}) {
  const [keyword, setKeyword] = useState('');
  const list = useQuery({
    queryKey: queryKeys.teacherTopicHeritages(topic.id),
    queryFn: () => teacherCurriculumApi.heritages(topic.id).then((r) => r.data),
    staleTime: 5 * 60_000,
  });
  const normalized = keyword.trim().toLocaleLowerCase('vi-VN');
  const all = list.data?.items ?? [];
  const items = normalized ? all.filter((c) => c.name.toLocaleLowerCase('vi-VN').includes(normalized)) : all;

  return (
    <div>
      <h3 className="type-h4 text-on-surface">Di sản của chủ đề "{topic.title}"</h3>
      <div className="mt-3 dsvmd:max-w-sm">
        <TextField label="Tìm trong các di sản của chủ đề"
          onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} type="search" value={keyword} onChange={(e) => setKeyword(e.target.value)} />
      </div>
      <div className="mt-4">
        {list.isPending ? (
          <LoadingState rows={2} />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState icon="search" title={all.length === 0 ? 'Chủ đề này chưa có di sản đã xuất bản.' : 'Không tìm thấy di sản phù hợp trong chủ đề.'} />
        ) : (
          <>
            <p className="mb-3 type-body-s text-on-surface-variant">{items.length} di sản đã xuất bản của chủ đề · chọn được nhiều di sản</p>
            <ul className="grid gap-3 dsvsm:grid-cols-2 dsvmd:grid-cols-3">
              {items.map((card) => (
                <HeritageOption key={card.id} card={card} checked={selected.has(card.id)} onToggle={onToggle} />
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

function HeritageGrid({
  level,
  selected,
  onToggle,
}: {
  /** Cấp học của bài: chỉ hiện di sản được cấp phép giảng dạy cho cấp này. */
  level: number | undefined;
  selected: Map<number, HeritageCard>;
  onToggle: (card: HeritageCard) => void;
}) {
  const [keyword, setKeyword] = useState('');
  const [provinceId, setProvinceId] = useState('');
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const trimmed = keyword.trim();
  const filter = {
    keyword: trimmed.length >= 2 ? trimmed : undefined,
    provinceId: provinceId === '' ? undefined : Number(provinceId),
    heritageType: (type || undefined) as HeritageType | undefined,
    teachingLevel: level,
  };

  const catalog = useQuery({
    queryKey: queryKeys.discoveryFilters,
    queryFn: ({ signal }) => publishedHeritagesApi.filters({ signal }),
    staleTime: 60 * 60_000,
  });
  const list = useQuery({
    queryKey: queryKeys.publishedHeritages({ ...filter, page }),
    queryFn: ({ signal }) => publishedHeritagesApi.search(filter, { page, pageSize: PAGE_SIZE }, { signal }),
    placeholderData: keepPreviousData,
  });

  const reset = (apply: () => void) => {
    apply();
    setPage(1);
  };
  const items = list.data?.items ?? [];

  return (
    <div>
      <h3 className="type-h4 text-on-surface">Chọn di sản cho bài học</h3>
      <div className="mt-3 grid gap-3 dsvmd:grid-cols-[1.4fr_1fr_1fr]">
        <TextField
          label="Tìm di sản theo tên"
          // Danh sách tự lọc khi gõ: Enter ở ô tìm không được gửi biểu mẫu đang chứa nó.
          onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
          type="search"
          value={keyword}
          onChange={(e) => reset(() => setKeyword(e.target.value))}
          placeholder="Nhập ít nhất 2 ký tự"
        />
        <SelectField
          label="Tỉnh"
          value={provinceId}
          onChange={(e) => reset(() => setProvinceId(e.target.value))}
          options={[
            { value: '', label: 'Tất cả tỉnh' },
            ...(catalog.data?.provinces ?? []).map((p) => ({ value: String(p.id), label: p.name ?? '' })),
          ]}
        />
        <SelectField
          label="Loại"
          value={type}
          onChange={(e) => reset(() => setType(e.target.value))}
          options={[
            { value: '', label: 'Tất cả loại' },
            ...(Object.entries(HERITAGE_TYPE_LABEL) as Array<[HeritageType, string]>).map(([value, label]) => ({ value, label })),
          ]}
        />
      </div>

      <div className="mt-4">
        {list.isPending ? (
          <LoadingState rows={2} />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState icon="search" title="Không tìm thấy di sản đã xuất bản phù hợp." />
        ) : (
          <>
            <p className="mb-3 type-body-s text-on-surface-variant">
              Hiển thị {items.length} trên {list.data.totalItems} di sản đã xuất bản · chọn được nhiều di sản
            </p>
            <ul className="grid gap-3 dsvsm:grid-cols-2 dsvmd:grid-cols-3">
              {items.map((card) => (
                <HeritageOption key={card.id} card={card} checked={selected.has(card.id)} onToggle={onToggle} />
              ))}
            </ul>
            <Pagination
              label="di sản"
              page={list.data.page}
              pageSize={list.data.pageSize}
              totalItems={list.data.totalItems}
              totalPages={list.data.totalPages}
              onChange={setPage}
            />
          </>
        )}
      </div>
    </div>
  );
}

export function CreateLessonDialog({ forClass, initialHeritages, initialTitle, onCreated, onClose }: CreateLessonDialogProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState<Step>('subject');
  /** `undefined`: thầy cô chưa chọn, dùng môn chọn sẵn theo lớp đang xem. */
  const [picked, setPicked] = useState<number | null | undefined>(undefined);
  const [selected, setSelected] = useState<Map<number, HeritageCard>>(
    () => new Map((initialHeritages ?? []).slice(0, MAX_HERITAGES).map((card) => [card.id, card])),
  );
  const [topicId, setTopicId] = useState<number | null>(null);
  const [title, setTitle] = useState(initialTitle ?? '');
  const [titleTouched, setTitleTouched] = useState(initialTitle !== undefined);
  const [errors, setErrors] = useState<{ title?: string; heritageIds?: string; gradeSubjectId?: string; curriculumTopicId?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Mở từ một lớp: chọn sẵn môn đầu tiên của khối của lớp khi danh mục đã tải.
  const catalog = useGradeCatalog();
  const preset = forClass ? defaultGradeSubject(catalog.data, [forClass.grade]) : null;
  const gradeSubjectId = picked === undefined ? preset : picked;
  const chosen = findGradeSubject(catalog.data, gradeSubjectId);

  // Chủ đề của môn học của khối đã chọn; lỗi hoặc môn không có chủ đề thì danh sách rỗng và ô chọn ẩn.
  const subjectTopics = useGradeSubjectTopics(step === 'heritage' ? gradeSubjectId : null);
  const topics = subjectTopics.data ?? [];
  const topic = topics.find((t) => t.id === topicId) ?? null;

  const toggle = (card: HeritageCard) =>
    setSelected((current) => {
      const next = new Map(current);
      if (next.has(card.id)) next.delete(card.id);
      else if (next.size < MAX_HERITAGES) next.set(card.id, card);
      // Tiêu đề gợi ý theo di sản đầu tiên cho tới khi giáo viên tự gõ.
      if (!titleTouched) setTitle([...next.values()][0]?.name ?? '');
      return next;
    });

  const goNext = () => {
    if (gradeSubjectId === null) {
      setErrors({ gradeSubjectId: 'Vui lòng chọn môn học của khối.' });
      return;
    }
    setErrors({});
    setStep('heritage');
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const found: typeof errors = {};
    if (title.trim() === '') found.title = 'Vui lòng nhập tiêu đề bài học.';
    else if (title.trim().length > 255) found.title = 'Tiêu đề bài học không hợp lệ: tối đa 255 ký tự.';
    if (selected.size === 0) found.heritageIds = 'Vui lòng chọn ít nhất một di sản.';
    setErrors(found);
    if (Object.keys(found).length > 0 || gradeSubjectId === null) return focusFirstInvalid(formRef.current);

    setSaving(true);
    try {
      const { data, message } = await lessonsApi.create({
        gradeSubjectId,
        title: title.trim(),
        heritageIds: [...selected.keys()],
        ...(topicId !== null ? { curriculumTopicId: topicId } : {}),
      });
      onCreated(data, message);
    } catch (err) {
      const failure = splitApiError<'title' | 'heritageIds' | 'gradeSubjectId' | 'curriculumTopicId'>(err, [
        'title',
        'heritageIds',
        'gradeSubjectId',
        'curriculumTopicId',
      ]);
      // Lỗi ở môn học của khối nằm ở bước 1: hiện ở đầu hộp thoại để thầy cô quay lại chọn.
      setErrors(failure.fields);
      setFormError(failure.form ?? failure.fields.gradeSubjectId ?? failure.fields.curriculumTopicId ?? null);
      focusFirstInvalid(formRef.current);
    } finally {
      setSaving(false);
    }
  };

  const subjectLabel = chosen ? `Khối ${chosen.grade} · ${chosen.subjectName}` : '';

  return (
    <Modal
      open
      title="Tạo bài học"
      description="Bài học soạn một lần cho một môn học của một khối. Sau khi xuất bản, thầy cô giao bài cho các lớp; mỗi lớp có mã bài học riêng."
      size="wide"
      busy={saving}
      onClose={onClose}
    >
      <Steps step={step} />
      <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-5">
        {formError && <InlineMessage tone="danger">{formError}</InlineMessage>}

        {step === 'subject' && (
          <>
            <fieldset className="flex flex-col gap-3">
              <legend className="type-h4 text-on-surface">Bước 1 · Chọn môn học của khối</legend>
              <GradeSubjectSelect
                value={gradeSubjectId}
                error={errors.gradeSubjectId}
                hint="Các khối có lớp thầy cô đang dạy đứng đầu danh sách. Giao diện bài học của học sinh theo cấp của khối đã chọn."
                onChange={(id) => {
                  setPicked(id);
                  setTopicId(null);
                  setErrors({});
                }}
              />
              {forClass && (
                <p className="type-body-s text-on-surface-variant">
                  Mở từ lớp {forClass.name}: sau khi xuất bản, bấm "Giao cho lớp" để giao bài cho lớp {forClass.name} và các lớp khác cùng khối.
                </p>
              )}
            </fieldset>
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={onClose}>
                Hủy
              </Button>
              <Button onClick={goNext}>Tiếp tục</Button>
            </div>
          </>
        )}

        {step === 'heritage' && (
          <>
            {chosen && (
              <div className="flex items-center gap-3 rounded-md bg-surface-container-low px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="type-label text-on-surface">{subjectLabel}</p>
                  <p className="type-body-s text-on-surface-variant">Bài chưa giao lớp nào; giao cho lớp sau khi xuất bản.</p>
                </div>
                <LevelBadge level={chosen.schoolLevel as ClassRoom['schoolLevel']} />
              </div>
            )}
            <TextField
              label="Tiêu đề bài học"
              name="title"
              value={title}
              maxLength={255}
              autoComplete="off"
              onChange={(e) => {
                setTitleTouched(true);
                setTitle(e.target.value);
              }}
              error={errors.title}
              hint="Tối đa 255 ký tự."
            />
            {chosen && topics.length > 0 && (
              <TopicPicker label={subjectLabel} topics={topics} value={topicId} onChange={(t) => setTopicId(t?.id ?? null)} />
            )}
            {topic && !topic.localProvince ? (
              <TopicHeritageList key={topic.id} topic={topic} selected={selected} onToggle={toggle} />
            ) : (
              <HeritageGrid level={chosen?.schoolLevel} selected={selected} onToggle={toggle} />
            )}
            {errors.heritageIds && (
              <p role="alert" className="type-body-s text-danger">
                {errors.heritageIds}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
              <p className="min-w-0 flex-1 type-body-s text-on-surface-variant" aria-live="polite">
                <strong className="text-on-surface">{`Đã chọn ${selected.size} di sản`}</strong>
                {selected.size > 0 && ` · ${[...selected.values()].map((c) => c.name).join(', ')}`}
                {selected.size >= MAX_HERITAGES && ' · đã đủ 10 di sản'}
              </p>
              <Button variant="secondary" onClick={() => setStep('subject')} disabled={saving}>
                Quay lại
              </Button>
              <Button type="submit" loading={saving}>
                Tạo bài học
              </Button>
            </div>
          </>
        )}
      </form>
    </Modal>
  );
}
