// Mô hình 3D của di sản: quản trị hệ thống khai báo ở tab Mô hình 3D của Biên tập di sản; khách và học sinh xem miễn phí, không cần
// đăng nhập, ở trình xem 3D dùng chung. Chỉ nhận tệp .glb (glTF 2.0 một tệp), tối đa 15 MB, ghi công đủ ba phần.

import type { ContentStatus } from './heritage';
import type { ReconstructionStatus } from './reconstructions';

/** `heritage_models.file_format`: tệp `.glb` hoặc mô hình dựng trực tiếp bằng Three.js (Template + JSON). */
export type ModelFormat = 'GLB' | 'THREEJS';

/** Mô hình trong tab Mô hình 3D. `isVisibleToPublic` chỉ bật khi mô hình đang hiển thị và di sản đã xuất bản. */
export interface HeritageModel {
  id: number;
  heritageId: number;
  title: string | null;
  /** Đường dẫn chuẩn của tệp trong kho tệp (`/files/models/{mã}.glb` hoặc `threejs://{template}`). */
  fileUrl: string;
  fileFormat: ModelFormat;
  /** Cấu hình JSON cho mô hình Three.js; null với `.glb`. */
  sceneConfigJson?: string | null;
  /** Do máy chủ đo, không nhận từ người gửi. */
  fileSizeBytes: number;
  posterUrl: string | null;
  license: string;
  licenseUrl: string | null;
  author: string;
  sourceUrl: string | null;
  /** Dòng ghi công do hệ thống ghép: "tác giả · giấy phép · nguồn". */
  credit: string;
  /** Nháp (chưa hiện), Đã xuất bản (đang hiển thị), Đã ẩn. */
  status: ContentStatus;
  statusLabel: string;
  isVisibleToPublic: boolean;
  sortOrder: number | null;
  createdAt: string | null;
  updatedAt: string | null;
  /** Hồ sơ dựng 3D đã cho ra mô hình này (gắn làm kết quả); null với mô hình tải từ ngoài. Vắng khi máy chủ cũ. */
  reconstructionId?: number | null;
  /**
   * Hồ sơ dựng 3D (chưa hủy) có mô hình này là kết quả, kể cả khi chưa xuất bản. Đang chờ duyệt thì máy chủ không cho sửa, thay tệp, gỡ mô hình;
   * đã xuất bản thì chỉ sửa được thông tin và ghi công.
   */
  dossier?: { id: number; title: string; status: ReconstructionStatus } | null;
}

/** Thông tin gửi lên khi khai báo bằng đường dẫn tệp đã có trong kho. Khi tải tệp lên thì gửi cùng các trường này (trừ `fileUrl`) dạng biểu mẫu. */
export interface HeritageModelInput {
  title: string | null;
  fileUrl: string | null;
  posterUrl: string | null;
  author: string;
  license: string;
  licenseUrl: string | null;
  sourceUrl: string | null;
  sortOrder: number | null;
  /** true thì hiện luôn cho khách và học sinh (khi di sản đã xuất bản); bỏ trống là lưu nháp. */
  show?: boolean;
  /** Mặc định GLB; gửi `THREEJS` kèm `sceneConfigJson` khi dựng từ khuôn mẫu Three.js. */
  fileFormat?: ModelFormat;
  sceneConfigJson?: string | null;
}

/** Sửa thông tin và ghi công (thay toàn bộ); `fileUrl` bỏ trống thì giữ tệp, có thì thay bằng tệp khác đã có trong kho. */
export type UpdateHeritageModelInput = Omit<HeritageModelInput, 'show'>;

/** Dữ liệu cho trình xem 3D dùng chung của web học tập và app. */
export interface PublicModel {
  id: number;
  title: string | null;
  fileUrl: string;
  /** `model/gltf-binary` hoặc `application/vnd.diviet.threejs+json`. */
  contentType: string;
  /** `GLB` hoặc `THREEJS` (mặc định `GLB`). */
  fileFormat?: ModelFormat;
  /** Cấu hình JSON của mô hình Three.js (nếu `fileFormat === 'THREEJS'`). */
  sceneConfigJson?: string | null;
  /** Để cảnh báo trước khi tải trên mạng di động. */
  fileSizeBytes: number;
  /** Ảnh hiện trong lúc mô hình đang tải. */
  posterUrl: string | null;
  author: string;
  license: string;
  licenseUrl: string | null;
  sourceUrl: string | null;
  credit: string;
}

/** Yêu cầu gửi lên endpoint AI sinh JSON mô hình 3D Three.js (`custom-scene`). */
export interface Generate3dSceneInput {
  prompt?: string | null;
  imageUrl?: string | null;
}

/** Phản hồi từ AI sinh mô hình 3D Three.js (chưa tự lưu DB; Admin xem trước xong mới bấm Lưu/Xuất bản). */
export interface Generate3dSceneResponse {
  generationId: number;
  sceneConfigJson: string;
  suggestedTitle: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  usedFallback: boolean;
  note: string;
}
