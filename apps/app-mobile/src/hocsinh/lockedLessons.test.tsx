import { ApiError, LESSON_GATE_CODES, type StudentPlanLesson } from '@dsvhvn/dung-chung/api';
import { act, type ReactTestInstance } from 'react-test-renderer';
import EnterCode from '../../app/(hoc-sinh)/nhap-ma';
import { LevelOneHome, type LevelOneHomeProps } from './levelOne/LevelOneHome';
import { classLesson, renderLevelOne, studentHome } from './levelOne/testKit';
import { PlanLessons } from './PlanLessons';

// Bài học theo kế hoạch dạy học: bài cần học xong bài trước hoặc chưa tới giờ mở có ổ khóa, lời nhắc và không bấm được; mã của bài đang khóa
// mở ra câu của máy chủ ở khung nhắc thường, không phải lỗi nhập sai mã.

const mockLessonByCode = jest.fn();
const mockPush = jest.fn();
jest.mock('../motion/useReducedMotion', () => ({ useReducedMotion: () => true }));
jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn(), getAvailableVoicesAsync: jest.fn(async () => []) }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
  useFocusEffect: () => undefined,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../state/AppProvider', () => ({
  useServices: () => ({ studentApi: { lessonByCode: mockLessonByCode } }),
  useAuth: () => ({ session: { user: { id: 7 } } }),
}));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ setQueryData: jest.fn() }) }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function planLesson(id: number, overrides: Partial<StudentPlanLesson> = {}): StudentPlanLesson {
  return {
    lessonId: id,
    title: `Bài ${id}`,
    accessCode: null,
    sortOrder: id,
    requiresPrevious: false,
    completed: false,
    locked: false,
    previousLessonTitle: null,
    openAt: null,
    dueAt: null,
    notOpenYet: false,
    ...overrides,
  };
}

function levelOneProps(overrides: Partial<LevelOneHomeProps> = {}): LevelOneHomeProps {
  return {
    home: studentHome(),
    schoolName: null,
    refreshing: false,
    onRefresh: jest.fn(),
    onOpenLesson: jest.fn(),
    onPlayOn: jest.fn(),
    onAlbum: jest.fn(),
    onEnterCode: jest.fn(),
    ...overrides,
  };
}

describe('bài theo kế hoạch ở trang học cấp 2, 3', () => {
  it('xếp theo thứ tự kế hoạch; bài khóa có lời nhắc bài trước và không có nút mở', async () => {
    const onOpen = jest.fn();
    const view = await renderLevelOne(
      <PlanLessons
        level={2}
        onOpen={onOpen}
        lessons={[
          planLesson(2, { title: 'Văn Miếu', sortOrder: 2, locked: true, requiresPrevious: true, previousLessonTitle: 'Hoàng thành Thăng Long' }),
          planLesson(1, { title: 'Hoàng thành Thăng Long', sortOrder: 1, accessCode: 'BH111111' }),
        ]}
      />,
    );
    const titles = view.texts().filter((text) => text === 'Văn Miếu' || text === 'Hoàng thành Thăng Long');
    expect(titles).toEqual(['Hoàng thành Thăng Long', 'Văn Miếu']);
    expect(view.has('Học xong bài "Hoàng thành Thăng Long" trước để mở')).toBe(true);
    await view.press('Mở bài');
    expect(onOpen).toHaveBeenCalledWith('BH111111');
    // Chỉ bài mở được có nút; bài khóa không có "Mở bài" hay "Nhập mã bài học".
    expect(view.texts().filter((text) => text === 'Mở bài' || text === 'Nhập mã bài học')).toEqual(['Mở bài']);
  });

  it('máy chủ cũ không trả kế hoạch: không hiện gì', async () => {
    const view = await renderLevelOne(<PlanLessons level={3} onOpen={jest.fn()} lessons={undefined} />);
    expect(view.texts()).toEqual([]);
  });
});

describe('con đường cấp 1 có bài khóa', () => {
  it('trạm khóa có lời nhắc và không bấm được; bài nên học là bài mở được', async () => {
    const p = levelOneProps({
      home: studentHome({
        classLessons: [classLesson(1, { title: 'Bánh chưng ngày Tết' }), classLesson(2, { title: 'Chùa Một Cột', locked: true, previousLessonTitle: 'Bánh chưng ngày Tết' })],
      }),
    });
    const view = await renderLevelOne(<LevelOneHome {...p} />);
    await view.layout('Con đường học của em', 328);
    expect(view.has('Học xong bài "Bánh chưng ngày Tết" trước để mở')).toBe(true);
    expect(view.canPress('Chùa Một Cột, chưa mở. Học xong bài "Bánh chưng ngày Tết" trước để mở')).toBe(false);
    await view.press('Học bài này');
    expect(p.onOpenLesson).toHaveBeenCalledWith('BH1');
  });

  it('các bài còn lại đều chưa mở: thẻ báo chờ, không chúc mừng học hết', async () => {
    const p = levelOneProps({
      home: studentHome({ classLessons: [classLesson(1, { completed: true, stars: 3 }), classLesson(2, { title: 'Chùa Một Cột', notOpenYet: true })] }),
    });
    const view = await renderLevelOne(<LevelOneHome {...p} />);
    expect(view.has('Bài tiếp theo chưa mở')).toBe(true);
    expect(view.has('Bài chưa mở')).toBe(true);
    expect(view.has('Em học hết các bài rồi!')).toBe(false);
  });
});

describe('nhập mã của bài chưa mở cho em', () => {
  beforeEach(() => mockLessonByCode.mockReset());

  async function submit(view: Awaited<ReturnType<typeof renderLevelOne>>, code: string) {
    const input = view.tree.root.findAll((node: ReactTestInstance) => typeof node.props.onChangeText === 'function' && typeof node.type !== 'string')[0]!;
    await act(async () => input.props.onChangeText(code));
    await view.press('Mở');
  }

  const notices = (view: Awaited<ReturnType<typeof renderLevelOne>>) =>
    view.tree.root.findAll((node: ReactTestInstance) => typeof node.type !== 'string' && (node.type as { name?: string }).name === 'Notice');

  it('khóa vì chưa học xong bài trước: câu của máy chủ ở khung nhắc thường, không phải lỗi', async () => {
    const message = 'Em cần học xong bài "Hoàng thành Thăng Long" trước rồi mới mở được bài này.';
    mockLessonByCode.mockRejectedValue(new ApiError(422, LESSON_GATE_CODES.locked, message));
    const view = await renderLevelOne(<EnterCode />);
    await submit(view, 'BH7F3K2Q');
    expect(mockLessonByCode).toHaveBeenCalledWith('BH7F3K2Q');
    expect(view.has(message)).toBe(true);
    expect(notices(view).map((node) => node.props.tone ?? 'info')).toEqual(['info']);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('mã sai vẫn là lỗi như cũ', async () => {
    mockLessonByCode.mockRejectedValue(new ApiError(404, 'BLOCKED', 'Mã bài học chưa đúng.'));
    const view = await renderLevelOne(<EnterCode />);
    await submit(view, 'BH7F3K2Z');
    expect(notices(view).map((node) => node.props.tone)).toEqual(['error']);
  });
});
