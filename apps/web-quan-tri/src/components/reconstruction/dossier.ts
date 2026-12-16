import type { ApiResult, ReconstructionDetail, ReconstructionStatus } from '@dsvhvn/dung-chung/api';

// Những gì giao diện cho làm ở từng giai đoạn của hồ sơ, theo đúng quy tắc của máy chủ (máy chủ vẫn kiểm lại và từ chối kèm lý do).

export interface DossierPermissions {
  /** Gắn sự kiện căn cứ mới: chỉ khi đang thu thập. */
  linkEvents: boolean;
  /** Gỡ sự kiện, thêm / gỡ tư liệu, thêm / sửa / gỡ bước, gắn kết quả: khi đang thu thập hoặc đang dựng. */
  editBasis: boolean;
  /** Đổi trạng thái bước: chỉ khi đang dựng. */
  changeStepStatus: boolean;
  /** Sửa tên, thời điểm dựng, ghi chú: trừ khi đã hủy. */
  editInfo: boolean;
  cancel: boolean;
  remove: boolean;
}

export function permissionsOf(status: ReconstructionStatus): DossierPermissions {
  const open = status === 'COLLECTING' || status === 'MODELING';
  return {
    linkEvents: status === 'COLLECTING',
    editBasis: open,
    changeStepStatus: status === 'MODELING',
    editInfo: status !== 'CANCELLED',
    cancel: open || status === 'REVIEWING',
    remove: status !== 'PUBLISHED',
  };
}

/** Chạy một thao tác trên hồ sơ (trả chi tiết mới nhất) và báo kết quả; `fallback` là câu thành công khi máy chủ không gửi câu. */
export type DossierAction = (action: () => Promise<ApiResult<ReconstructionDetail>>, fallback: string) => Promise<boolean>;
