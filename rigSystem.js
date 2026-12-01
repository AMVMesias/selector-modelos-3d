import * as THREE from 'three';

const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);

/**
 * Exact anatomical joint profiles measured directly from the normalized (height = 1.85m)
 * vertex geometry of each GLB model. Right side (-X) is mirrored automatically from Left (+X).
 */
const RIG_PROFILES = {
  'man-character': {
    zHips: -0.025,
    zSpine: -0.02,
    zChest: -0.015,
    zNeck: -0.052,
    zHead: 0.008,
    armL: {
      clavicle: [0.11, 1.385, -0.045],
      shoulder: [0.20, 1.376, -0.064],
      elbow: [0.36, 1.174, -0.058],
      wrist: [0.505, 1.012, -0.007],
      palm: [0.558, 0.963, 0.014],
    },
    fingersL: [
      { key: 'thumb', base: [0.566, 1.016, 0.018], tip: [0.651, 1.030, 0.062], isThumb: true },
      { key: 'index', base: [0.602, 0.946, 0.021], tip: [0.677, 0.917, 0.047] },
      { key: 'middle', base: [0.594, 0.924, 0.022], tip: [0.654, 0.870, 0.048] },
      { key: 'ring', base: [0.578, 0.913, 0.020], tip: [0.607, 0.854, 0.041] },
      { key: 'pinky', base: [0.552, 0.910, 0.015], tip: [0.551, 0.854, 0.030] },
    ],
  },
  'tripo-highres': {
    zHips: -0.002,
    zSpine: -0.005,
    zChest: -0.008,
    zNeck: -0.036,
    zHead: 0.02,
    armL: {
      clavicle: [0.11, 1.372, -0.042],
      shoulder: [0.20, 1.365, -0.065],
      elbow: [0.36, 1.172, -0.087],
      wrist: [0.505, 1.012, -0.077],
      palm: [0.558, 0.962, -0.066],
    },
    fingersL: [
      { key: 'thumb', base: [0.566, 1.015, -0.052], tip: [0.648, 1.031, -0.001], isThumb: true },
      { key: 'index', base: [0.604, 0.946, -0.060], tip: [0.678, 0.918, -0.036] },
      { key: 'middle', base: [0.596, 0.922, -0.060], tip: [0.663, 0.868, -0.040] },
      { key: 'ring', base: [0.579, 0.910, -0.062], tip: [0.614, 0.845, -0.051] },
      { key: 'pinky', base: [0.554, 0.908, -0.067], tip: [0.554, 0.844, -0.059] },
    ],
  },
  'sample-pbr': {
    zHips: 0.02,
    zSpine: 0.01,
    zChest: 0.0,
    zNeck: -0.042,
    zHead: 0.045,
    armL: {
      clavicle: [0.11, 1.388, -0.025],
      shoulder: [0.199, 1.382, -0.046],
      elbow: [0.36, 1.191, -0.043],
      wrist: [0.508, 1.015, -0.031],
      palm: [0.544, 0.979, -0.026],
    },
    // Model 3 with sculpted 5-finger hands from Escultura Detallada
    fingersL: [
      { key: 'thumb', base: [0.551, 1.027, -0.014], tip: [0.625, 1.042, 0.032], isThumb: true },
      { key: 'index', base: [0.586, 0.965, -0.021], tip: [0.653, 0.941, 0.000] },
      { key: 'middle', base: [0.579, 0.943, -0.021], tip: [0.640, 0.896, -0.003] },
      { key: 'ring', base: [0.564, 0.932, -0.023], tip: [0.596, 0.874, -0.013] },
      { key: 'pinky', base: [0.541, 0.930, -0.027], tip: [0.542, 0.872, -0.020] },
    ],
  },
};

export const ANIMATION_PRESETS = [
  { id: 'wave', label: 'Saludo (Hola)', icon: '👋', duration: 3.2 },
  { id: 'count', label: 'Contar dedos', icon: '✋', duration: 6.4 },
  { id: 'signs', label: 'Señas / Hablar', icon: '👐', duration: 5.2 },
  { id: 'ripple', label: 'Onda de dedos', icon: '💪', duration: 4.4 },
  { id: 'rest', label: 'Pose base (A)', icon: '🧍', duration: 2.0 },
  { id: 'manual', label: 'Control manual', icon: '🎛️', duration: 2.0 },
];

export const DEFAULT_MANUAL_POSE = {
  armRaise: 0.25,
  armForward: 0.65,
  elbowBend: 0.95,
  wristRoll: 0.2,
  fist: 0.0,
  thumb: 0.0,
  index: 0.0,
  middle: 0.0,
  ring: 0.0,
  pinky: 0.0,
};

function v3(arr) {
  return new THREE.Vector3(arr[0], arr[1], arr[2]);
}

