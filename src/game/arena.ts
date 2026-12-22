import * as THREE from 'three';
import {
  BRIDGE_DECK_Y,
  BRIDGE_HALF_LENGTH,
  BRIDGE_HALF_WIDTH,
  type ArenaThemeConfig,
} from './rules';
import {
  createAbyssTexture,
  createBridgeDeckTexture,
  createSkyGradientTexture,
} from './textures';

export interface ArenaHandle {
  group: THREE.Group;
  skyMesh: THREE.Mesh;
  abyssMesh: THREE.Mesh;
  abyssMat: THREE.MeshBasicMaterial;
  deckMat: THREE.MeshStandardMaterial;
  pillars: THREE.Group[];
  clouds: THREE.Group[];
  edgeGlowLeft: THREE.MeshBasicMaterial;
  edgeGlowRight: THREE.MeshBasicMaterial;
  applyTheme: (theme: ArenaThemeConfig, maxAnisotropy: number, scene: THREE.Scene, keyLight: THREE.DirectionalLight, hemiLight: THREE.HemisphereLight) => void;
  update: (elapsed: number, dt: number, playerNearEdge: number, botNearEdge: number) => void;
  dispose: () => void;
}

export function createArena(initialTheme: ArenaThemeConfig, maxAnisotropy: number): ArenaHandle {
  const group = new THREE.Group();

  // Sky dome sphere
  const skyGeo = new THREE.SphereGeometry(95, 24, 18);
  const skyMat = new THREE.MeshBasicMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);

  // Main Bridge Deck (top sits exactly at y = 0)
  const deckW = BRIDGE_HALF_WIDTH * 2;
  const deckL = BRIDGE_HALF_LENGTH * 2;
  const deckH = 0.9;
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.08,
    bumpScale: 0.035,
  });
  const sideMat = new THREE.MeshStandardMaterial({
    color: initialTheme.bridgeTrimHex,
    roughness: 0.45,
    metalness: 0.55,
  });
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(deckW, deckH, deckL),
    [sideMat, sideMat, deckMat, sideMat, sideMat, sideMat],
  );
  deck.position.y = BRIDGE_DECK_Y - deckH / 2;
  deck.receiveShadow = true;
  group.add(deck);

  // Underside truss beams for structural weight
  const beamMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.65,
    metalness: 0.35,
  });
  for (let z = -7; z <= 7; z += 3.5) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(deckW + 0.35, 0.35, 0.45), beamMat);
    beam.position.set(0, -deckH - 0.16, z);
    group.add(beam);
  }
  const keel = new THREE.Mesh(new THREE.BoxGeometry(deckW * 0.72, 0.65, deckL * 0.92), beamMat);
  keel.position.set(0, -deckH - 0.45, 0);
  group.add(keel);

  // Tapered rock/support islands beneath bridge ends
  const underRockGeo = new THREE.ConeGeometry(2.6, 4.2, 7);
  const underRockMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.88,
    metalness: 0.05,
    flatShading: true,
  });
  const rockBack = new THREE.Mesh(underRockGeo, underRockMat);
  rockBack.rotation.x = Math.PI;
  rockBack.position.set(0, -3.1, -6.5);
  const rockFront = new THREE.Mesh(underRockGeo, underRockMat);
  rockFront.rotation.x = Math.PI;
  rockFront.position.set(0, -3.1, 6.5);
  group.add(rockBack, rockFront);

  // Edge danger glow rails (subtle warning when fighters near the drop)
  const edgeGlowLeft = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.18,
  });
  const edgeGlowRight = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.18,
  });
  const edgeGeo = new THREE.BoxGeometry(0.12, 0.08, deckL);
  const railL = new THREE.Mesh(edgeGeo, edgeGlowLeft);
  railL.position.set(-BRIDGE_HALF_WIDTH + 0.05, 0.04, 0);
  const railR = new THREE.Mesh(edgeGeo, edgeGlowRight);
  railR.position.set(BRIDGE_HALF_WIDTH - 0.05, 0.04, 0);
  group.add(railL, railR);

  // Decorative floating pillars flanking the bridge
  const pillars: THREE.Group[] = [];
  const pillarMat = new THREE.MeshStandardMaterial({
    color: initialTheme.pillarHex,
    roughness: 0.62,
    metalness: 0.15,
  });
  const pillarAccentMat = new THREE.MeshStandardMaterial({
    color: initialTheme.pillarAccentHex,
    emissive: initialTheme.pillarAccentHex,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.45,
  });

  const pillarCoords: Array<[number, number, number]> = [
    [-7.5, -1.5, -8.5],
    [7.5, -0.5, -8.5],
    [-8.2, -2.5, -2.0],
    [8.2, -2.2, -2.0],
    [-7.8, -1.0, 4.8],
    [7.8, -1.6, 4.8],
    [-12.5, 1.5, -14.5],
    [12.5, 2.2, -14.5],
  ];

  const capMat = new THREE.MeshStandardMaterial({
    color: initialTheme.bridgeTrimHex,
    roughness: 0.48,
    metalness: 0.35,
  });

  pillarCoords.forEach(([x, y, z], idx) => {
    const pGroup = new THREE.Group();
    const h = 4.2 + (idx % 3) * 1.4;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, h, 8), pillarMat);
    shaft.castShadow = idx < 4;
    pGroup.add(shaft);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.36, 1.78), capMat);
    cap.position.y = h / 2 + 0.18;
    pGroup.add(cap);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.8, 0.28, 8), capMat);
    band.position.y = 0;
    pGroup.add(band);

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), pillarAccentMat);
    crystal.position.y = h / 2 + 0.98;
    crystal.name = 'crystal';
    pGroup.add(crystal);

    pGroup.position.set(x, y, z);
    pGroup.userData.baseY = y;
    pGroup.userData.phase = idx * 0.95;
    pillars.push(pGroup);
    group.add(pGroup);
  });

  // Distant celestial sun / landmark orb on horizon
  const sunMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    fog: false,
  });
  const sunMesh = new THREE.Mesh(new THREE.CircleGeometry(6.2, 28), sunMat);
  sunMesh.position.set(-16, 14, -52);
  group.add(sunMesh);

  const sunHaloMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.25,
    fog: false,
  });
  const sunHalo = new THREE.Mesh(new THREE.CircleGeometry(10.5, 28), sunHaloMat);
  sunHalo.position.set(-16, 14, -52.5);
  group.add(sunHalo);

  // Floating decorative cloud puffs / ash rocks around arena horizon
  const clouds: THREE.Group[] = [];
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
    transparent: true,
    opacity: 0.88,
  });
  for (let i = 0; i < 12; i++) {
    const cGroup = new THREE.Group();
    const puffCount = 3;
    for (let p = 0; p < puffCount; p++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2 + Math.random() * 0.9, 1), cloudMat);
      puff.position.set((p - 1) * 1.45, Math.random() * 0.4, (Math.random() - 0.5) * 0.8);
      puff.scale.set(1.2, 0.68, 1.0);
      cGroup.add(puff);
    }
    const ang = (i / 12) * Math.PI * 2;
    const rad = 18 + (i % 3) * 8;
    cGroup.position.set(Math.cos(ang) * rad, -5.5 + (i % 4) * 2.1, Math.sin(ang) * rad - 4);
    cGroup.userData.speed = 0.25 + (i % 3) * 0.14;
    cGroup.userData.baseX = cGroup.position.x;
    clouds.push(cGroup);
    group.add(cGroup);
  }

  // Dynamic abyss plane far beneath the bridge
  const abyssMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
  });
  const abyssMesh = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), abyssMat);
  abyssMesh.rotation.x = -Math.PI / 2;
  abyssMesh.position.y = -11.5;
  group.add(abyssMesh);

  let currentDeckTex: THREE.CanvasTexture | null = null;
  let currentBumpTex: THREE.CanvasTexture | null = null;
  let currentSkyTex: THREE.CanvasTexture | null = null;
  let currentAbyssTex: THREE.CanvasTexture | null = null;
  let currentAbyssKind: ArenaThemeConfig['abyssKind'] = initialTheme.abyssKind;

  const applyTheme = (
    theme: ArenaThemeConfig,
    aniso: number,
    scene: THREE.Scene,
    keyLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
  ) => {
    currentAbyssKind = theme.abyssKind;

    // Sky gradient
    const skyTex = createSkyGradientTexture(theme.skyTop, theme.skyBottom);
    skyMat.map = skyTex;
    skyMat.needsUpdate = true;
    currentSkyTex?.dispose();
    currentSkyTex = skyTex;

    // Horizon fog matched to sky bottom
    scene.background = new THREE.Color(theme.fogColor);
    scene.fog = new THREE.Fog(theme.fogColor, theme.fogNear, theme.fogFar);

    // Lights
    keyLight.color.setHex(theme.keyLightColor);
    keyLight.intensity = theme.keyLightIntensity;
    hemiLight.color.setHex(theme.hemiSky);
    hemiLight.groundColor.setHex(theme.hemiGround);
    hemiLight.intensity = theme.hemiIntensity;

    // Bridge deck texture
    const { colorMap, bumpMap } = createBridgeDeckTexture(theme, aniso);
    deckMat.map = colorMap;
    deckMat.bumpMap = bumpMap;
    deckMat.needsUpdate = true;
    currentDeckTex?.dispose();
    currentBumpTex?.dispose();
    currentDeckTex = colorMap;
    currentBumpTex = bumpMap;

    sideMat.color.setHex(theme.bridgeTrimHex);
    capMat.color.setHex(theme.bridgeTrimHex);
    pillarMat.color.setHex(theme.pillarHex);
    pillarAccentMat.color.setHex(theme.pillarAccentHex);
    pillarAccentMat.emissive.setHex(theme.pillarAccentHex);

    if (theme.id === 'lava') {
      sunMat.color.setHex(0xfb923c);
      sunHaloMat.color.setHex(0xea580c);
    } else if (theme.id === 'cyber') {
      sunMat.color.setHex(0xe879f9);
      sunHaloMat.color.setHex(0x22d3ee);
    } else if (theme.id === 'sunset') {
      sunMat.color.setHex(0xfef08a);
      sunHaloMat.color.setHex(0xf97316);
    } else {
      sunMat.color.setHex(0xfef9c3);
      sunHaloMat.color.setHex(0xfde047);
    }

    // Clouds tint per theme
    if (theme.id === 'lava') {
      cloudMat.color.setHex(0x451a03);
      cloudMat.opacity = 0.72;
    } else if (theme.id === 'cyber') {
      cloudMat.color.setHex(0x312e81);
      cloudMat.opacity = 0.55;
    } else if (theme.id === 'sunset') {
      cloudMat.color.setHex(0xfed7aa);
      cloudMat.opacity = 0.85;
    } else {
      cloudMat.color.setHex(0xffffff);
      cloudMat.opacity = 0.9;
    }

    // Abyss texture
    const abyssTex = createAbyssTexture(theme.abyssKind, aniso);
    abyssMat.map = abyssTex;
    abyssMat.needsUpdate = true;
    currentAbyssTex?.dispose();
    currentAbyssTex = abyssTex;
  };

  const update = (elapsed: number, dt: number, playerNearEdge: number, botNearEdge: number) => {
    for (const p of pillars) {
      p.position.y = p.userData.baseY + Math.sin(elapsed * 0.9 + p.userData.phase) * 0.28;
      const crystal = p.getObjectByName('crystal');
      if (crystal) {
        crystal.rotation.y += dt * 1.1;
        crystal.rotation.x = Math.sin(elapsed * 1.4 + p.userData.phase) * 0.2;
      }
    }

    for (const c of clouds) {
      c.position.x = c.userData.baseX + Math.sin(elapsed * 0.14 * c.userData.speed) * 3.5;
    }

    if (currentAbyssTex) {
      const speed = currentAbyssKind === 'cyber' ? 0.22 : currentAbyssKind === 'lava' ? 0.045 : 0.025;
      currentAbyssTex.offset.y = (currentAbyssTex.offset.y + dt * speed) % 1;
      currentAbyssTex.offset.x = Math.sin(elapsed * 0.18) * 0.04;
    }

    const pulse = 0.16 + Math.max(playerNearEdge, botNearEdge) * (0.45 + 0.25 * Math.sin(elapsed * 12));
    edgeGlowLeft.opacity = pulse;
    edgeGlowRight.opacity = pulse;
  };

  const dispose = () => {
    currentDeckTex?.dispose();
    currentBumpTex?.dispose();
    currentSkyTex?.dispose();
    currentAbyssTex?.dispose();
    group.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) {
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });
  };

  return {
    group,
    skyMesh,
    abyssMesh,
    abyssMat,
    deckMat,
    pillars,
    clouds,
    edgeGlowLeft,
    edgeGlowRight,
    applyTheme,
    update,
    dispose,
  };
}
