import type { AttemptQuestion, StudentAttempt, StudentLesson, StudentResource } from '@dsvhvn/dung-chung/api';
import { themeForLevel } from '@dsvhvn/dung-chung/theme';
import { I18nextProvider } from 'react-i18next';
import { Linking } from 'react-native';
import { act, create, type ReactTestInstance } from 'react-test-renderer';
import { createI18n } from '../i18n';
import type { AudioPlayerStatus } from '../speech/audioNarrator';
import { ThemeContext } from '../theme/ThemeProvider';
import { LevelThreeLesson } from './LevelLessons';
import { QuizRunner } from './QuizRunner';
import { resourcePageUrl, resourceRouteParams, ResourceList } from './Resources';

// Học liệu của câu hỏi và phần bài học trong app học sinh: ảnh kèm chữ thay thế, âm thanh phát đúng đoạn bằng trình phát giả, video và mô hình 3D mở màn hình
// học liệu (trang nhúng của web học tập), video trang ngoài mở trình duyệt; câu của máy chủ cũ không có `resources` vẫn hiện bình thường.

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }) }));
jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn(), getAvailableVoicesAsync: jest.fn(async () => []) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../state/AppProvider', () => ({ useServices: () => ({ studentApi: {} }), useApp: () => ({ language: 'vi', mode: 'student' }) }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function resource(id: number, overrides: Partial<StudentResource>): StudentResource {
  return { id, type: 'IMAGE', url: `https://kho.test/${id}`, posterUrl: null, altText: null, startSecond: null, endSecond: null, cameraOrbit: null, title: `Học liệu ${id}`, credit: null, embed: false, ...overrides };
}

const IMAGE = resource(1, { type: 'IMAGE', url: 'https://kho.test/ngo-mon.jpg', altText: 'Cổng Ngọ Môn nhìn từ phía trước', title: 'Ngọ Môn', credit: 'Ảnh: Bảo tàng' });
const AUDIO = resource(2, { type: 'AUDIO', url: '/files/am-thanh/chieng.mp3', title: 'Tiếng chiêng', startSecond: 30, endSecond: 65 });
const VIDEO = resource(3, { type: 'VIDEO', url: '/files/video/mua-roi.mp4', posterUrl: '/files/video/mua-roi.jpg', title: 'Múa rối nước', startSecond: 5, endSecond: 20 });
const MODEL = resource(4, { type: 'MODEL_3D', url: '/files/models/chua.glb', title: 'Chùa Một Cột', altText: 'Mô hình chùa Một Cột', cameraOrbit: '45deg 70deg 105%' });
const YOUTUBE = resource(5, { type: 'VIDEO', url: 'https://www.youtube.com/watch?v=abcDEF12345', title: 'Phim tư liệu', embed: true, startSecond: 10 });

async function render(element: React.ReactElement, level: 1 | 2 | 3 = 2) {
  const i18n = createI18n('vi');
  let tree!: ReturnType<typeof create>;
  await act(async () => {
    tree = create(
      <I18nextProvider i18n={i18n}>
        <ThemeContext.Provider value={themeForLevel(level)}>{element}</ThemeContext.Provider>
      </I18nextProvider>,
    );
  });
  const texts = () => tree.root.findAll((node) => (node.type as unknown) === 'Text').map((node) => [node.props.children].flat(3).join(''));
  const has = (text: string) => texts().some((item) => item.includes(text));
  const byLabel = (label: string) => tree.root.findAll((node: ReactTestInstance) => node.props.accessibilityLabel === label);
  const press = async (label: string) => {
    const found = tree.root.findAll((node: ReactTestInstance) => typeof node.props.onPress === 'function' && node.props.accessibilityLabel === label);
    if (found.length === 0) throw new Error(`Không thấy nút ${label}`);
    await act(async () => found[0]!.props.onPress());
  };
  return { tree, has, byLabel, press };
}

/** Trình phát giả: ghi lại các lệnh và cho test báo vị trí phát. */
function fakePlayer() {
  const calls: string[] = [];
  let report: (status: AudioPlayerStatus) => void = () => undefined;
  let createdWith: string | null = null;
  const factory = (url: string, onStatus: (status: AudioPlayerStatus) => void) => {
    createdWith = url;
    report = onStatus;
    return {
      play: () => calls.push('play'),
      pause: () => calls.push('pause'),
      seekTo: (ms: number) => calls.push(`seek ${ms}`),
      setRate: () => undefined,
      release: () => calls.push('release'),
    };
  };
  return { factory, calls, status: (positionMs: number) => act(() => report({ positionMs, finished: false, error: false })), url: () => createdWith };
}