function mirrorX(arr) {
  return [-arr[0], arr[1], arr[2]];
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function closestPointOnSegmentT(px, py, pz, ax, ay, az, bx, by, bz) {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const lenSq = abx * abx + aby * aby + abz * abz;
  if (lenSq < 1e-8) return { t: 0, dist: Math.hypot(px - ax, py - ay, pz - az) };
  const rawT = ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / lenSq;
  const t = clamp(rawT, 0, 1);
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const cz = az + abz * t;
  return { t, rawT, dist: Math.hypot(px - cx, py - cy, pz - cz) };
}

/**
 * Build the anatomical bone hierarchy and precompute rotation axes for every bone.
 */
function buildSkeletonData(modelId) {
  const profile = RIG_PROFILES[modelId] || RIG_PROFILES['man-character'];

  const bones = [];
  const byName = new Map();
  const worldPos = new Map();
  const boneMeta = new Map();

  function addBone(name, parent, posArr) {
    const bone = new THREE.Bone();
    bone.name = name;
    const wp = v3(posArr);
    if (parent) {
      const pwp = worldPos.get(parent.name);
      bone.position.copy(wp).sub(pwp);
      parent.add(bone);
    } else {
      bone.position.copy(wp);
    }
    const idx = bones.length;
    bones.push(bone);
    byName.set(name, { bone, index: idx });
    worldPos.set(name, wp);
    return bone;
  }

  // Spine & Head chain
  const hips = addBone('Hips', null, [0, 0.94, profile.zHips]);
  const spine = addBone('Spine', hips, [0, 1.12, profile.zSpine]);
  const chest = addBone('Chest', spine, [0, 1.32, profile.zChest]);
  const neck = addBone('Neck', chest, [0, 1.47, profile.zNeck]);
  const head = addBone('Head', neck, [0, 1.56, profile.zHead]);
  addBone('HeadTop', head, [0, 1.82, profile.zHead]);

  const sides = [
    { suffix: 'L', sign: 1, arm: profile.armL, fingers: profile.fingersL },
    {
      suffix: 'R',
      sign: -1,
      arm: {
        clavicle: mirrorX(profile.armL.clavicle),
        shoulder: mirrorX(profile.armL.shoulder),
        elbow: mirrorX(profile.armL.elbow),
        wrist: mirrorX(profile.armL.wrist),
        palm: mirrorX(profile.armL.palm),
      },
      fingers: profile.fingersL.map((f) => ({
        ...f,
        base: mirrorX(f.base),
        tip: mirrorX(f.tip),
      })),
    },
  ];

  const armInfo = {};

  for (const side of sides) {
    const s = side.sign;
    const suf = side.suffix;

    const clav = addBone(`Clavicle_${suf}`, chest, side.arm.clavicle);
    const upper = addBone(`UpperArm_${suf}`, clav, side.arm.shoulder);
    const fore = addBone(`Forearm_${suf}`, upper, side.arm.elbow);
    const hand = addBone(`Hand_${suf}`, fore, side.arm.wrist);

    const shPos = v3(side.arm.shoulder);
    const elPos = v3(side.arm.elbow);
    const wrPos = v3(side.arm.wrist);
    const paPos = v3(side.arm.palm);

    const upperDir = elPos.clone().sub(shPos).normalize();
    const foreDir = wrPos.clone().sub(elPos).normalize();
    const handDir = paPos.clone().sub(wrPos).normalize();

    // Forearm bends cleanly forward & upward toward the shoulder/chest
    const elbowTarget = new THREE.Vector3(-s * 0.22, 0.78, 0.65).normalize();
    const elbowBendAxis = new THREE.Vector3().crossVectors(foreDir, elbowTarget).normalize();

    // Wrist flexes forward (+Z) and waves side-to-side in the palm plane
    const wristFlexAxis = new THREE.Vector3().crossVectors(handDir, Z_AXIS).normalize();
    const wristWaveAxis = new THREE.Vector3().crossVectors(wristFlexAxis, handDir).normalize();

    boneMeta.set(upper.name, { side: s, dir: upperDir });
    boneMeta.set(fore.name, { side: s, dir: foreDir, bendAxis: elbowBendAxis });
    boneMeta.set(hand.name, {
      side: s,
      dir: handDir,
      flexAxis: wristFlexAxis,
      waveAxis: wristWaveAxis,
    });

    const fingerChains = [];

    for (const f of side.fingers) {
      const bPos = v3(f.base);
      const tPos = v3(f.tip);
      const p1Pos = bPos.clone().lerp(tPos, 0.36);
      const p2Pos = bPos.clone().lerp(tPos, 0.68);
      const fDir = tPos.clone().sub(bPos).normalize();

      // Right-hand rule: axis = normalize(dir x target) => +angle rotates dir toward target!
      const curlTarget = f.isThumb
        ? new THREE.Vector3(-s * 0.28, -0.72, 0.85).normalize()
        : Z_AXIS.clone();
      const curlAxis = new THREE.Vector3().crossVectors(fDir, curlTarget).normalize();
      const spreadAxis = new THREE.Vector3().crossVectors(curlAxis, fDir).normalize();

      const cap = f.key.charAt(0).toUpperCase() + f.key.slice(1);
      const j1 = addBone(`${cap}1_${suf}`, hand, bPos.toArray());
      const j2 = addBone(`${cap}2_${suf}`, j1, p1Pos.toArray());
      const j3 = addBone(`${cap}3_${suf}`, j2, p2Pos.toArray());
      addBone(`${cap}Tip_${suf}`, j3, tPos.toArray());

      [j1, j2, j3].forEach((jb) => {
        boneMeta.set(jb.name, {
          side: s,
          dir: fDir,
          curlAxis,
          spreadAxis,
          isThumb: Boolean(f.isThumb),
        });
      });

      fingerChains.push({
        key: f.key,
        isThumb: Boolean(f.isThumb),
        base: bPos,
        tip: tPos,
        j1Idx: byName.get(j1.name).index,
        j2Idx: byName.get(j2.name).index,
        j3Idx: byName.get(j3.name).index,
        bones: [j1, j2, j3],
      });
    }

    armInfo[suf] = {
      sign: s,
      shoulder: shPos,
      elbow: elPos,
      wrist: wrPos,
      palm: paPos,
      clavIdx: byName.get(clav.name).index,
      upperIdx: byName.get(upper.name).index,
      foreIdx: byName.get(fore.name).index,
      handIdx: byName.get(hand.name).index,
      fingers: fingerChains,
    };
  }

  return {
    rootBone: hips,
    bones,
    byName,
    worldPos,
    boneMeta,
    armInfo,
    hasRingFinger: profile.fingersL.some((f) => f.key === 'ring'),
  };
}

/**
 * Compute smooth, zone-aware skinning weights (up to 4 bones per vertex)
 * with strict finger isolation so neighboring fingers never pull on each other.
 */
function computeSkinAttributes(geometry, rig) {
  const posAttr = geometry.attributes.position;
  const count = posAttr.count;
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);

  const hipsIdx = rig.byName.get('Hips').index;
  const spineIdx = rig.byName.get('Spine').index;
  const chestIdx = rig.byName.get('Chest').index;
  const neckIdx = rig.byName.get('Neck').index;
  const headIdx = rig.byName.get('Head').index;

  function setWeights(vi, pairs) {
    // Accumulate duplicate bone indices
    const map = [];
    for (let i = 0; i < pairs.length; i++) {
      const [bi, w] = pairs[i];
      if (w <= 1e-5) continue;
      let found = false;
      for (let j = 0; j < map.length; j++) {
        if (map[j][0] === bi) {
          map[j][1] += w;
          found = true;
          break;
        }
      }
      if (!found) map.push([bi, w]);
    }
    map.sort((a, b) => b[1] - a[1]);
    const top = map.slice(0, 4);
    let sum = 0;
    for (let i = 0; i < top.length; i++) sum += top[i][1];
    if (sum <= 1e-6) {
      skinIndices[vi * 4] = hipsIdx;
      skinWeights[vi * 4] = 1;
      return;
    }
    const base = vi * 4;
    for (let i = 0; i < top.length; i++) {
      skinIndices[base + i] = top[i][0];
      skinWeights[base + i] = top[i][1] / sum;
    }
  }

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const absX = Math.abs(x);

    // 1. Legs & lower pelvis stay firmly grounded on Hips
    if (y < 0.96 && absX < 0.25) {
      setWeights(i, [[hipsIdx, 1]]);
      continue;
    }

    // 2. Neck & Head
    if (y >= 1.46 && absX < 0.16) {
      const tHead = smoothstep(1.47, 1.56, y);
      const tNeck = smoothstep(1.42, 1.48, y);
      setWeights(i, [
        [chestIdx, (1 - tNeck) * 0.6],
        [neckIdx, tNeck * (1 - tHead)],
        [headIdx, tHead],
      ]);
      continue;
    }

    // 3. Determine whether vertex belongs to Left (+X) or Right (-X) arm/hand
    const arm = x >= 0 ? rig.armInfo.L : rig.armInfo.R;
    const isArmHeight = y >= 0.80 && y <= 1.52;

    // Torso center (strictly inside shoulder line)
    if (!isArmHeight || absX < 0.145 || (absX < 0.205 && y < 1.18)) {
      if (y < 1.08) {
        const t = smoothstep(0.96, 1.10, y);
        setWeights(i, [
          [hipsIdx, 1 - t],
          [spineIdx, t],
        ]);
      } else if (y < 1.30) {
        const t = smoothstep(1.12, 1.30, y);
        setWeights(i, [
          [spineIdx, 1 - t],
          [chestIdx, t],
        ]);
      } else {
        const tNeck = smoothstep(1.39, 1.48, y);
        setWeights(i, [
          [chestIdx, 1 - tNeck],
          [neckIdx, tNeck],
        ]);
      }
      continue;
    }

    // 4. Hand & Fingers region (past wrist X)
    const wristAbsX = Math.abs(arm.wrist.x);
    if (absX >= wristAbsX - 0.015 && y >= 0.80 && y <= 1.12) {
      // Find SINGLE closest finger segment so adjacent fingers never blend together
      let bestFinger = null;
      let bestDist = Infinity;
      let bestU = -1;

      for (let f = 0; f < arm.fingers.length; f++) {
        const fg = arm.fingers[f];
        const seg = closestPointOnSegmentT(
          x, y, z,
          fg.base.x, fg.base.y, fg.base.z,
          fg.tip.x, fg.tip.y, fg.tip.z
        );
        if (seg.dist < bestDist) {
          bestDist = seg.dist;
          bestU = seg.rawT;
          bestFinger = fg;
        }
      }

      // Check if vertex is part of that finger (past knuckle line)
      const fingerRadius = bestFinger && bestFinger.isThumb ? 0.036 : 0.032;
      if (bestFinger && bestU > -0.18 && bestDist < fingerRadius) {
        const wFinger = smoothstep(-0.18, 0.14, bestU);
        const wHand = 1 - wFinger;

        // Distribute wFinger cleanly along Proximal -> Middle -> Distal phalanges
        const tMid = smoothstep(0.24, 0.48, bestU);
        const tDist = smoothstep(0.56, 0.78, bestU);

        const wJ1 = wFinger * (1 - tMid);
        const wJ2 = wFinger * tMid * (1 - tDist);
        const wJ3 = wFinger * tMid * tDist;

        setWeights(i, [
          [arm.handIdx, wHand],
          [bestFinger.j1Idx, wJ1],
          [bestFinger.j2Idx, wJ2],
          [bestFinger.j3Idx, wJ3],
        ]);
        continue;
      }

      // Palm / wrist blend
      const wPalm = smoothstep(wristAbsX - 0.035, wristAbsX + 0.03, absX);
      setWeights(i, [
        [arm.foreIdx, 1 - wPalm],
        [arm.handIdx, wPalm],
      ]);
      continue;
    }

    // 5. Arm & Shoulder transition (Chest -> Clavicle -> UpperArm -> Forearm -> Hand)
    const sh = arm.shoulder;
    const el = arm.elbow;
    const wr = arm.wrist;

    const segUpper = closestPointOnSegmentT(x, y, z, sh.x, sh.y, sh.z, el.x, el.y, el.z);
    const segFore = closestPointOnSegmentT(x, y, z, el.x, el.y, el.z, wr.x, wr.y, wr.z);

    // Shoulder/armpit smooth blend with Chest
    const wArm = smoothstep(0.145, 0.245, absX);
    if (wArm < 0.999) {
      const wClav = Math.sin(wArm * Math.PI) * 0.35;
      const wChest = Math.max(0, 1 - wArm - wClav * 0.5);
      const wUpper = Math.max(0, wArm - wClav * 0.5);
      setWeights(i, [
        [chestIdx, wChest],
        [arm.clavIdx, wClav],
        [arm.upperIdx, wUpper],
      ]);
      continue;
    }

    // UpperArm -> Forearm -> Hand smooth joint blending
    const dElbow = Math.hypot(x - el.x, y - el.y, z - el.z);
    const dWrist = Math.hypot(x - wr.x, y - wr.y, z - wr.z);

    if (segUpper.dist <= segFore.dist && segUpper.rawT < 0.92) {
      const blendElbow = dElbow < 0.065 ? smoothstep(0.70, 1.05, segUpper.rawT) * 0.5 : 0;
      setWeights(i, [
        [arm.upperIdx, 1 - blendElbow],
        [arm.foreIdx, blendElbow],
      ]);
    } else {
      const fromElbow = smoothstep(-0.08, 0.28, segFore.rawT);
      const toWrist = dWrist < 0.048 ? smoothstep(0.78, 1.06, segFore.rawT) : 0;
      const wUpper = 1 - fromElbow;
      const wHand = fromElbow * toWrist;
      const wFore = fromElbow * (1 - toWrist);
      setWeights(i, [
        [arm.upperIdx, wUpper],
        [arm.foreIdx, wFore],
        [arm.handIdx, wHand],
      ]);
    }
  }

  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
}

