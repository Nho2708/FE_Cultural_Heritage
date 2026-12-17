import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StudentResource } from '../api/resources';
import * as webgl from '../model3d/webgl';
import { ResourceItem, ResourceList, ResourceUrlProvider } from './ResourceView';

// Học liệu trên web: ảnh có chữ thay thế, âm thanh và video không tự phát và dừng ở cuối đoạn, trang nhúng trong khung, mô hình 3D chỉ nạp khi bấm và mở đúng góc nhìn.
// Trình xem 3D thật cần WebGL nên thay thư viện bằng phần tử giả ghi lại thuộc tính nhận được.

vi.mock('@google/model-viewer', () => ({}));

vi.mock('../model3d/procedural/ProceduralHeritage3D', () => ({
  default: ({ config, cameraOrbit, initialAutoRotate }: { config: { template: string }; cameraOrbit?: string | null; initialAutoRotate?: boolean }) =>
    createElement('div', { 'data-testid': 'mo-hinh-khuon-mau', 'data-khuon-mau': config.template, 'data-goc': cameraOrbit ?? '', 'data-tu-xoay': String(initialAutoRotate) }),
}));

beforeEach(() => {
  if (!customElements.get('model-viewer')) customElements.define('model-viewer', class extends HTMLElement {});
  vi.spyOn(webgl, 'supportsWebGL').mockReturnValue(true);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function resourceOf(overrides: Partial<StudentResource>): StudentResource {
  return {
    id: 1,
    type: 'IMAGE',
    url: '/files/anh/doan-mon.jpg',
    posterUrl: null,
    altText: 'Cổng Đoan Môn nhìn từ phía nam',
    startSecond: null,
    endSecond: null,
    cameraOrbit: null,
    title: 'Đoan Môn',
    credit: 'Cục Di sản văn hóa',
    embed: false,
    ...overrides,
  };
}

describe('Học liệu', () => {
  it('ảnh: chữ thay thế, tiêu đề và ghi công; đường dẫn kho đổi theo máy chủ API', () => {
    render(
      <ResourceUrlProvider resolve={(url) => `https://api.test${url}`}>
        <ResourceItem resource={resourceOf({})} />
      </ResourceUrlProvider>,
    );
    const image = screen.getByRole('img', { name: 'Cổng Đoan Môn nhìn từ phía nam' });
    expect(image).toHaveAttribute('src', 'https://api.test/files/anh/doan-mon.jpg');
    expect(screen.getByText('Đoan Môn')).toBeInTheDocument();
    expect(screen.getByText('Nguồn: Cục Di sản văn hóa')).toBeInTheDocument();
  });

  it('ảnh: bấm thì phóng to trong hộp thoại, tải lỗi thì báo một dòng kèm chữ thay thế', async () => {
    const user = userEvent.setup();
    render(<ResourceItem resource={resourceOf({})} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Phóng to hình ảnh: Cổng Đoan Môn nhìn từ phía nam' }));
    const dialog = screen.getByRole('dialog', { name: 'Đoan Môn' });
    expect(within(dialog).getByRole('img')).toHaveAttribute('src', '/files/anh/doan-mon.jpg');
    await user.click(within(dialog).getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.error(screen.getByRole('img'));
    expect(screen.getByText(/Không tải được hình ảnh\. Cổng Đoan Môn/)).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('âm thanh: không tự phát, phát đúng đoạn, dừng ở giây kết thúc và phát lại từ đầu đoạn', () => {
    render(<ResourceItem resource={resourceOf({ type: 'AUDIO', url: 'https://kho.test/nha-nhac.mp3', altText: null, title: 'Nhã nhạc', startSecond: 30, endSecond: 65 })} />);
    const audio = document.querySelector('audio')!;
    expect(audio).toHaveAttribute('src', 'https://kho.test/nha-nhac.mp3#t=30,65');
    expect(audio).toHaveAttribute('controls');
    expect(audio).not.toHaveAttribute('autoplay');
    expect(audio).toHaveAttribute('aria-label', 'Âm thanh: Nhã nhạc');
    expect(screen.getByText(/Đoạn 0:30 - 1:05/)).toBeInTheDocument();

    const pause = vi.spyOn(audio, 'pause').mockImplementation(() => undefined);
    audio.currentTime = 66;
    fireEvent.timeUpdate(audio);
    expect(pause).toHaveBeenCalled();
    expect(audio.currentTime).toBe(65);
    fireEvent.play(audio);
    expect(audio.currentTime).toBe(30);
  });

  it('video tệp: trình phát có ảnh xem trước, không tự phát', () => {
    render(<ResourceItem resource={resourceOf({ type: 'VIDEO', url: 'https://kho.test/le-hoi.mp4', posterUrl: 'https://kho.test/le-hoi.jpg', title: 'Lễ hội', altText: null })} />);
    const video = document.querySelector('video')!;
    expect(video).toHaveAttribute('poster', 'https://kho.test/le-hoi.jpg');
    expect(video).toHaveAttribute('src', 'https://kho.test/le-hoi.mp4');
    expect(video).not.toHaveAttribute('autoplay');
    expect(video).toHaveAttribute('aria-label', 'Video: Lễ hội');
  });

  it('video trang nhúng: khung nhúng YouTube không cookie kèm đoạn phát', () => {
    render(<ResourceItem resource={resourceOf({ type: 'VIDEO', url: 'https://www.youtube.com/watch?v=abcDEF12345', embed: true, title: 'Ca trù', startSecond: 5, endSecond: 50 })} />);
    const frame = screen.getByTitle('Video: Ca trù');
    expect(frame.tagName).toBe('IFRAME');
    expect(frame).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/abcDEF12345?start=5&end=50&rel=0');
    expect(document.querySelector('video')).toBeNull();
  });

  it('mô hình 3D: ảnh xem trước và nút bấm bằng bàn phím được; bấm mới nạp trình xem đúng góc nhìn, không tự xoay', async () => {
    const user = userEvent.setup();
    render(
      <ResourceItem
        resource={resourceOf({ type: 'MODEL_3D', url: 'https://kho.test/kinh-thien.glb', posterUrl: 'https://kho.test/kinh-thien.jpg', altText: 'Mô hình điện Kính Thiên', title: 'Điện Kính Thiên', cameraOrbit: '45deg 70deg 105%' })}
      />,
    );
    expect(screen.getByRole('img', { name: 'Mô hình điện Kính Thiên' })).toBeInTheDocument();
    expect(document.querySelector('model-viewer')).toBeNull();
    const open = screen.getByRole('button', { name: 'Xem mô hình 3D' });
    open.focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(document.querySelector('model-viewer')).not.toBeNull());
    const viewer = document.querySelector('model-viewer')!;
    expect(viewer).toHaveAttribute('src', 'https://kho.test/kinh-thien.glb');
    expect(viewer).toHaveAttribute('camera-orbit', '45deg 70deg 105%');
    expect(viewer).not.toHaveAttribute('auto-rotate');
  });

  it('mô hình Three.js: cũng chỉ nạp khi bấm, đúng khuôn mẫu và góc nhìn; cấu hình hỏng thì báo kèm chữ thay thế', async () => {
    const user = userEvent.setup();
    const scene = resourceOf({ type: 'MODEL_3D', url: 'threejs://citadel-gate', altText: 'Cổng thành đá', title: 'Cổng thành', cameraOrbit: '45deg 70deg 105%', fileFormat: 'THREEJS', sceneConfigJson: '{"template":"citadel-gate"}' });
    const { unmount } = render(<ResourceItem resource={scene} />);
    expect(screen.queryByTestId('mo-hinh-khuon-mau')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Xem mô hình 3D' }));
    const viewer = await screen.findByTestId('mo-hinh-khuon-mau');
    expect(viewer).toHaveAttribute('data-khuon-mau', 'citadel-gate');
    expect(viewer).toHaveAttribute('data-goc', '45deg 70deg 105%');
    expect(viewer).toHaveAttribute('data-tu-xoay', 'false');
    expect(document.querySelector('model-viewer')).toBeNull();
    unmount();

    render(<ResourceItem resource={{ ...scene, sceneConfigJson: '{"template":"la"}' }} />);
    await user.click(screen.getByRole('button', { name: 'Xem mô hình 3D' }));
    expect(await screen.findByText(/Máy này chưa hiện được mô hình 3D\. Cổng thành đá/)).toBeInTheDocument();
  });

  it('danh sách: giữ thứ tự, dữ liệu cũ không có resources thì không vẽ gì', () => {
    const { rerender } = render(
      <ResourceList
        label="Học liệu của câu 1"
        resources={[resourceOf({ id: 1 }), resourceOf({ id: 2, type: 'AUDIO', url: 'https://kho.test/a.mp3', title: 'Tiếng chiêng', altText: null })]}
      />,
    );
    const list = screen.getByRole('list', { name: 'Học liệu của câu 1' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[1]).toHaveTextContent('Tiếng chiêng');
    rerender(<ResourceList resources={undefined} />);
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});
