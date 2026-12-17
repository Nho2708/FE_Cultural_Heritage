import { ATTEMPT_ENDPOINTS, type AttemptQuestion, type StudentResource } from '@dsvhvn/dung-chung/api';
import { embedResourceUrl, parseEmbedMessage } from '@dsvhvn/dung-chung/embed';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { envelope, mockApi, studentOf, studentServer } from '../test/fixtures';
import { studentLessonOf, studentSectionOf } from '../test/lessonFixtures';
import { attemptOf, introOf, questionOf, resultOf, reviewOf } from '../test/quizFixtures';
import { renderApp, signInAs } from '../test/renderApp';

// Học liệu của câu hỏi và phần bài học ở khu học của học sinh: hiện trên lời câu khi làm bài, trong phần xem lại kết quả, dưới phần bài học,
// và trang học liệu nhúng cho app. Không tự phát; câu và phần của máy chủ cũ (không có `resources`) vẫn hiện như trước. Trình xem 3D thật cần WebGL nên thay bằng khung giả.

vi.mock('@dsvhvn/dung-chung/model3d', async (original) => {
  const { createElement: h } = await import('react');
  return {
    ...(await original<typeof import('@dsvhvn/dung-chung/model3d')>()),
    ModelViewer: ({ src, cameraOrbit, onLoaded }: { src: string; cameraOrbit?: string | null; onLoaded?: () => void }) =>
      h('div', { 'data-testid': 'trinh-xem-3d', 'data-src': src, 'data-goc': cameraOrbit ?? '' }, h('button', { type: 'button', onClick: () => onLoaded?.() }, 'Tải xong')),
  };
});
// Khối tư liệu của câu hỏi dùng trình xem thật với thư viện `<model-viewer>` giả.
vi.mock('@google/model-viewer', () => ({}));
vi.mock('../../../../packages/dung-chung/src/model3d/webgl', async (original) => ({ ...(await original<object>()), supportsWebGL: () => true, loadModelViewerElement: () => Promise.resolve() }));

vi.mock('@dsvhvn/dung-chung/procedural3d/viewer', async () => {
  const { createElement: h } = await import('react');
  return {
    default: ({ config, cameraOrbit, onLoaded }: { config: { template: string }; cameraOrbit?: string | null; onLoaded?: () => void }) =>
      h('button', { type: 'button', 'data-testid': 'mo-hinh-khuon-mau', 'data-khuon-mau': config.template, 'data-goc': cameraOrbit ?? '', onClick: () => onLoaded?.() }, 'Vẽ xong'),
  };
});

afterEach(() => {
  delete (window as unknown as { ReactNativeWebView?: unknown }).ReactNativeWebView;
});

const IMAGE: StudentResource = {
  id: 1,
  type: 'IMAGE',
  url: 'https://kho.test/doan-mon.jpg',
  posterUrl: null,
  altText: 'Cổng Đoan Môn nhìn từ phía nam',
  startSecond: null,
  endSecond: null,
  cameraOrbit: null,
  title: 'Đoan Môn',
  credit: 'Cục Di sản văn hóa',
  embed: false,
};
const AUDIO: StudentResource = { ...IMAGE, id: 2, type: 'AUDIO', url: 'https://kho.test/nha-nhac.mp3', altText: null, title: 'Nhã nhạc cung đình', credit: null, startSecond: 30, endSecond: 65 };
const MODEL: StudentResource = { ...IMAGE, id: 3, type: 'MODEL_3D', url: 'https://kho.test/kinh-thien.glb', posterUrl: 'https://kho.test/kinh-thien.jpg', altText: 'Mô hình điện Kính Thiên', title: 'Điện Kính Thiên', cameraOrbit: '45deg 70deg 105%' };

function withResources(): AttemptQuestion[] {
  return [
    questionOf({ questionId: 11, position: 1, content: 'Nghe đoạn nhạc và xem cổng thành: đây là di sản nào?', resources: [IMAGE, AUDIO, MODEL] }),
    // Câu của máy chủ cũ: không có trường resources.
    questionOf({ questionId: 12, position: 2, content: 'Câu hỏi số 2?' }),
  ];
}

