import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createArena, type ArenaHandle } from './arena';
import { AudioEngine } from './audio';
import { applySkinToRig, createFighterRig, disposeFighterRig, type FighterRig } from './fighters';
import {
  BRIDGE_HALF_LENGTH,
  BRIDGE_HALF_WIDTH,
  evaluateCharge,
  getArenaTheme,
  getBotProfile,
  getUpgradeStats,
  isOffBridge,
  type BotProfile,
  type GameModeState,
  type SaveData,
  type SkinId,
} from './rules';
import { createContactShadowTexture } from './textures';

export interface HudSnapshot {
  mode: GameModeState;
  round: number;
  streak: number;
  themeLabel: string;
  botTitle: string;
  botArchetype: BotProfile['archetype'];
  botIsBoss: boolean;
  charge: number;
  isCharging: boolean;
  shockwaveEnergy: number; // 0..100
  playerNearEdge: number; // 0..1
  botNearEdge: number; // 0..1
  criticalHits: number;
  cleanDodges: number;
  roundElapsed: number;
}

export interface CalloutEvent {
  id: number;
  text: string;
  color: string;
  subtext?: string;
}

export interface EngineCallbacks {
  onHudUpdate: (snap: HudSnapshot) => void;
  onChargeDomUpdate?: (charge: number, isCharging: boolean, energy: number) => void;
  onCallout: (ev: CalloutEvent) => void;
  onRoundWin: (info: { round: number; isBoss: boolean; criticalHits: number; cleanDodges: number }) => void;
  onGameOver: (info: { round: number; cause: 'slapped' | 'fell' }) => void;
}

interface FighterPhysics {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facingZ: number; // -1 faces north (player), +1 faces south (bot)
  state: 'idle' | 'windup' | 'slap' | 'recover' | 'stumble' | 'hitstun' | 'ragdoll';
  stateTimer: number;
  charge: number;
  chargeDir: number;
  squash: number;
  hitFlashTimer: number;
  slapSwingProgress: number;
  slapHasConnected: boolean;
  slapIsShockwave: boolean;
  slapForceMult: number;
  slapWasCrit: boolean;
  ragdollSpinX: number;
  ragdollSpinY: number;
  ragdollSpinZ: number;
  splashDone: boolean;
  stepPhase: number;
  invulnTimer: number;
  attackCooldown: number;
  fakeOutPending: boolean;
  dodgeTimer: number;
  dodgeDir: number;
  lastPowerLabel: string;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotY: number;
  vRot: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
  gravity: number;
}

interface ShockRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  active: boolean;
}

const PARTICLE_COUNT = 120;
const SHOCK_RING_COUNT = 8;

const _dummy = new THREE.Object3D();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function makeInitialPhysics(z: number, facingZ: number): FighterPhysics {
  return {
    x: 0,
    y: 0,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    facingZ,
    state: 'idle',
    stateTimer: 0,
    charge: 0,
    chargeDir: 1,
    squash: 1,
    hitFlashTimer: 0,
    slapSwingProgress: 0,
    slapHasConnected: false,
    slapIsShockwave: false,
    slapForceMult: 1,
    slapWasCrit: false,
    ragdollSpinX: 0,
    ragdollSpinY: 0,
    ragdollSpinZ: 0,
    splashDone: false,
    stepPhase: 0,
    invulnTimer: 0,
    attackCooldown: 0.9,
    fakeOutPending: false,
    dodgeTimer: 0,
    dodgeDir: 0,
    lastPowerLabel: '',
  };
}

