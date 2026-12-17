import type { CameraPreset } from './types';

// Góc nhìn của học liệu viết theo cú pháp `camera-orbit` của trình xem .glb ("45deg 75deg 105%"). Mô hình dựng bằng Three.js hiểu cùng cú pháp đó để giáo viên
// chọn góc một lần, dùng được cho cả hai loại mô hình: góc quay ngang tính từ mặt trước, góc nghiêng tính từ đỉnh đầu xuống, khoảng cách theo phần trăm.

const MODEL_VIEWER_DEFAULT_PERCENT = 105;

function angle(text: string | undefined): number | null {
  const match = /^(-?\d+(?:\.\d+)?)(deg|rad)$/.exec(text ?? '');
  if (!match) return null;
  return match[2] === 'deg' ? (Number(match[1]) * Math.PI) / 180 : Number(match[1]);
}

/**
 * Vị trí máy quay theo góc nhìn `orbit`; 105% (khoảng cách mặc định của trình xem .glb) ứng với khoảng cách của góc toàn cảnh. Phần ghi `auto` hoặc không đọc
 * được lấy theo góc toàn cảnh; góc nhìn trống thì trả đúng góc toàn cảnh.
 */
export function cameraFromOrbit(orbit: string | null | undefined, full: CameraPreset): CameraPreset {
  if (!orbit?.trim()) return full;
  const [tx, ty, tz] = full.target;
  const dx = full.position[0] - tx;
  const dy = full.position[1] - ty;
  const dz = full.position[2] - tz;
  const distance = Math.hypot(dx, dy, dz);
  if (distance === 0) return full;
  const [theta, phi, radius] = orbit.trim().split(/\s+/);
  const azimuth = angle(theta) ?? Math.atan2(dx, dz);
  const polar = angle(phi) ?? Math.acos(dy / distance);
  const percent = /^(\d+(?:\.\d+)?)%$/.exec(radius ?? '');
  const metres = /^(\d+(?:\.\d+)?)m$/.exec(radius ?? '');
  const r = percent ? (distance * Number(percent[1])) / MODEL_VIEWER_DEFAULT_PERCENT : metres ? Number(metres[1]) : distance;
  return {
    position: [tx + r * Math.sin(polar) * Math.sin(azimuth), ty + r * Math.cos(polar), tz + r * Math.sin(polar) * Math.cos(azimuth)],
    target: full.target,
  };
}
