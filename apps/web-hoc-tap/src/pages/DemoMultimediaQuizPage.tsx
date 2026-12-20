import { hasAnswer } from '@dsvhvn/dung-chung';
import type { AttemptQuestion, ModelFormat, QuestionSubmission, StudentQuestionReview, StudentResource } from '@dsvhvn/dung-chung/api';
import { LessonThemeScope } from '@dsvhvn/dung-chung/lesson';
import { THREEJS_TEMPLATE_OPTIONS } from '@dsvhvn/dung-chung/procedural3d';
import { Badge, Button, Icon, InlineMessage } from '@dsvhvn/dung-chung/ui';
import { useEffect, useMemo, useState } from 'react';
import { discoveryApi } from '../lib/api/client';
import { PassageBox, QuestionCard, QuestionGrid } from '../quiz/runnerParts';
import { QuestionReview } from '../quiz/QuestionReview';
import type { QuizLevel } from '../quiz/QuestionInput';

// Màn hình trình diễn cục bộ (chỉ bật ở môi trường DEV) để kiểm thử và tập demo luồng Quiz đa phương tiện
// (Ảnh phóng to, Âm thanh, Video, Mô hình 3D tải theo bấm nút, Tư liệu Cấp 3) mà không cần tạo bài kiểm tra thật. Dữ liệu mẫu cùng dạng học liệu của máy chủ.

function encodeBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

/** Tạo tệp WAV ngũ cung nhỏ gọn (offline) để trình phát <audio> chạy thật ngay khi chưa có mạng hoặc tệp MP3 từ Backend. */
function createPentatonicWavDataUri(): string {
  if (typeof btoa !== 'function') return '';
  const sampleRate = 8000;
  const notes = [293.66, 329.63, 392.0, 440.0, 523.25, 440.0]; // Ngũ cung D - E - G - A - C5 - A
  const noteDuration = 0.28;
  const totalSamples = Math.floor(sampleRate * noteDuration * notes.length);
  const buffer = new ArrayBuffer(44 + totalSamples);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + totalSamples, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  writeStr(36, 'data');
  view.setUint32(40, totalSamples, true);

  const samplesPerNote = Math.floor(sampleRate * noteDuration);
  for (let i = 0; i < totalSamples; i += 1) {
    const noteIndex = Math.min(notes.length - 1, Math.floor(i / samplesPerNote));
    const localIdx = i % samplesPerNote;
    const freq = notes[noteIndex]!;
    const env = Math.min(1, localIdx / 250) * Math.max(0, 1 - localIdx / samplesPerNote);
    const val = Math.round(128 + 48 * env * Math.sin((2 * Math.PI * freq * localIdx) / sampleRate));
    view.setUint8(44 + i, Math.max(0, Math.min(255, val)));
  }

  return `data:audio/wav;base64,${encodeBase64(new Uint8Array(buffer))}`;
}

function escapeXml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function createHeritagePosterDataUri(title: string, subtitle: string, bg: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg}"/><stop offset="100%" stop-color="#1e1b18"/></linearGradient></defs>
    <rect width="960" height="540" fill="url(#g)"/>
    <circle cx="780" cy="120" r="95" fill="rgba(255,215,128,0.16)"/>
    <path d="M120 430 L280 260 L440 380 L610 220 L840 430 Z" fill="rgba(255,255,255,0.1)"/>
    <rect x="64" y="340" width="832" height="140" rx="16" fill="rgba(0,0,0,0.45)"/>
    <text x="96" y="402" fill="#f9e6b3" font-family="sans-serif" font-size="34" font-weight="700">${escapeXml(title)}</text>
    <text x="96" y="446" fill="#e2d9c8" font-family="sans-serif" font-size="22">${escapeXml(subtitle)}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

interface LiveMediaOverride {
  heritageName: string | null;
  imageUrl: string | null;
  modelUrl: string | null;
  modelFormat: ModelFormat;
  modelSceneConfigJson: string | null;
  modelPosterUrl: string | null;
  modelCredit: string | null;
}

