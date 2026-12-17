// oxlint-disable-next-line typescript/triple-slash-reference
/// <reference path="./three.d.ts" />
import * as THREE from 'three';

/** Tạo texture bia đá Tiến sĩ khắc chữ Hán độ phân giải cao (0 KB tệp ngoài). */
export function createSteleFaceTexture(titleText = '進 士 題 名 記'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const grad = ctx.createLinearGradient(0, 0, 512, 768);
  grad.addColorStop(0, '#5a635e');
  grad.addColorStop(0.5, '#4c5450');
  grad.addColorStop(1, '#3f4743');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 768);

  let seed = 1484;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 4200; i += 1) {
    const x = rand() * 512;
    const y = rand() * 768;
    const size = 1 + rand() * 2.4;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(220, 226, 218, 0.06)' : 'rgba(20, 25, 22, 0.08)';
    ctx.fillRect(x, y, size, size);
  }

  ctx.strokeStyle = '#8b948c';
  ctx.lineWidth = 10;
  ctx.strokeRect(22, 22, 468, 724);
  ctx.strokeStyle = '#313834';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, 440, 696);
  ctx.strokeStyle = '#9aa39a';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, 416, 672);

  const corners: Array<[number, number]> = [
    [56, 56],
    [456, 56],
    [56, 712],
    [456, 712],
  ];
  ctx.fillStyle = '#9ea89f';
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(32, 38, 35, 0.45)';
  ctx.fillRect(108, 72, 296, 78);
  ctx.strokeStyle = '#b4beb3';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(108, 72, 296, 78);

  ctx.fillStyle = '#dce2d8';
  ctx.font = 'bold 36px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(titleText, 256, 112);

  const chars = '大越國子監進士題名碑記洪德年間科甲賢才國家元氣文廟千秋名垂青史禮義廉恥仁智信忠孝節義';
  ctx.fillStyle = 'rgba(222, 228, 219, 0.78)';
  ctx.font = '20px serif';
  const cols = 11;
  const startX = 424;
  const stepX = 33.5;
  const startY = 186;
  const stepY = 26;

  for (let c = 0; c < cols; c += 1) {
    const x = startX - c * stepX;
    ctx.strokeStyle = 'rgba(165, 174, 165, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 16, 172);
    ctx.lineTo(x + 16, 694);
    ctx.stroke();

    const rows = c === cols - 1 ? 12 : 19;
    for (let r = 0; r < rows; r += 1) {
      const ch = chars[(c * 17 + r * 7) % chars.length] ?? '文';
      ctx.fillText(ch, x, startY + r * stepY);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Tạo texture gạch Bát Tràng lát sân. */
export function createCourtyardBrickTexture(repeatX = 5, repeatY = 5): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = '#9c5a44';
  ctx.fillRect(0, 0, 256, 256);

  const tiles = 4;
  const tileSize = 256 / tiles;
  const shades = ['#9f5c46', '#94533e', '#a6624b', '#8e4f3b'];

  for (let row = 0; row < tiles; row += 1) {
    for (let col = 0; col < tiles; col += 1) {
      ctx.fillStyle = shades[(row * 3 + col) % shades.length] ?? '#9f5c46';
      ctx.fillRect(col * tileSize + 2, row * tileSize + 2, tileSize - 4, tileSize - 4);
      ctx.strokeStyle = '#6c4134';
      ctx.lineWidth = 3;
      ctx.strokeRect(col * tileSize + 1.5, row * tileSize + 1.5, tileSize - 3, tileSize - 3);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Tạo texture ngói mũi hài truyền thống Việt Nam. */
export function createRoofTileTexture(baseColor = '#9e3b24', repeatX = 4, repeatY = 2): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 8;
  const rw = 256 / cols;
  const rh = 256 / rows;

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const x = c * rw + (r % 2 === 0 ? 0 : rw / 2);
      const y = r * rh;
      ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
      ctx.beginPath();
      ctx.arc(x, y + rh * 0.5, rw * 0.52, 0, Math.PI, false);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40, 14, 8, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Tạo texture đá khối xếp khít (Thành nhà Hồ, tường thành cổ). */
export function createStoneBlockTexture(baseColor = '#7c857d', repeatX = 3, repeatY = 2): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  const rows = 6;
  const cols = 3;
  const rh = 256 / rows;
  const rw = 256 / cols;

  for (let r = 0; r < rows; r += 1) {
    const offset = r % 2 === 0 ? 0 : rw / 2;
    for (let c = -1; c <= cols; c += 1) {
      const x = c * rw + offset;
      const y = r * rh;
      ctx.fillStyle = (r * 5 + c) % 2 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x + 2, y + 2, rw - 4, rh - 4);
      ctx.strokeStyle = 'rgba(35, 40, 36, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x + 1, y + 1, rw - 2, rh - 2);
    }
  }

  // Rêu phong nhẹ
  for (let i = 0; i < 65; i += 1) {
    const mx = ((i * 53) % 250) + 3;
    const my = ((i * 97) % 250) + 3;
    ctx.fillStyle = 'rgba(72, 92, 62, 0.14)';
    ctx.beginPath();
    ctx.arc(mx, my, 4 + (i % 6), 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Tạo texture gạch nung cổ (Tháp Vĩnh Hưng, tháp Chăm). */
export function createAncientBrickTexture(baseColor = '#9f462c', repeatX = 3, repeatY = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  const rows = 12;
  const cols = 4;
  const rh = 256 / rows;
  const rw = 256 / cols;

  for (let r = 0; r < rows; r += 1) {
    const offset = r % 2 === 0 ? 0 : rw / 2;
    for (let c = -1; c <= cols; c += 1) {
      const x = c * rw + offset;
      const y = r * rh;
      const tone = (r * 7 + c * 3) % 3;
      ctx.fillStyle = tone === 0 ? 'rgba(255,210,170,0.08)' : tone === 1 ? 'rgba(0,0,0,0.12)' : 'rgba(60,30,15,0.06)';
      ctx.fillRect(x + 1, y + 1, rw - 2, rh - 2);
      ctx.strokeStyle = 'rgba(42, 18, 10, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, rw, rh);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Tạo texture mặt hồ gợn sóng nhẹ. */
export function createWaterTexture(waterColor = '#2f6e62'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = waterColor;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 42; i += 1) {
    const x = (i * 37) % 256;
    const y = (i * 23) % 256;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(15,35,30,0.15)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 18, y);
    ctx.quadraticCurveTo(x, y - 4, x + 18, y);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