/**
 * Build a glowing translucent joint marker overlay so users can see shoulder,
 * elbow, wrist, and finger knuckle joints clearly through the mesh.
 */
function createJointMarkers(rig) {
  const group = new THREE.Group();
  group.name = 'JointMarkers';

  const bigGeo = new THREE.SphereGeometry(0.017, 12, 12);
  const medGeo = new THREE.SphereGeometry(0.012, 10, 10);
  const smallGeo = new THREE.SphereGeometry(0.0055, 8, 8);

  const torsoMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    depthTest: false,
    transparent: true,
    opacity: 0.9,
  });
  const armMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    depthTest: false,
    transparent: true,
    opacity: 0.92,
  });
  const fingerMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    depthTest: false,
    transparent: true,
    opacity: 0.95,
  });

  const markers = [];

  for (const bone of rig.bones) {
    if (bone.name.endsWith('Top')) continue;
    let geo = medGeo;
    let mat = torsoMat;
    if (/UpperArm|Forearm|Hand|Clavicle/.test(bone.name)) {
      geo = bigGeo;
      mat = armMat;
    } else if (/Thumb|Index|Middle|Ring|Pinky/.test(bone.name)) {
      geo = smallGeo;
      mat = fingerMat;
    }
    const dot = new THREE.Mesh(geo, mat);
    dot.renderOrder = 999;
    bone.add(dot);
    markers.push(dot);
  }

  return {
    setVisible(visible) {
      markers.forEach((m) => {
        m.visible = visible;
      });
    },
  };
}

