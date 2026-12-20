import { MESSAGES } from '../messages';
import { validateRequiredText } from './fields';

// Kiểm tra môn học phía giao diện, cùng luật và cùng câu với SubjectRequestValidator của backend. Tên môn không trùng (không phân biệt
// hoa thường và dấu) chỉ máy chủ kiểm được (409).

export const SUBJECT_RULES = { nameMax: 100, maxSortOrder: 1_000_000 } as const;

export function validateSubjectName(value: string): string | null {
  return validateRequiredText(value, 'tên môn học', 'Tên môn học', SUBJECT_RULES.nameMax);
}

/** Thứ tự không bắt buộc; có thì là số nguyên 0 - 1.000.000. */
export function validateSubjectSortOrder(value: string): string | null {
  const text = value.trim();
  if (text === '') return null;
  const order = Number(text);
  return /^\d+$/.test(text) && order <= SUBJECT_RULES.maxSortOrder
    ? null
    : MESSAGES.invalid('Thứ tự', 'phải là số nguyên từ 0 đến 1.000.000');
}