export class SlapBridgeEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private arena: ArenaHandle;
  private shadowTex: THREE.CanvasTexture;
  private playerRig: FighterRig;
  private botRig: FighterRig;

  private particleMesh: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private particleCursor = 0;

  private shockRings: ShockRing[] = [];
  private ringCursor = 0;

  private audio: AudioEngine;
  private callbacks: EngineCallbacks;

  private mode: GameModeState = 'title';
  private round = 1;
  private streak = 0;
  private save: SaveData;
  private botProfile: BotProfile;

  private playerPhys: FighterPhysics = makeInitialPhysics(4.0, -1);
  private botPhys: FighterPhysics = makeInitialPhysics(-4.0, 1);

  private moveInput = 0; // -1..1
  private chargingInput = false;
  private shockwaveEnergy = 0;
  private criticalHits = 0;
  private cleanDodges = 0;
  private roundElapsed = 0;

  private hitstopTimer = 0;
  private slowMoTimer = 0;
  private outcomeTimer = 0;
  private pendingOutcome: 'roundWin' | 'gameover' | null = null;
  private trauma = 0;
  private calloutId = 1;
  private hudEmitAccum = 0;
  private elapsed = 0;
  private lastTime = 0;
  private frameId = 0;
  private disposed = false;

  private currentCamLook = new THREE.Vector3(0, 1.3, 0);
  private currentTheme = getArenaTheme(1);

  constructor(container: HTMLElement, initialSave: SaveData, audio: AudioEngine, callbacks: EngineCallbacks) {
    this.container = container;
    this.save = initialSave;
    this.audio = audio;
    this.callbacks = callbacks;
    this.botProfile = getBotProfile(1);

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: false,
      preserveDrawingBuffer: this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Studio environment reflection for metallic gloves (gold/cyber/rainbow)
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(48, w / Math.max(1, h), 0.1, 160);
    this.camera.position.set(0, 5.4, 13.5);
    this.camera.lookAt(0, 1.2, 0);

    // Three-point warm/cool studio outdoor lighting
    this.hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0xd6d3d1, 1.05);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff7ed, 2.35);
    this.keyLight.position.set(8, 16, 10);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 42;
    const d = 12;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    this.rimLight.position.set(-9, 7, -12);
    this.scene.add(this.rimLight);

    // Arena
    this.currentTheme = getArenaTheme(1);
    this.arena = createArena(this.currentTheme, this.maxAnisotropy);
    this.scene.add(this.arena.group);
    this.arena.applyTheme(this.currentTheme, this.maxAnisotropy, this.scene, this.keyLight, this.hemiLight);

    // Shared contact shadow texture
    this.shadowTex = createContactShadowTexture();

    // Player Fighter
    this.playerRig = createFighterRig(this.shadowTex, {
      bodyHex: 0x0284c7,
      accentHex: 0xfacc15,
      skinHex: 0xf5b982,
      gloveHex: 0xef4444,
      scale: 1.05,
      widthScale: 1.02,
      archetype: 'player',
      skinId: initialSave.equippedSkin,
    });
    this.scene.add(this.playerRig.root);

    // Initial Bot Fighter
    this.botRig = this.createBotRig(this.botProfile);
    this.scene.add(this.botRig.root);

    // Pooled InstancedMesh particles (zero GC in render loop)
    const pGeo = new THREE.OctahedronGeometry(0.18, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_COUNT);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rotX: 0,
        rotY: 0,
        vRot: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        color: new THREE.Color(0xffffff),
        gravity: 16,
      });
      _dummy.position.set(0, -999, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // Shockwave ring pool
    const ringGeo = new THREE.RingGeometry(0.45, 0.72, 28);
    for (let i = 0; i < SHOCK_RING_COUNT; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.shockRings.push({
        mesh,
        mat,
        life: 0,
        maxLife: 0.45,
        startScale: 0.4,
        endScale: 3.4,
        active: false,
      });
    }

    this.syncRigTransforms(0);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    this.lastTime = performance.now();
    this.updateCamera(1);
    this.renderer.render(this.scene, this.camera);
    this.emitHud();
    this.scheduleNext();
  }

  private createBotRig(profile: BotProfile): FighterRig {
    return createFighterRig(this.shadowTex, {
      bodyHex: profile.bodyHex,
      accentHex: profile.accentHex,
      skinHex: profile.skinHex,
      gloveHex: profile.gloveHex,
      scale: profile.scale,
      widthScale: profile.widthScale,
      archetype: profile.archetype,
    });
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.render(this.scene, this.camera);
  };

  public syncSave(save: SaveData): void {
    this.save = save;
    applySkinToRig(this.playerRig, save.equippedSkin);
  }

  public setEquippedSkin(skinId: SkinId): void {
    this.save = { ...this.save, equippedSkin: skinId };
    applySkinToRig(this.playerRig, skinId);
    this.spawnBurst(this.playerPhys.x, 1.5, this.playerPhys.z - 0.6, 12, [0xfacc15, 0x38bdf8, 0xffffff], 4.5);
  }

  public setMoveInput(dir: number): void {
    this.moveInput = Math.max(-1, Math.min(1, dir));
  }

  public setCharging(held: boolean): void {
    if (this.mode !== 'playing') {
      this.chargingInput = false;
      this.audio.stopCharge();
      return;
    }
    this.audio.unlock();
    if (held && !this.chargingInput) {
      if (this.playerPhys.state === 'idle') {
        this.playerPhys.state = 'windup';
        this.playerPhys.charge = 0;
        this.playerPhys.chargeDir = 1;
        this.playerPhys.stateTimer = 0;
      }
    } else if (!held && this.chargingInput) {
      if (this.playerPhys.state === 'windup') {
        this.releasePlayerSlap(false);
      }
    }
    this.chargingInput = held;
  }

  public triggerShockwave(): boolean {
    if (this.mode !== 'playing') return false;
    if (this.shockwaveEnergy < 100) return false;
    if (this.playerPhys.state === 'ragdoll' || this.playerPhys.state === 'hitstun') return false;
    this.audio.unlock();
    this.shockwaveEnergy = 0;
    this.chargingInput = false;
    this.audio.stopCharge();
    this.playerPhys.charge = 1;
    this.releasePlayerSlap(true);
    this.emitCallout('SHOCKWAVE!', '#22d3ee', 'MEGA BLAST');
    return true;
  }

  public startNewRun(): void {
    this.audio.unlock();
    this.round = 1;
    this.streak = 0;
    this.shockwaveEnergy = 0;
    this.beginRound(1);
    this.audio.setTrack('duel');
  }

  public startNextRound(): void {
    this.audio.unlock();
    this.round += 1;
    this.beginRound(this.round);
    this.audio.setTrack('duel');
  }

  public retryCurrentRun(): void {
    this.audio.unlock();
    this.round = 1;
    this.streak = 0;
    this.shockwaveEnergy = 0;
    this.beginRound(1);
    this.audio.setTrack('duel');
  }

  public returnToTitle(): void {
    this.mode = 'title';
    this.chargingInput = false;
    this.moveInput = 0;
    this.audio.stopCharge();
    this.audio.setMusicDuck(false);
    this.audio.setTrack('menu');
    this.setupRoundEntities(1);
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (paused && this.mode === 'playing') {
      this.mode = 'paused';
      this.chargingInput = false;
      this.moveInput = 0;
      this.audio.stopCharge();
      this.audio.setMusicDuck(true);
      this.emitHud();
    } else if (!paused && this.mode === 'paused') {
      this.mode = 'playing';
      this.audio.setMusicDuck(false);
      this.emitHud();
    }
  }

  private beginRound(roundNum: number): void {
    this.mode = 'playing';
    this.criticalHits = 0;
    this.cleanDodges = 0;
    this.roundElapsed = 0;
    this.chargingInput = false;
    this.moveInput = 0;
    this.pendingOutcome = null;
    this.outcomeTimer = 0;
    this.slowMoTimer = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.audio.stopCharge();
    this.audio.setMusicDuck(false);
    this.setupRoundEntities(roundNum);
    this.updateCamera(1);
    if (this.botProfile.isBoss) {
      this.emitCallout('BOSS CHALLENGER!', '#facc15', this.botProfile.title);
    } else {
      this.emitCallout(`ROUND ${roundNum}`, '#38bdf8', this.botProfile.title);
    }
    this.emitHud();
  }

  private setupRoundEntities(roundNum: number): void {
    this.currentTheme = getArenaTheme(roundNum);
    this.arena.applyTheme(this.currentTheme, this.maxAnisotropy, this.scene, this.keyLight, this.hemiLight);

    this.botProfile = getBotProfile(roundNum);
    this.scene.remove(this.botRig.root);
    disposeFighterRig(this.botRig);
    this.botRig = this.createBotRig(this.botProfile);
    this.scene.add(this.botRig.root);

    this.playerPhys = makeInitialPhysics(3.2, -1);
    this.botPhys = makeInitialPhysics(-3.2, 1);
    this.botPhys.attackCooldown = Math.max(0.75, 1.35 - roundNum * 0.04);
    applySkinToRig(this.playerRig, this.save.equippedSkin);
    this.syncRigTransforms(0);
  }

  private emitCallout(text: string, color: string, subtext?: string): void {
    this.callbacks.onCallout({
      id: this.calloutId++,
      text,
      color,
      subtext,
    });
  }

  private releasePlayerSlap(isShockwave: boolean): void {
    const evalRes = isShockwave
      ? { zone: 'max' as const, isCritical: true, isMaxPower: true, forceMult: 1.95, label: 'SHOCKWAVE!' }
      : evaluateCharge(this.playerPhys.charge);

    this.playerPhys.state = 'slap';
    this.playerPhys.stateTimer = 0.24;
    this.playerPhys.slapSwingProgress = 0;
    this.playerPhys.slapHasConnected = false;
    this.playerPhys.slapIsShockwave = isShockwave;
    this.playerPhys.slapForceMult = evalRes.forceMult;
    this.playerPhys.slapWasCrit = evalRes.isCritical;
    this.playerPhys.lastPowerLabel = evalRes.label;
    this.playerPhys.squash = 1.24;
    // Slight forward lunge when slapping
    this.playerPhys.vz -= isShockwave ? 8.5 : 4.2 + evalRes.forceMult * 2.2;
    this.audio.stopCharge();
    this.audio.playDodge();
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    colors: readonly number[],
    speed: number,
    gravity = 16,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_COUNT;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      p.vx = Math.cos(ang) * spd;
      p.vy = speed * (0.35 + Math.random() * 0.85);
      p.vz = Math.sin(ang) * spd;
      p.rotX = Math.random() * Math.PI;
      p.rotY = Math.random() * Math.PI;
      p.vRot = (Math.random() - 0.5) * 14;
      p.maxLife = 0.45 + Math.random() * 0.45;
      p.life = p.maxLife;
      p.scale = 0.75 + Math.random() * 0.9;
      p.gravity = gravity;
      p.color.setHex(colors[i % colors.length]);
    }
  }

  private spawnShockRing(x: number, y: number, z: number, colorHex: number, endScale = 3.6, flat = false): void {
    const r = this.shockRings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % SHOCK_RING_COUNT;
    r.active = true;
    r.maxLife = 0.42;
    r.life = r.maxLife;
    r.startScale = 0.35;
    r.endScale = endScale;
    r.mesh.position.set(x, y, z);
    if (flat) {
      r.mesh.rotation.set(-Math.PI / 2, 0, 0);
    } else {
      r.mesh.rotation.set(0, 0, 0);
    }
    r.mat.color.setHex(colorHex);
    r.mat.opacity = 0.92;
    r.mesh.visible = true;
  }

  private checkSlapConnection(attacker: FighterPhysics, defender: FighterPhysics, isPlayerAttack: boolean): void {
    if (attacker.slapHasConnected || defender.state === 'ragdoll' || defender.invulnTimer > 0) return;

    const dx = defender.x - attacker.x;
    const dz = defender.z - attacker.z;
    const horizDist = Math.hypot(dx, dz);
    const reach = attacker.slapIsShockwave ? 5.6 : isPlayerAttack ? 4.1 : 3.9 * this.botProfile.scale;
    const lateralTolerance = attacker.slapIsShockwave ? 3.2 : isPlayerAttack ? 1.95 : 1.32 * this.botProfile.widthScale;

    if (horizDist <= reach && Math.abs(dx) <= lateralTolerance) {
      attacker.slapHasConnected = true;
      const stats = getUpgradeStats(this.save.upgrades);

      // Compute knockback direction biased away from attacker
      const dirX = Math.abs(dx) > 0.1 ? dx * 0.42 : (Math.random() - 0.5) * 0.6;
      const dirZ = attacker.facingZ;
      const len = Math.max(0.001, Math.hypot(dirX, dirZ));
      const nx = dirX / len;
      const nz = dirZ / len;

      if (isPlayerAttack) {
        const isCrit = attacker.slapWasCrit;
        const isMega = attacker.slapIsShockwave || attacker.charge >= 0.9;
        const rawForce = 11.5 * attacker.slapForceMult * stats.slapPowerMult * this.botProfile.knockbackResist;
        defender.vx += nx * rawForce * 0.95;
        defender.vz += nz * rawForce;
        defender.vy = isMega ? 7.8 : isCrit ? 5.6 : 3.6;
        defender.state = 'hitstun';
        defender.stateTimer = isCrit ? 0.52 : 0.34;
        defender.hitFlashTimer = 0.085;
        defender.squash = 0.72;
        this.shockwaveEnergy = Math.min(100, this.shockwaveEnergy + (isCrit ? 34 : 22));

        if (isCrit && !attacker.slapIsShockwave) {
          this.criticalHits += 1;
          this.emitCallout('CRITICAL SLAP!', '#facc15', '+10 BONUS');
        } else if (isMega && !attacker.slapIsShockwave) {
          this.emitCallout('MAX POWER!', '#f97316');
        }

        const colors = isMega ? [0xfacc15, 0x22d3ee, 0xffffff, 0xf97316] : [0xffffff, 0xfef08a, 0xf97316];
        this.spawnBurst(defender.x, 1.6, defender.z, isMega ? 24 : isCrit ? 18 : 11, colors, isMega ? 8.5 : 6.2);
        this.spawnShockRing(
          (attacker.x + defender.x) * 0.5,
          1.45,
          (attacker.z + defender.z) * 0.5,
          attacker.slapIsShockwave ? 0x22d3ee : isCrit ? 0xfacc15 : 0xffffff,
          attacker.slapIsShockwave ? 5.2 : isCrit ? 4.2 : 2.8,
        );

        this.audio.playSlap(attacker.slapForceMult, isCrit, attacker.slapIsShockwave);
        this.trauma = Math.min(1, this.trauma + (isMega ? 0.82 : isCrit ? 0.62 : 0.38));
        this.hitstopTimer = isMega ? 0.068 : isCrit ? 0.05 : 0.03;

        // If this blow will easily send the bot flying off the bridge, trigger dramatic slow-mo!
        const predictedZ = defender.z + defender.vz * 0.62;
        const predictedX = defender.x + defender.vx * 0.55;
        if ((isMega || isCrit) && (Math.abs(predictedZ) > BRIDGE_HALF_LENGTH - 0.8 || Math.abs(predictedX) > BRIDGE_HALF_WIDTH - 0.3)) {
          this.slowMoTimer = 0.52;
          this.audio.setMusicDuck(true);
        }
      } else {
        // Bot hits player
        const grip = stats.gripKnockbackScale;
        const rawForce = 9.2 * attacker.slapForceMult * this.botProfile.slapPower * grip;
        defender.vx += nx * rawForce * 0.9;
        defender.vz += nz * rawForce;
        defender.vy = 3.8 * grip + 1.2;
        defender.state = 'hitstun';
        defender.stateTimer = 0.32;
        defender.hitFlashTimer = 0.085;
        defender.squash = 0.72;
        this.chargingInput = false;
        this.audio.stopCharge();

        this.spawnBurst(defender.x, 1.5, defender.z, 14, [0xef4444, 0xfef08a, 0xffffff], 6.0);
        this.spawnShockRing(defender.x, 1.4, defender.z, 0xef4444, 3.2);
        this.audio.playSlap(1.0, this.botProfile.isBoss, false);
        this.trauma = Math.min(1, this.trauma + 0.56);
        this.hitstopTimer = 0.04;
        this.emitCallout('WHACK!', '#ef4444');
      }
    } else if (!isPlayerAttack && horizDist <= reach + 0.9 && Math.abs(dx) > lateralTolerance) {
      // Player cleanly dodged the bot's swing!
      attacker.slapHasConnected = true;
      attacker.state = 'stumble';
      attacker.stateTimer = 0.82;
      attacker.vz += 5.4; // stumble forward off-balance!
      this.cleanDodges += 1;
      this.shockwaveEnergy = Math.min(100, this.shockwaveEnergy + 20);
      this.audio.playDodge();
      this.emitCallout('DODGE!', '#4ade80', '+5 BONUS');
      this.spawnBurst(defender.x, 0.9, defender.z, 8, [0x4ade80, 0xffffff], 4.0, 8);
    }
  }

  private triggerRagdoll(phys: FighterPhysics, isBot: boolean): void {
    if (phys.state === 'ragdoll') return;
    phys.state = 'ragdoll';
    phys.stateTimer = 0;
    phys.ragdollSpinX = (Math.random() > 0.5 ? 1 : -1) * (5 + Math.random() * 5);
    phys.ragdollSpinY = (Math.random() - 0.5) * 8;
    phys.ragdollSpinZ = (Math.random() > 0.5 ? 1 : -1) * (6 + Math.random() * 5);
    phys.vy = Math.max(phys.vy, 3.2);
    this.audio.playFallWhistle();
    this.audio.setMusicDuck(true);
    this.slowMoTimer = Math.max(this.slowMoTimer, 0.45);
    this.trauma = Math.min(1, this.trauma + 0.72);

    if (isBot && !this.pendingOutcome) {
      this.pendingOutcome = 'roundWin';
      this.outcomeTimer = 0.92;
      this.streak += 1;
      this.emitCallout('KNOCKOUT!', '#facc15', this.botProfile.isBoss ? 'BOSS DOWN!' : undefined);
    } else if (!isBot && !this.pendingOutcome) {
      this.pendingOutcome = 'gameover';
      this.outcomeTimer = 0.85;
      this.emitCallout('OH NO!', '#ef4444', 'TIMBER!');
    }
  }

  private updateFighterPhysics(phys: FighterPhysics, dt: number, isPlayer: boolean): void {
    if (phys.hitFlashTimer > 0) phys.hitFlashTimer = Math.max(0, phys.hitFlashTimer - dt);
    if (phys.invulnTimer > 0) phys.invulnTimer = Math.max(0, phys.invulnTimer - dt);
    phys.squash = THREE.MathUtils.damp(phys.squash, 1, 14, dt);

    if (phys.state === 'ragdoll') {
      phys.vy -= 20 * dt;
      phys.x += phys.vx * dt;
      phys.y += phys.vy * dt;
      phys.z += phys.vz * dt;
      if (!phys.splashDone && phys.y < -9.2) {
        phys.splashDone = true;
        const isLava = this.currentTheme.abyssKind === 'lava';
        this.audio.playAbyssSplash(isLava);
        this.spawnBurst(phys.x, -9.8, phys.z, 26, this.currentTheme.splashColors, 9.5, 14);
        this.spawnShockRing(phys.x, -10.9, phys.z, this.currentTheme.splashColors[1], 7.5, true);
      }
      return;
    }

    // Standard bridge physics
    const stats = getUpgradeStats(this.save.upgrades);
    if (isPlayer) {
      // Sidestep movement
      const lateralSpeed = phys.state === 'windup' ? 3.8 : phys.state === 'hitstun' ? 1.4 : 6.2;
      if (Math.abs(this.moveInput) > 0.05) {
        phys.vx = THREE.MathUtils.lerp(phys.vx, this.moveInput * lateralSpeed, 1 - Math.exp(-15 * dt));
        phys.stepPhase += Math.abs(this.moveInput) * dt * 11;
      }

      // Gently step forward if too far from opponent during idle
      const distZ = Math.abs(this.botPhys.z - phys.z);
      if (phys.state === 'idle' && distZ > 5.0 && this.botPhys.state !== 'ragdoll') {
        phys.vz += -1 * 6.5 * dt;
      }

      if (phys.state === 'windup') {
        phys.stateTimer += dt;
        const speed = 1.08 * stats.chargeSpeedMult;
        phys.charge += phys.chargeDir * speed * dt;
        if (phys.charge >= 1) {
          phys.charge = 1;
          phys.chargeDir = -1;
        } else if (phys.charge <= 0.1) {
          phys.charge = 0.1;
          phys.chargeDir = 1;
        }
        this.audio.updateChargeSound(phys.charge);
      }
    } else {
      // AI Bot Brain
      this.updateBotAI(phys, dt);
    }

    if (phys.state === 'slap') {
      phys.slapSwingProgress += dt * 5.2;
      if (phys.slapSwingProgress >= 0.25 && phys.slapSwingProgress <= 0.72) {
        this.checkSlapConnection(phys, isPlayer ? this.botPhys : this.playerPhys, isPlayer);
      }
      phys.stateTimer -= dt;
      if (phys.stateTimer <= 0) {
        phys.state = 'recover';
        phys.stateTimer = isPlayer ? 0.18 : 0.34;
        phys.charge = 0;
        phys.slapIsShockwave = false;
      }
    } else if (phys.state === 'recover' || phys.state === 'stumble' || phys.state === 'hitstun') {
      phys.stateTimer -= dt;
      if (phys.stateTimer <= 0) {
        phys.state = 'idle';
        phys.attackCooldown = isPlayer ? 0 : Math.max(0.55, 1.28 - this.round * 0.04) / this.botProfile.speedMult;
      }
    }

    // Apply gravity / ground height
    const off = isOffBridge(phys.x, phys.z, 0.08);
    if (off) {
      this.triggerRagdoll(phys, !isPlayer);
      return;
    }

    phys.vy -= 22 * dt;
    phys.x += phys.vx * dt;
    phys.y += phys.vy * dt;
    phys.z += phys.vz * dt;

    if (phys.y <= 0) {
      phys.y = 0;
      if (phys.vy < -3) phys.squash = 0.84;
      phys.vy = 0;
      // Bridge surface friction
      const drag = phys.state === 'hitstun' ? 5.2 : 10.5;
      phys.vx *= Math.exp(-drag * dt);
      phys.vz *= Math.exp(-drag * dt);
    }

    // Prevent fighters walking through each other while on deck
    if (this.playerPhys.state !== 'ragdoll' && this.botPhys.state !== 'ragdoll') {
      const dz = this.playerPhys.z - this.botPhys.z;
      const dx = this.playerPhys.x - this.botPhys.x;
      const minZ = 1.65;
      if (Math.abs(dx) < 1.15 && Math.abs(dz) < minZ && dz >= 0) {
        const push = (minZ - dz) * 0.5;
        this.playerPhys.z += push * dt * 16;
        this.botPhys.z -= push * dt * 16;
      }
    }

    // Update rainbow skin color cycling on player glove
    if (isPlayer && this.save.equippedSkin === 'rainbow') {
      const hue = (this.elapsed * 0.55) % 1;
      this.playerRig.gloveMat.color.setHSL(hue, 0.92, 0.6);
      this.playerRig.gloveMat.emissive.setHSL(hue, 0.9, 0.25);
    }
  }

  private updateBotAI(bot: FighterPhysics, dt: number): void {
    const player = this.playerPhys;
    if (player.state === 'ragdoll') return;

    const dx = player.x - bot.x;
    const dz = player.z - bot.z;

    if (bot.state === 'idle') {
      bot.attackCooldown -= dt;

      // Dodge if player releases or charges high
      if (bot.dodgeTimer > 0) {
        bot.dodgeTimer -= dt;
        bot.vx += bot.dodgeDir * 11 * dt;
      } else if (player.state === 'slap' && Math.random() < this.botProfile.dodgeChance * dt * 18) {
        bot.dodgeTimer = 0.28;
        bot.dodgeDir = bot.x > 0 ? -1 : 1;
      } else {
        // Track player laterally within safe bridge margin
        const safeTargetX = THREE.MathUtils.clamp(player.x, -BRIDGE_HALF_WIDTH + 0.85, BRIDGE_HALF_WIDTH - 0.85);
        bot.vx += THREE.MathUtils.clamp(safeTargetX - bot.x, -1, 1) * 7.8 * this.botProfile.speedMult * dt;
      }

      // Close distance to slapping range (~3.0)
      const desiredDist = 2.95;
      if (dz > desiredDist + 0.35) {
        bot.vz += 6.2 * this.botProfile.speedMult * dt;
        bot.stepPhase += dt * 9;
      } else if (dz < desiredDist - 0.7) {
        bot.vz -= 4.2 * this.botProfile.speedMult * dt;
      }

      // Start windup when in range
      if (bot.attackCooldown <= 0 && dz <= 4.1 && Math.abs(dx) < 2.2) {
        bot.state = 'windup';
        bot.stateTimer = 0;
        bot.charge = 0;
        bot.fakeOutPending = Math.random() < this.botProfile.fakeOutChance;
      }
    } else if (bot.state === 'windup') {
      bot.stateTimer += dt;
      bot.charge = Math.min(1, bot.stateTimer / this.botProfile.windupDuration);

      // Fake-out twitch cancels briefly before real strike!
      if (bot.fakeOutPending && bot.charge >= 0.55) {
        bot.fakeOutPending = false;
        bot.state = 'idle';
        bot.attackCooldown = 0.28;
        bot.charge = 0;
        bot.squash = 1.15;
        this.audio.playDodge();
        return;
      }

      // Slight tracking early in windup, locks aim before swinging so player can dodge!
      if (bot.charge < 0.5) {
        bot.vx += THREE.MathUtils.clamp(dx, -1, 1) * 2.5 * dt;
      }

      if (bot.stateTimer >= this.botProfile.windupDuration) {
        bot.state = 'slap';
        bot.stateTimer = 0.28;
        bot.slapSwingProgress = 0;
        bot.slapHasConnected = false;
        bot.slapIsShockwave = this.botProfile.isBoss && Math.random() < 0.25;
        bot.slapForceMult = 0.9 + bot.charge * 0.35;
        bot.slapWasCrit = bot.charge >= 0.85;
        bot.vz += 4.2;
        this.audio.playDodge();
      }
    }
  }

  private applyRigPose(rig: FighterRig, phys: FighterPhysics, elapsed: number, isTitleBounce: boolean, phaseOffset: number): void {
    rig.root.position.set(phys.x, phys.y, phys.z);
    rig.bodyPivot.rotation.set(0, phys.facingZ === -1 ? Math.PI : 0, 0);

    // Squash & stretch
    const invSqrt = 1 / Math.sqrt(Math.max(0.5, phys.squash));
    const baseScale = rig.bodyPivot.scale.y > 0 ? Math.abs(rig.bodyPivot.userData.baseScale || 1) : 1;
    if (!rig.bodyPivot.userData.baseScale) {
      rig.bodyPivot.userData.baseScale = rig.bodyPivot.scale.x;
    }
    const bs = rig.bodyPivot.userData.baseScale as number;
    rig.bodyPivot.scale.set(bs * invSqrt, bs * phys.squash, bs * invSqrt);

    // Hide contact shadow once fallen off bridge
    rig.shadowDisc.visible = phys.state !== 'ragdoll';

    if (phys.state === 'ragdoll') {
      rig.bodyPivot.rotation.x += phys.ragdollSpinX * 0.016;
      rig.bodyPivot.rotation.y += phys.ragdollSpinY * 0.016;
      rig.bodyPivot.rotation.z += phys.ragdollSpinZ * 0.016;
      rig.leftArmPivot.rotation.x = -2.4 + Math.sin(elapsed * 22) * 0.8;
      rig.rightArmPivot.rotation.x = -2.4 - Math.sin(elapsed * 22) * 0.8;
      rig.leftLegPivot.rotation.x = Math.sin(elapsed * 24) * 0.9;
      rig.rightLegPivot.rotation.x = -Math.sin(elapsed * 24) * 0.9;
      rig.mouth.scale.set(1.5, 1.5, 0.8);
      rig.telegraphMat.opacity = 0;
      return;
    }

    // Idle playful bounce
    const bounce = Math.sin(elapsed * (isTitleBounce ? 6.2 : 5.2) + phaseOffset);
    rig.bodyPivot.position.y = Math.max(0, bounce) * (isTitleBounce ? 0.14 : 0.07);
    rig.headGroup.rotation.x = bounce * 0.06;
    rig.tailLeft.rotation.x = 0.2 + Math.sin(elapsed * 10 + phaseOffset) * 0.22;
    rig.tailRight.rotation.x = 0.2 + Math.cos(elapsed * 10 + phaseOffset) * 0.22;

    // Legs walk/bounce cycle
    const step = Math.sin(phys.stepPhase) * Math.min(1, Math.hypot(phys.vx, phys.vz) * 0.35);
    rig.leftLegPivot.rotation.x = step * 0.65;
    rig.rightLegPivot.rotation.x = -step * 0.65;

    // Pose by combat state
    if (phys.state === 'windup') {
      const c = phys.charge;
      rig.bodyPivot.rotation.y += -0.65 * c;
      rig.rightArmPivot.rotation.set(-0.6 * c, -1.2 * c, -1.45 * c);
      rig.leftArmPivot.rotation.set(-0.4, 0, 0.55);
      rig.mouth.scale.set(1.1 + c * 0.35, 0.9 + c * 0.45, 0.7);

      // Glowing ground ring telegraph & glove swell on windup
      const gs = 1 + c * 0.28;
      rig.gloveMesh.scale.set(0.62 * gs, 1.18 * gs, 1.24 * gs);
      rig.telegraphMat.opacity = 0.35 + c * 0.55;
      rig.telegraphMat.color.setHex(
        c >= 0.9 ? 0xef4444 : c >= 0.72 ? 0xfacc15 : c >= 0.42 ? 0xf59e0b : 0x22d3ee,
      );
      rig.telegraphRing.scale.setScalar(0.95 + c * 0.32);
    } else if (phys.state === 'slap') {
      rig.gloveMesh.scale.set(0.62 * 1.25, 1.18 * 1.25, 1.24 * 1.25);
      const t = Math.min(1, phys.slapSwingProgress);
      const swing = Math.sin(t * Math.PI);
      rig.bodyPivot.rotation.y += -0.55 + t * 1.45;
      rig.rightArmPivot.rotation.set(-1.35 * swing, 1.4 * t - 0.8, -0.55);
      rig.leftArmPivot.rotation.set(0.4, 0, 0.85);
      rig.mouth.scale.set(1.5, 1.3, 0.75);
      rig.telegraphMat.opacity = 0.2 * (1 - t);
    } else if (phys.state === 'stumble') {
      rig.bodyPivot.rotation.x = 0.42 + Math.sin(elapsed * 20) * 0.12;
      rig.leftArmPivot.rotation.x = -1.6;
      rig.rightArmPivot.rotation.x = -1.4;
      rig.mouth.scale.set(1.3, 1.1, 0.7);
      rig.telegraphMat.opacity = 0;
    } else if (phys.state === 'hitstun') {
      rig.bodyPivot.rotation.x = -0.35;
      rig.leftArmPivot.rotation.x = -2.1;
      rig.rightArmPivot.rotation.x = -2.0;
      rig.mouth.scale.set(1.55, 1.55, 0.8);
      rig.telegraphMat.opacity = 0;
    } else {
      // Idle ready stance
      rig.bodyPivot.rotation.x = 0;
      rig.leftArmPivot.rotation.set(-0.35 + bounce * 0.12, 0, 0.25);
      rig.rightArmPivot.rotation.set(-0.45 - bounce * 0.14, -0.15, -0.25);
      rig.mouth.scale.set(1.2, 0.45, 0.55);
      rig.gloveMesh.scale.set(0.62, 1.18, 1.24);
      rig.telegraphMat.opacity = 0;
    }

    // White hit flash
    const flashing = phys.hitFlashTimer > 0;
    for (const item of rig.hitFlashMats) {
      if (flashing) {
        item.mat.emissive.setHex(0xffffff);
        item.mat.emissiveIntensity = 1.4;
      } else {
        item.mat.emissive.copy(item.baseEmissive);
        item.mat.emissiveIntensity = item.baseIntensity;
      }
    }
  }

  private syncRigTransforms(dt: number): void {
    const isTitle = this.mode === 'title';
    this.applyRigPose(this.playerRig, this.playerPhys, this.elapsed, isTitle, 0);
    this.applyRigPose(this.botRig, this.botPhys, this.elapsed, isTitle, 1.8);
    if (dt > 0 && isTitle) {
      this.playerRig.root.rotation.y = Math.sin(this.elapsed * 0.9) * 0.14;
      this.botRig.root.rotation.y = -Math.sin(this.elapsed * 0.9) * 0.14;
    } else {
      this.playerRig.root.rotation.y = 0;
      this.botRig.root.rotation.y = 0;
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -999, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rotX += p.vRot * dt;
      p.rotY += p.vRot * 0.8 * dt;
      const ratio = p.life / p.maxLife;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.rotX, p.rotY, 0);
      _dummy.scale.setScalar(p.scale * ratio);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;

    for (const r of this.shockRings) {
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - prog, 3);
      r.mesh.scale.setScalar(THREE.MathUtils.lerp(r.startScale, r.endScale, eased));
      r.mat.opacity = (1 - prog) * 0.88;
    }
  }

  private updateCamera(dt: number): void {
    if (this.mode === 'title') {
      // Heroic side-3/4 view framing BOTH bouncing fighters & their giant slapping gloves cleanly between the Title emblem and bottom Play button
      const orbitX = -7.8 + Math.sin(this.elapsed * 0.38) * 1.8;
      const orbitZ = 4.2 + Math.cos(this.elapsed * 0.32) * 1.1;
      _camTargetPos.set(orbitX, 4.15 + Math.sin(this.elapsed * 0.45) * 0.2, orbitZ);
      _camTargetLook.set(0, 1.45, 0.2);
    } else if (this.slowMoTimer > 0 && this.botPhys.state === 'ragdoll') {
      // Dramatic knockout zoom toward the tumbling bot!
      _camTargetPos.set(this.botPhys.x * 0.5 + 3.2, Math.max(2.6, this.botPhys.y + 3.2), this.botPhys.z + 7.2);
      _camTargetLook.set(this.botPhys.x, this.botPhys.y + 1.0, this.botPhys.z);
    } else {
      // Slightly left-offset duel camera so the player's giant slapping glove silhouettes clearly on screen-left
      const midX = (this.playerPhys.x + this.botPhys.x) * 0.42;
      const midZ = (this.playerPhys.z + this.botPhys.z) * 0.45;
      _camTargetPos.set(midX - 2.35, 5.2, this.playerPhys.z + 8.3);
      _camTargetLook.set(midX + 0.15, 1.32, midZ - 0.5);
    }

    const alpha = 1 - Math.exp(-5.2 * dt);
    this.camera.position.lerp(_camTargetPos, alpha);
    this.currentCamLook.lerp(_camTargetLook, alpha);

    // Trauma * trauma decaying camera shake
    let shakeX = 0;
    let shakeY = 0;
    if (this.trauma > 0.001) {
      const mag = this.trauma * this.trauma * 0.48;
      shakeX = (Math.random() * 2 - 1) * mag;
      shakeY = (Math.random() * 2 - 1) * mag;
      this.trauma = Math.max(0, this.trauma - dt * 2.2);
    }

    _vecA.copy(this.currentCamLook);
    _vecA.x += shakeX;
    _vecA.y += shakeY;
    _vecB.copy(this.camera.position);
    this.camera.position.set(_vecB.x + shakeX * 0.5, _vecB.y + shakeY * 0.5, _vecB.z);
    this.camera.lookAt(_vecA);
    this.camera.position.copy(_vecB);
  }

  private emitHud(): void {
    const pNear = Math.max(
      Math.max(0, (Math.abs(this.playerPhys.x) - (BRIDGE_HALF_WIDTH - 1.0)) / 1.0),
      Math.max(0, (Math.abs(this.playerPhys.z) - (BRIDGE_HALF_LENGTH - 2.2)) / 2.2),
    );
    const bNear = Math.max(
      Math.max(0, (Math.abs(this.botPhys.x) - (BRIDGE_HALF_WIDTH - 1.0)) / 1.0),
      Math.max(0, (Math.abs(this.botPhys.z) - (BRIDGE_HALF_LENGTH - 2.2)) / 2.2),
    );
    this.callbacks.onHudUpdate({
      mode: this.mode,
      round: this.round,
      streak: this.streak,
      themeLabel: this.currentTheme.label,
      botTitle: this.botProfile.title,
      botArchetype: this.botProfile.archetype,
      botIsBoss: this.botProfile.isBoss,
      charge: this.playerPhys.charge,
      isCharging: this.playerPhys.state === 'windup',
      shockwaveEnergy: Math.round(this.shockwaveEnergy),
      playerNearEdge: Math.min(1, pNear),
      botNearEdge: Math.min(1, bNear),
      criticalHits: this.criticalHits,
      cleanDodges: this.cleanDodges,
      roundElapsed: this.roundElapsed,
    });
  }

  private tick = (now: number): void => {
    if (this.disposed) return;
    const rawDt = Math.max(0, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);

    this.elapsed += dt;

    if (this.mode !== 'paused') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        this.updateCamera(dt);
      } else {
        let timeScale = 1;
        if (this.slowMoTimer > 0) {
          this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
          timeScale = 0.28;
          if (this.slowMoTimer === 0 && !this.pendingOutcome) {
            this.audio.setMusicDuck(false);
          }
        }
        const simDt = dt * timeScale;

        if (this.mode === 'playing') {
          this.roundElapsed += simDt;
          this.updateFighterPhysics(this.playerPhys, simDt, true);
          this.updateFighterPhysics(this.botPhys, simDt, false);

          if (this.pendingOutcome) {
            this.outcomeTimer -= dt;
            if (this.outcomeTimer <= 0) {
              const out = this.pendingOutcome;
              this.pendingOutcome = null;
              this.chargingInput = false;
              this.moveInput = 0;
              this.audio.stopCharge();
              if (out === 'roundWin') {
                this.mode = 'roundWin';
                this.audio.playVictory();
                this.callbacks.onRoundWin({
                  round: this.round,
                  isBoss: this.botProfile.isBoss,
                  criticalHits: this.criticalHits,
                  cleanDodges: this.cleanDodges,
                });
              } else {
                this.mode = 'gameover';
                this.audio.playDefeat();
                this.callbacks.onGameOver({
                  round: this.round,
                  cause: 'slapped',
                });
              }
              this.emitHud();
            }
          }
        }

        this.syncRigTransforms(simDt);
        this.updateParticles(simDt);
        this.arena.update(
          this.elapsed,
          simDt,
          Math.max(0, (Math.abs(this.playerPhys.x) - (BRIDGE_HALF_WIDTH - 1.0)) / 1.0),
          Math.max(0, (Math.abs(this.botPhys.x) - (BRIDGE_HALF_WIDTH - 1.0)) / 1.0),
        );
        this.updateCamera(dt);
      }

      // Fast direct DOM ref callback for ultra-smooth power meter
      this.callbacks.onChargeDomUpdate?.(
        this.playerPhys.charge,
        this.playerPhys.state === 'windup',
        this.shockwaveEnergy,
      );

      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.12) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNext();
  };

  private scheduleNext(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => {
            if (!this.disposed) {
              this.frameId = window.requestAnimationFrame(this.tick);
            }
          }, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.audio.stopCharge();
    this.arena.dispose();
    disposeFighterRig(this.playerRig);
    disposeFighterRig(this.botRig);
    this.shadowTex.dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    for (const r of this.shockRings) {
      r.mesh.geometry.dispose();
      r.mat.dispose();
    }
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