const DEFAULT_THREEJS_DEMO_CONFIG = JSON.stringify(THREEJS_TEMPLATE_OPTIONS[0]!.defaultConfig);

const SAMPLE_VIDEO_URL = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';

const CORRECT_INDEX: Record<number, number> = {
  9001: 1,
  9002: 0,
  9003: 0,
  9004: 2,
  9005: 1,
};

const EXPLANATIONS: Record<number, string> = {
  9001: 'Ngọ Môn là cổng chính phía Nam của Hoàng thành Huế, nổi bật với lầu Ngũ Phụng lợp ngói hoàng lưu ly dành cho nhà vua.',
  9002: 'Nhã nhạc cung đình Huế sử dụng hệ thống điệu thức ngũ cung đặc trưng và được UNESCO công nhận là Di sản Văn hóa Phi vật thể của nhân loại (2003).',
  9003: 'Đúng — không gian văn hóa Cồng chiêng Tây Nguyên gắn liền với đời sống cộng đồng, lễ hội và nghi lễ truyền thống của các dân tộc Tây Nguyên.',
  9004: 'Khi xoay mô hình 3D sẽ quan sát rõ các họa tiết văn hóa khắc nổi (chim Lạc, ngôi sao nhiều cánh ở tâm mặt trống đồng). Chế độ mở 3D theo bấm nút giúp trang Quiz không bị nặng khi mới mở.',
  9005: 'Theo tư liệu Đại Nam Nhất Thống Chí, vị trí quy hoạch kinh đô bám theo trục sông Hương — núi Ngự tạo thế phong thủy hài hòa.',
};

/** Học liệu mẫu đúng dạng máy chủ trả cho học sinh. */
function demoResource(fields: Pick<StudentResource, 'id' | 'type' | 'url' | 'title'> & Partial<StudentResource>): StudentResource {
  return { posterUrl: null, altText: null, startSecond: null, endSecond: null, cameraOrbit: null, credit: null, embed: false, ...fields };
}