/**
 * Convert a loaded normalized glTF scene into a real rigged THREE.SkinnedMesh + THREE.Skeleton.
 */
export function buildRiggedCharacter(rawScene, modelDef, targetHeight = 1.85) {
  rawScene.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(rawScene);
  const rawSize = new THREE.Vector3();
  const rawCenter = new THREE.Vector3();
  rawBox.getSize(rawSize);
  rawBox.getCenter(rawCenter);

  const scale = targetHeight / Math.max(rawSize.y, 0.001);
  const normMatrix = new THREE.Matrix4().compose(
    new THREE.Vector3(-rawCenter.x * scale, -rawBox.min.y * scale, -rawCenter.z * scale),
    new THREE.Quaternion(),
    new THREE.Vector3(scale, scale, scale)
  );

  const rig = buildSkeletonData(modelDef.id);
  const skeleton = new THREE.Skeleton(rig.bones);

  const wrapper = new THREE.Group();
  wrapper.name = `rigged-character:${modelDef.id}`;
  wrapper.userData.modelId = modelDef.id;
  wrapper.add(rig.rootBone);

  const originalMaterials = new Map();
  const skinnedMeshes = [];
  let totalVertices = 0;
  let totalTriangles = 0;
  const seenTextures = new Set();

  rawScene.traverse((child) => {
    if (!child.isMesh) return;

    const geom = child.geometry.clone();
    const bakeMat = new THREE.Matrix4().multiplyMatrices(normMatrix, child.matrixWorld);
    geom.applyMatrix4(bakeMat);
    if (!geom.attributes.normal) {
      geom.computeVertexNormals();
    }

    const pos = geom.attributes.position;
    if (pos) totalVertices += pos.count;
    if (geom.index) {
      totalTriangles += Math.round(geom.index.count / 3);
    } else if (pos) {
      totalTriangles += Math.round(pos.count / 3);
    }

    computeSkinAttributes(geom, rig);

    // Clone material cleanly and polish bare untextured Tripo sculpts
    let mat = child.material;
    const mats = Array.isArray(mat) ? mat : [mat];
    mats.forEach((m) => {
      if (!m) return;
      ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'].forEach((k) => {
        if (m[k]) seenTextures.add(m[k]);
      });
    });

    if (!Array.isArray(mat) && mat && mat.isMeshStandardMaterial) {
      const hasAnyMap = Boolean(mat.map || mat.normalMap || mat.roughnessMap || mat.metalnessMap);
      if (!hasAnyMap && mat.metalness === 1 && mat.roughness === 1) {
        mat.metalness = 0.05;
        mat.roughness = 0.62;
        mat.color.setHex(0xc6cdd8);
        mat.needsUpdate = true;
      }
    }

    const skinnedMesh = new THREE.SkinnedMesh(geom, mat);
    skinnedMesh.name = child.name || `CharacterMesh_${skinnedMeshes.length}`;
    skinnedMesh.castShadow = true;
    skinnedMesh.receiveShadow = true;
    skinnedMesh.frustumCulled = false;
    skinnedMesh.userData.modelId = modelDef.id;

    wrapper.add(skinnedMesh);
    wrapper.updateMatrixWorld(true);
    skinnedMesh.bind(skeleton);

    originalMaterials.set(skinnedMesh, mat);
    skinnedMeshes.push(skinnedMesh);
  });

  // Visual SkeletonHelper + joint spheres (hidden until toggled)
  const skeletonHelper = new THREE.SkeletonHelper(rig.rootBone);
  skeletonHelper.material.depthTest = false;
  skeletonHelper.material.transparent = true;
  skeletonHelper.material.opacity = 0.85;
  skeletonHelper.renderOrder = 998;
  skeletonHelper.visible = false;
  wrapper.add(skeletonHelper);

  const jointMarkers = createJointMarkers(rig);
  jointMarkers.setVisible(false);

  return {
    id: modelDef.id,
    group: wrapper,
    rig,
    skeleton,
    skeletonHelper,
    jointMarkers,
    skinnedMeshes,
    originalMaterials,
    stats: {
      vertices: totalVertices,
      triangles: totalTriangles,
      textures: seenTextures.size,
      bones: rig.bones.length,
      fingersPerHand: rig.hasRingFinger ? 5 : 4,
    },
  };
}

