import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StudentResource } from '../api/resources';
import * as webgl from '../model3d/webgl';
import { THREEJS_TEMPLATE_OPTIONS } from '../model3d/procedural/presets';
import { Modal } from '../ui/Modal';
import { QuestionMediaBlock } from './QuestionMediaBlock';

vi.mock('@google/model-viewer', () => ({}));
vi.mock('../model3d/procedural/ProceduralHeritage3D', () => ({
  default: ({ ariaLabel }: { ariaLabel: string }) => <div data-testid="mock-threejs-viewer">{ariaLabel}</div>,
}));

class FakeModelViewer extends HTMLElement {
  cameraOrbit = '0deg 75deg 105%';
  cameraTarget = 'auto auto auto';
  fieldOfView = 'auto';
}

/** Học liệu tối thiểu như máy chủ trả cho học sinh. */
function resourceOf(fields: Pick<StudentResource, 'type' | 'url' | 'title'> & Partial<StudentResource>): StudentResource {
  return { id: 1, posterUrl: null, altText: null, startSecond: null, endSecond: null, cameraOrbit: null, credit: null, embed: false, ...fields };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  if (!customElements.get('model-viewer')) customElements.define('model-viewer', FakeModelViewer);
  vi.spyOn(webgl, 'supportsWebGL').mockReturnValue(true);
  vi.spyOn(webgl, 'prefersReducedMotion').mockReturnValue(false);
});

