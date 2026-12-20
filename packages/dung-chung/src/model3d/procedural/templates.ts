// oxlint-disable-next-line typescript/triple-slash-reference
/// <reference path="./three.d.ts" />
import * as THREE from 'three';
import {
  createAncientBrickTexture,
  createCourtyardBrickTexture,
  createRoofTileTexture,
  createSteleFaceTexture,
  createStoneBlockTexture,
  createWaterTexture,
} from './textures';
import type { ProceduralModelConfig } from './types';

export interface BuiltSceneHandle {
  scene: THREE.Scene;
  toggleGroup: THREE.Group | null;
  dispose: () => void;
}

interface SceneContext {
  scene: THREE.Scene;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  trackTex: <T extends THREE.Texture>(t: T) => T;
  addCurvedEave: (parent: THREE.Object3D, start: THREE.Vector3, mid: THREE.Vector3, end: THREE.Vector3, mat: THREE.Material, radius?: number) => void;
  dispose: () => void;
}

function createSceneContext(skyColor = '#f2ece1'): SceneContext {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(skyColor);
  scene.fog = new THREE.Fog(skyColor, 16, 34);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // Ánh sáng chuẩn ngoài trời ấm áp + đổ bóng mềm
  const hemi = new THREE.HemisphereLight('#fffaf0', '#b59478', 0.95);
  hemi.position.set(0, 12, 0);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#fff5e4', 1.65);
  sun.position.set(7.5, 11.5, 8.5);
  sun.castShadow = true;
  sun.shadow.mapSize.width = 2048;
  sun.shadow.mapSize.height = 2048;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 32;
  sun.shadow.camera.left = -8.5;
  sun.shadow.camera.right = 8.5;
  sun.shadow.camera.top = 8.5;
  sun.shadow.camera.bottom = -8.5;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const fillLight = new THREE.DirectionalLight('#d8e4f0', 0.48);
  fillLight.position.set(-7, 5.5, -6);
  scene.add(fillLight);

  const addCurvedEave = (
    parent: THREE.Object3D,
    start: THREE.Vector3,
    mid: THREE.Vector3,
    end: THREE.Vector3,
    mat: THREE.Material,
    radius = 0.065,
  ) => {
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const mesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 16, radius, 8, false)), mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
  };

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
  };

  return { scene, trackGeo, trackMat, trackTex, addCurvedEave, dispose };
}