function buildQuestions(audioUri: string, live: LiveMediaOverride): AttemptQuestion[] {
  const huePoster = live.imageUrl ?? createHeritagePosterDataUri('Ngọ Môn — Kinh thành Huế', 'Ảnh minh họa di sản (bấm để phóng to)', '#6b2d1b');
  const drumPoster = live.modelPosterUrl ?? createHeritagePosterDataUri('Mô hình 3D Di sản Việt Nam', 'Ảnh xem trước nhẹ — bấm nút 3D để tải & xoay', '#234236');
  const docPoster = createHeritagePosterDataUri('Tư liệu Kinh đô Huế & Sông Hương', 'Tư liệu lịch sử kết hợp hình ảnh', '#34304d');

  return [
    {
      questionId: 9001,
      position: 1,
      point: 2,
      questionType: 'SINGLE_CHOICE',
      typeName: 'Một đáp án đúng · Hình ảnh',
      content: 'Quan sát hình ảnh kiến trúc di sản trên: công trình nào gắn liền với lầu Ngũ Phụng tại Kinh thành Huế?',
      imageUrl: huePoster,
      passage: null,
      passageSource: null,
      options: [
        { content: 'Chùa Thiên Mụ', imageUrl: null },
        { content: 'Ngọ Môn Huế', imageUrl: null },
        { content: 'Lăng Tự Đức', imageUrl: null },
        { content: 'Phu Văn Lâu', imageUrl: null },
      ],
      leftItems: [],
      rightItems: [],
      items: [],
      blankCount: 0,
      wordBank: [],
      statements: [],
      partsTotal: 1,
      answered: false,
      answer: null,
      checked: false,
    },
    {
      questionId: 9002,
      position: 2,
      point: 2,
      questionType: 'SINGLE_CHOICE',
      typeName: 'Một đáp án đúng · Âm thanh',
      content: 'Hãy nghe đoạn âm thanh ngũ cung minh họa và cho biết loại hình nghệ thuật nào được UNESCO ghi danh năm 2003 tại Việt Nam?',
      imageUrl: null,
      resources: [demoResource({ id: 1, type: 'AUDIO', url: audioUri, title: 'Giai điệu ngũ cung minh họa' })],
      passage: null,
      passageSource: null,
      options: [
        { content: 'Nhã nhạc cung đình Huế', imageUrl: null },
        { content: 'Đờn ca tài tử Nam Bộ', imageUrl: null },
        { content: 'Quan họ Bắc Ninh', imageUrl: null },
        { content: 'Hát Xoan Phú Thọ', imageUrl: null },
      ],
      leftItems: [],
      rightItems: [],
      items: [],
      blankCount: 0,
      wordBank: [],
      statements: [],
      partsTotal: 1,
      answered: false,
      answer: null,
      checked: false,
    },
    {
      questionId: 9003,
      position: 3,
      point: 2,
      questionType: 'TRUE_FALSE',
      typeName: 'Đúng / Sai · Video tư liệu',
      content: 'Video tư liệu về di sản giúp người học quan sát trình diễn và không gian lễ hội. Nhận định sau đúng hay sai: Không gian văn hóa Cồng chiêng Tây Nguyên gắn với các nghi lễ cộng đồng?',
      imageUrl: null,
      resources: [demoResource({ id: 2, type: 'VIDEO', url: SAMPLE_VIDEO_URL, title: 'Video tư liệu di sản' })],
      passage: null,
      passageSource: null,
      options: [
        { content: 'Đúng', imageUrl: null },
        { content: 'Sai', imageUrl: null },
      ],
      leftItems: [],
      rightItems: [],
      items: [],
      blankCount: 0,
      wordBank: [],
      statements: [],
      partsTotal: 1,
      answered: false,
      answer: null,
      checked: false,
    },
    {
      questionId: 9004,
      position: 4,
      point: 2,
      questionType: 'SINGLE_CHOICE',
      typeName: 'Một đáp án đúng · Mô hình 3D nhẹ',
      content: 'Bấm "Mở & xoay mô hình 3D" để quan sát trực quan (chỉ tải tệp .glb khi học sinh bấm mở). Lợi ích lớn nhất của chế độ tải 3D theo tương tác trong bài Quiz là gì?',
      imageUrl: null,
      resources: [
        demoResource({
          id: 3,
          type: 'MODEL_3D',
          title: live.modelUrl && live.heritageName ? `${live.heritageName} (dữ liệu thật)` : 'Nhà bia & Bia Tiến sĩ Văn Miếu (Three.js nhẹ)',
          url: live.modelUrl ?? 'threejs://stele-pavilion',
          fileFormat: live.modelUrl ? live.modelFormat : 'THREEJS',
          sceneConfigJson: live.modelUrl ? live.modelSceneConfigJson : DEFAULT_THREEJS_DEMO_CONFIG,
          posterUrl: drumPoster,
          altText: 'Mô hình 3D của di sản để xoay và quan sát',
          credit: live.modelCredit ?? 'Chế độ tải 3D theo tương tác DiViet',
        }),
      ],
      passage: null,
      passageSource: null,
      options: [
        { content: 'Bắt buộc tải toàn bộ tệp 3D cùng lúc ngay khi mở bài thi', imageUrl: null },
        { content: 'Chỉ hiển thị chữ, không xoay được vật thể', imageUrl: null },
        { content: 'Trang Quiz mở nhanh nhẹn với ảnh poster, chỉ nạp .glb khi học sinh muốn xoay xem 3D', imageUrl: null },
        { content: 'Tắt hoàn toàn hình ảnh minh họa của di sản', imageUrl: null },
      ],
      leftItems: [],
      rightItems: [],
      items: [],
      blankCount: 0,
      wordBank: [],
      statements: [],
      partsTotal: 1,
      answered: false,
      answer: null,
      checked: false,
    },
    {
      questionId: 9005,
      position: 5,
      point: 2,
      questionType: 'SOURCE_READING',
      typeName: 'Đọc tư liệu · Lịch sử + Ảnh',
      content: 'Dựa vào đoạn tư liệu lịch sử và hình ảnh minh họa, yếu tố địa lý nào đóng vai trò tiền án và minh đường tự nhiên của Kinh thành Huế?',
      imageUrl: docPoster,
      passage:
        'Kinh thành Phú Xuân tọa lạc ở bờ Bắc sông Hương, phía trước lấy núi Ngự Bình làm bình phong, hai cồn Hến và Dã Viên làm Tả Thanh Long, Hữu Bạch Hổ chầu vào.',
      passageSource: 'Đại Nam Nhất Thống Chí — Quốc sử quán triều Nguyễn (lược trích)',
      options: [
        { content: 'Sông Hồng và núi Ba Vì', imageUrl: null },
        { content: 'Sông Hương và núi Ngự Bình', imageUrl: null },
        { content: 'Sông Thu Bồn và đèo Hải Vân', imageUrl: null },
        { content: 'Sông Sài Gòn và núi Bà Đen', imageUrl: null },
      ],
      leftItems: [],
      rightItems: [],
      items: [],
      blankCount: 0,
      wordBank: [],
      statements: [],
      partsTotal: 1,
      answered: false,
      answer: null,
      checked: false,
    },
  ];
}

