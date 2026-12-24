import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Modal } from './Modal';

afterEach(cleanup);

describe('Modal', () => {
  it('không đóng khi input file bên trong phát sự kiện cancel nổi bọt lên dialog', () => {
    const onClose = vi.fn<() => void>();
    render(
      <Modal open title="Thêm học liệu" size="wide" onClose={onClose}>
        <input type="file" aria-label="Tệp học liệu" />
      </Modal>,
    );

    const input = screen.getByLabelText('Tệp học liệu');
    input.dispatchEvent(new Event('cancel', { bubbles: true }));

    expect(onClose).not.toHaveBeenCalled();
  });

  it('vẫn đóng khi chính dialog nhận sự kiện cancel (nhấn Esc)', () => {
    const onClose = vi.fn<() => void>();
    render(
      <Modal open title="Thêm học liệu" size="wide" onClose={onClose}>
        <p>Nội dung</p>
      </Modal>,
    );

    const dialog = screen.getByRole('dialog', { name: 'Thêm học liệu' });
    fireEvent(dialog, new Event('cancel', { bubbles: true, cancelable: true }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('không đóng khi phần tử con phát sự kiện close nổi bọt', () => {
    const onClose = vi.fn<() => void>();
    render(
      <Modal open title="Cha" size="wide" onClose={onClose}>
        <div data-testid="con" />
      </Modal>,
    );

    screen.getByTestId('con').dispatchEvent(new Event('close', { bubbles: true }));

    expect(onClose).not.toHaveBeenCalled();
  });
});