// ============================================================
// Procedural Pose Solver (Arms + Wrists + Individual Fingers)
// ============================================================
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _q3 = new THREE.Quaternion();

function setArmPose(rig, sideKey, p) {
  const byName = rig.byName;
  const meta = rig.boneMeta;
  const s = sideKey === 'L' ? 1 : -1;

  const clav = byName.get(`Clavicle_${sideKey}`).bone;
  const upper = byName.get(`UpperArm_${sideKey}`).bone;
  const fore = byName.get(`Forearm_${sideKey}`).bone;
  const hand = byName.get(`Hand_${sideKey}`).bone;

  const upperMeta = meta.get(upper.name);
  const foreMeta = meta.get(fore.name);
  const handMeta = meta.get(hand.name);

  // Subtle clavicle lift when arm rises
  const clavLift = clamp((p.raise || 0) * 0.22, -0.08, 0.22);
  clav.quaternion.setFromAxisAngle(Z_AXIS, s * clavLift);

  // UpperArm: twist around arm axis -> raise in XY -> swing forward around Y
  _q1.setFromAxisAngle(Y_AXIS, -s * (p.forward || 0));
  _q2.setFromAxisAngle(Z_AXIS, s * (p.raise || 0));
  _q3.setFromAxisAngle(upperMeta.dir, s * (p.twist || 0));
  upper.quaternion.copy(_q1).multiply(_q2).multiply(_q3);

  // Forearm: natural elbow bend + pronation/supination twist
  _q1.setFromAxisAngle(foreMeta.bendAxis, p.elbow || 0);
  _q2.setFromAxisAngle(foreMeta.dir, s * (p.foreTwist || 0));
  fore.quaternion.copy(_q1).multiply(_q2);

  // Hand / Wrist: flex + side wave + slight roll
  _q1.setFromAxisAngle(handMeta.flexAxis, p.wristFlex || 0);
  _q2.setFromAxisAngle(handMeta.waveAxis, s * (p.wristWave || 0));
  _q3.setFromAxisAngle(handMeta.dir, s * (p.wristRoll || 0));
  hand.quaternion.copy(_q1).multiply(_q2).multiply(_q3);

  // Fingers (each has 3 phalanges: Proximal, Middle, Distal)
  const fMap = p.fingers || {};
  const armData = rig.armInfo[sideKey];
  const spreads = { thumb: 0.16, index: 0.12, middle: 0.02, ring: -0.07, pinky: -0.15 };

  for (const fg of armData.fingers) {
    const curl = clamp(fMap[fg.key] ?? 0, -0.18, 1.25);
    const spread = (p.spread || 0) * (spreads[fg.key] ?? 0);

    const [j1, j2, j3] = fg.bones;
    const m1 = meta.get(j1.name);
    const m2 = meta.get(j2.name);
    const m3 = meta.get(j3.name);

    const a1 = fg.isThumb ? curl * 0.72 : curl * 1.05;
    const a2 = fg.isThumb ? curl * 0.65 : curl * 1.12;
    const a3 = fg.isThumb ? curl * 0.55 : curl * 0.85;

    _q1.setFromAxisAngle(m1.curlAxis, a1);
    _q2.setFromAxisAngle(m1.spreadAxis, s * spread);
    j1.quaternion.copy(_q1).multiply(_q2);

    j2.quaternion.setFromAxisAngle(m2.curlAxis, a2);
    j3.quaternion.setFromAxisAngle(m3.curlAxis, a3);
  }
}