// ============================================================================
// TEMPLATE 1: STELE-PAVILION (Nhà bia & Rùa đá đội bia Tiến sĩ Văn Miếu)
// ============================================================================
function buildStelePavilion(ctx: SceneContext, config: ProceduralModelConfig): BuiltSceneHandle {
  const { scene, trackGeo, trackMat, trackTex, addCurvedEave, dispose } = ctx;
  const p = config.params;

  const lanternLight = new THREE.PointLight('#ffcf86', 1.2, 6, 1.5);
  lanternLight.position.set(0, 2.75, 1.45);
  scene.add(lanternLight);

  const brickTex = trackTex(createCourtyardBrickTexture(5, 5));
  const roofTex = trackTex(createRoofTileTexture(p.roofColor ?? '#9e3b24', 4, 2));
  const steleFaceTex = trackTex(createSteleFaceTexture(p.inscriptionTitle ?? '進 士 題 名 記'));

  const brickMat = trackMat(new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88, metalness: 0.02 }));
  const stonePlinthMat = trackMat(new THREE.MeshStandardMaterial({ color: '#8f918c', roughness: 0.85, metalness: 0.05 }));
  const turtleStoneMat = trackMat(new THREE.MeshStandardMaterial({ color: '#616863', roughness: 0.78, metalness: 0.06 }));
  const steleBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: p.primaryColor ?? '#535b56', roughness: 0.72, metalness: 0.08 }));
  const steleFaceMat = trackMat(new THREE.MeshStandardMaterial({ map: steleFaceTex, roughness: 0.72, metalness: 0.08 }));
  const goldAccentMat = trackMat(new THREE.MeshStandardMaterial({ color: p.accentColor ?? '#c9a252', roughness: 0.42, metalness: 0.45 }));
  const lacquerRedMat = trackMat(new THREE.MeshStandardMaterial({ color: p.secondaryColor ?? '#8c1d18', roughness: 0.48, metalness: 0.08 }));
  const darkWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4d2618', roughness: 0.68, metalness: 0.05 }));
  const roofMat = trackMat(new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.82, metalness: 0.04, side: THREE.DoubleSide }));
  const ridgeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#b8a996', roughness: 0.78, metalness: 0.05 }));
  const lanternMat = trackMat(new THREE.MeshStandardMaterial({ color: '#d94c26', emissive: '#ff8a3d', emissiveIntensity: 0.65, roughness: 0.4 }));

  // Nền sân & bậc tam cấp
  const courtyard = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(5.6, 5.8, 0.16, 48)), brickMat);
  courtyard.position.set(0, -0.08, 0);
  courtyard.receiveShadow = true;
  scene.add(courtyard);

  const platformBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.24, 5.2)), stonePlinthMat);
  platformBase.position.set(0, 0.12, 0);
  platformBase.castShadow = true;
  platformBase.receiveShadow = true;
  scene.add(platformBase);

  const platformTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.85, 0.08, 4.85)), brickMat);
  platformTop.position.set(0, 0.28, 0);
  platformTop.receiveShadow = true;
  scene.add(platformTop);

  const step1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 0.14, 0.42)), stonePlinthMat);
  step1.position.set(0, 0.07, 2.78);
  step1.castShadow = true;
  step1.receiveShadow = true;
  scene.add(step1);

  const step2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.22, 0.28)), stonePlinthMat);
  step2.position.set(0, 0.15, 2.55);
  step2.castShadow = true;
  step2.receiveShadow = true;
  scene.add(step2);

  // Rùa đá & Bia Tiến sĩ
  const steleAssembly = new THREE.Group();
  scene.add(steleAssembly);

  const turtlePlinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.72, 0.14, 2.25)), stonePlinthMat);
  turtlePlinth.position.set(0, 0.39, 0);
  turtlePlinth.castShadow = true;
  turtlePlinth.receiveShadow = true;
  steleAssembly.add(turtlePlinth);

  const shell = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.76, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.58)), turtleStoneMat);
  shell.scale.set(0.96, 0.62, 1.24);
  shell.position.set(0, 0.56, -0.02);
  shell.castShadow = true;
  shell.receiveShadow = true;
  steleAssembly.add(shell);

  const shellRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.73, 0.07, 12, 32)), turtleStoneMat);
  shellRim.rotation.x = Math.PI / 2;
  shellRim.scale.set(0.95, 1.22, 1);
  shellRim.position.set(0, 0.54, -0.02);
  shellRim.castShadow = true;
  steleAssembly.add(shellRim);

  for (let i = -2; i <= 2; i += 1) {
    const ridgePlate = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 0.06, 6)), turtleStoneMat);
    ridgePlate.position.set(0, 0.96 - Math.abs(i) * 0.045, i * 0.25);
    ridgePlate.castShadow = true;
    steleAssembly.add(ridgePlate);
  }

  for (const [lx, ly, lz] of [
    [-0.58, 0.52, 0.56],
    [0.58, 0.52, 0.56],
    [-0.58, 0.52, -0.58],
    [0.58, 0.52, -0.58],
  ] as const) {
    const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.17, 0.24, 12)), turtleStoneMat);
    leg.position.set(lx, ly, lz);
    leg.castShadow = true;
    steleAssembly.add(leg);
  }

  const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.15, 0.19, 0.42, 14)), turtleStoneMat);
  neck.rotation.x = Math.PI * 0.34;
  neck.position.set(0, 0.66, 0.92);
  neck.castShadow = true;
  steleAssembly.add(neck);

  const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.21, 18, 14)), turtleStoneMat);
  head.scale.set(0.95, 0.85, 1.28);
  head.position.set(0, 0.77, 1.14);
  head.castShadow = true;
  steleAssembly.add(head);

  const tail = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.1, 0.3, 10)), turtleStoneMat);
  tail.rotation.x = -Math.PI * 0.42;
  tail.position.set(0, 0.54, -1.0);
  tail.castShadow = true;
  steleAssembly.add(tail);

  const saddle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 0.16, 0.42)), stonePlinthMat);
  saddle.position.set(0, 0.98, 0);
  saddle.castShadow = true;
  steleAssembly.add(saddle);

  const steleSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.16, 1.54, 0.22)), [
    steleBodyMat,
    steleBodyMat,
    steleBodyMat,
    steleBodyMat,
    steleFaceMat,
    steleFaceMat,
  ]);
  steleSlab.position.set(0, 1.83, 0);
  steleSlab.castShadow = true;
  steleSlab.receiveShadow = true;
  steleAssembly.add(steleSlab);

  const archShape = new THREE.Shape();
  archShape.moveTo(-0.58, 0);
  archShape.lineTo(0.58, 0);
  archShape.absarc(0, 0, 0.58, 0, Math.PI, false);
  const steleArch = new THREE.Mesh(
    trackGeo(new THREE.ExtrudeGeometry(archShape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 28 })),
    steleBodyMat,
  );
  steleArch.position.set(0, 2.59, -0.11);
  steleArch.castShadow = true;
  steleAssembly.add(steleArch);

  for (const side of [1, -1]) {
    const sunDisc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 24)), goldAccentMat);
    sunDisc.rotation.x = Math.PI / 2;
    sunDisc.position.set(0, 2.86, side * 0.13);
    steleAssembly.add(sunDisc);

    const sunRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.21, 0.022, 10, 24)), goldAccentMat);
    sunRing.position.set(0, 2.86, side * 0.13);
    steleAssembly.add(sunRing);
  }

  // Nhà bia (lớp có thể ẩn/hiện)
  const pavilionGroup = new THREE.Group();
  scene.add(pavilionGroup);

  for (const [px, pz] of [
    [-1.85, -1.85],
    [1.85, -1.85],
    [-1.85, 1.85],
    [1.85, 1.85],
  ] as const) {
    const baseStone = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.28, 0.22, 8)), stonePlinthMat);
    baseStone.position.set(px, 0.43, pz);
    baseStone.castShadow = true;
    pavilionGroup.add(baseStone);

    const pillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.135, 0.155, 2.95, 18)), lacquerRedMat);
    pillar.position.set(px, 2.0, pz);
    pillar.castShadow = true;
    pavilionGroup.add(pillar);

    const capital = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.14, 0.38)), darkWoodMat);
    capital.position.set(px, 3.46, pz);
    capital.castShadow = true;
    pavilionGroup.add(capital);
  }

  const beamGeoX = trackGeo(new THREE.BoxGeometry(4.0, 0.18, 0.18));
  const beamGeoZ = trackGeo(new THREE.BoxGeometry(0.18, 0.18, 4.0));
  for (const offset of [-1.85, 1.85]) {
    const bx = new THREE.Mesh(beamGeoX, lacquerRedMat);
    bx.position.set(0, 3.36, offset);
    pavilionGroup.add(bx);

    const bz = new THREE.Mesh(beamGeoZ, lacquerRedMat);
    bz.position.set(offset, 3.36, 0);
    pavilionGroup.add(bz);
  }

  const lowerRoof = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.75, 3.55, 1.0, 4)), roofMat);
  lowerRoof.rotation.y = Math.PI / 4;
  lowerRoof.position.set(0, 3.92, 0);
  lowerRoof.castShadow = true;
  pavilionGroup.add(lowerRoof);

  const clerestory = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.38, 0.34, 2.38)), darkWoodMat);
  clerestory.position.set(0, 4.5, 0);
  pavilionGroup.add(clerestory);

  const upperRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.32, 1.08, 4)), roofMat);
  upperRoof.rotation.y = Math.PI / 4;
  upperRoof.position.set(0, 5.14, 0);
  upperRoof.castShadow = true;
  pavilionGroup.add(upperRoof);

  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    addCurvedEave(pavilionGroup, new THREE.Vector3(dx * 1.24, 4.42, dz * 1.24), new THREE.Vector3(dx * 2.15, 3.52, dz * 2.15), new THREE.Vector3(dx * 2.72, 3.74, dz * 2.72), ridgeMat);
    addCurvedEave(pavilionGroup, new THREE.Vector3(dx * 0.14, 5.66, dz * 0.14), new THREE.Vector3(dx * 1.18, 4.72, dz * 1.18), new THREE.Vector3(dx * 1.82, 4.92, dz * 1.82), ridgeMat);
  }

  const finialBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 0.16, 16)), ridgeMat);
  finialBase.position.set(0, 5.7, 0);
  pavilionGroup.add(finialBase);

  const finialBulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.15, 16, 14)), goldAccentMat);
  finialBulb.position.set(0, 5.88, 0);
  pavilionGroup.add(finialBulb);

  const finialTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.08, 0.24, 12)), goldAccentMat);
  finialTip.position.set(0, 6.1, 0);
  pavilionGroup.add(finialTip);

  const lanternCord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8)), darkWoodMat);
  lanternCord.position.set(0, 3.16, 1.85);
  pavilionGroup.add(lanternCord);

  const lanternBody = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.16, 16, 14)), lanternMat);
  lanternBody.scale.set(1, 1.22, 1);
  lanternBody.position.set(0, 2.86, 1.85);
  pavilionGroup.add(lanternBody);

  return { scene, toggleGroup: pavilionGroup, dispose };
}