beforeEach(() => mockPush.mockClear());

it('mô hình dựng bằng Three.js (không có tệp) gửi cấu hình sang trang nhúng ở phần sau dấu #', () => {
  const sceneConfigJson = '{"template":"citadel-gate","title":"Cổng thành"}';
  const params = resourceRouteParams(resource(6, { type: 'MODEL_3D', url: 'threejs://citadel-gate', title: 'Cổng thành', cameraOrbit: '45deg 70deg 105%', fileFormat: 'THREEJS', sceneConfigJson }));
  const url = new URL(resourcePageUrl(params)!);
  expect(url.searchParams.get('dinh-dang')).toBe('THREEJS');
  expect(url.searchParams.get('goc')).toBe('45deg 70deg 105%');
  expect(decodeURIComponent(url.hash)).toBe(`#canh=${sceneConfigJson}`);
  expect(resourcePageUrl({ ...params, canh: undefined })).toBeNull();
});

describe('học liệu trong app học sinh', () => {
  it('ảnh có chữ thay thế, tiêu đề và ghi công', async () => {
    const view = await render(<ResourceList resources={[IMAGE]} />);
    expect(view.byLabel('Cổng Ngọ Môn nhìn từ phía trước').length).toBeGreaterThan(0);
    expect(view.has('Ngọ Môn')).toBe(true);
    expect(view.has('Nguồn: Ảnh: Bảo tàng')).toBe(true);
  });

  it('âm thanh không tự phát, phát từ giây bắt đầu và dừng ở giây kết thúc', async () => {
    const player = fakePlayer();
    const view = await render(<ResourceList resources={[AUDIO]} createPlayer={player.factory} />);
    expect(player.url()).toBeNull();
    expect(view.has('Đoạn 0:30 - 1:05')).toBe(true);
    await view.press('Phát âm thanh: Tiếng chiêng');
    expect(player.url()).toBe('http://localhost:5080/files/am-thanh/chieng.mp3');
    expect(player.calls).toEqual(['seek 30000', 'play']);
    await player.status(40000);
    expect(player.calls).toEqual(['seek 30000', 'play']);
    await player.status(65000);
    expect(player.calls.at(-1)).toBe('pause');
    expect(view.byLabel('Phát âm thanh: Tiếng chiêng').length).toBeGreaterThan(0);
    // Phát lại sau khi dừng ở cuối đoạn: về đầu đoạn.
    await view.press('Phát âm thanh: Tiếng chiêng');
    expect(player.calls.slice(-2)).toEqual(['seek 30000', 'play']);
    await view.press('Tạm dừng âm thanh: Tiếng chiêng');
    expect(player.calls.at(-1)).toBe('pause');
    await act(async () => view.tree.unmount());
    expect(player.calls.at(-1)).toBe('release');
  });

  it('video và mô hình 3D mở màn hình học liệu với địa chỉ trang nhúng đúng', async () => {
    const view = await render(<ResourceList resources={[VIDEO, MODEL]} />);
    await view.press('Xem video: Múa rối nước');
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/hoc-lieu', params: resourceRouteParams(VIDEO) });
    const videoParams = mockPush.mock.calls[0][0].params;
    expect(videoParams).toMatchObject({ loai: 'VIDEO', tep: 'http://localhost:5080/files/video/mua-roi.mp4', anh: 'http://localhost:5080/files/video/mua-roi.jpg', tu: '5', den: '20' });
    const videoUrl = new URL(resourcePageUrl(videoParams)!);
    expect(videoUrl.pathname).toBe('/nhung/hoc-lieu');
    expect(videoUrl.searchParams.get('tep')).toBe('http://localhost:5080/files/video/mua-roi.mp4');
    expect(videoUrl.searchParams.get('tu')).toBe('5');

    await view.press('Xem mô hình 3D: Chùa Một Cột');
    const modelParams = mockPush.mock.calls[1][0].params;
    const modelUrl = new URL(resourcePageUrl(modelParams)!);
    expect(modelUrl.searchParams.get('loai')).toBe('MODEL_3D');
    expect(modelUrl.searchParams.get('goc')).toBe('45deg 70deg 105%');
    expect(modelUrl.searchParams.get('mo-ta')).toBe('Mô hình chùa Một Cột');
    expect(resourcePageUrl({ loai: 'AUDIO', tep: 'https://kho.test/a.mp3' })).toBeNull();
    expect(resourcePageUrl({ loai: 'VIDEO', tep: 'javascript:alert(1)' })).toBeNull();
  });

  it('video ở trang ngoài mở bằng trình duyệt', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const view = await render(<ResourceList resources={[YOUTUBE]} />);
    expect(view.has('Học liệu này mở ở trang ngoài.')).toBe(true);
    await view.press('Mở Phim tư liệu trong trình duyệt');
    expect(open).toHaveBeenCalledWith('https://www.youtube-nocookie.com/embed/abcDEF12345?start=10&rel=0');
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('không có học liệu (dữ liệu cũ) thì không vẽ gì', async () => {
    const view = await render(<ResourceList resources={undefined} />);
    expect(view.tree.toJSON()).toBeNull();
  });

  it('phần bài học cấp 3 hiện học liệu của phần', async () => {
    const lesson: StudentLesson = {
      id: 1,
      accessCode: 'BH12345A',
      title: 'Hoàng thành Thăng Long',
      className: '10A1',
      teacherName: 'Cô Linh',
      schoolLevel: 3,
      schoolLevelName: 'Cấp 3',
      layout: { layout: 'DOCUMENT', sequentialFlow: false, steps: [] },
      summary: 'Tóm tắt.',
      keyPoints: [],
      sections: [
        { type: 'READING', title: 'Phần một', body: 'Nội dung phần một.', imageUrl: null, image: null, milestoneYear: null, milestoneLabel: null, eventId: null, sourceCitation: null, sortOrder: 1, resources: [IMAGE] },
        { type: 'READING', title: 'Phần hai', body: 'Nội dung phần hai.', imageUrl: null, image: null, milestoneYear: null, milestoneLabel: null, eventId: null, sourceCitation: null, sortOrder: 2 },
      ],
      heritages: [],
      quizzes: [],
    };
    const view = await render(<LevelThreeLesson lesson={lesson} />, 3);
    expect(view.has('Nội dung phần hai.')).toBe(true);
    expect(view.byLabel('Cổng Ngọ Môn nhìn từ phía trước').length).toBeGreaterThan(0);
  });
});

function question(id: number, overrides: Partial<AttemptQuestion> = {}): AttemptQuestion {
  return {
    questionId: id,
    position: id,
    point: 1,
    questionType: 'SINGLE_CHOICE',
    typeName: 'Một đáp án đúng',
    content: `Câu hỏi số ${id}`,
    imageUrl: null,
    passage: null,
    passageSource: null,
    options: [
      { content: 'A', imageUrl: null },
      { content: 'B', imageUrl: null },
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
    ...overrides,
  };
}

function attemptOf(questions: AttemptQuestion[]): StudentAttempt {
  return {
    id: 7,
    quizId: 3,
    quizName: 'Bài kiểm tra',
    lessonId: 1,
    lessonTitle: 'Bài học',
    level: 2,
    layout: 'STANDARD',
    readAloud: false,
    practiceMode: false,
    showsClock: false,
    status: 'IN_PROGRESS',
    startedAt: new Date().toISOString(),
    deadline: null,
    remainingSeconds: null,
    serverTime: new Date().toISOString(),
    timeLimitMinutes: null,
    questionCount: questions.length,
    answeredCount: 0,
    totalPoint: questions.length,
    questions,
  } as StudentAttempt;
}

describe('học liệu khi làm bài', () => {
  it('câu có học liệu hiện học liệu, câu cũ không có trường vẫn làm được', async () => {
    const view = await render(<QuizRunner attempt={attemptOf([question(1, { resources: [IMAGE, AUDIO] }), question(2)])} onFinished={jest.fn()} onPause={jest.fn()} />);
    expect(view.has('Câu hỏi số 1')).toBe(true);
    expect(view.byLabel('Cổng Ngọ Môn nhìn từ phía trước').length).toBeGreaterThan(0);
    expect(view.byLabel('Phát âm thanh: Tiếng chiêng').length).toBeGreaterThan(0);
  });

  it('câu không có học liệu không hiện khối học liệu', async () => {
    const view = await render(<QuizRunner attempt={attemptOf([question(2)])} onFinished={jest.fn()} onPause={jest.fn()} />);
    expect(view.has('Câu hỏi số 2')).toBe(true);
    expect(view.byLabel('Học liệu')).toHaveLength(0);
  });
});
