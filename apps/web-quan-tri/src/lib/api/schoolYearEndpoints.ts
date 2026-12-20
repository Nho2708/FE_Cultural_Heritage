import type { SchoolYear, SchoolYearInput, SchoolYearList, SchoolYearStatus } from '@dsvhvn/dung-chung/api';
import { apiRequest } from './client';

// Endpoint của năm học. Quản trị trường quản lý năm học của trường mình (năm học của trường khác trả 404); giáo viên chỉ đọc danh sách
// để chọn khi tạo, sửa lớp. Danh sách xếp năm học mới nhất trước.

export const orgSchoolYearsApi = {
  list: (status?: SchoolYearStatus) => apiRequest<SchoolYearList>('/org/school-years', { query: { status } }),

  /** 201; 400 theo trường (`name`, `startDate`, `endDate`); 409 ở `name` khi trường đã có năm học cùng tên. */
  create: (body: SchoolYearInput) => apiRequest<SchoolYear>('/org/school-years', { method: 'POST', body }),

  /** 200; 400; 404; 409; 422 khi đổi tên năm học đã có lớp (chỉ sửa được ngày). */
  update: (id: number, body: SchoolYearInput) => apiRequest<SchoolYear>(`/org/school-years/${id}`, { method: 'PUT', body }),

  /** Đóng: không nhận lớp mới, lớp đang có giữ nguyên. */
  close: (id: number) => apiRequest<SchoolYear>(`/org/school-years/${id}/close`, { method: 'POST' }),

  reopen: (id: number) => apiRequest<SchoolYear>(`/org/school-years/${id}/reopen`, { method: 'POST' }),
};

export const teacherSchoolYearsApi = {
  /** Năm học của trường; `classCount` chỉ đếm lớp của giáo viên. */
  list: (status?: SchoolYearStatus) => apiRequest<SchoolYearList>('/teacher/school-years', { query: { status } }),
};