// ============================================================================
// TEMPLATE 2: CITADEL-GATE (Cổng thành đá khối vòm cuốn — Thành nhà Hồ)
// ============================================================================
function buildCitadelGate(ctx: SceneContext, config: ProceduralModelConfig): BuiltSceneHandle {
  const { scene, trackGeo, trackMat, trackTex, dispose } = ctx;
  const p = config.params;
  const archCount = Math.max(1, Math.min(3, p.archCount ?? 3));

  const stoneTex = trackTex(createStoneBlockTexture(p.primaryColor ?? '#7b847c', 4, 2));
  const roadTex = trackTex(createStoneBlockTexture('#989e95', 3, 4));
  const stoneMat = trackMat(new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.86, metalness: 0.04 }));
  const darkStoneMat = trackMat(new THREE.MeshStandardMaterial({ color: p.secondaryColor ?? '#5f6861', roughness: 0.88, metalness: 0.05 }));
  const trimStoneMat = trackMat(new THREE.MeshStandardMaterial({ color: p.accentColor ?? '#9ea79c', roughness: 0.8, metalness: 0.05 }));
  const grassMat = trackMat(new THREE.MeshStandardMaterial({ color: '#6b8559', roughness: 0.94, metalness: 0.01 }));
  const roadMat = trackMat(new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.9, metalness: 0.02 }));

  // Nền đất cỏ & con đường lát đá dẫn qua cổng
  const ground = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(7.8, 8.1, 0.2, 48)), grassMat);
  ground.position.set(0, -0.1, 0);
  ground.receiveShadow = true;
  scene.add(ground);

  const stoneRoad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.08, 12.2)), roadMat);
  stoneRoad.position.set(0, 0.04, 0);
  stoneRoad.receiveShadow = true;
  scene.add(stoneRoad);

  // Thân cổng đá chính gồm 4 trụ đá lớn + 3 vòm cuốn hình bán nguyệt (cửa giữa cao lớn hơn)
  const gateDepth = 2.6;
  const wallHeight = 3.55;

  const arches =
    archCount === 1
      ? [{ x: 0, w: 1.8, h: 2.35 }]
      : [
          { x: -2.45, w: 1.2, h: 1.85 },
          { x: 0, w: 1.7, h: 2.35 },
          { x: 2.45, w: 1.2, h: 1.85 },
        ];

  // Dựng mặt đứng cổng với 3 cửa vòm bằng các trụ đá + vòm cuốn phía trên
  const pierDefs =
    archCount === 1
      ? [
          { x: -2.0, w: 2.2 },
          { x: 2.0, w: 2.2 },
        ]
      : [
          { x: -3.75, w: 1.4 },
          { x: -1.35, w: 1.0 },
          { x: 1.35, w: 1.0 },
          { x: 3.75, w: 1.4 },
        ];

  for (const pier of pierDefs) {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(pier.w, wallHeight, gateDepth)), stoneMat);
    mesh.position.set(pier.x, wallHeight / 2, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    // Chân tảng đá lớn dưới mỗi trụ
    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(pier.w + 0.16, 0.32, gateDepth + 0.18)), darkStoneMat);
    plinth.position.set(pier.x, 0.16, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    scene.add(plinth);
  }

  // Phần tường trên đỉnh mỗi cửa vòm (tạo đường cong vòm cuốn đá xanh)
  for (const arch of arches) {
    const radius = arch.w / 2;
    const springY = arch.h - radius;
    const spandrelShape = new THREE.Shape();
    spandrelShape.moveTo(-radius, springY);
    spandrelShape.lineTo(-radius, wallHeight);
    spandrelShape.lineTo(radius, wallHeight);
    spandrelShape.lineTo(radius, springY);
    spandrelShape.absarc(0, springY, radius, 0, Math.PI, false);

    const spandrelGeo = trackGeo(new THREE.ExtrudeGeometry(spandrelShape, { depth: gateDepth, bevelEnabled: false, curveSegments: 24 }));
    const spandrel = new THREE.Mesh(spandrelGeo, stoneMat);
    spandrel.position.set(arch.x, 0, -gateDepth / 2);
    spandrel.castShadow = true;
    spandrel.receiveShadow = true;
    scene.add(spandrel);

    // Viền đá vòm nổi mặt trước & sau
    for (const side of [1, -1]) {
      const archRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(radius + 0.05, 0.08, 8, 24, Math.PI)), trimStoneMat);
      archRing.position.set(arch.x, springY, side * (gateDepth / 2 + 0.02));
      archRing.castShadow = true;
      scene.add(archRing);
    }
  }

  // Khối đỉnh tường thành & lan can đá trên mặt thành
  const topDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.1, 0.26, gateDepth + 0.24)), trimStoneMat);
  topDeck.position.set(0, wallHeight + 0.13, 0);
  topDeck.castShadow = true;
  topDeck.receiveShadow = true;
  scene.add(topDeck);

  // Tường chắn răng cưa (lỗ châu mai) trên mặt thành
  for (const zSide of [-gateDepth / 2 - 0.02, gateDepth / 2 + 0.02]) {
    const parapet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.0, 0.34, 0.2)), darkStoneMat);
    parapet.position.set(0, wallHeight + 0.42, zSide);
    parapet.castShadow = true;
    scene.add(parapet);

    for (let cx = -4.1; cx <= 4.11; cx += 0.82) {
      const merlon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.28, 0.22)), stoneMat);
      merlon.position.set(cx, wallHeight + 0.72, zSide);
      merlon.castShadow = true;
      scene.add(merlon);
    }
  }

  // Cánh tường thành kéo dài 2 bên (có thể ẩn/hiện để soi cận cổng)
  const wingsGroup = new THREE.Group();
  scene.add(wingsGroup);

  for (const dir of [-1, 1]) {
    const wing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 2.75, 1.85)), stoneMat);
    wing.position.set(dir * 5.95, 1.375, -0.35);
    wing.castShadow = true;
    wing.receiveShadow = true;
    wingsGroup.add(wing);

    const wingTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.3, 0.22, 2.0)), darkStoneMat);
    wingTop.position.set(dir * 5.95, 2.86, -0.35);
    wingTop.castShadow = true;
    wingsGroup.add(wingTop);
  }

  return { scene, toggleGroup: wingsGroup, dispose };
}

