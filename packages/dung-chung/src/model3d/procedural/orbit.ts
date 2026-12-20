import type { CameraPreset } from './types';

// Góc nhìn của học liệu viết theo cú pháp `camera-orbit` của trình xem .glb ("45deg 75deg 105%"). Mô hình dựng bằng Three.js hiểu cùng cú pháp đó để giáo viên
// chọn góc một lần, dùng được cho cả hai loại mô hình: góc quay ngang tính từ mặt trước, góc nghiêng tính từ đỉnh đầu xuống, khoảng cách theo phần trăm.

const MODEL_VIEWER_DEFAULT_PERCENT = 105;

function angle(text: string | undefined): number | null {
  const match = /^(-?\d+(?:\.\d+)?)(deg|rad)$/.exec(text ?? '');
  if (!match) return null;
  return match[2] === 'deg' ? (Number(match[1]) * Math.PI) / 180 : Number(match[1]);
}

// Góc mở dọc của máy quay là 42 độ; chừa lề để đỉnh và chân công trình không sát mép khung.
const HALF_VIEW = (19 * Math.PI) / 180;
const MAX_DISTANCE = 18;

/**
 * Góc toàn cảnh phải thấy đủ công trình cao `height` (tháp chỉnh được số tầng nên góc lưu sẵn có thể cắt mất ngọn). Đã thấy đủ ngọn thì giữ nguyên; chưa thì
 * nhìn vào giữa thân và lùi máy quay theo đúng hướng cũ cho tới khi thấy cả ngọn lẫn chân.
 */
export function frameHeight(full: CameraPreset, height: number): CameraPreset {
  const [tx, ty, tz] = full.target;
  const dx = full.position[0] - tx;
  const dy = full.position[1] - ty;
  const dz = full.position[2] - tz;
  const flat = Math.hypot(dx, dz);
  if (flat === 0) return full;
  const down = Math.atan2(dy, flat);
  /** Góc từ trục nhìn tới độ cao `y` khi máy quay ở cách điểm nhìn `scale` lần khoảng cách cũ. */
  const angleTo = (y: number, targetY: number, scale: number) => Math.atan2(y - targetY - dy * scale, flat * scale) + down;
  if (angleTo(height, ty, 1) <= HALF_VIEW) return full;

  const middle = height / 2;
  const limit = MAX_DISTANCE / Math.hypot(flat, dy);
  let scale = 1;
  while (scale < limit && (angleTo(height, middle, scale) > HALF_VIEW || angleTo(0, middle, scale) < -HALF_VIEW)) scale += 0.02;
  return { position: [tx + dx * scale, middle + dy * scale, tz + dz * scale], target: [tx, middle, tz] };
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