describe('Học liệu khi làm bài và xem lại', () => {
  it('làm bài: ảnh, âm thanh (không tự phát, đúng đoạn), mô hình 3D (bấm mới nạp, đúng góc nhìn) nằm trên lời câu; câu cũ không có học liệu', async () => {
    const student = studentOf(7);
    signInAs(student);
    mockApi(studentServer(student), (call) => {
      if (call.path === ATTEMPT_ENDPOINTS.quiz(9)) return envelope(200, { data: introOf(2) });
      if (call.path === ATTEMPT_ENDPOINTS.start(9) && call.method === 'POST') return envelope(201, { data: attemptOf(2, withResources()) });
      return undefined;
    });
    const user = userEvent.setup();
    renderApp('/bai-hoc/BH7F3K2Q/kiem-tra/9', { confirmed: true });

    const heading = await screen.findByRole('heading', { level: 2, name: 'Nghe đoạn nhạc và xem cổng thành: đây là di sản nào?' });
    const list = screen.getByRole('list', { name: 'Học liệu của câu 1' });
    // Học liệu đứng trước lời câu.
    expect(list.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(list).getByRole('img', { name: 'Cổng Đoan Môn nhìn từ phía nam' })).toBeInTheDocument();
    const audio = list.querySelector('audio')!;
    expect(audio).toHaveAttribute('src', 'https://kho.test/nha-nhac.mp3#t=30,65');
    expect(audio).not.toHaveAttribute('autoplay');
    expect(within(list).getByText(/Đoạn 0:30 - 1:05/)).toBeInTheDocument();
    expect(document.querySelector('model-viewer')).toBeNull();
    await user.click(within(list).getByRole('button', { name: 'Mở & xoay mô hình 3D' }));
    await waitFor(() => expect(document.querySelector('model-viewer')).toHaveAttribute('camera-orbit', '45deg 70deg 105%'));

    await user.click(screen.getByRole('button', { name: /Câu sau/ }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Câu hỏi số 2?' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Học liệu của câu 2' })).not.toBeInTheDocument();
  });

  it('xem lại kết quả: học liệu của câu hiện cùng câu và đáp án', async () => {
    const student = studentOf(7);
    signInAs(student);
    const result = resultOf(2, { answersShown: true, questions: [reviewOf(questionOf({ questionId: 11, resources: [IMAGE], answer: { selectedIndex: 0 }, answered: true }), { selectedIndex: 0 }, { isCorrect: true, pointEarned: 1 })] });
    mockApi(studentServer(student), (call) => (call.path === ATTEMPT_ENDPOINTS.result(31) ? envelope(200, { data: result }) : undefined));
    renderApp('/ket-qua/31');
    const review = await screen.findByRole('article', { name: 'Câu 1 của phần xem lại' });
    expect(within(review).getByRole('list', { name: 'Học liệu của câu 1' })).toBeInTheDocument();
    expect(within(review).getByRole('img', { name: 'Cổng Đoan Môn nhìn từ phía nam' })).toBeInTheDocument();
  });

  it('bài học cấp 3: học liệu dưới đoạn văn của phần', async () => {
    const student = studentOf(11);
    signInAs(student);
    const lesson = studentLessonOf(3, { sections: [studentSectionOf({ type: 'READING', title: 'Bối cảnh', body: 'Đoạn văn về Hoàng thành.', sortOrder: 1, resources: [AUDIO] })] });
    mockApi(studentServer(student), (call) => (call.path === '/student/lessons/BH7F3K2Q' ? envelope(200, { data: lesson }) : undefined));
    renderApp('/bai-hoc/BH7F3K2Q');
    const list = await screen.findByRole('list', { name: 'Học liệu của phần Bối cảnh' });
    expect(list.querySelector('audio')).toHaveAttribute('aria-label', 'Âm thanh: Nhã nhạc cung đình');
  });
});

describe('Trang học liệu nhúng cho app', () => {
  it('mô hình 3D: mở đúng góc nhìn và báo tải xong cho app; địa chỉ lạ thì báo lỗi', async () => {
    const sent: string[] = [];
    (window as unknown as { ReactNativeWebView?: unknown }).ReactNativeWebView = { postMessage: (data: string) => void sent.push(data) };
    const user = userEvent.setup();
    const url = new URL(embedResourceUrl('http://localhost', { ...MODEL }));
    const first = renderApp(`${url.pathname}${url.search}`);
    const viewer = await screen.findByTestId('trinh-xem-3d');
    expect(viewer).toHaveAttribute('data-src', 'https://kho.test/kinh-thien.glb');
    expect(viewer).toHaveAttribute('data-goc', '45deg 70deg 105%');
    await user.click(screen.getByRole('button', { name: 'Tải xong' }));
    expect(sent.map((raw) => parseEmbedMessage(raw))).toContainEqual({ type: 'model-loaded', version: 1 });
    first.unmount();

    sent.length = 0;
    renderApp('/nhung/hoc-lieu?loai=VIDEO&tep=javascript:alert(1)');
    expect(await screen.findByText('Không mở được học liệu này.')).toBeInTheDocument();
    expect(sent.map((raw) => parseEmbedMessage(raw))).toContainEqual({ type: 'model-error', version: 1, reason: 'load' });
  });

  it('mô hình Three.js: vẽ từ cấu hình sau dấu # và báo tải xong cho app; thiếu cấu hình thì báo lỗi', async () => {
    const sent: string[] = [];
    (window as unknown as { ReactNativeWebView?: unknown }).ReactNativeWebView = { postMessage: (data: string) => void sent.push(data) };
    const scene: StudentResource = { ...MODEL, url: 'threejs://citadel-gate', fileFormat: 'THREEJS', sceneConfigJson: '{"template":"citadel-gate"}' };
    const url = new URL(embedResourceUrl('http://localhost', scene));
    const first = renderApp(`${url.pathname}${url.search}${url.hash}`);
    const viewer = await screen.findByTestId('mo-hinh-khuon-mau');
    expect(viewer).toHaveAttribute('data-khuon-mau', 'citadel-gate');
    expect(viewer).toHaveAttribute('data-goc', '45deg 70deg 105%');
    await userEvent.click(viewer);
    expect(sent.map((raw) => parseEmbedMessage(raw))).toContainEqual({ type: 'model-loaded', version: 1 });
    first.unmount();

    renderApp(`${url.pathname}${url.search}`);
    expect(await screen.findByText('Không mở được học liệu này.')).toBeInTheDocument();
  });

  it('video: trình phát đúng đoạn, không tự phát', async () => {
    const url = new URL(embedResourceUrl('http://localhost', { ...IMAGE, type: 'VIDEO', url: 'https://kho.test/le-hoi.mp4', title: 'Lễ hội', startSecond: 5, endSecond: 20 }));
    renderApp(`${url.pathname}${url.search}`);
    const video = await screen.findByLabelText('Video: Lễ hội');
    expect(video).toHaveAttribute('src', 'https://kho.test/le-hoi.mp4#t=5,20');
    expect(video).not.toHaveAttribute('autoplay');
  });
});