async function fetchLiveHeritageMedia(signal?: AbortSignal): Promise<LiveMediaOverride> {
  const found = await discoveryApi.search({}, { page: 1, pageSize: 12 }, { signal });
  const withCover = found.items.find((item) => Boolean(item.thumbnailUrl));
  let modelHeritageName: string | null = null;
  let modelUrl: string | null = null;
  let modelFormat: ModelFormat = 'GLB';
  let modelSceneConfigJson: string | null = null;
  let modelPosterUrl: string | null = null;
  let modelCredit: string | null = null;

  for (const item of found.items.slice(0, 6)) {
    try {
      const model = await discoveryApi.model(item.slug, { signal });
      if (model.fileUrl || (model.fileFormat === 'THREEJS' && model.sceneConfigJson)) {
        modelHeritageName = model.title?.trim() || item.name;
        modelUrl = model.fileUrl || 'threejs://live';
        modelFormat = model.fileFormat ?? 'GLB';
        modelSceneConfigJson = model.sceneConfigJson ?? null;
        modelPosterUrl = model.posterUrl ?? item.thumbnailUrl;
        modelCredit = model.credit;
        break;
      }
    } catch {
      // Bỏ qua di sản chưa có mô hình 3D để tìm di sản tiếp theo.
    }
  }

  return {
    heritageName: modelHeritageName ?? withCover?.name ?? null,
    imageUrl: withCover?.thumbnailUrl ?? null,
    modelUrl,
    modelFormat,
    modelSceneConfigJson,
    modelPosterUrl: modelPosterUrl ?? withCover?.thumbnailUrl ?? null,
    modelCredit,
  };
}

