import { createResourcesApi } from '@dsvhvn/dung-chung/api';
import { apiClient } from './client';

// Endpoint của học liệu (ảnh, âm thanh, video, mô hình 3D gắn vào câu hỏi và phần bài học) ở khu giáo viên: nguồn của di sản, tạo từ nguồn, tải tệp lên, sửa, xóa.

export const resourcesApi = createResourcesApi(apiClient);
