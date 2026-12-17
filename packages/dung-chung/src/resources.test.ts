import { describe, expect, it } from 'vitest';
import type { LearningResource } from './api/resources';
import { embedResourceUrl, readEmbedResourceParams } from './embed';
import { draftFromDetail, draftToBody, emptyDraft } from './questions';
import type { QuestionDetail } from './api/questions';
import {
  CAMERA_PRESETS,
  canAddResource,
  clipLabel,
  embedPlayerUrl,
  formatSeconds,
  isValidCameraOrbit,
  mediaFragmentUrl,
  moveResource,
  parseSeconds,
  resourceTypeOfFile,
  resourcesOf,
  toStudentResource,
  validateResourceDetails,
  validateResourceFile,
} from './resources';

// Quy tắc phía giao diện của học liệu (cùng giới hạn với máy chủ), đoạn phát, góc nhìn, địa chỉ phát, và cách câu hỏi gửi danh sách học liệu.

const MB = 1024 * 1024;

describe('tệp học liệu tải lên', () => {
  it('nhận loại theo đuôi tệp và giới hạn dung lượng theo loại: ảnh 5 MB, âm thanh 10 MB, video 30 MB', () => {
    expect(resourceTypeOfFile({ name: 'a.JPG' })).toBe('IMAGE');
    expect(resourceTypeOfFile({ name: 'a.m4a' })).toBe('AUDIO');
    expect(resourceTypeOfFile({ name: 'a.webm' })).toBe('VIDEO');
    expect(resourceTypeOfFile({ name: 'a.glb' })).toBeNull();

    expect(validateResourceFile({ name: 'anh.png', size: 5 * MB, type: 'image/png' })).toBeNull();
    expect(validateResourceFile({ name: 'anh.png', size: 5 * MB + 1, type: 'image/png' })).toMatch(/^Tệp ảnh không hợp lệ: tối đa 5 MB/);
    expect(validateResourceFile({ name: 'nhac.mp3', size: 10 * MB, type: 'audio/mpeg' })).toBeNull();
    expect(validateResourceFile({ name: 'nhac.mp3', size: 11 * MB, type: 'audio/mpeg' })).toMatch(/^Tệp âm thanh không hợp lệ: tối đa 10 MB/);
    expect(validateResourceFile({ name: 'phim.mp4', size: 30 * MB, type: 'video/mp4' })).toBeNull();
    expect(validateResourceFile({ name: 'phim.mp4', size: 31 * MB, type: 'video/mp4' })).toMatch(/^Tệp video không hợp lệ: tối đa 30 MB/);
    expect(validateResourceFile({ name: 'mo-hinh.glb', size: 10, type: '' })).toMatch(/chỉ nhận ảnh JPG, PNG, WEBP, âm thanh MP3, M4A, OGG hoặc video MP4, WEBM/);
    expect(validateResourceFile({ name: 'gia.mp3', size: 10, type: 'image/png' })).toMatch(/chỉ nhận MP3, M4A hoặc OGG/);
    expect(validateResourceFile({ name: 'rong.ogg', size: 0, type: '' })).toMatch(/tệp rỗng/);
    expect(validateResourceFile(null)).toBe('Vui lòng nhập tệp học liệu.');
  });
});