export function DemoMultimediaQuizPage() {
  const audioUri = useMemo(() => createPentatonicWavDataUri(), []);
  const [level, setLevel] = useState<QuizLevel>(2);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, QuestionSubmission | null>>({});
  const [flaggedIds, setFlaggedIds] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [liveStatus, setLiveStatus] = useState<'idle' | 'loading' | 'loaded' | 'offline'>('idle');
  const [live, setLive] = useState<LiveMediaOverride>({
    heritageName: null,
    imageUrl: null,
    modelUrl: null,
    modelFormat: 'THREEJS',
    modelSceneConfigJson: null,
    modelPosterUrl: null,
    modelCredit: null,
  });

  const flaggedSet = useMemo(() => new Set(flaggedIds), [flaggedIds]);

  const loadLiveHeritageMedia = async () => {
    setLiveStatus('loading');
    try {
      const data = await fetchLiveHeritageMedia();
      setLive(data);
      setLiveStatus('loaded');
    } catch {
      setLiveStatus('offline');
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    fetchLiveHeritageMedia(controller.signal).then(
      (data) => {
        setLive(data);
        setLiveStatus('loaded');
      },
      () => {
        if (!controller.signal.aborted) setLiveStatus('offline');
      },
    );
    return () => controller.abort();
  }, []);

  const questions = useMemo(() => buildQuestions(audioUri, live), [audioUri, live]);
  const question = questions[index]!;
  const answeredCount = questions.filter((q) => hasAnswer(q, answers[q.questionId] ?? null)).length;

  const reviews: StudentQuestionReview[] = useMemo(
    () =>
      questions.map((q) => {
        const answer = answers[q.questionId] ?? null;
        const answered = hasAnswer(q, answer);
        const correctIdx = CORRECT_INDEX[q.questionId] ?? 0;
        const isCorrect = answered && answer?.selectedIndex === correctIdx;
        return {
          question: {
            ...q,
            answered,
            answer,
          },
          correctAnswer: { selectedIndex: correctIdx },
          explanation: EXPLANATIONS[q.questionId] ?? null,
          isCorrect,
          partsCorrect: isCorrect ? 1 : 0,
          partsTotal: 1,
          pointEarned: isCorrect ? (q.point ?? 2) : 0,
        };
      }),
    [answers, questions],
  );

  const totalEarned = reviews.reduce((sum, r) => sum + (r.pointEarned ?? 0), 0);
  const totalPoints = questions.reduce((sum, q) => sum + (q.point ?? 0), 0);

  return (
    <LessonThemeScope level={level}>
      <section className="min-h-dvh bg-background pb-12" data-bo-cuc={level === 3 ? 'cap-3' : 'cap-2'}>
        <title>Thử nghiệm Quiz Đa Phương Tiện · DiViet (DEV)</title>
        <header className="border-b border-border bg-surface">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 py-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="warning">Bản xem trước DEV (không lưu dữ liệu)</Badge>
                <Badge tone={liveStatus === 'loaded' ? 'success' : 'neutral'}>
                  {liveStatus === 'loaded' ? 'Đã ghép ảnh/3D từ API công khai' : 'Dữ liệu mẫu cục bộ + SVG/WAV'}
                </Badge>
              </div>
              <h1 className="mt-2 type-h2 text-on-surface">Quiz Đa Phương Tiện DiViet (Ảnh · Âm thanh · Video · 3D nhẹ)</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant={level === 2 ? 'primary' : 'secondary'} size="sm" onClick={() => setLevel(2)}>
                Bố cục Cấp 2 (THCS)
              </Button>
              <Button variant={level === 3 ? 'primary' : 'secondary'} size="sm" onClick={() => setLevel(3)}>
                Bố cục Cấp 3 (THPT)
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void loadLiveHeritageMedia()}>
                <Icon name="refresh" size={16} />
                Nạp lại 3D/Ảnh API
              </Button>
            </div>
          </div>
        </header>

        <div className="mx-auto mt-5 flex max-w-[1200px] flex-col gap-5 px-4">
          <InlineMessage tone="info">
            Đây là màn hình thử nghiệm dùng trực tiếp component thật của hệ thống: phóng to ảnh (Lightbox), phát âm thanh, phát video, và mở mô hình 3D chỉ khi người học bấm nút để không làm chậm trang Quiz.
          </InlineMessage>

          {!submitted ? (
            level === 3 ? (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface px-4 py-3">
                  <QuestionGrid questions={questions} answers={answers} flagged={flaggedSet} current={index} onGo={setIndex} />
                  <div className="flex items-center gap-3">
                    <span className="type-body-s text-on-surface-variant">
                      Đã chọn {answeredCount}/{questions.length} câu
                    </span>
                    <Button onClick={() => setSubmitted(true)}>Nộp bài thử</Button>
                  </div>
                </div>
                <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_1fr]">
                  {question.passage ? (
                    <aside className="lg:sticky lg:top-4 lg:self-start">
                      <PassageBox question={question} />
                    </aside>
                  ) : (
                    <aside className="rounded-md border border-dashed border-border bg-surface-container-low p-4 type-body-s text-on-surface-variant lg:self-start">
                      Cột tư liệu Cấp 3 (khi gặp câu đọc hiểu sử liệu, văn bản gốc tự ghim ở đây bên cạnh câu hỏi).
                    </aside>
                  )}
                  <div className="flex min-w-0 flex-col gap-4">
                    <QuestionCard
                      key={question.questionId}
                      question={question}
                      index={index}
                      total={questions.length}
                      level={3}
                      answer={answers[question.questionId] ?? null}
                      onChange={(ans) => setAnswers((prev) => ({ ...prev, [question.questionId]: ans }))}
                      readAloud={false}
                      inlinePassage={false}
                      aside={
                        <Button
                          variant={flaggedSet.has(question.questionId) ? 'primary' : 'secondary'}
                          size="sm"
                          onClick={() =>
                            setFlaggedIds((prev) =>
                              prev.includes(question.questionId) ? prev.filter((id) => id !== question.questionId) : [...prev, question.questionId],
                            )
                          }
                        >
                          {flaggedSet.has(question.questionId) ? 'Đã đánh dấu xem lại' : 'Đánh dấu xem lại'}
                        </Button>
                      }
                    />
                    <div className="flex justify-between">
                      <Button variant="secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>
                        Câu trước
                      </Button>
                      <Button disabled={index === questions.length - 1} onClick={() => setIndex(index + 1)}>
                        Câu sau
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
                <div className="flex min-w-0 flex-col gap-4">
                  <QuestionCard
                    key={question.questionId}
                    question={question}
                    index={index}
                    total={questions.length}
                    level={2}
                    answer={answers[question.questionId] ?? null}
                    onChange={(ans) => setAnswers((prev) => ({ ...prev, [question.questionId]: ans }))}
                    readAloud={false}
                  />
                  <div className="flex items-center justify-between gap-3">
                    <Button variant="secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>
                      Câu trước
                    </Button>
                    <Button onClick={() => (index < questions.length - 1 ? setIndex(index + 1) : setSubmitted(true))}>
                      {index < questions.length - 1 ? 'Câu sau' : 'Nộp bài thử'}
                    </Button>
                  </div>
                </div>
                <aside className="h-fit rounded-md border border-border bg-surface p-5 lg:sticky lg:top-4">
                  <h2 className="type-label text-on-surface">Bảng số câu ({answeredCount}/{questions.length})</h2>
                  <QuestionGrid className="mt-4" questions={questions} answers={answers} current={index} onGo={setIndex} />
                  <Button className="mt-4 w-full" onClick={() => setSubmitted(true)}>
                    Nộp bài & chấm điểm thử
                  </Button>
                </aside>
              </div>
            )
          ) : (
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-surface p-5">
                <div>
                  <p className="type-label text-on-surface-variant">Kết quả chấm thử trên máy trạm</p>
                  <h2 className="mt-1 type-h2 text-on-surface">
                    Điểm: {totalEarned} / {totalPoints} điểm
                  </h2>
                </div>
                <Button
                  onClick={() => {
                    setSubmitted(false);
                    setIndex(0);
                  }}
                >
                  Làm lại bài thử
                </Button>
              </div>
              {reviews.map((review, i) => (
                <QuestionReview key={review.question.questionId} review={review} index={i} total={reviews.length} level={level} />
              ))}
            </div>
          )}
        </div>
      </section>
    </LessonThemeScope>
  );
}
