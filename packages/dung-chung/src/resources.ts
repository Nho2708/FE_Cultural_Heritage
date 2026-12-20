import type { LearningResource, LearningResourceType, StudentResource } from './api/resources';
import { MESSAGES } from './messages';
import { formatFileSize, IMAGE_UPLOAD, type PickedFile } from './files';

// Học liệu của câu hỏi và phần bài học (ảnh, âm thanh, video, mô hình 3D): nhãn, quy tắc kiểm phía giao diện (cùng giới hạn với máy chủ; máy chủ vẫn
// kiểm theo nội dung tệp và là nơi quyết định), đoạn phát, góc nhìn 3D và địa chỉ phát. Dùng chung cho web quản trị, web học tập và app mobile.

export const RESOURCE_TYPES: readonly LearningResourceType[] = ['IMAGE', 'AUDIO', 'VIDEO', 'MODEL_3D'];

export const RESOURCE_TYPE_LABEL: Record<LearningResourceType, string> = {
  IMAGE: 'Ảnh',
  AUDIO: 'Âm thanh',
  VIDEO: 'Video',
  MODEL_3D: 'Mô hình 3D',
};

/** Một câu hỏi, một phần bài học có tối đa 3 học liệu. */
export const MAX_RESOURCES = 3;

export const RESOURCE_TITLE_MAX = 255;
export const RESOURCE_ALT_MAX = 500;
export const RESOURCE_CREDIT_MAX = 500;
/** Giây lớn nhất của đoạn phát (6 giờ). */
export const RESOURCE_MAX_SECOND = 6 * 60 * 60;

type UploadType = Exclude<LearningResourceType, 'MODEL_3D'>;

interface UploadRule {
  maxBytes: number;
  maxLabel: string;
  extensions: readonly string[];
  mimeTypes: readonly string[];
  formats: string;
}

/** Giới hạn tệp tải lên theo loại: ảnh như ảnh câu hỏi (5 MB), âm thanh 10 MB, video 30 MB. Mô hình 3D chỉ lấy từ thư viện di sản. */
export const RESOURCE_UPLOAD: Record<UploadType, UploadRule> = {
  IMAGE: { maxBytes: IMAGE_UPLOAD.maxBytes, maxLabel: '5 MB', extensions: IMAGE_UPLOAD.extensions, mimeTypes: IMAGE_UPLOAD.mimeTypes, formats: 'JPG, PNG hoặc WEBP' },
  AUDIO: {
    maxBytes: 10 * 1024 * 1024,
    maxLabel: '10 MB',
    extensions: ['mp3', 'm4a', 'ogg', 'oga'],
    mimeTypes: ['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg'],
    formats: 'MP3, M4A hoặc OGG',
  },
  VIDEO: { maxBytes: 30 * 1024 * 1024, maxLabel: '30 MB', extensions: ['mp4', 'webm', 'm4v'], mimeTypes: ['video/mp4', 'video/webm'], formats: 'MP4 hoặc WEBM' },
};

/** Giá trị cho thuộc tính `accept` của ô chọn tệp học liệu (mọi loại tải lên được). */
export const RESOURCE_UPLOAD_ACCEPT = (['IMAGE', 'AUDIO', 'VIDEO'] as const)
  .flatMap((type) => [...RESOURCE_UPLOAD[type].extensions.map((e) => `.${e}`), ...RESOURCE_UPLOAD[type].mimeTypes])
  .join(',');

const extensionOf = (name: string) => (name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '');

/** Loại học liệu đoán theo đuôi tệp (máy chủ nhận dạng lại bằng nội dung); null khi không phải ảnh, âm thanh, video nhận được. */
export function resourceTypeOfFile(file: Pick<PickedFile, 'name'>): UploadType | null {
  const extension = extensionOf(file.name);
  return (['IMAGE', 'AUDIO', 'VIDEO'] as const).find((type) => RESOURCE_UPLOAD[type].extensions.includes(extension)) ?? null;
}

