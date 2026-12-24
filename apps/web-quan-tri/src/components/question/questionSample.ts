import type { QuestionDraft } from '@dsvhvn/dung-chung';

// Bộ nội dung mẫu cho 6 dạng câu hỏi Cấp 2 & Cấp 3 (không tốn lượt AI) để giáo viên xem cách điền chuẩn từng ô rồi sửa lại thành câu hỏi thật.

export function hasQuestionDraftContent(draft: QuestionDraft): boolean {
  if (draft.content.trim() !== '' || draft.explanation.trim() !== '' || draft.passage.trim() !== '' || draft.passageSource.trim() !== '') return true;
  if (draft.options.some((o) => o.content.trim() !== '')) return true;
  if (draft.steps.some((s) => s.trim() !== '')) return true;
  if (draft.blanks.some((b) => b.accepted.trim() !== '') || draft.distractors.trim() !== '') return true;
  if (draft.statements.some((s) => s.text.trim() !== '')) return true;
  return false;
}

export function applyQuestionSample(draft: QuestionDraft): QuestionDraft {
  const subject = draft.heritageName.trim() || 'Văn Miếu - Quốc Tử Giám';
  const base: QuestionDraft = {
    ...draft,
    imageUrl: draft.imageUrl,
    passage: '',
    passageSource: '',
    distractors: '',
  };

  switch (draft.questionType) {
    case 'SINGLE_CHOICE':
      return {
        ...base,
        content: `[Mẫu] Điểm nổi bật nhất khi tìm hiểu về ${subject} là nội dung nào dưới đây?`,
        options: [
          { content: 'Đáp án đúng (thay bằng ý chính xác nhất của di sản)', imageUrl: '', isCorrect: true },
          { content: 'Phương án gây nhiễu 1 (ghi ý gần đúng nhưng sai chi tiết)', imageUrl: '', isCorrect: false },
          { content: 'Phương án gây nhiễu 2 (ghi sai niên đại hoặc địa danh)', imageUrl: '', isCorrect: false },
          { content: 'Phương án gây nhiễu 3 (ghi ý thuộc di sản khác)', imageUrl: '', isCorrect: false },
        ],
        explanation: `[Mẫu] Giải thích ngắn gọn vì sao phương án 1 đúng và dẫn chứng liên quan đến ${subject}.`,
      };

    case 'TRUE_FALSE':
      return {
        ...base,
        content: `[Mẫu] Nhận định sau đây đúng hay sai: "${subject} là di sản tiêu biểu phản ánh giá trị lịch sử và văn hóa của dân tộc Việt Nam."`,
        answerIsTrue: true,
        explanation: `[Mẫu] Chọn Đúng hoặc Sai ở phía trên, sau đó giải thích căn cứ lịch sử của ${subject} tại đây.`,
      };

    case 'ORDERING':
      return {
        ...base,
        content: `[Mẫu] Hãy sắp xếp các mốc hoặc giai đoạn liên quan đến ${subject} theo đúng thứ tự thời gian từ sớm nhất đến muộn nhất.`,
        steps: [
          'Bước / sự kiện thứ 1 (sớm nhất — thứ tự 1 → 2 → 3 → 4 chính là đáp án đúng)',
          'Bước / sự kiện thứ 2 (xảy ra sau sự kiện thứ 1)',
          'Bước / sự kiện thứ 3 (giai đoạn phát triển hoặc trùng tu tiếp theo)',
          'Bước / sự kiện thứ 4 (muộn nhất — ghi dấu ấn hiện nay hoặc ngày ghi danh)',
        ],
        explanation: `[Mẫu] Trình bày ngắn gọn mốc thời gian tương ứng của từng bước để học sinh hiểu đúng thứ tự.`,
      };

    case 'FILL_BLANK':
      return {
        ...base,
        content: `[Mẫu] ${subject} là di sản nổi bật nằm tại ___ và được xây dựng vào ___.`,
        blanks: [
          { accepted: 'Hà Nội; Thủ đô Hà Nội' },
          { accepted: 'thế kỉ XI; năm 1070' },
        ],
        distractors: 'Huế; Hội An; thế kỉ XIX',
        explanation: `[Mẫu] Dùng đúng 3 dấu gạch dưới (___) trong lời câu cho mỗi chỗ trống; nhiều cách viết đúng ngăn cách nhau bằng dấu chấm phẩy (;).`,
      };

    case 'MULTI_TRUE_FALSE':
      return {
        ...base,
        content: `[Mẫu] Dựa vào kiến thức về ${subject}, hãy xác định mỗi mệnh đề sau đây là Đúng hay Sai:`,
        statements: [
          { text: `Mệnh đề 1: ${subject} có giá trị nổi bật về lịch sử, kiến trúc hoặc văn hóa.`, isTrue: true },
          { text: 'Mệnh đề 2: Di sản này mới được xây dựng trong thế kỉ XXI.', isTrue: false },
          { text: 'Mệnh đề 3: Công tác bảo tồn di sản cần gắn với giáo dục thế hệ trẻ.', isTrue: true },
          { text: 'Mệnh đề 4: Di sản không có bất kỳ tư liệu hay hiện vật gốc nào còn lưu giữ.', isTrue: false },
        ],
        explanation: `[Mẫu] Nêu ngắn gọn lí do Đúng/Sai cho từng mệnh đề (nên có cả mệnh đề Đúng và Sai để phân hóa học sinh).`,
      };

    case 'SOURCE_READING':
      return {
        ...base,
        passage: `[Mẫu] Đoạn tư liệu ngắn (tối đa 150 từ) trích từ sách giáo khoa, văn bia, sử liệu hoặc hồ sơ di sản liên quan đến ${subject}. Thầy cô thay bằng trích dẫn chính xác để học sinh đọc và phân tích.`,
        passageSource: 'Tên tác phẩm / tài liệu, tác giả hoặc cơ quan ban hành, năm xuất bản',
        content: '[Mẫu] Đoạn tư liệu trên phản ánh giá trị nổi bật nào của di sản?',
        options: [
          { content: 'Giá trị đúng rút ra trực tiếp từ đoạn tư liệu', imageUrl: '', isCorrect: true },
          { content: 'Phương án sai 1 (hiểu sai nội dung trích dẫn)', imageUrl: '', isCorrect: false },
          { content: 'Phương án sai 2 (ngoài phạm vi tư liệu nêu)', imageUrl: '', isCorrect: false },
          { content: 'Phương án sai 3 (nhầm với giai đoạn lịch sử khác)', imageUrl: '', isCorrect: false },
        ],
        explanation: '[Mẫu] Chỉ ra câu hoặc chi tiết cụ thể trong đoạn tư liệu chứng minh cho đáp án đúng.',
      };

    default:
      return base;
  }
}
