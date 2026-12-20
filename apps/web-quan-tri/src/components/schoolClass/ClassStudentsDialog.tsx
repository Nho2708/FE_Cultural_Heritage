import { ENROLLMENT_STATUS_LABEL } from '@dsvhvn/dung-chung';
import type { SchoolClassRow, SchoolClassStudent } from '@dsvhvn/dung-chung/api';
import { Badge, Button, EmptyState, ErrorState, Icon, LoadingState, Modal, Table, Td, Th, Tr } from '@dsvhvn/dung-chung/ui';
import { useOrgClassStudents } from './schoolClassQueries';

// Học sinh của một lớp (hộp thoại của Lớp và phân công giảng dạy, quản trị trường): mã, họ tên, trạng thái tài khoản và ghi danh. Em đang học
// có nút "Chuyển lớp"; em đã lên lớp chỉ để xem. "Lên lớp" chuyển cả lớp (hoặc một số em) sang lớp của năm học sau. Quản trị trường không thêm,
// sửa học sinh hay đặt lại mật khẩu: việc đó của giáo viên chủ nhiệm.

interface ClassStudentsDialogProps {
  classRow: SchoolClassRow;
  /** Năm học của lớp đã đóng: chỉ xem. */
  readOnly: boolean;
  onTransfer: (student: SchoolClassStudent) => void;
  onPromote: () => void;
  onClose: () => void;
}

export function ClassStudentsDialog({ classRow, readOnly, onTransfer, onPromote, onClose }: ClassStudentsDialogProps) {
  const students = useOrgClassStudents(classRow.id);
  const items = students.data ?? [];
  const learning = items.filter((s) => s.enrollmentStatus === 'ACTIVE').length;

  return (
    <Modal
      open
      title={`Học sinh lớp ${classRow.name ?? ''}`}
      description={`${learning} em đang học · sĩ số ${classRow.activeStudentCount}/${classRow.maxStudents} em đang hoạt động.`}
      size="wide"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Đóng
          </Button>
          <Button onClick={onPromote} disabled={learning === 0}>
            <Icon name="arrow-up" size={16} />
            Lên lớp
          </Button>
        </>
      }
    >
      {students.isPending ? (
        <LoadingState rows={4} />
      ) : students.isError ? (
        <ErrorState error={students.error} onRetry={() => void students.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon="users" title="Lớp chưa có học sinh nào.">
          Giáo viên chủ nhiệm thêm học sinh và tạo tài khoản ở Chi tiết lớp.
        </EmptyState>
      ) : (
        <Table caption={`Học sinh của lớp ${classRow.name ?? ''}`}>
          <thead>
            <tr>
              <Th>Mã học sinh</Th>
              <Th>Họ tên</Th>
              <Th>Trạng thái</Th>
              <Th className="text-right">Hành động</Th>
            </tr>
          </thead>
          <tbody>
            {items.map((student) => {
              const current = student.enrollmentStatus === 'ACTIVE';
              return (
                <Tr key={student.id}>
                  <Td className="type-mono-label whitespace-nowrap">{student.studentCode}</Td>
                  <Td className={current ? 'font-medium' : 'text-on-surface-variant'}>{student.fullName}</Td>
                  <Td>
                    <span className="flex flex-wrap gap-2">
                      {current ? (
                        <Badge tone={student.isActive ? 'success' : 'danger'}>{student.isActive ? 'Đang học' : 'Đã vô hiệu'}</Badge>
                      ) : (
                        <Badge tone="neutral">{ENROLLMENT_STATUS_LABEL[student.enrollmentStatus]}</Badge>
                      )}
                    </span>
                  </Td>
                  <Td>
                    <div className="flex justify-end">
                      {current && !readOnly && (
                        <Button variant="ghost" size="sm" aria-label={`Chuyển lớp ${student.fullName ?? ''}`} onClick={() => onTransfer(student)}>
                          <Icon name="chevron-right" size={16} />
                          Chuyển lớp
                        </Button>
                      )}
                    </div>
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </Modal>
  );
}