/** Lỗi của tệp học liệu đã chọn (null là hợp lệ): rỗng, sai định dạng, quá dung lượng của loại. */
export function validateResourceFile(file: PickedFile | null): string | null {
  if (!file) return MESSAGES.required('tệp học liệu');
  const type = resourceTypeOfFile(file);
  if (!type) return MESSAGES.invalid('Tệp học liệu', 'chỉ nhận ảnh JPG, PNG, WEBP, âm thanh MP3, M4A, OGG hoặc video MP4, WEBM');
  const rule = RESOURCE_UPLOAD[type];
  const label = `Tệp ${RESOURCE_TYPE_LABEL[type].toLowerCase()}`;
  if (file.size === 0) return MESSAGES.invalid(label, 'tệp rỗng');
  if (file.type !== '' && !rule.mimeTypes.includes(file.type)) return MESSAGES.invalid(label, `chỉ nhận ${rule.formats}`);
  if (file.size > rule.maxBytes) return MESSAGES.invalid(label, `tối đa ${rule.maxLabel}, tệp này ${formatFileSize(file.size)}`);
  return null;
}

/** Ảnh và mô hình 3D bắt buộc chữ thay thế (cho học sinh dùng trình đọc màn hình). */
export function requiresAltText(type: LearningResourceType): boolean {
  return type === 'IMAGE' || type === 'MODEL_3D';
}

/** Âm thanh và video chọn được đoạn phát. */
export function hasClip(type: LearningResourceType): boolean {
  return type === 'AUDIO' || type === 'VIDEO';
}

/**
 * Đọc giây từ chữ giáo viên gõ: "75", "1:15" hoặc "1:02:03". Trống trả null; sai định dạng trả NaN.
 */
export function parseSeconds(text: string): number | null {
  const value = text.trim();
  if (value === '') return null;
  if (!/^\d+(:\d{1,2}){0,2}$/.test(value)) return Number.NaN;
  const parts = value.split(':').map(Number);
  if (parts.slice(1).some((p) => p >= 60)) return Number.NaN;
  return parts.reduce((total, part) => total * 60 + part, 0);
}