// ============================================================================
// TEMPLATE 3: ANCIENT-TOWER (Tháp gạch nung cổ — Di tích khảo cổ Vĩnh Hưng)
// ============================================================================
function buildAncientTower(ctx: SceneContext, config: ProceduralModelConfig): BuiltSceneHandle {
  const { scene, trackGeo, trackMat, trackTex, dispose } = ctx;
  const p = config.params;
  const tiers = Math.max(2, Math.min(4, p.tiers ?? 3));

  const brickTex = trackTex(createAncientBrickTexture(p.primaryColor ?? '#9f462c', 3, 4));
  const waterTex = trackTex(createWaterTexture(p.waterColor ?? '#4c6b5d'));

  const brickMat = trackMat(new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88, metalness: 0.02 }));
  const darkBrickMat = trackMat(new THREE.MeshStandardMaterial({ color: p.secondaryColor ?? '#7a321e', roughness: 0.9, metalness: 0.02 }));
  const sandstoneMat = trackMat(new THREE.MeshStandardMaterial({ color: p.accentColor ?? '#c9a678', roughness: 0.82, metalness: 0.04 }));
  const interiorMat = trackMat(new THREE.MeshStandardMaterial({ color: '#2b1b14', roughness: 0.95 }));
  const waterMat = trackMat(new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.18, metalness: 0.18, transparent: true, opacity: 0.88 }));

  // Bệ đá & nền tháp chính
  const island = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.38, 4.4)), darkBrickMat);
  island.position.set(0, 0.19, 0);
  island.castShadow = true;
  island.receiveShadow = true;
  scene.add(island);

  // Thân tháp tầng trệt (khối vuông lớn gạch nung đỏ)
  const mainBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.1, 2.6, 3.1)), brickMat);
  mainBody.position.set(0, 1.68, 0);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  scene.add(mainBody);

  // Khung cửa chính vươn ra phía trước (+Z) kèm khung đá sa thạch & bàn thờ nhỏ
  const portalFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.65, 2.25, 0.65)), darkBrickMat);
  portalFrame.position.set(0, 1.5, 1.72);
  portalFrame.castShadow = true;
  scene.add(portalFrame);

  const portalRecess = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 1.55, 0.45)), interiorMat);
  portalRecess.position.set(0, 1.15, 1.88);
  scene.add(portalRecess);

  const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.25, 0.22, 0.22)), sandstoneMat);
  lintel.position.set(0, 2.02, 2.04);
  lintel.castShadow = true;
  scene.add(lintel);

  // Bậc đá dẫn vào cửa tháp
  const stair = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.35, 0.28, 0.95)), sandstoneMat);
  stair.position.set(0, 0.14, 2.45);
  stair.castShadow = true;
  stair.receiveShadow = true;
  scene.add(stair);

  // Giả cửa trang trí 3 mặt còn lại
  for (const [fx, fz, rotY] of [
    [0, -1.62, 0],
    [-1.62, 0, Math.PI / 2],
    [1.62, 0, Math.PI / 2],
  ] as const) {
    const falseDoor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 1.75, 0.2)), darkBrickMat);
    falseDoor.rotation.y = rotY;
    falseDoor.position.set(fx, 1.38, fz);
    falseDoor.castShadow = true;
    scene.add(falseDoor);
  }

  // Các tầng tháp giật cấp thu nhỏ dần lên đỉnh + tháp góc
  let currentY = 2.98;
  for (let t = 0; t < tiers; t += 1) {
    const size = 2.65 - t * 0.56;
    const height = 0.85 - t * 0.1;

    const cornice = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(size + 0.34, 0.18, size + 0.34)), darkBrickMat);
    cornice.position.set(0, currentY + 0.09, 0);
    cornice.castShadow = true;
    scene.add(cornice);

    const tierBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(size, height, size)), brickMat);
    tierBox.position.set(0, currentY + 0.18 + height / 2, 0);
    tierBox.castShadow = true;
    tierBox.receiveShadow = true;
    scene.add(tierBox);

    // 4 tháp góc nhỏ đặc trưng kiến trúc tháp cổ Nam Bộ / Champa
    const cornerOffset = size / 2 + 0.04;
    for (const [cx, cz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      const pinnacle = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.16, 0.44, 4)), darkBrickMat);
      pinnacle.rotation.y = Math.PI / 4;
      pinnacle.position.set(cx * cornerOffset, currentY + 0.4, cz * cornerOffset);
      pinnacle.castShadow = true;
      scene.add(pinnacle);
    }

    currentY += 0.18 + height;
  }

  // Đỉnh tháp hình chóp sen
  const crown = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.65, 0.88, 4)), sandstoneMat);
  crown.rotation.y = Math.PI / 4;
  crown.position.set(0, currentY + 0.44, 0);
  crown.castShadow = true;
  scene.add(crown);

  // Hồ nước & tường bao quanh tháp (có thể ẩn/hiện)
  const surroundGroup = new THREE.Group();
  scene.add(surroundGroup);

  if (p.hasPond !== false) {
    const pond = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(6.2, 6.4, 0.14, 48)), waterMat);
    pond.position.set(0, -0.05, 0);
    pond.receiveShadow = true;
    surroundGroup.add(pond);

    const pondRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(6.25, 0.18, 10, 48)), darkBrickMat);
    pondRim.rotation.x = Math.PI / 2;
    pondRim.position.set(0, 0.06, 0);
    pondRim.receiveShadow = true;
    surroundGroup.add(pondRim);
  }

  return { scene, toggleGroup: surroundGroup, dispose };
}

