import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { questionOf, reviewOf } from '../test/quizFixtures';
import { QuestionReview } from './QuestionReview';

// Xem lại một câu sau khi nộp: nhãn đúng, sai, bỏ trống ở cấp 2 và 3; cấp 1 không có nhãn đúng sai.

afterEach(cleanup);

const blankReview = () =>
  reviewOf(questionOf({ answer: null, answered: false, point: 2 }), { selectedIndex: 0 }, { isCorrect: false, partsCorrect: 0, pointEarned: 0 });

describe('nhãn của câu trong phần xem lại', () => {
  it('câu em bỏ trống ghi "Bỏ trống" (khớp ô tổng kết) chứ không ghi "Sai", vẫn hiện 0 điểm', () => {
    render(<QuestionReview review={blankReview()} index={0} total={4} level={2} />);

    expect(screen.getByText('Bỏ trống')).toBeInTheDocument();
    expect(screen.queryByText('Sai')).not.toBeInTheDocument();
    expect(screen.getByText('0 / 2 điểm')).toBeInTheDocument();
  });

  it('câu em chọn sai vẫn ghi "Sai"; câu đúng ghi "Đúng"', () => {
    const wrong = reviewOf(questionOf({ answer: { selectedIndex: 2 }, answered: true }), { selectedIndex: 0 }, { isCorrect: false, partsCorrect: 0, pointEarned: 0 });
    const { unmount } = render(<QuestionReview review={wrong} index={0} total={4} level={3} />);
    expect(screen.getByText('Sai')).toBeInTheDocument();
    expect(screen.queryByText('Bỏ trống')).not.toBeInTheDocument();
    unmount();

    const right = reviewOf(questionOf({ answer: { selectedIndex: 0 }, answered: true }), { selectedIndex: 0 });
    render(<QuestionReview review={right} index={1} total={4} level={2} />);
    expect(screen.getByText('Đúng')).toBeInTheDocument();
  });

  it('cấp 1 không có nhãn đúng sai hay bỏ trống', () => {
    render(<QuestionReview review={{ ...blankReview(), isCorrect: null, partsCorrect: null, partsTotal: null, pointEarned: null }} index={0} total={4} level={1} />);

    expect(screen.queryByText('Bỏ trống')).not.toBeInTheDocument();
    expect(screen.queryByText('Sai')).not.toBeInTheDocument();
  });

  it('hiển thị tư liệu đa phương tiện (ảnh, âm thanh, video, 3D) khi câu hỏi có đính kèm', () => {
    const base = { posterUrl: null, altText: null, startSecond: null, endSecond: null, cameraOrbit: null, credit: null, embed: false };
    const mediaQuestion = questionOf({
      imageUrl: 'https://cdn.example.com/hue.jpg',
      resources: [
        { ...base, id: 1, type: 'AUDIO', url: 'https://cdn.example.com/hue.mp3', title: 'Nhã nhạc' },
        { ...base, id: 2, type: 'VIDEO', url: 'https://cdn.example.com/hue.mp4', title: 'Cố đô Huế' },
        { ...base, id: 3, type: 'MODEL_3D', url: 'https://cdn.example.com/ngo-mon.glb', title: 'Ngọ Môn', credit: 'Trung tâm BTDT Cố đô Huế' },
      ],
    });
    render(<QuestionReview review={reviewOf(mediaQuestion, { selectedIndex: 0 })} index={0} total={1} level={2} />);

    expect(screen.getAllByTestId('question-media-block')).toHaveLength(2);
    expect(screen.getByRole('img', { name: 'Hình ảnh của câu 1' })).toHaveAttribute('src', 'https://cdn.example.com/hue.jpg');
    expect(document.querySelector('audio')).toHaveAttribute('src', 'https://cdn.example.com/hue.mp3');
    expect(document.querySelector('video')).toHaveAttribute('src', 'https://cdn.example.com/hue.mp4');
    expect(screen.getByText('Mô hình 3D: Ngọ Môn')).toBeInTheDocument();
  });

  it('ảnh minh họa riêng của câu vẫn hiện và phóng to được', async () => {
    const withImage = questionOf({ imageUrl: 'https://cdn.example.com/hue.jpg' });
    render(<QuestionReview review={reviewOf(withImage, { selectedIndex: 0 })} index={0} total={1} level={2} />);
    await userEvent.click(screen.getByRole('button', { name: 'Phóng to hình ảnh minh họa' }));
    expect(screen.getByRole('dialog', { name: 'Hình ảnh của câu 1' })).toBeInTheDocument();
  });
});
