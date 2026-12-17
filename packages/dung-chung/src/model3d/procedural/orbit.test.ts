import { describe, expect, it } from 'vitest';
import { cameraFromOrbit } from './orbit';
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
