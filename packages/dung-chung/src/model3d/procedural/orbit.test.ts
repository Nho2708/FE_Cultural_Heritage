import { describe, expect, it } from 'vitest';
import { cameraFromOrbit, frameHeight } from './orbit';
import { getTemplateOption } from './presets';
import type { CameraPreset } from './types';

const full: CameraPreset = { position: [3, 2, 4], target: [0, 2, 0] };

describe('góc nhìn của mô hình Three.js theo cú pháp camera-orbit', () => {
  it('trống thì giữ góc toàn cảnh', () => {
    expect(cameraFromOrbit(null, full)).toBe(full);
    expect(cameraFromOrbit('  ', full)).toBe(full);
  });

  it('mặt trước, bên phải và nhìn từ trên; 105% bằng khoảng cách toàn cảnh', () => {
    const front = cameraFromOrbit('0deg 90deg 105%', full);
    [0, 2, 5].forEach((value, i) => expect(front.position[i]).toBeCloseTo(value));
    const right = cameraFromOrbit('90deg 90deg 52.5%', full);
    [2.5, 2, 0].forEach((value, i) => expect(right.position[i]).toBeCloseTo(value));
    expect(cameraFromOrbit('0deg 25deg 105%', full).position[1]).toBeGreaterThan(6);
    expect(front.target).toEqual([0, 2, 0]);
  });

  it('phần ghi auto lấy theo góc toàn cảnh', () => {
    const same = cameraFromOrbit('auto auto auto', full);
    full.position.forEach((value, i) => expect(same.position[i]).toBeCloseTo(value));
  });
});

describe('góc toàn cảnh thấy đủ công trình', () => {
  /** Góc (độ) từ trục nhìn tới một độ cao trên trục công trình; khung nhìn mở 21 độ về mỗi phía. */
  const degreesTo = ({ position, target }: CameraPreset, y: number) => {
    const flat = Math.hypot(position[0] - target[0], position[2] - target[2]);
    return ((Math.atan2(y - position[1], flat) + Math.atan2(position[1] - target[1], flat)) * 180) / Math.PI;
  };

  it.each([
    ['tháp chùa 5 tầng', 'pagoda-tower', 6.79],
    ['tháp chùa 7 tầng', 'pagoda-tower', 8.23],
    ['tháp gạch 4 tầng', 'ancient-tower', 7.38],
  ] as const)('%s: góc lưu sẵn cắt ngọn thì lùi máy quay, giữ hướng nhìn, thấy cả ngọn và chân', (_, template, height) => {
    const preset = getTemplateOption(template).defaultConfig.camera.full;
    expect(degreesTo(preset, height)).toBeGreaterThan(21);
    const framed = frameHeight(preset, height);
    expect(degreesTo(framed, height)).toBeLessThan(21);
    expect(degreesTo(framed, 0)).toBeGreaterThan(-21);
    const heading = ({ position, target }: CameraPreset) => Math.atan2(position[0] - target[0], position[2] - target[2]);
    expect(heading(framed)).toBeCloseTo(heading(preset));
  });

  it('công trình thấp đã thấy đủ thì giữ nguyên góc của khuôn mẫu', () => {
    const preset = getTemplateOption('pagoda-tower').defaultConfig.camera.full;
    expect(frameHeight(preset, 5)).toBe(preset);
  });
});
