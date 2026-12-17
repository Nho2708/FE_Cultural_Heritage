import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { formatDate, MESSAGES, RECONSTRUCTION_STATUS_LABEL } from '@dsvhvn/dung-chung';
import type { ReconstructionListQuery, ReconstructionStatus } from '@dsvhvn/dung-chung/api';
import {
  Blank,
  Button,
  EmptyState,
  ErrorState,
  Icon,
  LoadingState,
  Pagination,
  SearchForm,
  SelectField,
  Table,
  Td,
  Th,
  Tr,
  useToast,
} from '@dsvhvn/dung-chung/ui';
import { PATHS } from '../../access/screens';
import { AreaPage, PageHeader } from '../../components/layout/PageHeader';
import { reviewSummary } from '../../components/reconstruction/dossier';
import { CreateReconstructionDialog } from '../../components/reconstruction/CreateReconstructionDialog';
import { HeritageChooser } from '../../components/reconstruction/HeritageChooser';
import { AttentionBadge, ReconstructionStatusBadge } from '../../components/reconstruction/ReconstructionStatusBadge';
import { queryKeys } from '../../lib/api/queryKeys';
import { adminReconstructionsApi } from '../../lib/api/reconstructionEndpoints';
import { PAGE_SIZE, slugMap, useListParams } from '../../lib/listParams';

// Dựng mô hình 3D — quản trị hệ thống. Danh sách hồ sơ dựng 3D: tên, di sản, cách dựng, giai đoạn, tiến độ bước, căn cứ (sự kiện, tư liệu); dấu
// "Cần xem lại" khi một sự kiện căn cứ không còn được xác nhận sau khi hồ sơ đã qua giai đoạn thu thập. Lọc theo di sản, giai đoạn, từ khóa (trên URL);
// "Lập hồ sơ" mở hộp lập hồ sơ rồi chuyển sang chi tiết hồ sơ.

const STATUS_SLUG = slugMap<ReconstructionStatus>({
  COLLECTING: 'thu-thap',
  MODELING: 'dang-dung',
  REVIEWING: 'cho-duyet',
  PUBLISHED: 'da-xuat-ban',
  CANCELLED: 'da-huy',
});

const STATUS_OPTIONS = [
  { value: '', label: 'Tất cả giai đoạn' },
  ...(Object.keys(RECONSTRUCTION_STATUS_LABEL) as ReconstructionStatus[]).map((s) => ({ value: STATUS_SLUG.toSlug(s), label: RECONSTRUCTION_STATUS_LABEL[s] })),
];