// ============================================================================
// TEMPLATE 4: LAKE-TOWER (Tháp Rùa – Hồ Hoàn Kiếm)
// ============================================================================
function buildLakeTower(ctx: SceneContext, config: ProceduralModelConfig): BuiltSceneHandle {
  const { scene, trackGeo, trackMat, trackTex, dispose } = ctx;
  const p = config.params;

  const waterTex = trackTex(createWaterTexture(p.waterColor ?? '#2f6e62'));
  const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: p.primaryColor ?? '#b8b09c', roughness: 0.84, metalness: 0.03 }));
  const trimMat = trackMat(new THREE.MeshStandardMaterial({ color: p.secondaryColor ?? '#8d8573', roughness: 0.86, metalness: 0.04 }));
  const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: p.roofColor ?? '#7f7363', roughness: 0.82, metalness: 0.05 }));
  const grassMat = trackMat(new THREE.MeshStandardMaterial({ color: p.accentColor ?? '#537a47', roughness: 0.95 }));
  const darkArchMat = trackMat(new THREE.MeshStandardMaterial({ color: '#2e2b26', roughness: 0.9 }));
  const waterMat = trackMat(new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.16, metalness: 0.2, transparent: true, opacity: 0.92 }));

  // Gò Rùa xanh giữa hồ + bờ kè đá
  const embankment = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.45, 3.7, 0.42, 40)), trimMat);
  embankment.position.set(0, 0.12, 0);
  embankment.castShadow = true;
  embankment.receiveShadow = true;
  scene.add(embankment);

  const grassMound = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.22, 3.4, 0.18, 40)), grassMat);
  grassMound.position.set(0, 0.42, 0);
  grassMound.receiveShadow = true;
  scene.add(grassMound);

  // Tầng 1 (hình chữ nhật 3 cửa vòm mặt dài, 2 cửa vòm mặt ngắn)
  const tiers = [
    { w: 2.55, d: 1.85, h: 1.25, y: 1.12, frontArches: 3, sideArches: 2 },
    { w: 2.05, d: 1.48, h: 1.05, y: 2.32, frontArches: 3, sideArches: 2 },
    { w: 1.5, d: 1.08, h: 0.85, y: 3.32, frontArches: 1, sideArches: 1 },
  ];

  for (const tier of tiers) {
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(tier.w, tier.h, tier.d)), wallMat);
    body.position.set(0, tier.y, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    scene.add(body);

    // Gờ phào & mái hắt trên mỗi tầng
    const cornice = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(tier.w + 0.24, 0.14, tier.d + 0.24)), trimMat);
    cornice.position.set(0, tier.y + tier.h / 2 + 0.05, 0);
    cornice.castShadow = true;
    scene.add(cornice);

    // Cửa vòm mặt trước & sau
    for (const zSide of [-1, 1]) {
      for (let i = 0; i < tier.frontArches; i += 1) {
        const spread = tier.frontArches === 1 ? 0 : ((i / (tier.frontArches - 1)) - 0.5) * (tier.w - 0.75);
        const arch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, tier.h * 0.62, 0.08)), darkArchMat);
        arch.position.set(spread, tier.y - tier.h * 0.14, zSide * (tier.d / 2 + 0.01));
        scene.add(arch);

        const archTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 16)), darkArchMat);
        archTop.rotation.x = Math.PI / 2;
        archTop.position.set(spread, tier.y + tier.h * 0.17, zSide * (tier.d / 2 + 0.01));
        scene.add(archTop);
      }
    }

    // Cửa vòm 2 mặt bên
    for (const xSide of [-1, 1]) {
      for (let i = 0; i < tier.sideArches; i += 1) {
        const spread = tier.sideArches === 1 ? 0 : ((i / (tier.sideArches - 1)) - 0.5) * (tier.d - 0.68);
        const arch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, tier.h * 0.6, 0.34)), darkArchMat);
        arch.position.set(xSide * (tier.w / 2 + 0.01), tier.y - tier.h * 0.14, spread);
        scene.add(arch);
      }
    }
  }

  // Mái chóp tầng đỉnh hình 4 mái dốc
  const topRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.15, 0.72, 4)), roofMat);
  topRoof.rotation.y = Math.PI / 4;
  topRoof.scale.set(1.18, 1, 0.88);
  topRoof.position.set(0, 4.18, 0);
  topRoof.castShadow = true;
  scene.add(topRoof);

  // Mặt hồ Hoàn Kiếm xung quanh (có thể ẩn/hiện)
  const lakeGroup = new THREE.Group();
  scene.add(lakeGroup);

  const lake = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(8.2, 8.4, 0.14, 56)), waterMat);
  lake.position.set(0, -0.05, 0);
  lake.receiveShadow = true;
  lakeGroup.add(lake);

  return { scene, toggleGroup: lakeGroup, dispose };
}

