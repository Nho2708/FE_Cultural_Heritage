import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../../lib/api/queryKeys';
import { resourcesApi } from '../../lib/api/resourceEndpoints';

/**
 * Ảnh, âm thanh, video (của di sản và của các sự kiện trên dòng thời gian) cùng mô hình 3D đang xuất bản của di sản đã chọn. Lấy từ danh sách nguồn học liệu
 * của máy chủ nên mỗi mục có mã để tạo học liệu.
 */
export function useHeritageMultimedia(heritageId: number | null, enabled = true) {
  return useQuery({
    queryKey: queryKeys.heritageMultimedia(heritageId ?? 0),
    queryFn: ({ signal }) => resourcesApi.sources(heritageId!, signal).then((r) => r.data),
    enabled: enabled && heritageId !== null,
  });
}
