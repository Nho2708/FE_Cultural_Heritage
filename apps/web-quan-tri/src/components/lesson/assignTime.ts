import { formatDateTimeInput, parseDateTimeInput } from '@dsvhvn/dung-chung';

// Giờ mở bài và hạn học xong khi giao bài cho lớp: gõ tay dạng "07:00 06/10/2026" (giờ Việt Nam) như giờ của bài kiểm tra; để trống là
// mở ngay / không có hạn. Kiểm tại chỗ cùng câu với máy chủ (hạn phải sau giờ mở); máy chủ vẫn kiểm lại.

export interface AssignTimeValues {
  openAt: string;
  dueAt: string;
}

export interface AssignTimeErrors {
  openAt?: string;
  dueAt?: string;
}

export const EMPTY_ASSIGN_TIME: AssignTimeValues = { openAt: '', dueAt: '' };

const FORMAT_HINT = 'nhập dạng giờ:phút ngày/tháng/năm, ví dụ 07:00 06/10/2026';

export function assignTimeOf(item: { openAt: string | null; dueAt: string | null }): AssignTimeValues {
  return { openAt: formatDateTimeInput(item.openAt), dueAt: formatDateTimeInput(item.dueAt) };
}

/** Kiểm và đổi sang mốc ISO có độ lệch +07:00; chữ trống thành null. */
export function parseAssignTime(values: AssignTimeValues): { errors: AssignTimeErrors; openAt: string | null; dueAt: string | null } {
  const errors: AssignTimeErrors = {};
  const openText = values.openAt.trim();
  const dueText = values.dueAt.trim();
  const openAt = openText === '' ? null : parseDateTimeInput(openText);
  const dueAt = dueText === '' ? null : parseDateTimeInput(dueText);
  if (openText !== '' && openAt === null) errors.openAt = `Giờ mở bài không hợp lệ: ${FORMAT_HINT}.`;
  if (dueText !== '' && dueAt === null) errors.dueAt = `Hạn học xong không hợp lệ: ${FORMAT_HINT}.`;
  if (openAt && dueAt && Date.parse(dueAt) <= Date.parse(openAt)) errors.dueAt = 'Hạn học xong không hợp lệ: phải sau giờ mở bài.';
  return { errors, openAt, dueAt };
}