export default function ReconstructionsPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { params, update, page } = useListParams();
  const heritageParam = params.get('di-san') ?? '';
  const heritageName = params.get('ten-di-san');
  const status = STATUS_SLUG.fromSlug(params.get('trang-thai'));
  const keyword = params.get('tu-khoa') ?? '';
  const heritageId = /^\d+$/.test(heritageParam) ? Number(heritageParam) : ('' as const);
  const query: ReconstructionListQuery = { heritageId, status, keyword, page, pageSize: PAGE_SIZE };
  const filtered = Boolean(heritageId || status || keyword);
  const [creating, setCreating] = useState(false);

  const list = useQuery({
    queryKey: queryKeys.reconstructionList(query),
    queryFn: () => adminReconstructionsApi.list(query).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
  const total = list.data?.totalItems;

  return (
    <AreaPage>
      <PageHeader
        title="Dựng mô hình 3D"
        description={`${total === undefined ? '' : `${total} hồ sơ. `}Mỗi hồ sơ đi qua ba giai đoạn: thu thập và thẩm định căn cứ, dựng mô hình, duyệt và xuất bản.`}
        actions={
          <Button onClick={() => setCreating(true)}>
            <Icon name="plus" size={16} />
            Lập hồ sơ
          </Button>
        }
      />

      <div className="flex flex-col gap-3">
        <HeritageChooser
          label="Di sản"
          placeholder="Tất cả di sản"
          value={heritageId === '' ? null : heritageId}
          selectedName={heritageName}
          onChange={(id, name) => update({ 'di-san': id === null ? null : String(id), 'ten-di-san': name })}
        />
        <div className="flex flex-col gap-3 dsvmd:flex-row dsvmd:items-end">
          <SelectField
            label="Giai đoạn"
            name="trang-thai"
            value={STATUS_SLUG.toSlug(status)}
            options={STATUS_OPTIONS}
            onChange={(e) => update({ 'trang-thai': e.target.value })}
            containerClassName="dsvmd:w-60"
          />
          <SearchForm key={keyword} label="Tìm theo tên hồ sơ" placeholder="Tên hồ sơ" value={keyword} onSearch={(v) => update({ 'tu-khoa': v })} />
        </div>
      </div>

      {list.isPending ? (
        <LoadingState />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : list.data.items.length === 0 ? (
        filtered ? (
          <EmptyState
            icon="search"
            title={MESSAGES.noResults}
            action={
              <Button variant="secondary" onClick={() => update({ 'di-san': null, 'ten-di-san': null, 'trang-thai': null, 'tu-khoa': null })}>
                Bỏ bộ lọc
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon="box"
            title="Chưa có hồ sơ dựng 3D nào."
            action={
              <Button variant="secondary" onClick={() => setCreating(true)}>
                Lập hồ sơ
              </Button>
            }
          >
            Lập hồ sơ cho một di sản, gắn sự kiện đã thẩm định và tư liệu làm căn cứ, rồi dựng và xuất bản mô hình.
          </EmptyState>
        )
      ) : (
        <div>
          <Table caption="Danh sách hồ sơ dựng 3D" busy={list.isFetching}>
            <thead>
              <tr>
                <Th>Hồ sơ</Th>
                <Th>Di sản</Th>
                <Th>Cách dựng</Th>
                <Th>Giai đoạn</Th>
                <Th className="text-right">Tiến độ</Th>
                <Th>Căn cứ</Th>
                <Th>Cập nhật</Th>
              </tr>
            </thead>
            <tbody>
              {list.data.items.map((row) => (
                <Tr key={row.id}>
                  <Td className="min-w-[220px]">
                    <Link to={PATHS.reconstruction(row.id)} className="font-medium text-link underline-offset-4 hover:underline">
                      {row.title}
                    </Link>
                    <p className="type-body-s text-on-surface-variant">{row.targetPeriod}</p>
                    {row.attentionCount > 0 && (
                      <div className="mt-1">
                        <AttentionBadge count={row.attentionCount} />
                      </div>
                    )}
                  </Td>
                  <Td>
                    {row.heritageName ? (
                      <Link to={PATHS.heritage(row.heritageId)} className="text-link underline-offset-4 hover:underline">
                        {row.heritageName}
                      </Link>
                    ) : (
                      <Blank />
                    )}
                  </Td>
                  <Td>{row.methodLabel}</Td>
                  <Td>
                    <ReconstructionStatusBadge status={row.status} label={row.statusLabel} />
                    {reviewSummary(row) && <p className="mt-1 type-body-s text-on-surface-variant">{reviewSummary(row)}</p>}
                  </Td>
                  <Td className="text-right type-mono-label whitespace-nowrap">
                    {row.stepsDone}/{row.stepCount} bước
                  </Td>
                  <Td className="type-body-s whitespace-nowrap">
                    {row.eventCount} sự kiện · {row.materialCount} tư liệu{row.hasResult ? ' · có kết quả' : ''}
                  </Td>
                  <Td className="type-mono-label whitespace-nowrap">{formatDate(row.publishedAt ?? row.updatedAt ?? row.createdAt)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <Pagination
            label="hồ sơ dựng 3D"
            page={list.data.page}
            pageSize={list.data.pageSize}
            totalItems={list.data.totalItems}
            totalPages={list.data.totalPages}
            onChange={(next) => update({ trang: next })}
          />
        </div>
      )}

      {creating && (
        <CreateReconstructionDialog
          initialHeritage={heritageId === '' ? null : { id: heritageId, name: heritageName }}
          onCreated={(detail, message) => {
            setCreating(false);
            toast.success(message ?? MESSAGES.success('Lập hồ sơ dựng 3D'));
            queryClient.setQueryData(queryKeys.reconstruction(detail.id), detail);
            void queryClient.invalidateQueries({ queryKey: queryKeys.reconstructions });
            void navigate(PATHS.reconstruction(detail.id));
          }}
          onClose={() => setCreating(false)}
        />
      )}
    </AreaPage>
  );
}