function resetRigPose(rig) {
  for (const bone of rig.bones) {
    bone.quaternion.identity();
  }
}

/**
 * Evaluate a preset animation or manual slider state onto a rigged character at time `t` (seconds).
 */
export function evaluateRigAnimation(entry, presetId, t, manualPose = DEFAULT_MANUAL_POSE) {
  const rig = entry.rig;
  if (!rig) return;

  if (presetId === 'rest') {
    resetRigPose(rig);
    return;
  }

  const spine = rig.byName.get('Spine').bone;
  const chest = rig.byName.get('Chest').bone;
  const neck = rig.byName.get('Neck').bone;
  const head = rig.byName.get('Head').bone;

  // Subtle idle breathing on Spine/Chest for all active animations
  const breath = Math.sin(t * 2.1);
  spine.quaternion.setFromAxisAngle(X_AXIS, breath * 0.015);
  chest.quaternion.setFromAxisAngle(X_AXIS, -breath * 0.02);
  neck.quaternion.identity();
  head.quaternion.identity();

  if (presetId === 'manual') {
    const fist = manualPose.fist || 0;
    const fVal = (k) => clamp(Math.max(fist, manualPose[k] || 0), 0, 1.15);
    const fingers = {
      thumb: fVal('thumb'),
      index: fVal('index'),
      middle: fVal('middle'),
      ring: fVal('ring'),
      pinky: fVal('pinky'),
    };
    const armPose = {
      raise: manualPose.armRaise,
      forward: manualPose.armForward,
      twist: 0.12,
      elbow: manualPose.elbowBend,
      foreTwist: manualPose.wristRoll,
      wristFlex: 0,
      wristWave: 0,
      wristRoll: manualPose.wristRoll * 0.5,
      spread: (1 - fist) * 0.45,
      fingers,
    };
    setArmPose(rig, 'L', armPose);
    setArmPose(rig, 'R', armPose);
    return;
  }

  if (presetId === 'wave') {
    // Friendly "Hola" wave with character's Right arm (-X), Left arm relaxed at side
    const waveCycle = Math.sin(t * 5.2);
    const fingerFloat = 0.08 + 0.07 * Math.sin(t * 5.2 - 0.5);

    head.quaternion.setFromEuler(new THREE.Euler(0.03 * Math.sin(t * 2.1), -0.1, 0.08 * Math.sin(t * 2.6)));

    // Right arm raised up & waving naturally without pinching cuff or over-splaying fingers
    setArmPose(rig, 'R', {
      raise: 0.72 + 0.05 * Math.sin(t * 2.6),
      forward: 0.34,
      twist: -0.18,
      elbow: 1.28 + 0.14 * waveCycle,
      foreTwist: -0.10,
      wristFlex: -0.04,
      wristWave: 0.28 * Math.sin(t * 5.2 - 0.45),
      wristRoll: 0,
      spread: 0.28,
      fingers: {
        thumb: 0.12,
        index: fingerFloat * 0.8,
        middle: fingerFloat * 0.95,
        ring: fingerFloat * 1.1,
        pinky: fingerFloat * 1.2,
      },
    });

    // Left arm resting gently down with soft relaxed fingers
    setArmPose(rig, 'L', {
      raise: -0.46 + 0.02 * breath,
      forward: 0.1,
      twist: 0.08,
      elbow: 0.24,
      foreTwist: 0.2,
      wristFlex: 0.05,
      wristWave: 0,
      wristRoll: 0,
      spread: 0,
      fingers: { thumb: 0.32, index: 0.38, middle: 0.46, ring: 0.52, pinky: 0.56 },
    });
    return;
  }

  if (presetId === 'count') {
    // Raises right hand clearly in front of the chest and counts 1 -> 5 on fingers!
    const cycle = (t % 6.4) / 6.4; // 0..1
    const stage = cycle * 6.0; // 0..6 (0=fist, 1=index, 2=+middle, 3=+ring, 4=+pinky, 5=+thumb)

    const openIndex = smoothstep(0.55, 1.0, stage) * (1 - smoothstep(5.55, 5.95, stage));
    const openMiddle = smoothstep(1.55, 2.0, stage) * (1 - smoothstep(5.55, 5.95, stage));
    const openRing = smoothstep(2.55, 3.0, stage) * (1 - smoothstep(5.55, 5.95, stage));
    const openPinky = smoothstep(3.55, 4.0, stage) * (1 - smoothstep(5.55, 5.95, stage));
    const openThumb = smoothstep(4.55, 5.0, stage) * (1 - smoothstep(5.55, 5.95, stage));

    const pulse = Math.sin(stage * Math.PI * 2) * 0.03;

    head.quaternion.setFromEuler(new THREE.Euler(0.06, -0.14, 0.03 * Math.sin(t * 2)));

    // Right arm held clearly forward toward viewer
    setArmPose(rig, 'R', {
      raise: 0.05 + pulse,
      forward: 0.82,
      twist: -0.18,
      elbow: 1.18 + pulse * 0.8,
      foreTwist: -0.12,
      wristFlex: -0.12,
      wristWave: 0.05 * Math.sin(t * 2.2),
      wristRoll: 0,
      spread: 0.75,
      fingers: {
        thumb: 0.92 * (1 - openThumb),
        index: 1.02 * (1 - openIndex),
        middle: 1.04 * (1 - openMiddle),
        ring: 1.04 * (1 - openRing),
        pinky: 1.02 * (1 - openPinky),
      },
    });

    // Left arm mirroring lightly at waist/chest ready pose
    setArmPose(rig, 'L', {
      raise: -0.34,
      forward: 0.32,
      twist: 0.1,
      elbow: 0.58,
      foreTwist: 0.15,
      wristFlex: 0.08,
      wristWave: 0,
      wristRoll: 0,
      spread: 0.1,
      fingers: { thumb: 0.25, index: 0.35, middle: 0.42, ring: 0.48, pinky: 0.52 },
    });
    return;
  }

  if (presetId === 'signs') {
    // Expressive two-handed signing / conversational presentation
    const p1 = Math.sin(t * 1.9);
    const p2 = Math.cos(t * 1.9);
    const p3 = Math.sin(t * 3.8);

    spine.quaternion.setFromEuler(new THREE.Euler(0.02 * p1, 0.05 * p2, 0));
    head.quaternion.setFromEuler(new THREE.Euler(0.07 * Math.sin(t * 2.4), 0.11 * p1, 0.04 * p2));

    const rPinch = 0.5 + 0.5 * Math.sin(t * 2.2);
    const lOpen = 0.5 + 0.5 * Math.cos(t * 2.2 - 0.6);

    setArmPose(rig, 'R', {
      raise: 0.08 + 0.24 * p1,
      forward: 0.78 + 0.16 * p2,
      twist: -0.18 + 0.15 * p2,
      elbow: 1.05 + 0.26 * Math.sin(t * 2.2 + 0.4),
      foreTwist: 0.28 * p1,
      wristFlex: 0.18 * p3,
      wristWave: 0.16 * p2,
      wristRoll: 0.15 * p1,
      spread: 0.6 * (1 - rPinch),
      fingers: {
        thumb: 0.12 + 0.62 * rPinch,
        index: 0.08 + 0.25 * rPinch,
        middle: 0.15 + 0.78 * rPinch,
        ring: 0.2 + 0.85 * rPinch,
        pinky: 0.18 + 0.82 * rPinch,
      },
    });

    setArmPose(rig, 'L', {
      raise: 0.02 - 0.2 * p1,
      forward: 0.72 - 0.15 * p2,
      twist: -0.15 - 0.14 * p2,
      elbow: 1.0 + 0.24 * Math.cos(t * 2.1),
      foreTwist: -0.25 * p2,
      wristFlex: -0.15 * p3,
      wristWave: -0.14 * p1,
      wristRoll: -0.12 * p2,
      spread: 0.65 * lOpen,
      fingers: {
        thumb: 0.65 * (1 - lOpen),
        index: 0.82 * (1 - lOpen),
        middle: 0.9 * (1 - lOpen),
        ring: 0.92 * (1 - lOpen),
        pinky: 0.88 * (1 - lOpen),
      },
    });
    return;
  }

  // 'ripple': Diagnostic wave across both arms + sequential finger curl ripple
  const armWave = Math.sin(t * 1.6);
  const fCurl = (phase) => Math.pow(0.5 + 0.5 * Math.sin(t * 3.8 - phase), 1.6) * 1.05;

  head.quaternion.setFromEuler(new THREE.Euler(0.04 * Math.sin(t * 1.6), 0.07 * Math.cos(t * 0.9), 0));

  ['L', 'R'].forEach((sideKey) => {
    const offset = sideKey === 'L' ? 0 : 0.45;
    setArmPose(rig, sideKey, {
      raise: 0.18 + 0.24 * Math.sin(t * 1.6 + offset),
      forward: 0.66 + 0.14 * Math.cos(t * 1.6 + offset),
      twist: 0.08 * armWave,
      elbow: 0.78 + 0.34 * (0.5 + 0.5 * Math.sin(t * 1.6 + offset)),
      foreTwist: 0.22 * Math.sin(t * 2.2 + offset),
      wristFlex: 0.2 * Math.sin(t * 2.6 + offset),
      wristWave: 0.14 * Math.cos(t * 2.6 + offset),
      wristRoll: 0,
      spread: 0.55,
      fingers: {
        thumb: fCurl(0.0 + offset) * 0.85,
        index: fCurl(0.55 + offset),
        middle: fCurl(1.1 + offset),
        ring: fCurl(1.65 + offset),
        pinky: fCurl(2.2 + offset),
      },
    });
  });
}

