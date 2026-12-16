import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../../lib/api/queryKeys';
import { orgClassesApi } from '../../lib/api/schoolClassEndpoints';

// Truy vấn dùng chung của màn hình Lớp và phân công giảng dạy.

/** Danh sách giáo viên đang hoạt động của trường (tối đa 100, đủ cho một trường). */
export const ACTIVE_TEACHERS_QUERY = { page: 1, pageSize: 100, status: 'ACTIVE' as const };

/** Học sinh của một lớp (em đang học và em đã lên lớp); `classId` null thì chưa tải. */
export function useOrgClassStudents(classId: number | null) {
  return useQuery({
    queryKey: queryKeys.orgClassStudents(classId ?? 0),
    queryFn: () => orgClassesApi.students(classId!).then((r) => r.data.items),
    enabled: classId !== null,
  });
}
