import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
        audioUrl="/files/audio/nha-nhac.mp3"
        videoUrl="https://cdn.example.com/hue.mp4"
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
        model3d={{
          title: 'Trống đồng Đông Sơn',
          fileUrl: '/files/models/trong-dong.glb',
          posterUrl: '/files/images/trong-dong.jpg',
          credit: 'Bảo tàng Lịch sử Quốc gia',
        }}
      />,
    );

    expect(screen.getByText('Mô hình 3D: Trống đồng Đông Sơn')).toBeInTheDocument();
    expect(screen.getByText('Bảo tàng Lịch sử Quốc gia')).toBeInTheDocument();
    expect(document.querySelector('model-viewer')).toBeNull();
    expect(load).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Mở & xoay mô hình 3D' }));
    await waitFor(() => expect(document.querySelector('model-viewer')).not.toBeNull());
    expect(document.querySelector('model-viewer')).toHaveAttribute('src', 'http://localhost:5080/files/models/trong-dong.glb');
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
        model3d={{
          title: 'Nhà bia Văn Miếu',
          fileUrl: 'threejs://stele-pavilion',
          fileFormat: 'THREEJS',
          sceneConfigJson: JSON.stringify(config),
          posterUrl: null,
          credit: 'Nhóm DSVHVN',
        }}
      />,
    );

    expect(screen.getByText('Mô hình 3D: Nhà bia Văn Miếu')).toBeInTheDocument();
    expect(screen.queryByTestId('mock-threejs-viewer')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mở & xoay mô hình 3D' }));
    expect(await screen.findByTestId('mock-threejs-viewer')).toHaveTextContent('Mô hình 3D: Nhà bia Văn Miếu');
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