describe('QuestionMediaBlock', () => {
  it('không render gì khi câu hỏi không có tư liệu đa phương tiện', () => {
    const { container } = render(<QuestionMediaBlock />);
    expect(container).toBeEmptyDOMElement();
  });

  it('hiển thị ảnh, âm thanh, video và mở hộp thoại phóng to ảnh khi bấm', async () => {
    const user = userEvent.setup();
    render(
      <QuestionMediaBlock
        apiBaseUrl="http://localhost:5080/api/v1"
        imageUrl="/files/images/ngo-mon.jpg"
        resources={[
          resourceOf({ id: 1, type: 'AUDIO', url: '/files/audio/nha-nhac.mp3', title: 'Nhã nhạc' }),
          resourceOf({ id: 2, type: 'VIDEO', url: 'https://cdn.example.com/hue.mp4', title: 'Cố đô Huế' }),
        ]}
        imageAlt="Ngọ Môn Huế"
      />,
    );

    const thumb = screen.getByRole('img', { name: 'Ngọ Môn Huế' });
    expect(thumb).toHaveAttribute('src', 'http://localhost:5080/files/images/ngo-mon.jpg');
    expect(document.querySelector('audio')).toHaveAttribute('src', 'http://localhost:5080/files/audio/nha-nhac.mp3');
    expect(document.querySelector('video')).toHaveAttribute('src', 'https://cdn.example.com/hue.mp4');

    await user.click(screen.getByRole('button', { name: 'Phóng to hình ảnh minh họa' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('hiển thị mô hình 3D ở chế độ tải theo tương tác (bấm nút mới nạp model-viewer)', async () => {
    const load = vi.spyOn(webgl, 'loadModelViewerElement');
    const user = userEvent.setup();
    render(
      <QuestionMediaBlock
        apiBaseUrl="http://localhost:5080/api/v1"
        resources={[
          resourceOf({
            type: 'MODEL_3D',
            title: 'Trống đồng Đông Sơn',
            url: '/files/models/trong-dong.glb',
            posterUrl: '/files/images/trong-dong.jpg',
            credit: 'Bảo tàng Lịch sử Quốc gia',
            cameraOrbit: '45deg 70deg 105%',
          }),
        ]}
      />,
    );

    expect(screen.getByText('Mô hình 3D: Trống đồng Đông Sơn')).toBeInTheDocument();
    expect(screen.getByText('Bảo tàng Lịch sử Quốc gia')).toBeInTheDocument();
    expect(document.querySelector('model-viewer')).toBeNull();
    expect(load).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Mở & xoay mô hình 3D' }));
    await waitFor(() => expect(document.querySelector('model-viewer')).not.toBeNull());
    expect(document.querySelector('model-viewer')).toHaveAttribute('src', 'http://localhost:5080/files/models/trong-dong.glb');
    expect(document.querySelector('model-viewer')).toHaveAttribute('camera-orbit', '45deg 70deg 105%');
  });

  it('hiện thông báo gọn khi ảnh minh họa không tải được thay vì hiện khung rỗng', async () => {
    render(<QuestionMediaBlock imageUrl="https://broken.example.com/missing.jpg" imageAlt="Ảnh lỗi" />);
    const img = screen.getByRole('img', { name: 'Ảnh lỗi' });
    img.dispatchEvent(new Event('error'));
    expect(await screen.findByText('Không tải được hình ảnh minh họa.')).toBeInTheDocument();
  });

  it('hỗ trợ mô hình 3D định dạng THREEJS (Template + JSON) chỉ khởi tạo khi người học bấm mở', async () => {
    const user = userEvent.setup();
    const config = THREEJS_TEMPLATE_OPTIONS[0]!.defaultConfig;
    render(
      <QuestionMediaBlock
        resources={[
          resourceOf({
            type: 'MODEL_3D',
            title: 'Nhà bia Văn Miếu',
            url: 'threejs://stele-pavilion',
            fileFormat: 'THREEJS',
            sceneConfigJson: JSON.stringify(config),
            credit: 'Nhóm DSVHVN',
          }),
        ]}
      />,
    );

    expect(screen.getByText('Mô hình 3D: Nhà bia Văn Miếu')).toBeInTheDocument();
    expect(screen.queryByTestId('mock-threejs-viewer')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mở & xoay mô hình 3D' }));
    expect(await screen.findByTestId('mock-threejs-viewer')).toHaveTextContent('Mô hình 3D: Nhà bia Văn Miếu');
  });

  it('nhiều học liệu giữ thứ tự đã xếp; đoạn phát, ghi công và chữ thay thế đi cùng từng mục', () => {
    render(
      <QuestionMediaBlock
        label="Học liệu của câu 1"
        resources={[
          resourceOf({ id: 5, type: 'AUDIO', url: 'https://kho.test/nha-nhac.mp3', title: 'Nhã nhạc', startSecond: 30, endSecond: 65, credit: 'Đài phát thanh' }),
          resourceOf({ id: 3, type: 'IMAGE', url: 'https://kho.test/doan-mon.jpg', title: 'Đoan Môn', altText: 'Cổng Đoan Môn nhìn từ phía nam' }),
          resourceOf({ id: 4, type: 'VIDEO', url: 'https://www.youtube.com/watch?v=abcDEF12345', title: 'Ca trù', embed: true }),
        ]}
      />,
    );
    const items = within(screen.getByRole('list', { name: 'Học liệu của câu 1' })).getAllByRole('listitem');
    expect(items.map((item) => item.querySelector('figcaption')?.textContent)).toEqual(['Âm thanh: Nhã nhạcĐoạn 0:30 - 1:05Nguồn: Đài phát thanh', 'Ảnh: Đoan Môn', 'Video: Ca trù']);
    expect(items[0]!.querySelector('audio')).toHaveAttribute('src', 'https://kho.test/nha-nhac.mp3#t=30,65');
    expect(items[0]!.querySelector('audio')).not.toHaveAttribute('autoplay');
    expect(within(items[1]!).getByRole('img', { name: 'Cổng Đoan Môn nhìn từ phía nam' })).toBeInTheDocument();
    expect(within(items[2]!).getByTitle('Video: Ca trù').tagName).toBe('IFRAME');
  });

  it('thiết bị không vẽ được 3D: báo một dòng kèm chữ thay thế, không có nút mở', () => {
    vi.spyOn(webgl, 'supportsWebGL').mockReturnValue(false);
    render(<QuestionMediaBlock resources={[resourceOf({ type: 'MODEL_3D', url: 'https://kho.test/a.glb', title: 'Trống đồng', altText: 'Mặt trống có ngôi sao ở tâm' })]} />);
    expect(screen.getByText(/Thiết bị chưa hỗ trợ WebGL.* Mặt trống có ngôi sao ở tâm/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mở & xoay mô hình 3D' })).not.toBeInTheDocument();
  });

  it('đóng ảnh phóng to nằm trong Modal cha không làm đóng luôn Modal cha', async () => {
    const user = userEvent.setup();
    const onParentClose = vi.fn<() => void>();
    render(
      <Modal open title="Tạo câu hỏi" size="wide" onClose={onParentClose}>
        <QuestionMediaBlock imageUrl="https://cdn.example.com/van-mieu.jpg" imageAlt="Khuê Văn Các" />
      </Modal>,
    );

    await user.click(screen.getByRole('button', { name: 'Phóng to hình ảnh minh họa' }));
    const dialogs = document.querySelectorAll('dialog');
    expect(dialogs).toHaveLength(2);

    const innerDialog = dialogs[1]!;
    innerDialog.dispatchEvent(new Event('close'));
    const closeButtons = screen.getAllByRole('button', { name: 'Đóng' });
    await user.click(closeButtons[closeButtons.length - 1]!);

    expect(onParentClose).not.toHaveBeenCalled();
    expect(document.querySelectorAll('dialog')).toHaveLength(1);
  });
});