// ============================================================================
// TEMPLATE 5: PAGODA-TOWER (Tháp chùa đá bát giác — Tháp Bảo Nghiêm Chùa Bút Tháp)
// ============================================================================
function buildPagodaTower(ctx: SceneContext, config: ProceduralModelConfig): BuiltSceneHandle {
  const { scene, trackGeo, trackMat, trackTex, dispose } = ctx;
  const p = config.params;
  const tiers = Math.max(3, Math.min(7, p.tiers ?? 5));

  const brickTex = trackTex(createCourtyardBrickTexture(5, 5));
  const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: p.primaryColor ?? '#9d9c94', roughness: 0.84, metalness: 0.04 }));
  const darkStoneMat = trackMat(new THREE.MeshStandardMaterial({ color: p.secondaryColor ?? '#76766f', roughness: 0.88, metalness: 0.05 }));
  const roofStoneMat = trackMat(new THREE.MeshStandardMaterial({ color: p.roofColor ?? '#86847b', roughness: 0.8, metalness: 0.06 }));
  const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: p.accentColor ?? '#c9a65a', roughness: 0.4, metalness: 0.5 }));
  const courtyardMat = trackMat(new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88 }));

  // Bệ sen đá 2 tầng bát giác
  const base1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.1, 2.35, 0.42, 8)), darkStoneMat);
  base1.position.set(0, 0.21, 0);
  base1.castShadow = true;
  base1.receiveShadow = true;
  scene.add(base1);

  const base2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.75, 1.95, 0.34, 8)), stoneMat);
  base2.position.set(0, 0.59, 0);
  base2.castShadow = true;
  base2.receiveShadow = true;
  scene.add(base2);

  // 5 tầng tháp bát giác thu nhỏ dần như hình cây bút lông
  let y = 0.76;
  for (let i = 0; i < tiers; i += 1) {
    const ratio = 1 - i * 0.13;
    const bodyRadius = 1.12 * ratio;
    const bodyHeight = 0.86 * (1 - i * 0.08);
    const eaveRadius = 1.62 * ratio;

    const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(bodyRadius * 0.94, bodyRadius, bodyHeight, 8)), stoneMat);
    body.position.set(0, y + bodyHeight / 2, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    scene.add(body);

    // Mái đá 8 cạnh vươn rộng ở mỗi tầng
    const eave = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(eaveRadius, 0.34 * ratio + 0.12, 8)), roofStoneMat);
    eave.position.set(0, y + bodyHeight + 0.14, 0);
    eave.castShadow = true;
    eave.receiveShadow = true;
    scene.add(eave);

    y += bodyHeight + 0.24;
  }

  // Đỉnh tháp hình búp sen / ngòi bút vươn cao
  const lotusCup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.26, 0.28, 8)), darkStoneMat);
  lotusCup.position.set(0, y + 0.14, 0);
  lotusCup.castShadow = true;
  scene.add(lotusCup);

  const penTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.32, 0.95, 16)), goldMat);
  penTip.position.set(0, y + 0.74, 0);
  penTip.castShadow = true;
  scene.add(penTip);

  // Sân gạch & 4 đèn đá góc sân (có thể ẩn/hiện)
  const courtyardGroup = new THREE.Group();
  scene.add(courtyardGroup);

  const courtyard = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(5.5, 5.7, 0.14, 40)), courtyardMat);
  courtyard.position.set(0, -0.07, 0);
  courtyard.receiveShadow = true;
  courtyardGroup.add(courtyard);

  for (const [lx, lz] of [
    [-3.1, -3.1],
    [3.1, -3.1],
    [-3.1, 3.1],
    [3.1, 3.1],
  ] as const) {
    const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.2, 1.05, 6)), darkStoneMat);
    post.position.set(lx, 0.52, lz);
    post.castShadow = true;
    courtyardGroup.add(post);

    const lampCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.34, 0.26, 6)), roofStoneMat);
    lampCap.position.set(lx, 1.18, lz);
    lampCap.castShadow = true;
    courtyardGroup.add(lampCap);
  }

  return { scene, toggleGroup: courtyardGroup, dispose };
}