/** Giây thành "m:ss" hoặc "h:mm:ss": 75 → "1:15". */
export function formatSeconds(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = whole % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Mô tả đoạn phát: "Đoạn 0:30 - 1:05", "Từ 0:30", "Đến 1:05"; null khi phát cả tệp. */
export function clipLabel(start: number | null | undefined, end: number | null | undefined): string | null {
  const hasStart = start !== null && start !== undefined && start > 0;
  const hasEnd = end !== null && end !== undefined;
  if (hasStart && hasEnd) return `Đoạn ${formatSeconds(start)} - ${formatSeconds(end)}`;
  if (hasStart) return `Từ ${formatSeconds(start)}`;
  if (hasEnd) return `Đến ${formatSeconds(end)}`;
  return null;
}

/** Đoạn phát của âm thanh, video ("Đoạn 0:30 - 1:05"); null với loại khác hoặc khi phát cả tệp. */
export function resourceClipLabel(resource: Pick<StudentResource, 'type' | 'startSecond' | 'endSecond'>): string | null {
  return hasClip(resource.type) ? clipLabel(resource.startSecond, resource.endSecond) : null;
}

/** Câu lỗi của đoạn phát (null là hợp lệ), cùng quy tắc với máy chủ: giây trong khoảng, bắt đầu nhỏ hơn kết thúc. */
export function clipProblem(start: number | null, end: number | null): { field: 'startSecond' | 'endSecond'; message: string } | null {
  if (start !== null && (Number.isNaN(start) || start < 0 || start > RESOURCE_MAX_SECOND)) {
    return { field: 'startSecond', message: MESSAGES.invalid('Giây bắt đầu', 'nhập số giây hoặc phút:giây, ví dụ 75 hoặc 1:15') };
  }
  if (end !== null && (Number.isNaN(end) || end < 1 || end > RESOURCE_MAX_SECOND)) {
    return { field: 'endSecond', message: MESSAGES.invalid('Giây kết thúc', 'nhập số giây hoặc phút:giây, lớn hơn 0') };
  }
  if (start !== null && end !== null && start >= end) {
    return { field: 'endSecond', message: MESSAGES.invalid('Đoạn phát', 'giây bắt đầu phải nhỏ hơn giây kết thúc') };
  }
  return null;
}

const CAMERA_ORBIT = /^(auto|-?\d+(\.\d+)?(deg|rad)) (auto|-?\d+(\.\d+)?(deg|rad)) (auto|\d+(\.\d+)?(m|cm|mm|%))$/;

/** Góc nhìn theo cú pháp `camera-orbit` của trình xem 3D: góc quay ngang, góc nghiêng, khoảng cách, ví dụ "45deg 75deg 105%". */
export function isValidCameraOrbit(value: string): boolean {
  const text = value.trim().replace(/\s+/g, ' ');
  return text.length <= 64 && CAMERA_ORBIT.test(text);
}

export interface CameraPreset {
  value: string;
  label: string;
}

/** Các góc nhìn dựng sẵn cho mô hình 3D; giá trị đầu là góc mặc định của trình xem. */
export const CAMERA_PRESETS: readonly CameraPreset[] = [
  { value: '0deg 75deg 105%', label: 'Mặt trước' },
  { value: '45deg 70deg 105%', label: 'Chếch bên phải' },
  { value: '-45deg 70deg 105%', label: 'Chếch bên trái' },
  { value: '90deg 75deg 105%', label: 'Bên phải' },
  { value: '180deg 75deg 105%', label: 'Mặt sau' },
  { value: '0deg 25deg 115%', label: 'Nhìn từ trên xuống' },
  { value: '0deg 75deg 65%', label: 'Cận cảnh mặt trước' },
];

/** Nhãn của góc nhìn: tên góc dựng sẵn hoặc chính chuỗi góc nhìn. */
export function cameraOrbitLabel(value: string | null | undefined): string {
  if (!value) return 'Mặc định';
  return CAMERA_PRESETS.find((p) => p.value === value.trim())?.label ?? value;
}

export interface ResourceDetails {
  type: LearningResourceType;
  title: string;
  altText: string;
  /** Giây đã đọc bằng `parseSeconds` (null là trống, NaN là sai định dạng). */
  startSecond: number | null;
  endSecond: number | null;
  cameraOrbit: string;
  credit?: string;
}

/** Lỗi theo ô của thông tin học liệu (khóa trùng tên trường gửi lên); đối tượng rỗng là hợp lệ. */
export function validateResourceDetails(details: ResourceDetails): Record<string, string> {
  const errors: Record<string, string> = {};
  const title = details.title.trim();
  if (title === '') errors.title = MESSAGES.required('tiêu đề học liệu');
  else if (title.length > RESOURCE_TITLE_MAX) errors.title = MESSAGES.invalid('Tiêu đề học liệu', `tối đa ${RESOURCE_TITLE_MAX} ký tự`);
  const alt = details.altText.trim();
  if (requiresAltText(details.type) && alt === '') errors.altText = MESSAGES.required('chữ thay thế (mô tả cho học sinh không xem được hình)');
  else if (alt.length > RESOURCE_ALT_MAX) errors.altText = MESSAGES.invalid('Chữ thay thế', `tối đa ${RESOURCE_ALT_MAX} ký tự`);
  if ((details.credit ?? '').trim().length > RESOURCE_CREDIT_MAX) errors.credit = MESSAGES.invalid('Ghi công', `tối đa ${RESOURCE_CREDIT_MAX} ký tự`);
  if (hasClip(details.type)) {
    const problem = clipProblem(details.startSecond, details.endSecond);
    if (problem) errors[problem.field] = problem.message;
  }
  if (details.type === 'MODEL_3D' && details.cameraOrbit.trim() !== '' && !isValidCameraOrbit(details.cameraOrbit)) {
    errors.cameraOrbit = MESSAGES.invalid('Góc nhìn', 'ba phần cách nhau bằng dấu cách, ví dụ 45deg 75deg 105%');
  }
  return errors;
}

/** Thêm được học liệu nữa không (chưa đủ 3). */
export function canAddResource(count: number): boolean {
  return count < MAX_RESOURCES;
}

/** Đổi chỗ một học liệu lên (-1) hoặc xuống (+1); ra ngoài danh sách thì giữ nguyên. */
export function moveResource<T>(items: readonly T[], index: number, step: -1 | 1): T[] {
  const target = index + step;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return [...items];
  const next = [...items];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}

/** Mô hình 3D dựng bằng Three.js từ khuôn mẫu (vẽ từ cấu hình JSON, không có tệp để tải). */
export function isThreeJsResource(resource: Pick<StudentResource, 'type' | 'fileFormat' | 'sceneConfigJson'>): boolean {
  return resource.type === 'MODEL_3D' && resource.fileFormat === 'THREEJS' && Boolean(resource.sceneConfigJson);
}

/** Học liệu của thư viện ở dạng học sinh thấy (để xem trước trong web quản trị); null khi không còn đường dẫn phát. */
export function toStudentResource(resource: LearningResource): StudentResource | null {
  if (!resource.url && !isThreeJsResource(resource)) return null;
  return {
    id: resource.id,
    type: resource.type,
    url: resource.url ?? '',
    posterUrl: resource.posterUrl,
    altText: resource.altText,
    startSecond: resource.startSecond,
    endSecond: resource.endSecond,
    cameraOrbit: resource.cameraOrbit,
    title: resource.title,
    credit: resource.credit,
    embed: resource.embed,
    fileFormat: resource.fileFormat ?? null,
    sceneConfigJson: resource.sceneConfigJson ?? null,
  };
}

/** Học liệu của một câu hay một phần, chịu được dữ liệu cũ không có trường `resources` (hoặc học liệu thiếu đường dẫn). */
export function resourcesOf(owner: { resources?: StudentResource[] | null } | null | undefined): StudentResource[] {
  return (owner?.resources ?? []).filter((r) => r && RESOURCE_TYPES.includes(r.type) && ((typeof r.url === 'string' && r.url !== '') || isThreeJsResource(r)));
}

/**
 * Địa chỉ phát một đoạn của tệp âm thanh, video bằng đoạn mã thời gian của địa chỉ (`#t=đầu,cuối`): trình duyệt bắt đầu ở giây đầu và dừng ở giây cuối.
 * Trình phát vẫn tự canh thêm để dừng đúng chỗ trên trình duyệt không hiểu đoạn mã.
 */
export function mediaFragmentUrl(url: string, start: number | null | undefined, end: number | null | undefined): string {
  const from = start ?? 0;
  if (from <= 0 && (end === null || end === undefined)) return url;
  const base = url.split('#')[0]!;
  return `${base}#t=${from}${end !== null && end !== undefined ? `,${end}` : ''}`;
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{6,20}$/;

/** Mã video YouTube trong một địa chỉ (watch, youtu.be, shorts, embed); null nếu không phải YouTube. */
export function youtubeIdOf(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname.replace(/^www\.|^m\./, '');
  let id: string | null = null;
  if (host === 'youtu.be') id = parsed.pathname.slice(1).split('/')[0] ?? null;
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parsed.pathname === '/watch') id = parsed.searchParams.get('v');
    else {
      const match = /^\/(embed|shorts|live)\/([^/]+)/.exec(parsed.pathname);
      id = match?.[2] ?? null;
    }
  }
  return id && YOUTUBE_ID.test(id) ? id : null;
}

/**
 * Địa chỉ cho khung nhúng của học liệu là trang nhúng: video YouTube đổi sang trang nhúng không cookie kèm đoạn phát; địa chỉ khác giữ nguyên
 * (chỉ nhận http, https). Null khi địa chỉ không dùng được.
 */
export function embedPlayerUrl(url: string, start?: number | null, end?: number | null): string | null {
  const id = youtubeIdOf(url);
  if (id) {
    const params = new URLSearchParams();
    if (start && start > 0) params.set('start', String(start));
    if (end) params.set('end', String(end));
    params.set('rel', '0');
    return `https://www.youtube-nocookie.com/embed/${id}?${params.toString()}`;
  }
  return /^https?:\/\//i.test(url) ? url : null;
}

/** Câu mô tả học liệu cho trình đọc màn hình và nhãn: "Âm thanh: Tiếng chiêng Tây Nguyên". */
export function resourceLabel(resource: Pick<StudentResource, 'type' | 'title'>): string {
  return `${RESOURCE_TYPE_LABEL[resource.type]}: ${resource.title}`;
}
