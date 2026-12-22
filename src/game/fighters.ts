import * as THREE from 'three';
import { SKIN_DEFS, type BotArchetypeId, type SkinId } from './rules';

export interface FighterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Mesh;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  tailLeft: THREE.Mesh;
  tailRight: THREE.Mesh;
  gloveMesh: THREE.Mesh;
  gloveThumb: THREE.Mesh;
  gloveCuff: THREE.Mesh;
  gloveMat: THREE.MeshStandardMaterial;
  gloveAccentMat: THREE.MeshStandardMaterial;
  mouth: THREE.Mesh;
  browLeft: THREE.Mesh;
  browRight: THREE.Mesh;
  hitFlashMats: Array<{ mat: THREE.MeshStandardMaterial; baseEmissive: THREE.Color; baseIntensity: number }>;
  shadowDisc: THREE.Mesh;
  telegraphRing: THREE.Mesh;
  telegraphMat: THREE.MeshBasicMaterial;
  crownGroup: THREE.Group;
  ninjaMask: THREE.Mesh;
}

export interface FighterAppearance {
  bodyHex: number;
  accentHex: number;
  skinHex: number;
  gloveHex: number;
  scale?: number;
  widthScale?: number;
  archetype?: BotArchetypeId | 'player';
  skinId?: SkinId;
}