/**
 * Bake the currently selected animation into a real THREE.AnimationClip
 * so GLTFExporter exports a standard animated GLB with real skeleton tracks.
 */
export function bakeAnimationClip(entry, presetId, manualPose = DEFAULT_MANUAL_POSE, fps = 30) {
  const preset = ANIMATION_PRESETS.find((p) => p.id === presetId) || ANIMATION_PRESETS[0];
  const duration = preset.duration || 3.0;
  const numFrames = Math.max(2, Math.round(duration * fps));
  const times = new Float32Array(numFrames + 1);

  const trackValues = new Map();
  entry.rig.bones.forEach((b) => {
    trackValues.set(b.name, new Float32Array((numFrames + 1) * 4));
  });

  // Save current quaternions so baking does not jump playback
  const savedQuats = entry.rig.bones.map((b) => b.quaternion.clone());

  for (let i = 0; i <= numFrames; i++) {
    const time = (i / numFrames) * duration;
    times[i] = time;
    evaluateRigAnimation(entry, presetId, time, manualPose);
    for (const bone of entry.rig.bones) {
      const arr = trackValues.get(bone.name);
      const o = i * 4;
      arr[o] = bone.quaternion.x;
      arr[o + 1] = bone.quaternion.y;
      arr[o + 2] = bone.quaternion.z;
      arr[o + 3] = bone.quaternion.w;
    }
  }

  // Restore
  entry.rig.bones.forEach((b, idx) => b.quaternion.copy(savedQuats[idx]));

  const tracks = [];
  for (const [boneName, values] of trackValues.entries()) {
    tracks.push(new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, values));
  }

  return new THREE.AnimationClip(`Anim_${presetId}`, duration, tracks);
}
