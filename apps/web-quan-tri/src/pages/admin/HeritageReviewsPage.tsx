import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import type { HeritageReviewStatus } from '@dsvhvn/dung-chung/api';
import { formatDateTime, HERITAGE_REVIEW_STATUS_LABEL, MESSAGES } from '@dsvhvn/dung-chung';
import { Blank, EmptyState, ErrorState, LoadingState, Pagination, SearchForm, SelectField, Table, Td, Th, Tr } from '@dsvhvn/dung-chung/ui';
import { PATHS } from '../../access/screens';
import { HeritageReviewBadge } from '../../components/heritage/HeritageReviewBadge';
import { HeritageStatusBadge } from '../../components/heritage/HeritageStatusBadge';
import { AreaPage, PageHeader } from '../../components/layout/PageHeader';
import { adminHeritagesApi, type HeritageListQuery } from '../../lib/api/endpoints';
import { queryKeys } from '../../lib/api/queryKeys';
import { PAGE_SIZE, slugMap, useListParams } from '../../lib/listParams';

// Hàng chờ thẩm định di sản: mặc định là hồ sơ chờ thẩm định; bấm tên mở tab Thẩm định của Biên tập di sản.

const SLUG = slugMap<HeritageReviewStatus>({
  SUBMITTED: 'cho-tham-dinh',
  NEEDS_REVISION: 'can-sua',
  REJECTED: 'bi-tu-choi',
  VERIFIED: 'da-dat',
  OUTDATED: 'can-tham-dinh-lai',
});
const OPTIONS = (Object.keys(HERITAGE_REVIEW_STATUS_LABEL) as HeritageReviewStatus[]).map((s) => ({ value: SLUG.toSlug(s), label: HERITAGE_REVIEW_STATUS_LABEL[s] }));

export default function HeritageReviewsPage() {
  const { params, update, page } = useListParams();
  const keyword = params.get('tu-khoa') ?? '';
  const reviewStatus = SLUG.fromSlug(params.get('trang-thai')) || 'SUBMITTED';
  const query: HeritageListQuery = { keyword, reviewStatus, page, pageSize: PAGE_SIZE };
  const list = useQuery({
    queryKey: queryKeys.heritageList(query),
    queryFn: () => adminHeritagesApi.list(query).then((r) => r.data),
    placeholderData: keepPreviousData,
  });

  return (
    <AreaPage>
      <PageHeader title="Thẩm định di sản" description="Hồ sơ cần đạt thẩm định chuyên môn và bản quyền trước khi xuất bản. Người nộp không thẩm định hồ sơ của mình." />
      <div className="flex flex-col gap-3 dsvmd:flex-row dsvmd:items-end">
        <SearchForm key={keyword} label="Tìm theo tên di sản" placeholder="Tên di sản" value={keyword} onSearch={(value) => update({ 'tu-khoa': value })} />
        <SelectField label="Trạng thái" name="trang-thai" value={SLUG.toSlug(reviewStatus)} options={OPTIONS} onChange={(e) => update({ 'trang-thai': e.target.value })} />
      </div>
      {list.isPending ? (
        <LoadingState />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : list.data.items.length === 0 ? (
        <EmptyState
          icon="shield-check"
          title={keyword ? MESSAGES.noResults : reviewStatus === 'SUBMITTED' ? 'Không có hồ sơ nào chờ thẩm định.' : 'Không có hồ sơ nào ở trạng thái này.'}
        />
      ) : (
        <div>
          <Table caption="Hồ sơ thẩm định di sản" busy={list.isFetching}>
            <thead>
              <tr>
                <Th>Tên</Th>
                <Th>Tỉnh</Th>
                <Th>Thẩm định</Th>
                <Th>Trạng thái</Th>
                <Th>Nộp lúc</Th>
              </tr>
            </thead>
            <tbody>
              {list.data.items.map((item) => (
                <Tr key={item.id}>
                  <Td className="min-w-[200px]">
                    <Link to={`${PATHS.heritage(item.id)}?tab=tham-dinh`} className="font-medium text-link underline-offset-4 hover:underline">
                      {item.name}
                    </Link>
                  </Td>
                  <Td>{item.provinceName ?? <Blank />}</Td>
                  <Td>
                    <HeritageReviewBadge status={item.reviewStatus} />
                  </Td>
                  <Td>
                    <HeritageStatusBadge status={item.status} />
                  </Td>
                  <Td className="type-mono-label whitespace-nowrap">{item.submittedAt ? formatDateTime(item.submittedAt) : <Blank />}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <Pagination
            label="hồ sơ"
            page={list.data.page}
            pageSize={list.data.pageSize}
            totalItems={list.data.totalItems}
            totalPages={list.data.totalPages}
            onChange={(next) => update({ trang: next })}
          />
        </div>
      )}
    </AreaPage>
  );
}