// ============================================================================
// TEMPLATE 6: COMMUNAL-HOUSE (Đình làng Bắc Bộ — Đình Bảng)
// ============================================================================
function buildCommunalHouse(ctx: SceneContext, config: ProceduralModelConfig): BuiltSceneHandle {
  const { scene, trackGeo, trackMat, trackTex, addCurvedEave, dispose } = ctx;
  const p = config.params;

  const brickTex = trackTex(createCourtyardBrickTexture(6, 5));
  const roofTex = trackTex(createRoofTileTexture(p.roofColor ?? '#a23c24', 6, 3));

  const brickMat = trackMat(new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88 }));
  const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: '#949790', roughness: 0.85 }));
  const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: p.primaryColor ?? '#5b3220', roughness: 0.65, metalness: 0.05 }));
  const lacquerMat = trackMat(new THREE.MeshStandardMaterial({ color: p.secondaryColor ?? '#8e241b', roughness: 0.48, metalness: 0.08 }));
  const roofMat = trackMat(new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.82, side: THREE.DoubleSide }));
  const ridgeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#bfb19d', roughness: 0.78 }));
  const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: p.accentColor ?? '#c9a252', roughness: 0.4, metalness: 0.45 }));

  // Sân gạch Bát Tràng & nền đình nâng cao
  const courtyard = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(6.8, 7.0, 0.16, 48)), brickMat);
  courtyard.position.set(0, -0.08, 0);
  courtyard.receiveShadow = true;
  scene.add(courtyard);

  const platform = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.8, 0.48, 4.8)), stoneMat);
  platform.position.set(0, 0.24, 0);
  platform.castShadow = true;
  platform.receiveShadow = true;
  scene.add(platform);

  const woodFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.3, 0.14, 4.3)), woodMat);
  woodFloor.position.set(0, 0.55, 0);
  woodFloor.receiveShadow = true;
  scene.add(woodFloor);

  // Bậc tam cấp đá chính giữa
  for (let s = 0; s < 3; s += 1) {
    const step = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.15, 0.34)), stoneMat);
    step.position.set(0, 0.08 + s * 0.15, 2.95 - s * 0.26);
    step.castShadow = true;
    step.receiveShadow = true;
    scene.add(step);
  }

  // Hệ cột gỗ lim sơn son (2 hàng cột trước-sau, 6 cột mỗi hàng tạo 5 gian)
  const colXs = [-3.1, -1.86, -0.62, 0.62, 1.86, 3.1];
  for (const cx of colXs) {
    for (const cz of [-1.65, 1.65]) {
      const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.23, 0.18, 8)), stoneMat);
      base.position.set(cx, 0.69, cz);
      scene.add(base);

      const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.15, 2.05, 16)), lacquerMat);
      col.position.set(cx, 1.78, cz);
      col.castShadow = true;
      scene.add(col);
    }
  }

  // Vách gỗ hậu & hoành phi vàng giữa đại đình
  const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.4, 1.95, 0.16)), woodMat);
  backWall.position.set(0, 1.6, -1.72);
  backWall.castShadow = true;
  scene.add(backWall);

  const plaque = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.52, 0.08)), goldMat);
  plaque.position.set(0, 2.38, 1.68);
  scene.add(plaque);

  // Xà ngang nối các cột
  for (const cz of [-1.65, 1.65]) {
    const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.6, 0.18, 0.18)), lacquerMat);
    beam.position.set(0, 2.78, cz);
    beam.castShadow = true;
    scene.add(beam);
  }

  // Bộ mái đình đồ sộ 4 mái + 4 đầu đao cong vút (có thể ẩn để xem kết cấu cột)
  const roofGroup = new THREE.Group();
  scene.add(roofGroup);

  const mainRoof = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.9, 5.2, 2.05, 4)), roofMat);
  mainRoof.rotation.y = Math.PI / 4;
  mainRoof.scale.set(1.22, 1, 0.82);
  mainRoof.position.set(0, 3.62, 0);
  mainRoof.castShadow = true;
  mainRoof.receiveShadow = true;
  roofGroup.add(mainRoof);

  // Bờ nóc ngang trên đỉnh mái
  const topRidge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.22, 0.22)), ridgeMat);
  topRidge.position.set(0, 4.68, 0);
  topRidge.castShadow = true;
  roofGroup.add(topRidge);

  // Mặt trời vàng giữa bờ nóc
  const sunOrnament = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 16, 14)), goldMat);
  sunOrnament.position.set(0, 4.94, 0);
  roofGroup.add(sunOrnament);

  // 4 đầu đao cong vút 4 góc mái đình
  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    addCurvedEave(
      roofGroup,
      new THREE.Vector3(dx * 1.65, 4.64, dz * 0.95),
      new THREE.Vector3(dx * 3.85, 2.75, dz * 2.55),
      new THREE.Vector3(dx * 4.78, 3.22, dz * 3.18),
      ridgeMat,
      0.08,
    );
  }

  return { scene, toggleGroup: roofGroup, dispose };
}

// ============================================================================
// TEMPLATE 7: CUSTOM-SCENE (Dựng tự do từ danh sách khối JSON — AI hoặc chỉnh tay)
// ============================================================================
const MAX_CUSTOM_PARTS = 60;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function safeHex(value: string | undefined, fallback: string): string {
  return value && HEX_COLOR_RE.test(value.trim()) ? value.trim() : fallback;
}