export function createFighterRig(
  shadowTex: THREE.Texture,
  appearance: FighterAppearance,
): FighterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const hitFlashMats: FighterRig['hitFlashMats'] = [];
  const registerFlash = (mat: THREE.MeshStandardMaterial) => {
    hitFlashMats.push({
      mat,
      baseEmissive: mat.emissive.clone(),
      baseIntensity: mat.emissiveIntensity,
    });
    return mat;
  };

  const wScale = appearance.widthScale ?? 1;
  const archetype = appearance.archetype ?? 'player';

  const bodyMat = registerFlash(
    new THREE.MeshStandardMaterial({
      color: appearance.bodyHex,
      roughness: 0.65,
      metalness: 0.08,
    }),
  );
  const accentMat = registerFlash(
    new THREE.MeshStandardMaterial({
      color: appearance.accentHex,
      roughness: 0.35,
      metalness: 0.25,
    }),
  );
  const skinMat = registerFlash(
    new THREE.MeshStandardMaterial({
      color: appearance.skinHex,
      roughness: 0.52,
      metalness: 0.04,
    }),
  );
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.78,
    metalness: 0.15,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: archetype === 'sumo' ? 0xfef3c7 : 0x0f172a,
    roughness: 0.72,
    metalness: 0.05,
  });

  // Legs (articulated at hip height y = 0.62)
  const makeLeg = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.24 * wScale, 0.62, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.13, 0.42, 10), skinMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    pivot.add(thigh);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.38), bootMat);
    boot.position.set(0, -0.5, 0.06);
    boot.castShadow = true;
    pivot.add(boot);

    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), bootMat);
    toe.position.set(0, -0.5, 0.22);
    toe.scale.set(1.02, 0.85, 0.8);
    pivot.add(toe);

    return pivot;
  };
  const leftLegPivot = makeLeg(-1);
  const rightLegPivot = makeLeg(1);
  bodyPivot.add(leftLegPivot, rightLegPivot);

  // Hips / shorts
  const hips = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42 * wScale, 0.38 * wScale, 0.34, 12),
    shortsMat,
  );
  hips.position.y = 0.7;
  hips.castShadow = true;
  bodyPivot.add(hips);

  // Torso (chunky toy barrel)
  const torsoRadius = archetype === 'sumo' ? 0.56 : archetype === 'boss' ? 0.58 : 0.45;
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(torsoRadius * wScale * 0.92, torsoRadius * wScale * 0.84, 0.88, 14),
    bodyMat,
  );
  torso.position.y = 1.24;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Round belly bump for comedic silhouette
  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(torsoRadius * 0.78, 14, 10),
    archetype === 'sumo' ? skinMat : bodyMat,
  );
  belly.position.set(0, 1.12, 0.2 * wScale);
  belly.scale.set(wScale * 0.95, 0.88, 0.65);
  belly.castShadow = true;
  bodyPivot.add(belly);

  // Belt / sash
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(torsoRadius * wScale * 0.95, torsoRadius * wScale * 0.95, 0.16, 14),
    accentMat,
  );
  belt.position.y = 0.92;
  bodyPivot.add(belt);

  // Shoulder pads
  const shoulderGeo = new THREE.SphereGeometry(0.24 * (archetype === 'boss' ? 1.2 : 1), 10, 10);
  const leftShoulder = new THREE.Mesh(shoulderGeo, accentMat);
  leftShoulder.position.set(-0.48 * wScale, 1.56, 0);
  const rightShoulder = new THREE.Mesh(shoulderGeo, accentMat);
  rightShoulder.position.set(0.48 * wScale, 1.56, 0);
  leftShoulder.castShadow = true;
  rightShoulder.castShadow = true;
  bodyPivot.add(leftShoulder, rightShoulder);

  // Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.98, 0);
  bodyPivot.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 14), skinMat);
  head.scale.set(1.04, 1.0, 0.98);
  head.castShadow = true;
  headGroup.add(head);

  // Expressive Eyes
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });
  const browMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });

  const makeEye = (xOffset: number) => {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 10), scleraMat);
    sclera.position.set(xOffset, 0.06, 0.34);
    sclera.scale.set(1, 1.08, 0.6);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 8), pupilMat);
    pupil.position.set(0, 0, 0.08);
    sclera.add(pupil);
    return sclera;
  };
  headGroup.add(makeEye(-0.15), makeEye(0.15));

  const browGeo = new THREE.BoxGeometry(0.18, 0.05, 0.08);
  const browLeft = new THREE.Mesh(browGeo, browMat);
  browLeft.position.set(-0.15, 0.2, 0.36);
  browLeft.rotation.z = -0.22;
  const browRight = new THREE.Mesh(browGeo, browMat);
  browRight.position.set(0.15, 0.2, 0.36);
  browRight.rotation.z = 0.22;
  headGroup.add(browLeft, browRight);

  // Funny mouth (opens wide when slapped or charging)
  const mouth = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.6 }),
  );
  mouth.position.set(0, -0.14, 0.34);
  mouth.scale.set(1.2, 0.45, 0.55);
  headGroup.add(mouth);

  // Headband + fluttering twin tails
  const headband = new THREE.Mesh(
    new THREE.TorusGeometry(0.39, 0.055, 8, 20),
    accentMat,
  );
  headband.rotation.x = Math.PI / 2 - 0.14;
  headband.position.y = 0.16;
  headGroup.add(headband);

  const tailGeo = new THREE.BoxGeometry(0.11, 0.04, 0.42);
  const tailLeft = new THREE.Mesh(tailGeo, accentMat);
  tailLeft.position.set(-0.12, 0.12, -0.52);
  tailLeft.rotation.y = 0.3;
  const tailRight = new THREE.Mesh(tailGeo, accentMat);
  tailRight.position.set(0.12, 0.1, -0.52);
  tailRight.rotation.y = -0.3;
  headGroup.add(tailLeft, tailRight);

  // Ninja visor mask (shown for ninja archetype)
  const ninjaMask = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.22, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 }),
  );
  ninjaMask.position.set(0, -0.12, 0.28);
  ninjaMask.visible = archetype === 'ninja';
  headGroup.add(ninjaMask);

  // Boss Golden Crown
  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, 0.38, 0);
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.88,
    roughness: 0.18,
    emissive: 0x713f12,
    emissiveIntensity: 0.35,
  });
  const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.16, 8), crownMat);
  crownGroup.add(crownBand);
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 5), crownMat);
    spike.position.set(Math.cos(ang) * 0.22, 0.16, Math.sin(ang) * 0.22);
    crownGroup.add(spike);
  }
  crownGroup.visible = archetype === 'boss';
  headGroup.add(crownGroup);

  // Left arm (off-hand counterbalance)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.56 * wScale, 1.5, 0);
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.62, 10), skinMat);
  leftArm.position.y = -0.28;
  leftArm.castShadow = true;
  const leftFist = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), skinMat);
  leftFist.position.y = -0.62;
  leftFist.castShadow = true;
  leftArmPivot.add(leftArm, leftFist);
  bodyPivot.add(leftArmPivot);

  // Right arm (OVERSIZED SLAPPING HAND!)
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.58 * wScale, 1.5, 0);
  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.115, 0.62, 10), skinMat);
  rightArm.position.set(0, -0.24, 0.08);
  rightArm.rotation.x = 0.25;
  rightArm.castShadow = true;
  rightArmPivot.add(rightArm);

  const gloveMat = registerFlash(
    new THREE.MeshStandardMaterial({
      color: appearance.gloveHex,
      roughness: 0.45,
      metalness: 0.15,
      emissive: new THREE.Color(appearance.gloveHex).multiplyScalar(0.12),
      emissiveIntensity: 0.45,
    }),
  );
  const gloveAccentMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    roughness: 0.3,
    metalness: 0.45,
  });

  const gloveGroup = new THREE.Group();
  gloveGroup.position.set(0.06, -0.58, 0.24);
  rightArmPivot.add(gloveGroup);

  const gloveCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.18, 12), gloveAccentMat);
  gloveCuff.rotation.x = Math.PI / 2;
  gloveCuff.position.z = -0.14;
  gloveGroup.add(gloveCuff);

  // Chunky oversized slapping palm/mitt
  const gloveMesh = new THREE.Mesh(new THREE.SphereGeometry(0.43, 14, 12), gloveMat);
  gloveMesh.scale.set(0.62, 1.18, 1.24);
  gloveMesh.position.set(0, 0, 0.14);
  gloveMesh.castShadow = true;
  gloveGroup.add(gloveMesh);

  const gloveThumb = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 10), gloveMat);
  gloveThumb.scale.set(0.68, 1.12, 0.92);
  gloveThumb.position.set(0.1, 0.31, -0.02);
  gloveThumb.rotation.z = -0.5;
  gloveThumb.castShadow = true;
  gloveGroup.add(gloveThumb);

  bodyPivot.add(rightArmPivot);

  // Apply fighter scale
  const totalScale = appearance.scale ?? 1;
  bodyPivot.scale.setScalar(totalScale);

  // Contact shadow disc on bridge deck
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.62,
  });
  const shadowDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.7 * totalScale * wScale, 1.7 * totalScale * wScale), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  root.add(shadowDisc);

  // Ground power/telegraph ring around feet
  const telegraphMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const telegraphRing = new THREE.Mesh(new THREE.RingGeometry(0.72 * totalScale, 1.02 * totalScale, 28), telegraphMat);
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.04;
  root.add(telegraphRing);

  const rig: FighterRig = {
    root,
    bodyPivot,
    torso,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    tailLeft,
    tailRight,
    gloveMesh,
    gloveThumb,
    gloveCuff,
    gloveMat,
    gloveAccentMat,
    mouth,
    browLeft,
    browRight,
    hitFlashMats,
    shadowDisc,
    telegraphRing,
    telegraphMat,
    crownGroup,
    ninjaMask,
  };

  if (appearance.skinId) {
    applySkinToRig(rig, appearance.skinId);
  }

  return rig;
}

export function applySkinToRig(rig: FighterRig, skinId: SkinId): void {
  const skin = SKIN_DEFS.find((s) => s.id === skinId) ?? SKIN_DEFS[0];
  rig.gloveMat.color.setHex(skin.primaryHex);
  rig.gloveMat.emissive.setHex(skin.emissiveHex);
  rig.gloveMat.emissiveIntensity = skinId === 'classic' ? 0.18 : 0.72;
  rig.gloveMat.metalness = skin.metalness;
  rig.gloveMat.roughness = skin.roughness;

  rig.gloveAccentMat.color.setHex(skin.accentHex);
  rig.gloveAccentMat.metalness = skinId === 'golden' ? 0.92 : 0.45;
  rig.gloveAccentMat.roughness = skinId === 'golden' ? 0.15 : 0.3;

  // Keep flash restoration synced with equipped skin
  const entry = rig.hitFlashMats.find((e) => e.mat === rig.gloveMat);
  if (entry) {
    entry.baseEmissive.setHex(skin.emissiveHex);
    entry.baseIntensity = rig.gloveMat.emissiveIntensity;
  }
}

export function disposeFighterRig(rig: FighterRig): void {
  rig.root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material?.dispose();
      }
    }
  });
}