describe('thông tin học liệu', () => {
  const base = { title: 'Đoan Môn', altText: '', startSecond: null, endSecond: null, cameraOrbit: '' };

  it('chữ thay thế bắt buộc với ảnh và mô hình 3D, không bắt buộc với âm thanh, video', () => {
    expect(validateResourceDetails({ ...base, type: 'IMAGE' })).toHaveProperty('altText');
    expect(validateResourceDetails({ ...base, type: 'MODEL_3D' })).toHaveProperty('altText');
    expect(validateResourceDetails({ ...base, type: 'AUDIO' })).toEqual({});
    expect(validateResourceDetails({ ...base, type: 'VIDEO' })).toEqual({});
    expect(validateResourceDetails({ ...base, type: 'IMAGE', altText: 'Cổng thành' })).toEqual({});
    expect(validateResourceDetails({ ...base, type: 'AUDIO', title: '  ' })).toHaveProperty('title');
  });

  it('đoạn phát: bắt đầu nhỏ hơn kết thúc, giây hợp lệ; góc nhìn đúng cú pháp', () => {
    expect(validateResourceDetails({ ...base, type: 'VIDEO', startSecond: 90, endSecond: 45 }).endSecond).toMatch(/giây bắt đầu phải nhỏ hơn giây kết thúc/);
    expect(validateResourceDetails({ ...base, type: 'VIDEO', startSecond: Number.NaN, endSecond: null })).toHaveProperty('startSecond');
    expect(validateResourceDetails({ ...base, type: 'AUDIO', startSecond: 30, endSecond: 65 })).toEqual({});
    expect(validateResourceDetails({ ...base, type: 'MODEL_3D', altText: 'Điện', cameraOrbit: 'nghiêng' })).toHaveProperty('cameraOrbit');
    expect(CAMERA_PRESETS.every((p) => isValidCameraOrbit(p.value))).toBe(true);
    expect(isValidCameraOrbit('auto 75deg 2m')).toBe(true);
  });

  it('đọc và viết giây, mô tả đoạn phát', () => {
    expect(parseSeconds('75')).toBe(75);
    expect(parseSeconds('1:15')).toBe(75);
    expect(parseSeconds('1:02:03')).toBe(3723);
    expect(parseSeconds('')).toBeNull();
    expect(parseSeconds('1:75')).toBeNaN();
    expect(parseSeconds('abc')).toBeNaN();
    expect(formatSeconds(75)).toBe('1:15');
    expect(formatSeconds(3723)).toBe('1:02:03');
    expect(clipLabel(30, 65)).toBe('Đoạn 0:30 - 1:05');
    expect(clipLabel(30, null)).toBe('Từ 0:30');
    expect(clipLabel(null, 40)).toBe('Đến 0:40');
    expect(clipLabel(null, null)).toBeNull();
  });

  it('tối đa 3 học liệu; đổi thứ tự lên, xuống', () => {
    expect(canAddResource(2)).toBe(true);
    expect(canAddResource(3)).toBe(false);
    expect(moveResource(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
    expect(moveResource(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c']);
  });
});

describe('phát và hiện học liệu', () => {
  it('đoạn mã thời gian của tệp; YouTube đổi sang trang nhúng không cookie kèm đoạn phát', () => {
    expect(mediaFragmentUrl('https://kho.test/a.mp3', 30, 65)).toBe('https://kho.test/a.mp3#t=30,65');
    expect(mediaFragmentUrl('https://kho.test/a.mp3', null, null)).toBe('https://kho.test/a.mp3');
    expect(embedPlayerUrl('https://www.youtube.com/watch?v=abcDEF12345', 10, 40)).toBe('https://www.youtube-nocookie.com/embed/abcDEF12345?start=10&end=40&rel=0');
    expect(embedPlayerUrl('https://youtu.be/abcDEF12345')).toBe('https://www.youtube-nocookie.com/embed/abcDEF12345?rel=0');
    expect(embedPlayerUrl('https://dsvh.gov.vn/video/1')).toBe('https://dsvh.gov.vn/video/1');
    expect(embedPlayerUrl('javascript:alert(1)')).toBeNull();
  });

  it('dữ liệu cũ không có resources vẫn dùng được; học liệu thiếu đường dẫn bị bỏ', () => {
    expect(resourcesOf({})).toEqual([]);
    expect(resourcesOf(null)).toEqual([]);
    const ok = { id: 1, type: 'IMAGE' as const, url: '/files/a.jpg', posterUrl: null, altText: 'A', startSecond: null, endSecond: null, cameraOrbit: null, title: 'A', credit: null, embed: false };
    expect(resourcesOf({ resources: [ok, { ...ok, id: 2, url: '' }] })).toEqual([ok]);
    expect(toStudentResource({ ...ok, url: null } as unknown as LearningResource)).toBeNull();
  });

  it('địa chỉ trang học liệu nhúng cho app: đọc lại đúng, từ chối tệp không phải http(s) và loại khác video, 3D', () => {
    const url = embedResourceUrl('https://diviet.id.vn/', {
      type: 'MODEL_3D',
      url: 'https://api.diviet.id.vn/files/models/a.glb',
      posterUrl: 'https://api.diviet.id.vn/files/a.jpg',
      startSecond: null,
      endSecond: null,
      cameraOrbit: '45deg 70deg 105%',
      title: 'Điện Kính Thiên',
      altText: 'Mô hình điện',
    });
    expect(url.startsWith('https://diviet.id.vn/nhung/hoc-lieu?')).toBe(true);
    expect(readEmbedResourceParams(new URL(url).searchParams)).toMatchObject({ type: 'MODEL_3D', cameraOrbit: '45deg 70deg 105%', title: 'Điện Kính Thiên', altText: 'Mô hình điện' });
    expect(readEmbedResourceParams(new URLSearchParams('loai=VIDEO&tep=javascript:alert(1)'))).toBeNull();
    expect(readEmbedResourceParams(new URLSearchParams('loai=IMAGE&tep=https://a.test/a.jpg'))).toBeNull();
    expect(readEmbedResourceParams(new URLSearchParams('loai=VIDEO&tep=https://a.test/a.mp4&tu=5&den=x'))).toMatchObject({ startSecond: 5, endSecond: null });
  });

  it('mô hình Three.js: cấu hình đi sau dấu # của trang nhúng, đọc lại nguyên vẹn; không có tệp vẫn là học liệu dùng được', () => {
    const sceneConfigJson = JSON.stringify({ template: 'citadel-gate', title: 'Cổng + thành & hào #1', params: { archCount: 1 } });
    const scene = { id: 3, type: 'MODEL_3D' as const, url: 'threejs://citadel-gate', posterUrl: null, altText: 'Cổng thành', startSecond: null, endSecond: null, cameraOrbit: '45deg 70deg 105%', title: 'Cổng thành', credit: null, embed: false, fileFormat: 'THREEJS' as const, sceneConfigJson };
    const url = new URL(embedResourceUrl('https://diviet.id.vn', scene));
    expect(url.search).not.toContain('citadel-gate');
    expect(readEmbedResourceParams(url.searchParams, url.hash)).toMatchObject({ type: 'MODEL_3D', fileFormat: 'THREEJS', sceneConfigJson, cameraOrbit: '45deg 70deg 105%' });
    expect(readEmbedResourceParams(url.searchParams)).toBeNull();

    expect(resourcesOf({ resources: [{ ...scene, url: '' }] })).toHaveLength(1);
    expect(toStudentResource({ ...scene, url: null } as unknown as LearningResource)).toMatchObject({ fileFormat: 'THREEJS', sceneConfigJson });
  });
});

describe('câu hỏi gửi danh sách học liệu', () => {
  it('câu mới gửi mảng rỗng; câu từ máy chủ cũ (không có resources) không gửi để giữ nguyên; có học liệu thì gửi mã theo thứ tự', () => {
    expect(draftToBody({ ...emptyDraft('SINGLE_CHOICE'), heritageId: 1 }).resourceIds).toEqual([]);
    const detail = { questionType: 'TRUE_FALSE', heritageId: 1, heritageName: 'A', levelMin: 1, levelMax: 2, options: [], pairs: [], steps: [], blanks: [], distractors: [], statements: [] } as unknown as QuestionDetail;
    expect(draftToBody(draftFromDetail(detail))).not.toHaveProperty('resourceIds');
    const withResources = { ...detail, resources: [{ id: 7 }, { id: 3 }] } as unknown as QuestionDetail;
    expect(draftToBody(draftFromDetail(withResources)).resourceIds).toEqual([7, 3]);
  });
});