function clamp(n: number | undefined, min: number, max: number, fallback: number): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function buildCustomScene(ctx: SceneContext, config: ProceduralModelConfig): BuiltSceneHandle {
  const { scene, trackGeo, trackMat, trackTex, dispose } = ctx;
  const parts = (config.params.parts ?? []).slice(0, MAX_CUSTOM_PARTS);
  const toggleGroup = new THREE.Group();
  let hasTogglePart = false;

  // Cache texture theo (loại chất liệu + màu) để không vẽ lại Canvas trùng nhau.
  const texCache = new Map<string, THREE.Texture>();
  const getTex = (kind: string, color: string): THREE.Texture | undefined => {
    const key = `${kind}:${color}`;
    const existing = texCache.get(key);
    if (existing) return existing;
    let created: THREE.Texture | undefined;
    if (kind === 'stone') created = createStoneBlockTexture(color, 2, 2);
    else if (kind === 'brick') created = createAncientBrickTexture(color, 2, 2);
    else if (kind === 'courtyard') created = createCourtyardBrickTexture(4, 4);
    else if (kind === 'roofTile') created = createRoofTileTexture(color, 4, 2);
    else if (kind === 'water') created = createWaterTexture(color);
    if (created) {
      trackTex(created);
      texCache.set(key, created);
    }
    return created;
  };

  for (const part of parts) {
    if (!part || !Array.isArray(part.pos) || !Array.isArray(part.size)) continue;
    const color = safeHex(part.color, '#8c8a82');
    const matKind = part.mat ?? 'plain';
    const map = getTex(matKind, color);
    const opacity = typeof part.opacity === 'number' ? clamp(part.opacity, 0.1, 1, 1) : 1;
    const isTransparent = opacity < 0.99;

    const material = trackMat(
      new THREE.MeshStandardMaterial({
        color: map ? '#ffffff' : color,
        map,
        roughness: matKind === 'gold' ? 0.36 : matKind === 'water' ? 0.16 : matKind === 'wood' ? 0.68 : 0.84,
        metalness: matKind === 'gold' ? 0.52 : matKind === 'water' ? 0.2 : 0.04,
        transparent: isTransparent,
        opacity,
        emissive: part.emissive && HEX_COLOR_RE.test(part.emissive) ? part.emissive : undefined,
        emissiveIntensity: part.emissive ? 0.55 : undefined,
        side: matKind === 'roofTile' ? THREE.DoubleSide : undefined,
      }),
    );

    let geometry: THREE.BufferGeometry;
    const s0 = clamp(part.size[0], 0.05, 30, 1);
    const s1 = clamp(part.size[1], 0.05, 30, 1);
    const s2 = clamp(part.size[2], 0.05, 30, 1);
    const s3 = clamp(part.size[3], 3, 64, 16);

    switch (part.type) {
      case 'cylinder':
        geometry = new THREE.CylinderGeometry(s0, s1, s2, Math.round(s3));
        break;
      case 'cone':
        geometry = new THREE.ConeGeometry(s0, s1, Math.round(clamp(part.size[2], 3, 48, 12)));
        break;
      case 'sphere':
        geometry = new THREE.SphereGeometry(s0, Math.round(clamp(part.size[1], 8, 36, 18)), Math.round(clamp(part.size[2], 6, 28, 14)));
        break;
      case 'torus':
        geometry = new THREE.TorusGeometry(s0, s1, Math.round(clamp(part.size[2], 6, 24, 10)), Math.round(clamp(part.size[3], 8, 48, 24)));
        break;
      case 'arch': {
        const halfW = s0 / 2;
        const archShape = new THREE.Shape();
        archShape.moveTo(-halfW, 0);
        archShape.lineTo(-halfW, s1 * 0.55);
        archShape.absarc(0, s1 * 0.55, halfW, Math.PI, 0, true);
        archShape.lineTo(halfW, 0);
        geometry = new THREE.ExtrudeGeometry(archShape, { depth: s2, bevelEnabled: false, curveSegments: 20 });
        break;
      }
      case 'roof': {
        const sides = Math.round(clamp(part.size[3], 3, 12, 4));
        geometry = new THREE.CylinderGeometry(s0, s1, s2, sides);
        break;
      }
      case 'box':
      default:
        geometry = new THREE.BoxGeometry(s0, s1, s2);
        break;
    }

    trackGeo(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(clamp(part.pos[0], -20, 20, 0), clamp(part.pos[1], -5, 25, 0), clamp(part.pos[2], -20, 20, 0));

    if (part.type === 'arch') {
      mesh.position.z -= s2 / 2;
    }

    if (Array.isArray(part.rot)) {
      mesh.rotation.set(clamp(part.rot[0], -Math.PI * 2, Math.PI * 2, 0), clamp(part.rot[1], -Math.PI * 2, Math.PI * 2, 0), clamp(part.rot[2], -Math.PI * 2, Math.PI * 2, 0));
    } else if (part.type === 'roof' && Math.round(clamp(part.size[3], 3, 12, 4)) === 4) {
      mesh.rotation.y = Math.PI / 4;
    }

    if (Array.isArray(part.scale)) {
      mesh.scale.set(clamp(part.scale[0], 0.05, 10, 1), clamp(part.scale[1], 0.05, 10, 1), clamp(part.scale[2], 0.05, 10, 1));
    }

    mesh.castShadow = matKind !== 'water' && part.type !== 'arch';
    mesh.receiveShadow = true;

    if (part.layer === 'toggle') {
      toggleGroup.add(mesh);
      hasTogglePart = true;
    } else {
      scene.add(mesh);
    }
  }

  // Nếu không có khối nào thì đặt một bệ đá tối giản để không bị màn hình trắng.
  if (parts.length === 0) {
    const fallbackBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(2.8, 3.0, 0.25, 32)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#9c978d', roughness: 0.85 })),
    );
    fallbackBase.position.set(0, 0.125, 0);
    fallbackBase.receiveShadow = true;
    scene.add(fallbackBase);
  }

  if (hasTogglePart) {
    scene.add(toggleGroup);
  }
  return { scene, toggleGroup: hasTogglePart ? toggleGroup : null, dispose };
}

/**
 * Factory dựng cảnh 3D từ cấu hình JSON (`sceneConfigJson`).
 */
export function buildProceduralScene(config: ProceduralModelConfig): BuiltSceneHandle {
  const ctx = createSceneContext(config.params.skyColor ?? '#f2ece1');
  switch (config.template) {
    case 'stele-pavilion':
      return buildStelePavilion(ctx, config);
    case 'citadel-gate':
      return buildCitadelGate(ctx, config);
    case 'ancient-tower':
      return buildAncientTower(ctx, config);
    case 'lake-tower':
      return buildLakeTower(ctx, config);
    case 'pagoda-tower':
      return buildPagodaTower(ctx, config);
    case 'communal-house':
      return buildCommunalHouse(ctx, config);
    case 'custom-scene':
      return buildCustomScene(ctx, config);
  }
}
