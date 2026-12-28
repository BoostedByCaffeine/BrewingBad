import * as THREE from 'three/webgpu';
import { createBrewingBadRenderer, type BrewingBadRendererBundle } from './core/createBrewingBadRenderer';
import { EventDirector } from './core/EventDirector';
import { FPSMonitor, GRAPHICS_PRESETS } from './core/GraphicsConfig';
import { RaycastController } from './core/RaycastController';
import { SaveManager } from './core/SaveManager';
import { applyDevFullUnlock } from './core/devSecretUnlock';
import { setProceduralDetailPreset } from './core/ProceduralPBRFactory';
import { syncGlobalSunDirection } from './core/TSLMaterialEnhancers';
import { getIngredientById } from './data/ingredients';
import { getRecipeById } from './data/recipes';
import { getTerritoryById } from './data/territories';
import { STEREO_STATIONS, UPGRADES } from './data/upgrades';
import { BalanceEngine } from './systems/BalanceEngine';
import { classifyBoilerZone, computeBoilerHeatRate, computeNextBrewStep } from './systems/brewAdvisor';
import { TutorialManager } from './systems/TutorialManager';
import { WorldComposer } from './scene/WorldComposer';
import { Stage1Desert } from './scene/backdrops/Stage1Desert';
import { Stage2Junkyard } from './scene/backdrops/Stage2Junkyard';
import { Stage3SouthValley } from './scene/backdrops/Stage3SouthValley';
import { Stage4ParkingLot } from './scene/backdrops/Stage4ParkingLot';
import { RVInterior } from './scene/RVInterior';
import { LabComputeParticles } from './scene/LabComputeParticles';
import { VolumetricLightShafts } from './scene/VolumetricLightShafts';
import { DesertCompanions } from './scene/DesertCompanions';
import { SecretCats } from './scene/SecretCats';
import { GrinderStation } from './stations/GrinderStation';
import { BunsenBoiler } from './stations/BunsenBoiler';
import { PipetteRack } from './stations/PipetteRack';
import { EdiblesStation } from './stations/EdiblesStation';
import { FloorboardStash } from './stations/FloorboardStash';
import { BurnerPhone } from './stations/BurnerPhone';
import { DEAInspectionManager } from './systems/DEAInspectionManager';
import { createWalterFirstPersonRig, type WalterFirstPersonRig } from './assets/characters/walterRoast';
import { createJesseDrinkmanRig, type JesseDrinkmanRig } from './assets/characters/jesseDrinkman';
import { createKrazyBakeRig, type KrazyBakeRig } from './assets/characters/krazyBake';
import { createGoldLowriderRig, type GoldLowriderRig } from './assets/characters/tucoSalamancafe';
import {
  createJaneMargolatteRig,
  createSalamancafeTwinsRig,
  createTioSalamancafeRig,
  type JaneRig,
  type SalamancafeTwinsRig,
  type TioRig,
} from './assets/characters/part2Cast';
import { CustomerQueue } from './ai/CustomerQueue';
import { JessePartnerController } from './ai/JessePartnerController';
import { NPCSeparationSolver } from './ai/NPCSeparationSolver';
import { RivalShopTraffic } from './ai/RivalShopTraffic';
import { StreetRunners } from './ai/StreetRunners';
import { AudioEngine } from './audio/AudioEngine';
import { triggerHaptic } from './audio/SFXSynth';
import { RVFreeRoamController } from './core/RVFreeRoamController';
import { resolveBubbleOverlaps } from '../ui/bubbleLayout';
import type {
  BeanId,
  CompanionId,
  CupDraft,
  CustomerArchetype,
  DialogueMessage,
  EdibleId,
  FloatingTagEvent,
  GamePhase,
  GameSnapshot,
  GraphicsPreset,
  MilkId,
  PantryInventory,
  ProjectedBubble,
  ReagentId,
  SaveDataV1,
  ShiftSummary,
  StationId,
  StereoStationId,
  StreetRunnerId,
  ThreatBannerSnapshot,
  WaterId,
} from './types';

function createEmptyCup(): CupDraft {
  return {
    bean: null,
    doubleShot: false,
    water: null,
    brewed: false,
    brewTempC: 72,
    burntSludge: false,
    milk: 'none',
    reagent: 'none',
    reagentDrops: 0,
    edible: null,
  };
}

export interface EngineCallbacks {
  onSnapshot: (snap: GameSnapshot) => void;
  onProjections: (bubbles: ProjectedBubble[]) => void;
  onProjectionTransforms?: (bubbles: ProjectedBubble[]) => void;
  onFloatingTag: (tag: FloatingTagEvent) => void;
  onBlueJarTrigger: () => void;
}

export class GameEngine {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private callbacks: EngineCallbacks;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private rendererBundle: BrewingBadRendererBundle | null = null;
  private raycaster: RaycastController | null = null;
  private worldComposer: WorldComposer;
  private rv: RVInterior;
  private particles: LabComputeParticles;
  private volumetrics: VolumetricLightShafts;
  private grinder: GrinderStation;
  private bunsen: BunsenBoiler;
  private pipette: PipetteRack;
  private edibles: EdiblesStation;
  private floorboardStash: FloorboardStash;
  private burnerPhone: BurnerPhone;
  private deaManager: DEAInspectionManager;
  private walterRig: WalterFirstPersonRig;
  private jesseRig: JesseDrinkmanRig;
  private jesseController: JessePartnerController;
  private krazyRig: KrazyBakeRig;
  private lowriderRig: GoldLowriderRig;
  private tioRig: TioRig;
  private janeRig: JaneRig;
  private twinsRig: SalamancafeTwinsRig;
  private companions3D: DesertCompanions;
  private secretCats: SecretCats;
  private customerQueue: CustomerQueue;
  private streetRunners: StreetRunners;
  private rivalTraffic: RivalShopTraffic;
  private separationSolver = new NPCSeparationSolver();
  private freeRoam = new RVFreeRoamController();
  private audio = new AudioEngine();
  private eventDirector = new EventDirector();
  private tutorial = new TutorialManager();
  private fpsMonitor = new FPSMonitor();

  private save: SaveDataV1;
  private phase: GamePhase = 'title';
  private modalPauseLock = false;
  private cup: CupDraft = createEmptyCup();
  private selectedBean: BeanId = 'bulk_roast';
  private selectedWater: WaterId = 'rv_water';
  private selectedMilk: MilkId = 'whole_milk';
  private selectedReagent: ReagentId = 'chili_p';

  private boilerActive = false;
  private boilerTempC = 72;
  private boilerDebuffRemaining = 0;
  private boilerSweetCuePlayed = false;
  private boilerOverheatCuePlayed = false;
  private hypeFrenzyRemaining = 0;
  private streak = 0;
  private shiftCupsServed = 0;
  private shiftWalkouts = 0;
  private shiftPuritySum = 0;
  private shiftPeakPurity = 0;
  private shiftCashEarned = 0;
  private shiftTipEarned = 0;
  private shiftTurfStart = 0;
  private shiftHeatStart = 0;
  private shiftRvImpounded = false;
  private shiftImpoundSeizedCash = 0;
  private shiftTimeLeft = 180;
  private readonly shiftCupQuota = 10;

  private tucoTriggersThisShift = 0;
  private tucoTimer = 32;
  private tucoBanner: string | null = null;
  private desertSproutActive = false;
  private desertSproutTimer = 42;

  // Part 2 Encounter & Contraband State
  private blueSyrupStashed = false;
  private bellRushRemaining = 0;
  private bellRushTimer = 45;
  private janeVisitRemaining = 0;
  private janeTriggeredThisShift = false;
  private janeTimer = 52;
  private gothicLatteCupsLeft = 0;
  private jesseSlowedByJane = false;
  private withdrawalFrozenRemaining = 0;
  private deaCheckTimer = 48;
  private burnerPhoneTimer = 46;
  private burnerPhoneCountdown = 0;
  private burnerPhoneAnswered = false;
  private twinsTriggersThisShift = 0;
  private twinsPhase: 'hidden' | 'approaching' | 'waiting' | 'axe_slam' | 'departing' = 'hidden';
  private twinsPhaseTimer = 0;
  private twinsCupsServed = 0;
  private twinsSyncRemaining = 0;
  private twinsFirstCupPurity = 0;
  private twinsFirstCupHadChili = false;
  private twinsWaitPatience = 0;

  private hoveredStation: StationId | null = null;
  private hoveredLabel: string | null = null;
  private activeStation: StationId | null = null;

  private dialogueModeA: DialogueMessage | null = null;
  private dialogueModeB: DialogueMessage | null = null;
  private dialogueModeBTimer = 0;
  private shiftSummary: ShiftSummary | null = null;

  private blueJarClicks = 0;
  private blueJarLastClick = 0;
  private floatingTagId = 1;
  private benchCleanBonusActive = false;
  private lastBubbleSignature = '';

  // Camera choreography & shake
  private camPos = new THREE.Vector3(8.4, 3.0, 6.2);
  private camLook = new THREE.Vector3(1.6, 1.5, -1.2);
  private trauma = 0;
  private hitstopTimer = 0;

  private running = false;
  private disposed = false;
  private lastFrameTime = 0;
  private elapsed = 0;
  private snapshotAccum = 0;
  private softwareTimerId = 0;

  // Reusable scratch vectors (Zero GC inside render loop)
  private readonly _projVec = new THREE.Vector3();
  private readonly _projVec2 = new THREE.Vector3();
  private readonly _camForward = new THREE.Vector3();
  private readonly _toTarget = new THREE.Vector3();
  private readonly _camTargetPos = new THREE.Vector3();
  private readonly _camTargetLook = new THREE.Vector3();
  private readonly _windowAnchor = new THREE.Vector3(1.22, 1.56, -0.05);
  private readonly _projResult = { x: 0, y: 0, visible: false };
  private readonly _bubbleBuffer: ProjectedBubble[] = [];
  private readonly _camEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private prevCamYaw = 0;
  private prevCamPitch = 0;
  private hasPrevCamEuler = false;

  private resizeObserver: ResizeObserver | null = null;
  private visibilityHandler: () => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.save = SaveManager.load();
    setProceduralDetailPreset(this.save.settings.graphicsPreset);

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'block w-full h-full outline-none';
    this.canvas.setAttribute('data-testid', 'brewing-bad-canvas');
    this.container.appendChild(this.canvas);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(64, 16 / 9, 0.08, 260);
    this.scene.add(this.camera);

    this.worldComposer = new WorldComposer(this.scene);
    this.rv = new RVInterior();
    this.scene.add(this.rv.group);

    this.particles = new LabComputeParticles(GRAPHICS_PRESETS[this.save.settings.graphicsPreset].particleCount, 1400);
    this.scene.add(this.particles.group);

    this.volumetrics = new VolumetricLightShafts();
    this.scene.add(this.volumetrics.group);

    // Stations mounted inside RV
    this.grinder = new GrinderStation();
    this.bunsen = new BunsenBoiler();
    this.pipette = new PipetteRack();
    this.edibles = new EdiblesStation();
    this.floorboardStash = new FloorboardStash();
    this.floorboardStash.setRackBottleCallback((stashed) => {
      this.pipette.setBlueSyrupStashed(stashed);
    });
    this.burnerPhone = new BurnerPhone();
    this.rv.group.add(
      this.grinder.group,
      this.bunsen.group,
      this.pipette.milkGroup,
      this.pipette.pipetteGroup,
      this.edibles.group,
      this.floorboardStash.group,
      this.burnerPhone.group
    );

    // Walter FPS arms attached to camera (hidden on Title/Credits orbit)
    this.walterRig = createWalterFirstPersonRig();
    this.walterRig.setOutfit(this.save.settings.walterOutfit);
    this.walterRig.group.visible = false;
    this.camera.add(this.walterRig.group);

    // Jesse Drinkman autonomous partner inside RV aisle (walks between stations & assists prep)
    this.jesseRig = createJesseDrinkmanRig();
    this.rv.group.add(this.jesseRig.group);
    this.jesseController = new JessePartnerController(this.jesseRig, {
      onAutoGrind: () => this.performJesseAutoGrind(),
      onAutoMilk: () => this.performJesseAutoMilk(),
      onBoilWarning: () => {
        this.showModeBCallout(
          'Jesse Drinkman',
          'Temp Callout',
          'jesse',
          '#00E5FF',
          'Yo, hitting the 94C sweet spot — tap Space to pull it clean!'
        );
      },
    });

    // Krazy-Bake (Stage 1 Rival standing cleanly outside Krazy Cake shack)
    this.krazyRig = createKrazyBakeRig();
    this.krazyRig.group.position.set(5.95, 0, -0.95);
    this.krazyRig.group.rotation.y = -1.15;
    this.scene.add(this.krazyRig.group);

    // Tuco's Pulsing Gold Lowrider (Stage 2 outside salvage lot)
    this.lowriderRig = createGoldLowriderRig();
    this.lowriderRig.group.position.set(6.2, 0, -3.4);
    this.lowriderRig.group.rotation.y = -0.62;
    this.lowriderRig.group.visible = false;
    this.scene.add(this.lowriderRig.group);

    // Part 2 Cast & DEA Inspection System
    this.deaManager = new DEAInspectionManager();
    this.tioRig = createTioSalamancafeRig();
    // Seated cleanly behind SalamanCafé's center arch on the raised patio deck (mall at x=17.4, patio x=12.4..17.0)
    this.tioRig.group.position.set(13.65, 0.16, -0.35);
    this.tioRig.group.rotation.y = -Math.PI / 2;
    this.tioRig.group.visible = false;

    this.janeRig = createJaneMargolatteRig();
    // Dedicated Lane 3 south of serving window, completely clear of Lane 1 Customer & Lane 4 Street Runners (X=3.85)
    this.janeRig.group.position.set(2.55, 0, 1.35);
    this.janeRig.group.rotation.y = -Math.PI / 2;

    this.twinsRig = createSalamancafeTwinsRig();
    this.scene.add(this.deaManager.group, this.tioRig.group, this.janeRig.group, this.twinsRig.group);

    // Unlockable Desert Companions & Secret Cats
    this.companions3D = new DesertCompanions();
    this.secretCats = new SecretCats();
    this.rv.group.add(this.companions3D.group);
    this.scene.add(this.secretCats.group);

    // Customer Queue, Street Runners & Live Stage 1 Rival Shop Traffic
    this.customerQueue = new CustomerQueue((lost) => this.handleCustomerWalkout(lost));
    this.streetRunners = new StreetRunners();
    this.rivalTraffic = new RivalShopTraffic({
      onKrazyServe: () => {
        this.krazyRig.triggerServeCustomer();
      },
      onKrazySale: (turfDrain) => {
        if (this.save.currentStage !== 1 || this.phase !== 'playing') return;
        if (turfDrain > 0) {
          const cur = this.save.turfByStage[1] ?? 0;
          const next = Math.max(0, Math.round((cur - turfDrain) * 10) / 10);
          this.save.turfByStage[1] = next;
          this.krazyRig.setTurfPercent(next);
        }
        if (this.rivalTraffic.isPromoActive() || this.rivalTraffic.getRivalSalesCount() % 3 === 1) {
          this.showModeBCallout(
            'Krazy-Bake',
            'Rival Sale',
            'krazy',
            '#F59E0B',
            turfDrain > 0
              ? `Krazy Cake just served a $1 donut combo! (-${turfDrain.toFixed(1)}% Turf) Brew high-purity cups to steal his line.`
              : 'Krazy Cake is serving desert regulars across the lot — out-brew him!'
          );
        }
      },
      onPromoToggle: (active) => {
        this.krazyRig.setPromoMegaphone(active);
        if (active && this.phase === 'playing' && this.save.currentStage === 1) {
          this.showModeBCallout(
            'Krazy-Bake',
            '$1 Flash Promo',
            'krazy',
            '#EF4444',
            'KRAZY CAKE $1 DONUT FLASH SALE! Serve high-purity pours to poach customers right out of his line!'
          );
        }
      },
      onPoachedToRV: () => {
        if (this.phase !== 'playing') return;
        this.audio.getSfx()?.playPipetteDrop();
        if (!this.customerQueue.getActive()) {
          this.customerQueue.spawnCustomer({
            stageId: this.save.currentStage,
            unlockedItems: this.save.unlockedItems,
          });
        }
        this.showModeBCallout(
          'Jesse Drinkman',
          'Customer Poached',
          'jesse',
          '#00E5FF',
          "Yo! That aroma pulled a shopper straight out of Krazy Cake's line to our window!"
        );
      },
    });
    this.scene.add(this.customerQueue.group, this.streetRunners.group, this.rivalTraffic.group);

    // EventDirector interrupt hook (Stages 2-4)
    this.eventDirector.setTriggerHandler((ev) => {
      if (ev.type === 'TUCO_TASTE_TEST') {
        this.executeTucoCutIn();
      } else if (ev.type === 'BELL_RUSH') {
        this.executeBellRush();
      } else if (ev.type === 'JANE_VISIT') {
        this.executeJaneVisit();
      } else if (ev.type === 'DEA_SPOT_CHECK') {
        this.executeDeaSpotCheck();
      } else if (ev.type === 'BURNER_PHONE' || ev.type === 'TWINS_AMBUSH') {
        this.executeBurnerPhoneWarning();
      }
    });

    this.visibilityHandler = () => {
      if (document.hidden && this.phase === 'playing' && !this.modalPauseLock) {
        this.setPhase('paused');
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);
  }

  private replaceCanvas(): HTMLCanvasElement {
    if (this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
    const nextCanvas = document.createElement('canvas');
    nextCanvas.className = 'block w-full h-full outline-none';
    nextCanvas.setAttribute('data-testid', 'brewing-bad-canvas');
    this.container.appendChild(nextCanvas);
    this.canvas = nextCanvas;
    return nextCanvas;
  }

  async init(): Promise<void> {
    const bundle = await createBrewingBadRenderer(
      this.canvas,
      () => this.replaceCanvas(),
      this.scene,
      this.camera,
      this.save.settings.graphicsPreset
    );
    if (this.disposed) {
      bundle.dispose();
      return;
    }
    this.rendererBundle = bundle;
    this.canvas = bundle.canvas;
    this.rendererBundle.buildEnvironment(this.scene);
    this.rendererBundle.setBloomEnabled(this.save.settings.bloomEnabled);
    this.rendererBundle.setVignetteEnabled(this.save.settings.vignetteEnabled);

    const rect = this.container.getBoundingClientRect();
    this.rendererBundle.setSize(rect.width || window.innerWidth, rect.height || window.innerHeight);

    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        this.rendererBundle?.setSize(width, height);
      }
    });
    this.resizeObserver.observe(this.container);

    // Raycast targets inside RV & desert sprout
    this.raycaster = new RaycastController(this.canvas, this.camera, (target, ndcX, ndcY) => {
      const id = (target?.id ?? null) as StationId | null;
      const validStations: StationId[] = ['grinder', 'bunsen', 'milk', 'pipette', 'edibles', 'window'];
      this.hoveredStation = id && validStations.includes(id) ? id : null;
      this.hoveredLabel = target?.label ?? null;
      this.walterRig.setHoveredStation(ndcX, ndcY, Boolean(target));
    });

    this.raycaster.registerTarget({
      id: 'grinder',
      label: 'Coffee Grinder [1]',
      object: this.grinder.group,
      onClick: () => this.useStation('grinder'),
    });
    this.raycaster.registerTarget({
      id: 'bunsen',
      label: 'Bunsen Boiler [2 / Space]',
      object: this.bunsen.group,
      onClick: () => this.useStation('bunsen'),
    });
    this.raycaster.registerTarget({
      id: 'milk',
      label: 'Milk Steamer [3]',
      object: this.pipette.milkGroup,
      onClick: () => this.useStation('milk'),
    });
    this.raycaster.registerTarget({
      id: 'pipette',
      label: 'Lab Pipette Rack [4]',
      object: this.pipette.pipetteGroup,
      onClick: () => this.useStation('pipette'),
    });
    this.raycaster.registerTarget({
      id: 'edibles',
      label: 'Edibles Tray',
      object: this.edibles.group,
      onClick: () => this.useStation('edibles'),
    });
    this.raycaster.registerTarget({
      id: 'window',
      label: 'Serve Window [5]',
      object: this.rv.windowServeGroup,
      onClick: () => this.useStation('window'),
    });
    this.raycaster.registerTarget({
      id: 'blue_jar',
      label: 'Dusty Blue Jar',
      object: this.rv.blueJarGroup,
      onClick: () => this.handleBlueJarClick(),
    });
    this.raycaster.registerTarget({
      id: 'desert_sprout',
      label: 'Glowing Desert Sprout',
      object: this.secretCats.desertSproutGroup,
      onClick: () => this.handleDesertSproutClick(),
    });
    this.raycaster.registerTarget({
      id: 'cab_peek',
      label: "Driver's Cab Peek [C]",
      object: this.rv.cabInteractGroup,
      onClick: () => this.toggleCabPeek(),
    });
    this.raycaster.registerTarget({
      id: 'ceiling_fan',
      label: 'Ceiling Exhaust Fan',
      object: this.rv.ceilingFanGroup,
      onClick: () => this.toggleCeilingFan(),
    });
    this.raycaster.registerTarget({
      id: 'stereo',
      label: 'Dashboard Stereo (Switch Track)',
      object: this.rv.stereoGroup,
      onClick: () => this.cycleStereoFromProp(),
    });
    this.raycaster.registerTarget({
      id: 'floorboard_stash',
      label: 'Floorboard Contraband Hatch [X]',
      object: this.floorboardStash.group,
      onClick: () => this.toggleFloorboardStash(),
    });
    this.raycaster.registerTarget({
      id: 'burner_phone',
      label: 'RV Burner Flip-Phone [B]',
      object: this.burnerPhone.group,
      onClick: () => this.answerBurnerPhone(),
    });
    this.raycaster.registerTarget({
      id: 'street_runner',
      label: 'Express Curb Runner (Click Bike to Load Cup)',
      object: this.streetRunners.clickTargetGroup,
      onClick: () => this.serveStreetRunnerThermos(),
    });
    // Phase 2 Optional Lightweight RV Interior Activities (non-blocking downtime interactions)
    this.raycaster.registerTarget({
      id: 'bench_towel',
      label: 'Bench Towel (Wipe Counter Spills)',
      object: this.rv.benchTowelGroup,
      onClick: () => this.handleBenchTowelWipe(),
    });
    this.raycaster.registerTarget({
      id: 'bunsen_purge',
      label: 'Bunsen Purge Valve (Vent Pressure)',
      object: this.bunsen.purgeValveGroup,
      onClick: () => this.handleBunsenPressurePurge(),
    });
    this.raycaster.registerTarget({
      id: 'cup_stack',
      label: 'Cup Dispenser (Restock Stack)',
      object: this.rv.cupStackGroup,
      onClick: () => this.handleCupStackRestock(),
    });
    this.raycaster.registerTarget({
      id: 'bean_canisters',
      label: 'Overhead Roast Canisters (Tidy Stock)',
      object: this.rv.canisterShelfGroup,
      onClick: () => this.handleCanisterRestock(),
    });
    this.raycaster.registerTarget({
      id: 'task_lamp',
      label: 'Under-Cabinet Task Lamp (Toggle)',
      object: this.rv.taskLampGroup,
      onClick: () => this.handleToggleTaskLamp(),
    });

    this.freeRoam.attach(this.canvas, () => this.phase === 'playing' && !this.modalPauseLock && !this.dialogueModeA);

    document.body.classList.toggle('gfx-low', this.save.settings.graphicsPreset === 'LOW');
    this.worldComposer.configureShadows(this.save.settings.graphicsPreset);
    this.rv.setQualityPreset(this.save.settings.graphicsPreset);
    this.bunsen.setPracticalLightEnabled(this.save.settings.graphicsPreset !== 'LOW');
    this.volumetrics.setQualityPreset(this.save.settings.graphicsPreset);
    this.volumetrics.setEnabled(this.save.settings.volumetricsEnabled);
    this.particles.setActiveCount(GRAPHICS_PRESETS[this.save.settings.graphicsPreset].particleCount);
    this.rendererBundle.applyPreset(this.save.settings.graphicsPreset, this.worldComposer.getSunLight());
    this.rendererBundle.setBloomEnabled(this.save.settings.bloomEnabled);
    this.rendererBundle.setVignetteEnabled(this.save.settings.vignetteEnabled);
    this.rendererBundle.setAoEnabled(this.save.settings.aoEnabled);
    this.rendererBundle.setSsrEnabled(this.save.settings.ssrEnabled);
    this.rendererBundle.setColorGradingEnabled(this.save.settings.colorGradingEnabled);
    this.rendererBundle.setFilmGrainEnabled(this.save.settings.filmGrainEnabled);
    this.rendererBundle.setDofEnabled(this.save.settings.dofEnabled);
    this.syncStageWorld(this.save.currentStage);
    this.syncVisualUnlocks();
    this.syncAudioSettings();

    // Check ?autostart=1 query param for instant testing & jump-in
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.startGame(false);
    } else {
      this.setPhase('title');
    }

    this.running = true;
    this.lastFrameTime = performance.now();

    if (this.rendererBundle.isSoftwareGl) {
      const softwareTick = () => {
        if (!this.running || this.disposed) return;
        this.tickFrame();
        this.softwareTimerId = this.rendererBundle!.scheduleNextSoftwareFrame(softwareTick);
      };
      softwareTick();
    } else {
      this.rendererBundle.renderer.setAnimationLoop(() => {
        if (!this.running || this.disposed) return;
        this.tickFrame();
      });
    }
  }

  private syncStageWorld(stageId: number): void {
    const clampedStage = Math.max(1, Math.min(4, stageId));
    this.save.currentStage = clampedStage;
    this.eventDirector.setStage(clampedStage);
    const preset = this.save.settings.graphicsPreset;
    this.worldComposer.setClutterScale(GRAPHICS_PRESETS[preset].clutterScale);
    this.worldComposer.setShadowMapSize(GRAPHICS_PRESETS[preset].shadowMapSize);

    this.krazyRig.group.visible = false;
    this.lowriderRig.group.visible = false;
    this.tioRig.group.visible = false;
    this.janeRig.setActive(false);
    this.twinsRig.setFormationState('hidden');
    this.burnerPhone.setVisible(clampedStage >= 4);

    if (clampedStage === 1) {
      this.worldComposer.mountBackdrop(new Stage1Desert());
      this.krazyRig.group.visible = true;
      this.krazyRig.setTurfPercent(this.save.turfByStage[1] ?? 0);
      this.rivalTraffic.resetForStage(1, true);
    } else if (clampedStage === 2) {
      this.worldComposer.mountBackdrop(new Stage2Junkyard());
      this.lowriderRig.group.visible = true;
      this.lowriderRig.setHydraulicPulse(true, this.audio.getStationBpm());
      this.rivalTraffic.resetForStage(2, false);
    } else if (clampedStage === 3) {
      this.worldComposer.mountBackdrop(new Stage3SouthValley());
      this.tioRig.group.visible = true;
      this.rivalTraffic.resetForStage(3, false);
    } else {
      this.worldComposer.mountBackdrop(new Stage4ParkingLot());
      this.rivalTraffic.resetForStage(4, false);
    }

    const activePalette = this.worldComposer.getActivePalette();
    if (activePalette) {
      this.rendererBundle?.buildStageEnvironment(
        this.scene,
        activePalette,
        clampedStage,
        this.worldComposer.getSunLight().position
      );
    }
    this.rendererBundle?.setStageColorGrade(clampedStage);
    this.volumetrics.setStage(clampedStage);

    this.deaManager.setHeatLevel(this.save.deaHeat, clampedStage);
    this.rendererBundle?.pruneShadowCasters(this.scene, preset);
    this.rendererBundle?.markShadowsDirty();
  }

  private syncVisualUnlocks(): void {
    this.edibles.setSandwichesUnlocked(this.save.unlockedItems.includes('crustless_sandwich'));
    this.pipette.setRicinAmonVisible(this.save.unlockedItems.includes('ricin_amon'));
    this.floorboardStash.setStashed(this.blueSyrupStashed, false);
    this.pipette.setBlueSyrupStashed(this.blueSyrupStashed);
    this.companions3D.syncUnlocked(this.save.companions);
    this.secretCats.syncUnlocked(this.save.companions);

    // Auto-select best unlocked bean/water if current selection is empty
    if (this.save.unlockedItems.includes('distilled_h2o') && this.save.inventory.distilled_h2o > 0) {
      this.selectedWater = 'distilled_h2o';
    } else {
      this.selectedWater = 'rv_water';
    }
    this.grinder.setBeanTier(this.selectedBean);
  }

  private syncAudioSettings(): void {
    const s = this.save.settings;
    this.audio.setVolumes(s.masterVolume, s.bgmVolume, s.sfxVolume, s.muted);
    this.audio.setStation(this.save.activeStereoStation);
    const bpm = this.audio.getStationBpm();
    this.rv.setStereoBpm(bpm);
    this.jesseRig.setStereoBPM(bpm, !s.muted);
    this.lowriderRig.setHydraulicPulse(true, bpm);
  }

  // === PUBLIC GAMEPLAY ACTIONS ===

  unlockAudio(): void {
    this.audio.unlock();
  }

  setModalPauseLock(locked: boolean): void {
    this.modalPauseLock = locked;
    this.raycaster?.setEnabled(this.phase === 'playing' && !locked && !this.dialogueModeA);
    this.emitSnapshot();
  }

  startGame(continueSave: boolean): void {
    this.audio.unlock();
    if (!continueSave && !SaveManager.hasExistingSave()) {
      this.save = SaveManager.reset();
    }
    this.syncStageWorld(this.save.currentStage);
    this.syncVisualUnlocks();
    this.beginShift();
    this.setPhase('playing');

    // Launch Shift 1 Interactive Tutorial if not yet completed
    if (!this.save.tutorialCompleted && this.save.currentStage === 1 && this.save.shiftNumber === 1) {
      const firstStep = this.tutorial.start();
      this.showModeADialogue(firstStep.dialogue);
      this.jesseRig.setTutorialCue(true, true);
    } else {
      const stageIntro =
        this.save.currentStage === 4
          ? 'Superstore lot is wide open. Keep an eye on the Burner Phone — if the Twins show, serve TWO identical high-purity cups within 5 seconds!'
          : this.save.currentStage === 3
            ? "South Valley dusk shift! Watch Tio's brass bell rushes, watch DEA Heat, and tap [X] to stash Blue Syrup under the floorboard if Hank pulls up."
            : this.save.currentStage === 2
              ? "Welcome to The Junkyard. Watch out for Tuco — NO Chili-P in his cup, ever!"
              : "Generators hummin', Bunsen's hot. Let's move some coffee, Mr. Roast!";
      this.showModeBCallout('Jesse Drinkman', 'Brewing Partner', 'jesse', '#F59E0B', stageIntro);
    }
    this.emitSnapshot();
  }

  private beginShift(): void {
    this.cup = createEmptyCup();
    this.boilerActive = false;
    this.boilerTempC = 72;
    this.boilerDebuffRemaining = 0;
    this.hypeFrenzyRemaining = 0;
    this.streak = 0;
    this.shiftCupsServed = 0;
    this.shiftWalkouts = 0;
    this.shiftPuritySum = 0;
    this.shiftPeakPurity = 0;
    this.shiftCashEarned = 0;
    this.shiftTipEarned = 0;
    this.shiftTurfStart = this.save.turfByStage[this.save.currentStage] ?? 0;
    this.shiftHeatStart = this.save.deaHeat;
    this.shiftRvImpounded = false;
    this.shiftImpoundSeizedCash = 0;
    this.shiftTimeLeft = 180;
    this.tucoTriggersThisShift = 0;
    this.tucoTimer = 28;
    this.tucoBanner = null;
    this.bellRushRemaining = 0;
    this.bellRushTimer = 38;
    this.janeVisitRemaining = 0;
    this.janeTriggeredThisShift = false;
    this.janeTimer = 46;
    this.gothicLatteCupsLeft = 0;
    this.jesseSlowedByJane = false;
    this.withdrawalFrozenRemaining = 0;
    this.deaCheckTimer = 42;
    this.burnerPhoneTimer = 40;
    this.burnerPhoneCountdown = 0;
    this.burnerPhoneAnswered = false;
    this.twinsTriggersThisShift = 0;
    this.twinsPhase = 'hidden';
    this.twinsPhaseTimer = 0;
    this.twinsCupsServed = 0;
    this.twinsSyncRemaining = 0;
    this.twinsWaitPatience = 0;
    this.janeRig.setActive(false);
    this.twinsRig.setFormationState('hidden');
    this.burnerPhone.setRinging(false);
    this.deaManager.cancel();
    this.deaManager.setHeatLevel(this.save.deaHeat, this.save.currentStage);
    this.floorboardStash.setUrgentHighlight(false);
    this.audio.setThreatDucking(false);
    this.shiftSummary = null;
    this.eventDirector.reset();
    this.customerQueue.clearAll();
    this.streetRunners.clear();
    this.desertSproutActive = false;
    this.secretCats.setDesertSproutVisible(false);
    this.desertSproutTimer = 36;
    this.jesseController.resetShift();
    this.freeRoam.resetToBench(true);
    this.rivalTraffic.resetForStage(this.save.currentStage, true);
    this.benchCleanBonusActive = false;
    this.lastBubbleSignature = '';
    this.edibles.clearPlacedEdible();
    this.rv.updateCupVisual({ hasBean: false, brewed: false, burnt: false, hasMilk: false, reagent: 'none' });

    // Spawn first customer promptly so the window feels alive
    this.customerQueue.spawnCustomer({
      stageId: this.save.currentStage,
      unlockedItems: this.save.unlockedItems,
    });
  }

  toggleCabPeek(): void {
    if (this.phase !== 'playing' || this.modalPauseLock || this.dialogueModeA) return;
    this.audio.unlock();
    this.audio.getSfx()?.playClick();
    const active = this.freeRoam.toggleCabPeek();
    if (active) {
      this.showModeBCallout(
        'Walter Roast',
        'Cab Lookout',
        'walter',
        '#10B981',
        'Checking the desert approach through the windshield. Press [C] or WASD to step back to the lab bench.'
      );
    }
    this.emitSnapshot();
  }

  toggleCeilingFan(): void {
    if (this.phase !== 'playing' || this.modalPauseLock || this.dialogueModeA) return;
    this.audio.unlock();
    this.audio.getSfx()?.playClick();
    const next = !this.rv.isFanSpinning();
    this.rv.setFanSpinning(next);
    this.showModeBCallout(
      'Jesse Drinkman',
      'RV Exhaust Fan',
      'jesse',
      next ? '#00E5FF' : '#9CA3AF',
      next ? 'Roof vent spinning — keeps the roast fumes rolling out the chimney.' : 'Exhaust fan off — nice and quiet in the lab.'
    );
    this.emitSnapshot();
  }

  private cycleStereoFromProp(): void {
    if (this.phase !== 'playing' || this.modalPauseLock || this.dialogueModeA) return;
    const idx = STEREO_STATIONS.findIndex((s) => s.id === this.save.activeStereoStation);
    const next = STEREO_STATIONS[(idx + 1) % STEREO_STATIONS.length];
    this.setStereoStation(next.id);
    this.jesseRig.triggerFistPump();
    this.showModeBCallout(
      'Jesse Drinkman',
      'Dashboard Stereo',
      'jesse',
      '#F59E0B',
      `Tuning to ${next.name} (${next.bpm} BPM) — yeah, that's the groove!`
    );
  }

  // === PHASE 2: LIGHTWEIGHT OPTIONAL RV INTERIOR ACTIVITIES ===

  private handleBenchTowelWipe(): void {
    if (this.phase !== 'playing' || this.modalPauseLock || this.dialogueModeA) return;
    this.audio.unlock();
    const hadSpills = this.rv.getBenchSpillLevel() > 0.08;
    this.rv.triggerTowelWipe();
    this.walterRig.triggerAction('wipe');
    this.audio.getSfx()?.playClick();
    if (hadSpills) {
      this.benchCleanBonusActive = true;
      this.showModeBCallout(
        'Walter Roast',
        'Spotless Bench',
        'walter',
        '#10B981',
        'Stainless bench wiped clean. Precision sheen ready (+1.5% purity bonus on next clean pour).'
      );
    } else {
      this.showModeBCallout(
        'Walter Roast',
        'Lab Hygiene',
        'walter',
        '#9CA3AF',
        'Counter is already spotless — respect the workspace.'
      );
    }
    this.emitSnapshot();
  }

  private handleBunsenPressurePurge(): void {
    if (this.phase !== 'playing' || this.modalPauseLock || this.dialogueModeA) return;
    this.audio.unlock();
    this.bunsen.triggerPressurePurge();
    this.walterRig.triggerAction('calibrate');
    this.particles.emitPurgeSteamJet(-0.43, 1.52, -1.28);
    this.audio.getSfx()?.playMilkSteam();
    if (this.boilerDebuffRemaining > 0) {
      this.boilerDebuffRemaining = Math.max(0, this.boilerDebuffRemaining - 3.5);
      this.showModeBCallout(
        'Walter Roast',
        'Valve Purged',
        'walter',
        '#00E5FF',
        'Purged residual steam pressure — shaved 3.5s off the cracked Bunsen valve recovery!'
      );
    } else if (this.boilerActive && this.boilerTempC > 94) {
      this.boilerTempC = Math.max(88, this.boilerTempC - 2.6);
      this.showModeBCallout(
        'Walter Roast',
        'Thermal Vent',
        'walter',
        '#00E5FF',
        'Vented excess boiler heat (-2.6C) to hold the extraction curve.'
      );
    } else {
      this.showModeBCallout(
        'Walter Roast',
        'Gauge Calibrated',
        'walter',
        '#10B981',
        'Purge valve cycled and thermometer calibrated for crisp extraction.'
      );
    }
    this.emitSnapshot();
  }

  private handleCupStackRestock(): void {
    if (this.phase !== 'playing' || this.modalPauseLock || this.dialogueModeA) return;
    this.audio.unlock();
    this.rv.triggerCupStackRestock();
    this.walterRig.triggerAction('restock');
    this.audio.getSfx()?.playClick();
    this.showModeBCallout(
      'Jesse Drinkman',
      'Cup Dispenser',
      'jesse',
      '#F59E0B',
      'Fresh sleeve of cups loaded on the counter — ready for the rush!'
    );
  }

  private handleCanisterRestock(): void {
    if (this.phase !== 'playing' || this.modalPauseLock || this.dialogueModeA) return;
    this.audio.unlock();
    this.rv.triggerCanisterRestock();
    this.walterRig.triggerAction('restock');
    this.audio.getSfx()?.playGrind();
    this.showModeBCallout(
      'Walter Roast',
      'Roast Canisters',
      'walter',
      '#10B981',
      'Overhead bean canisters inspected and sealed tight against desert dust.'
    );
  }

  private handleToggleTaskLamp(): void {
    if (this.phase !== 'playing' || this.modalPauseLock || this.dialogueModeA) return;
    this.audio.unlock();
    const isOn = this.rv.toggleTaskLamp();
    this.audio.getSfx()?.playClick();
    this.showModeBCallout(
      'Walter Roast',
      'Bench Task Lamp',
      'walter',
      isOn ? '#F59E0B' : '#9CA3AF',
      isOn ? 'Under-cabinet halogen bar switched ON.' : 'Under-cabinet halogen bar switched OFF.'
    );
    this.emitSnapshot();
  }

  toggleJesseAutoPrep(): void {
    this.audio.unlock();
    this.audio.getSfx()?.playClick();
    this.save.settings.jesseAutoPrep = !this.save.settings.jesseAutoPrep;
    SaveManager.save(this.save);
    this.showModeBCallout(
      'Jesse Drinkman',
      this.save.settings.jesseAutoPrep ? 'Auto-Prep Active' : 'Manual Mode',
      'jesse',
      this.save.settings.jesseAutoPrep ? '#10B981' : '#9CA3AF',
      this.save.settings.jesseAutoPrep
        ? "Got your back, Mr. Roast — I'll dose beans and steam milk whenever you're busy!"
        : "Copy that — hands off the bench. I'll keep watch on the window and stereo."
    );
    this.emitSnapshot();
  }

  private performJesseAutoGrind(): boolean {
    if (this.cup.bean || this.boilerActive || this.phase !== 'playing') return false;
    if ((this.save.inventory[this.selectedBean] ?? 0) <= 0) return false;
    this.save.inventory[this.selectedBean] -= 1;
    this.cup.bean = this.selectedBean;
    this.cup.water = (this.save.inventory[this.selectedWater] ?? 0) > 0 ? this.selectedWater : 'rv_water';
    if ((this.save.inventory[this.cup.water] ?? 0) > 0) {
      this.save.inventory[this.cup.water] -= 1;
    }
    this.grinder.triggerGrindPulse();
    this.particles.emitGrinderChaffBurst();
    this.audio.getSfx()?.playGrind();
    this.rv.updateCupVisual({
      hasBean: true,
      brewed: this.cup.brewed,
      burnt: this.cup.burntSludge,
      hasMilk: this.cup.milk !== 'none',
      reagent: this.cup.reagent,
    });
    this.showModeBCallout(
      'Jesse Drinkman',
      'Auto-Prep',
      'jesse',
      '#F59E0B',
      'Grounds are dosed in the flask — light the Bunsen [2] whenever ready!'
    );
    this.emitSnapshot();
    return true;
  }

  private performJesseAutoMilk(): boolean {
    if (!this.cup.brewed || this.cup.burntSludge || this.cup.milk !== 'none' || this.phase !== 'playing') {
      return false;
    }
    const milkChoice: MilkId = this.selectedMilk !== 'none' ? this.selectedMilk : 'whole_milk';
    if ((this.save.inventory[milkChoice] ?? 0) <= 0) return false;
    this.save.inventory[milkChoice] -= 1;
    this.cup.milk = milkChoice;
    this.pipette.triggerMilkPulse();
    this.particles.emitMilkSteamPuff();
    this.audio.getSfx()?.playMilkSteam();
    this.rv.updateCupVisual({
      hasBean: Boolean(this.cup.bean),
      brewed: this.cup.brewed,
      burnt: this.cup.burntSludge,
      hasMilk: true,
      reagent: this.cup.reagent,
    });
    this.showModeBCallout(
      'Jesse Drinkman',
      'Auto-Prep',
      'jesse',
      '#10B981',
      'Silky microfoam poured — add reagents [4] or pass it out the window [5]!'
    );
    this.emitSnapshot();
    return true;
  }

  setPhase(next: GamePhase): void {
    this.phase = next;
    document.body.dataset.state = next === 'manifest' || next === 'victory' || next === 'credits' ? 'gameover' : next;
    this.walterRig.group.visible = next === 'playing';
    this.audio.setPaused(next === 'paused');
    this.raycaster?.setEnabled(next === 'playing' && !this.modalPauseLock && !this.dialogueModeA);

    if (next === 'title' || next === 'credits') {
      this.audio.setStation('dusty_slide');
    } else if (next === 'playing') {
      this.audio.setStation(this.save.activeStereoStation);
    }
    this.emitSnapshot();
  }

  selectIngredient(kind: 'bean' | 'water' | 'milk' | 'reagent', value: string): void {
    this.audio.unlock();
    this.audio.getSfx()?.playClick();
    if (kind === 'bean') {
      this.selectedBean = value as BeanId;
      this.grinder.setBeanTier(this.selectedBean);
    } else if (kind === 'water') {
      this.selectedWater = value as WaterId;
    } else if (kind === 'milk') {
      this.selectedMilk = value as MilkId;
    } else if (kind === 'reagent') {
      this.selectedReagent = value as ReagentId;
      this.walterRig.setReagentHint(this.selectedReagent);
    }
    this.emitSnapshot();
  }

  toggleFloorboardStash(): void {
    if (this.phase !== 'playing' || this.modalPauseLock || this.dialogueModeA) return;
    this.audio.unlock();
    this.blueSyrupStashed = !this.blueSyrupStashed;
    // 3-stage choreographed animation swaps upper rack bottle visibility cleanly via callback
    this.floorboardStash.setStashed(this.blueSyrupStashed, true);
    this.floorboardStash.setUrgentHighlight(this.deaManager.isActive() && !this.blueSyrupStashed);
    this.audio.getSfx()?.playFloorboardHatch(this.blueSyrupStashed);
    triggerHaptic(22, this.save.settings.hapticsEnabled);
    this.showModeBCallout(
      'Walter Roast',
      this.blueSyrupStashed ? 'Contraband Stashed' : 'Contraband Exposed',
      'walter',
      this.blueSyrupStashed ? '#10B981' : '#F59E0B',
      this.blueSyrupStashed
        ? 'Blue Crysta-Syrup sealed under the floorboards. Safe from DEA Spot Checks.'
        : 'Blue Crysta-Syrup back on the pipette rack — keep an eye out for Hank.'
    );
    this.emitSnapshot();
  }

  answerBurnerPhone(): void {
    if (this.phase !== 'playing' || this.modalPauseLock || this.dialogueModeA) return;
    if (this.burnerPhoneCountdown <= 0) return;
    this.audio.unlock();
    this.burnerPhoneAnswered = true;
    this.burnerPhone.setRinging(false);
    this.audio.getSfx()?.playClick();
    triggerHaptic([30, 40, 30], this.save.settings.hapticsEnabled);
    this.showModeBCallout(
      'Unknown Caller',
      'BURNER PHONE · 1 MINUTE',
      'twins',
      '#EF4444',
      '"One minute. Two men in silver suits are crossing the lot. Have TWO identical 80%+ cups ready — no Chili-P."'
    );
    this.emitSnapshot();
  }

  dismissLowFpsWarning(): void {
    this.fpsMonitor.dismissWarning();
    this.emitSnapshot();
  }

  applyLowPresetFromWatchdog(): void {
    this.fpsMonitor.dismissWarning();
    this.updateSettings({ graphicsPreset: 'LOW' });
  }

  cycleReagent(): void {
    if (this.phase !== 'playing' || this.modalPauseLock || this.dialogueModeA) return;
    const options: ReagentId[] = ['chili_p'];
    if (this.save.unlockedItems.includes('blue_syrup')) options.push('blue_syrup');
    if (this.save.unlockedItems.includes('ricin_amon')) options.push('ricin_amon');
    options.push('none');
    const idx = options.indexOf(this.selectedReagent);
    const next = options[(idx + 1) % options.length];
    this.selectedReagent = next;
    this.walterRig.setReagentHint(next);
    this.audio.getSfx()?.playClick();
    this.emitSnapshot();
  }

  executeSmartNextStep(): void {
    if (this.phase !== 'playing' || this.modalPauseLock || this.dialogueModeA) return;
    const bounds = BalanceEngine.getSweetSpotBounds(this.save.companions);
    const advice = computeNextBrewStep({
      cup: this.cup,
      boilerActive: this.boilerActive,
      boilerTempC: this.boilerTempC,
      sweetMin: bounds.min,
      sweetMax: bounds.max,
      activeCustomer: this.customerQueue.getActiveSnapshot(),
      inventory: this.save.inventory,
      unlockedItems: this.save.unlockedItems,
      runnerActive: this.streetRunners.isActive(),
      blueSyrupStashed: this.blueSyrupStashed,
      bellRushActive: this.bellRushRemaining > 0,
    });

    if (advice.nextStation === 'dump') {
      this.dumpCup();
      return;
    }
    if (advice.nextStation === 'pipette' && advice.recommendedReagent && this.selectedReagent !== advice.recommendedReagent) {
      this.selectedReagent = advice.recommendedReagent;
      this.walterRig.setReagentHint(this.selectedReagent);
    }
    if (
      advice.nextStation === 'window' &&
      this.twinsPhase !== 'waiting' &&
      this.janeVisitRemaining <= 0 &&
      !this.customerQueue.getActive() &&
      this.streetRunners.isActive()
    ) {
      this.serveStreetRunnerThermos();
      return;
    }
    if (advice.nextStation) {
      this.useStation(advice.nextStation, false);
    }
  }

  useStation(station: StationId, glideCamera = false): void {
    if (this.phase !== 'playing' || this.modalPauseLock || this.dialogueModeA) return;
    this.audio.unlock();
    this.activeStation = station;

    if (glideCamera || this.freeRoam.isCabPeekActive()) {
      this.freeRoam.glideToPreset(station);
    }

    if (station === 'grinder') {
      if (this.cup.bean) {
        this.showModeBCallout('Walter Roast', 'Lab Note', 'walter', '#10B981', 'Grounds are already dosed. Move to the Bunsen Boiler [2].');
        return;
      }
      if ((this.save.inventory[this.selectedBean] ?? 0) <= 0) {
        this.showModeBCallout('Jesse Drinkman', 'Low Stock', 'jesse', '#EF4444', 'Out of that roast! Open Pantry [I] to restock beans.');
        this.audio.getSfx()?.playDumpSludge();
        return;
      }
      this.save.inventory[this.selectedBean] -= 1;
      this.cup.bean = this.selectedBean;
      this.cup.water = (this.save.inventory[this.selectedWater] ?? 0) > 0 ? this.selectedWater : 'rv_water';
      if ((this.save.inventory[this.cup.water] ?? 0) > 0) {
        this.save.inventory[this.cup.water] -= 1;
      }
      this.walterRig.triggerAction('grind');
      this.grinder.triggerGrindPulse();
      this.particles.emitGrinderChaffBurst();
      this.audio.getSfx()?.playGrind();
      this.advanceTutorialIfNeeded('grinder');
    } else if (station === 'bunsen') {
      if (!this.cup.bean) {
        this.showModeBCallout('Walter Roast', 'Procedure Error', 'walter', '#F59E0B', 'Grind fresh coffee beans first [1] before lighting the Bunsen.');
        return;
      }
      if (this.cup.brewed) {
        this.showModeBCallout('Walter Roast', 'Lab Note', 'walter', '#10B981', 'Extraction complete. Add Milk [3], Reagent [4], or Serve [5].');
        return;
      }
      this.walterRig.triggerAction('boil');
      if (!this.boilerActive) {
        this.boilerActive = true;
        this.boilerTempC = 72;
        this.boilerSweetCuePlayed = false;
        this.boilerOverheatCuePlayed = false;
        this.particles.setBoilerActive(true);
        this.audio.getSfx()?.playBunsenIgnite();
      } else {
        this.stopBoilerExtraction();
      }
    } else if (station === 'milk') {
      if (!this.cup.brewed) {
        this.showModeBCallout('Walter Roast', 'Procedure Error', 'walter', '#F59E0B', 'Finish Bunsen extraction [2] before steaming milk.');
        return;
      }
      if (this.selectedMilk !== 'none') {
        if ((this.save.inventory[this.selectedMilk] ?? 0) <= 0) {
          this.showModeBCallout('Jesse Drinkman', 'Low Stock', 'jesse', '#EF4444', 'Fridge is dry on that milk! Restock in Pantry [I].');
          return;
        }
        this.save.inventory[this.selectedMilk] -= 1;
        this.cup.milk = this.selectedMilk;
        this.walterRig.triggerAction('steam');
        this.pipette.triggerMilkPulse();
        this.particles.emitMilkSteamPuff();
        this.particles.emitLiquidDropletArc(0.42, 1.38, -1.16, 0.74, 1.33, -0.74, 0xfff3dc, 12);
        this.rv.addBenchSpill(0.1);
        this.audio.getSfx()?.playMilkSteam();
      }
    } else if (station === 'pipette') {
      if (!this.cup.brewed) {
        this.showModeBCallout('Walter Roast', 'Procedure Error', 'walter', '#F59E0B', 'Brew the coffee base [2] before titrating reagents.');
        return;
      }
      if (this.selectedReagent === 'none') {
        this.showModeBCallout('Walter Roast', 'Pipette Rack', 'walter', '#9CA3AF', 'Select Chili-P, Blue Crysta-Syrup, or Ricin-amon on the bench selector.');
        return;
      }
      if (this.selectedReagent === 'blue_syrup' && this.blueSyrupStashed) {
        this.showModeBCallout('Walter Roast', 'Contraband Stashed', 'walter', '#F59E0B', 'Blue Crysta-Syrup is sealed under the floorboards. Tap [X] to un-stash it first.');
        return;
      }
      if ((this.save.inventory[this.selectedReagent] ?? 0) <= 0) {
        this.showModeBCallout('Jesse Drinkman', 'Low Stock', 'jesse', '#EF4444', 'Empty vial! Restock reagents in Pantry [I].');
        return;
      }
      this.save.inventory[this.selectedReagent] -= 1;
      if (this.cup.reagent !== this.selectedReagent) {
        this.cup.reagent = this.selectedReagent;
        this.cup.reagentDrops = 1;
      } else {
        this.cup.reagentDrops += 1;
      }
      if (this.selectedReagent === 'blue_syrup') {
        this.walterRig.triggerAction('pump_syrup');
        this.particles.emitLiquidDropletArc(0.84, 1.34, -0.84, 0.74, 1.33, -0.74, 0x00e5ff, 14);
      } else {
        this.walterRig.triggerAction('sprinkle_reagent');
        const spiceHex = this.selectedReagent === 'ricin_amon' ? 0xf59e0b : 0xef4444;
        this.particles.emitSpiceSprinkle(0.74, 1.44, -0.74, spiceHex, 18);
      }
      this.pipette.triggerDropPulse(this.selectedReagent);
      this.rv.triggerCupDroplet(this.selectedReagent);
      this.rv.addBenchSpill(0.08);
      this.audio.getSfx()?.playPipetteDrop();
      if (this.cup.reagent === 'blue_syrup') {
        this.customerQueue.triggerCupGlance(0.95);
        if (this.cup.reagentDrops === 2) {
          this.particles.emitBlueCremaBurst();
        }
      }
      this.advanceTutorialIfNeeded('pipette');
    } else if (station === 'edibles') {
      const edibleKey: EdibleId =
        this.save.unlockedItems.includes('crustless_sandwich') && this.save.inventory.crustless_sandwich > 0
          ? 'crustless_sandwich'
          : 'chili_brownie';
      if ((this.save.inventory[edibleKey] ?? 0) <= 0) {
        this.showModeBCallout('Jesse Drinkman', 'Empty Tray', 'jesse', '#EF4444', 'No edibles left on the tray. Restock in Pantry [I].');
        return;
      }
      this.save.inventory[edibleKey] -= 1;
      this.cup.edible = edibleKey;
      this.walterRig.triggerAction('edible');
      this.edibles.triggerServeOpen(edibleKey);
      this.audio.getSfx()?.playClick();
      if (edibleKey === 'chili_brownie') {
        this.customerQueue.restorePatience(25);
      }
    } else if (station === 'window') {
      this.serveCurrentCup();
    }

    this.rv.updateCupVisual({
      hasBean: Boolean(this.cup.bean),
      brewed: this.cup.brewed,
      burnt: this.cup.burntSludge,
      hasMilk: this.cup.milk !== 'none',
      reagent: this.cup.reagent,
    });
    this.emitSnapshot();
  }

  stopBoilerExtraction(): void {
    if (!this.boilerActive) return;
    this.boilerActive = false;
    this.particles.setBoilerActive(false);
    this.walterRig.triggerAction('pour_transfer');
    this.cup.brewed = true;
    this.cup.brewTempC = Math.round(this.boilerTempC * 10) / 10;
    this.cup.burntSludge = this.cup.brewTempC > 100;

    if (this.cup.burntSludge) {
      this.audio.getSfx()?.playDumpSludge();
      this.showModeBCallout('Walter Roast', 'Overheated', 'walter', '#EF4444', 'Exceeded 100C — Brown Sludge! Hit Dump Cup and start clean.');
    } else {
      this.bunsen.applySloshImpulse(0.45, 0.32);
      this.bunsen.triggerPourArc();
      this.particles.emitLiquidDropletArc(-0.24, 1.46, -1.24, 0.74, 1.33, -0.74, 0x3b1f0d, 16);
      this.rv.addBenchSpill(0.14);
      this.customerQueue.triggerCupGlance(0.9);
      const bounds = BalanceEngine.getSweetSpotBounds(this.save.companions);
      if (this.cup.brewTempC >= bounds.min && this.cup.brewTempC <= bounds.max) {
        this.audio.getSfx()?.playPipetteDrop();
      } else {
        this.audio.getSfx()?.playClick();
      }
      this.advanceTutorialIfNeeded('bunsen');
    }

    this.rv.updateCupVisual({
      hasBean: Boolean(this.cup.bean),
      brewed: this.cup.brewed,
      burnt: this.cup.burntSludge,
      hasMilk: this.cup.milk !== 'none',
      reagent: this.cup.reagent,
    });
    this.emitSnapshot();
  }

  dumpCup(): void {
    this.audio.unlock();
    this.walterRig.triggerAction('dump');
    this.audio.getSfx()?.playDumpSludge();
    this.boilerActive = false;
    this.boilerTempC = 72;
    this.particles.setBoilerActive(false);
    this.cup = createEmptyCup();
    this.edibles.clearPlacedEdible();
    this.rv.updateCupVisual({ hasBean: false, brewed: false, burnt: false, hasMilk: false, reagent: 'none' });
    this.emitSnapshot();
  }

  private serveCurrentCup(): void {
    if (!this.cup.brewed) {
      this.showModeBCallout('Walter Roast', 'Not Ready', 'walter', '#F59E0B', 'Grind [1] and Boil [2] a cup before serving at the window.');
      return;
    }

    // 1. Stage 4 Salamancafe Twins Priority Dual-Sync Serving!
    if (this.twinsPhase === 'waiting') {
      this.handleServeToTwins();
      return;
    }

    // 2. Stage 3 Jane Margo-latte Priority Window Visit!
    if (this.janeVisitRemaining > 0) {
      this.handleServeToJane();
      return;
    }

    // If a Street Runner is waiting and no boss is at the window, allow serving thermoses or prioritize active customer
    const activeEntity = this.customerQueue.getActive();
    if (!activeEntity && this.streetRunners.isActive()) {
      this.serveStreetRunnerThermos();
      return;
    }

    if (!activeEntity) {
      this.showModeBCallout('Jesse Drinkman', 'Empty Window', 'jesse', '#9CA3AF', 'Hang tight — next customer is walking up.');
      return;
    }

    const customer = activeEntity.snapshot;
    const evaluation = BalanceEngine.calculateCup({
      cup: this.cup,
      customer,
      stageId: this.save.currentStage,
      streak: this.streak,
      companions: this.save.companions,
      hypeFrenzyActive: this.hypeFrenzyRemaining > 0,
      deaHeat: this.save.deaHeat,
      gothicLatteBuffActive: this.gothicLatteCupsLeft > 0,
    });

    // Apply optional freshly-wiped bench hygiene bonus (+1.5% purity sheen, respects Chili-P 72% cap)
    if (this.benchCleanBonusActive && !evaluation.isBurntSludge) {
      const cap = this.cup.reagent === 'chili_p' ? 72.0 : 99.1;
      evaluation.purity = Math.min(cap, Math.round((evaluation.purity + 1.5) * 10) / 10);
      this.benchCleanBonusActive = false;
    }

    // Apply stats, Gothic Latte Art buff consumption, Ricin-amon freeze, & persistent DEA Heat
    if (this.gothicLatteCupsLeft > 0 && !evaluation.isBurntSludge) {
      this.gothicLatteCupsLeft = Math.max(0, this.gothicLatteCupsLeft - 1);
    }
    if (this.cup.reagent === 'ricin_amon' && !evaluation.isBurntSludge) {
      this.withdrawalFrozenRemaining = 20;
      this.showModeBCallout(
        'Walter Roast',
        'Ricin-amon Dust',
        'walter',
        '#F59E0B',
        'Spiced calm — customer withdrawal timers frozen for 20s! (+1.5 DEA Heat)'
      );
    }
    if (evaluation.heatDelta > 0) {
      this.addDeaHeat(evaluation.heatDelta);
    }

    // Stakeout (75%+ DEA Heat): serving Blue Crema carries a 15% risk of an instant Hank Spot Check!
    if (
      this.save.deaHeat >= 75 &&
      this.cup.reagent === 'blue_syrup' &&
      !this.deaManager.isActive() &&
      !this.eventDirector.isLocked() &&
      Math.random() < 0.15
    ) {
      this.eventDirector.requestInterrupt({ type: 'DEA_SPOT_CHECK', priority: 12 });
    }

    this.save.cash = Math.max(0, this.save.cash + evaluation.totalPayout);
    this.save.stats.totalCupsBrewed += 1;
    this.save.stats.totalCashEarned += evaluation.totalPayout;
    if (evaluation.purity > this.save.stats.highestPurity) {
      this.save.stats.highestPurity = evaluation.purity;
    }

    this.shiftCupsServed += 1;
    this.shiftPuritySum += evaluation.purity;
    if (evaluation.purity > this.shiftPeakPurity) this.shiftPeakPurity = evaluation.purity;
    this.shiftCashEarned += evaluation.totalPayout;
    this.shiftTipEarned += evaluation.tipBonus;

    // Turf dominance update
    const curTurf = this.save.turfByStage[this.save.currentStage] ?? 0;
    const nextTurf = Math.max(0, Math.min(100, Math.round((curTurf + evaluation.turfDelta) * 10) / 10));
    this.save.turfByStage[this.save.currentStage] = nextTurf;
    if (this.save.currentStage === 1) {
      this.krazyRig.setTurfPercent(nextTurf);
    }

    // Streak & animations
    if (!evaluation.isBurntSludge && !evaluation.tucoRage && evaluation.matchedOrder) {
      this.streak += 1;
      if (this.streak > this.save.stats.bestStreak) this.save.stats.bestStreak = this.streak;
      if (this.streak > 0 && this.streak % 5 === 0) {
        this.jesseRig.triggerFistPump();
      }
    } else {
      this.streak = 0;
    }

    if (evaluation.isPerfect99) {
      this.walterRig.triggerGloveSnap();
      this.particles.emitBlueCremaBurst(1.1, 1.35, -0.05);
      this.audio.getSfx()?.playCrystalline99();
    } else {
      this.walterRig.triggerAction('serve');
      if (evaluation.totalPayout > 0) {
        this.audio.getSfx()?.playCashRegister();
      } else {
        this.audio.getSfx()?.playDumpSludge();
      }
    }

    // Stage 1 Live Rival Competition: great pours can visibly poach a customer from Krazy Cake's queue!
    if (this.save.currentStage === 1 && !evaluation.isBurntSludge && evaluation.purity >= 72) {
      const avgPurity = this.shiftCupsServed > 0 ? this.shiftPuritySum / this.shiftCupsServed : evaluation.purity;
      this.rivalTraffic.tryPoachCustomer({
        avgPurity,
        streak: this.streak,
        rvQueueLength: this.customerQueue.getActive() ? 1 : 0,
        krazyQueueLength: this.rivalTraffic.getQueueLength(),
        krazyPromoActive: this.rivalTraffic.isPromoActive(),
        turfPercent: nextTurf,
      });
    }

    // Boss & Easter Egg Reactions
    if (customer.archetype === 'tuco' && activeEntity.tucoRig) {
      this.tucoBanner = null;
      this.audio.setThreatDucking(false);
      this.eventDirector.resolveActiveInterrupt();

      if (evaluation.tucoRage) {
        activeEntity.tucoRig.triggerFailReaction(({ shakeDuration, intensity }) => {
          this.trauma = Math.min(1, intensity);
          this.rv.applyTraumaImpulse(intensity * 1.35);
          this.bunsen.applySloshImpulse(1.5 * intensity, -1.2 * intensity);
          this.hitstopTimer = Math.min(0.06, shakeDuration * 0.16);
          this.audio.getSfx()?.playTucoSlam();
        });
        this.boilerDebuffRemaining = 15;
        this.showModeBCallout(
          'Tuco Salamancafe',
          'TASTE TEST FAILED',
          'tuco',
          '#EF4444',
          "WHAT IS THIS, CHILI POWDER?! I HATE CHILI POWDER! *Cracks Bunsen valve: -30% boiler speed for 15s, -8% Turf*"
        );
        this.customerQueue.dismissCurrent(true, 1.15);
      } else {
        this.save.stats.tucoTestsPassed += 1;
        this.hypeFrenzyRemaining = 10;
        activeEntity.tucoRig.triggerPassReaction(() => {
          this.audio.getSfx()?.playCashRegister();
          this.lowriderRig.triggerHop();
        });
        this.showModeBCallout(
          'Tuco Salamancafe',
          'TASTE TEST PASSED',
          'tuco',
          '#00E5FF',
          "TIGHT! TIGHT! TIGHT! Blue, yellow, pink — whatever man, keep bringing me that! (+$150, +10% Turf, 10s 2x Tip Hype!)"
        );
        this.customerQueue.dismissCurrent(false, 1.35);
      }
    } else if (customer.archetype === 'jolz_duminiki') {
      this.save.shiftsSinceJolz = 0;
      if (evaluation.purity >= 95.0 && !this.save.companions.includes('lilo_3d')) {
        this.save.companions.push('lilo_3d');
        this.syncVisualUnlocks();
        this.audio.getSfx()?.playVictoryFanfare();
        this.showModeADialogue({
          id: 'lilo-3d-unlock',
          mode: 'A',
          speaker: 'Jolz & Duminiki',
          role: "Barista's Respect (Klasik 3D Easter Egg)",
          portraitId: 'jolz',
          accentColor: '#00E5FF',
          text: "95%+ purity without a drop of Chili-P? That is true Klasik craft. Lilo 3D is curling up beside your Dashboard Stereo — Master Barista's Blessing widens your Bunsen sweet spot to 91C - 97C!",
          actionLabel: 'Welcome Lilo 3D',
        });
      } else {
        this.showModeBCallout(
          'Jolz & Duminiki',
          'Klasik Regulars',
          'jolz',
          '#38BDF8',
          evaluation.purity >= 95
            ? 'Still the cleanest double in the Southwest. Zero Heat!'
            : `Solid ${evaluation.purity.toFixed(1)}% cup! Hit 95.0%+ next time for a Klasik surprise.`
        );
      }
      this.customerQueue.dismissCurrent(false, 0.35);
    } else if (customer.archetype.startsWith('secret_')) {
      this.save.stats.secretNpcsServed += 1;
      activeEntity.secretRig?.triggerNodGreeting();
      this.showModeBCallout(
        customer.name,
        'BoostedByCaffeine Cameo',
        'secret',
        '#00E5FF',
        `*Chin-up nod* Clean pull. Keep the formula pure. (+$${evaluation.tipBonus} bonus tip, 0 Heat)`
      );
      this.customerQueue.dismissCurrent(false, 0.45);
    } else {
      this.customerQueue.dismissCurrent(evaluation.isBurntSludge, 0.25);
    }

    // Floating window payout tag projected from serving window
    this.emitWindowFloatingTag(
      evaluation.totalPayout > 0 ? `+$${evaluation.totalPayout}` : 'REJECTED',
      `${evaluation.purity.toFixed(1)}% · ${evaluation.gradeLabel}`,
      evaluation.tucoRage || evaluation.isBurntSludge
        ? '#EF4444'
        : evaluation.isPerfect99
          ? '#00E5FF'
          : '#10B981'
    );

    // Reset cup for next brew + smooth arced cup handoff to serving window
    this.rv.triggerCupServeTransfer();
    this.edibles.clearPlacedEdible();
    this.cup = createEmptyCup();
    this.rv.updateCupVisual({ hasBean: false, brewed: false, burnt: false, hasMilk: false, reagent: 'none' });
    this.advanceTutorialIfNeeded('window');

    // Check Stage Conquest / Shift Completion (Stages 1-4)
    if (nextTurf >= 100 && !this.save.freeplayMode) {
      if (this.save.currentStage === 1 && this.save.highestUnlockedStage < 2) {
        this.save.highestUnlockedStage = 2;
        this.krazyRig.setSlumped(true);
        this.audio.getSfx()?.playVictoryFanfare();
        this.finishShift(true, false, false);
      } else if (this.save.currentStage === 2 && this.save.highestUnlockedStage < 3) {
        this.save.part1Completed = true;
        this.save.highestUnlockedStage = 3;
        this.audio.getSfx()?.playVictoryFanfare();
        this.finishShift(true, true, false);
      } else if (this.save.currentStage === 3 && this.save.highestUnlockedStage < 4) {
        this.save.highestUnlockedStage = 4;
        this.audio.getSfx()?.playVictoryFanfare();
        this.finishShift(true, false, false);
      } else if (this.save.currentStage === 4 && !this.save.part2Completed) {
        this.save.part2Completed = true;
        this.audio.getSfx()?.playVictoryFanfare();
        this.finishShift(true, false, true);
      }
    } else if (this.shiftCupsServed >= this.shiftCupQuota && !this.save.freeplayMode) {
      this.finishShift(false, false, false);
    }

    SaveManager.save(this.save);
    this.emitSnapshot();
  }

  private addDeaHeat(delta: number): void {
    const nextHeat = Math.max(0, Math.min(100, Math.round((this.save.deaHeat + delta) * 10) / 10));
    this.save.deaHeat = nextHeat;
    this.deaManager.setHeatLevel(nextHeat, this.save.currentStage);

    if (nextHeat >= 100) {
      const impound = BalanceEngine.calculateImpoundResult(this.save.cash, this.save.hasHuell);
      this.save.cash = impound.remainingCash;
      this.save.deaHeat = impound.resetHeat;
      this.shiftRvImpounded = true;
      this.shiftImpoundSeizedCash += impound.seizedCash;
      this.deaManager.setHeatLevel(this.save.deaHeat, this.save.currentStage);
      this.audio.getSfx()?.playDeaSiren();
      triggerHaptic([80, 50, 80, 50, 120], this.save.settings.hapticsEnabled);
      this.emitWindowFloatingTag(`-$${impound.seizedCash}`, 'RV IMPOUNDED!', '#EF4444');
      this.showModeBCallout(
        'ASAC Hank Brew-der',
        'DEA RV IMPOUND (100% HEAT)',
        'hank',
        '#EF4444',
        `Feds impounded the Bounder! $${impound.seizedCash} seized (50% cash). DEA Heat reset to 40%.`
      );
    }
  }

  private handleServeToJane(): void {
    const dummyCust = {
      id: 'jane',
      name: 'Jane Margo-latte',
      archetype: 'jane' as CustomerArchetype,
      recipeId: 'blue_crema_latte' as const,
      recipeName: 'Gothic Pour',
      requiredMinPurity: 65,
      forbidsChiliP: false,
      wantsEdible: null,
      patience: 100,
      maxPatience: 26,
      isBoss: false,
      isRare: false,
      status: 'waiting' as const,
      stepIcons: ['ico-coffee-bean', 'ico-flask', 'ico-milk'],
    };
    const evalRes = BalanceEngine.calculateCup({
      cup: this.cup,
      customer: dummyCust,
      stageId: this.save.currentStage,
      streak: this.streak,
      companions: this.save.companions,
      hypeFrenzyActive: this.hypeFrenzyRemaining > 0,
      deaHeat: this.save.deaHeat,
    });

    this.rv.triggerCupServeTransfer();
    this.edibles.clearPlacedEdible();
    this.cup = createEmptyCup();
    this.rv.updateCupVisual({ hasBean: false, brewed: false, burnt: false, hasMilk: false, reagent: 'none' });
    this.walterRig.triggerAction('serve');

    if (evalRes.isBurntSludge || evalRes.purity < 65) {
      this.audio.getSfx()?.playDumpSludge();
      this.showModeBCallout(
        'Jane Margo-latte',
        'Unimpressed',
        'jane',
        '#EF4444',
        `Needs at least 65% purity for Gothic Latte Art (got ${evalRes.purity.toFixed(1)}%). Try another pour before she rides off!`
      );
      this.emitSnapshot();
      return;
    }

    this.janeVisitRemaining = 0;
    this.janeRig.setActive(false);
    this.gothicLatteCupsLeft = 5;
    this.save.cash += Math.max(45, evalRes.totalPayout);
    this.shiftCashEarned += Math.max(45, evalRes.totalPayout);
    this.audio.getSfx()?.playCrystalline99();
    this.eventDirector.resolveActiveInterrupt();
    this.emitWindowFloatingTag('GOTHIC LATTE ART', '+35% TIPS · 5 CUPS', '#C084FC');
    this.showModeBCallout(
      'Jane Margo-latte',
      'Gothic Latte Art Buff',
      'jane',
      '#C084FC',
      'Clean pour, chemist. Next 5 cups earn +35% tips and -25% withdrawal decay — Jesse is back at full speed!'
    );
    SaveManager.save(this.save);
    this.emitSnapshot();
  }

  private handleServeToTwins(): void {
    const dummyTwinsCust = {
      id: 'twins',
      name: 'Salamancafe Twins',
      archetype: 'twins_left' as CustomerArchetype,
      recipeId: 'blue_crema_latte' as const,
      recipeName: 'Twin Sync Pour',
      requiredMinPurity: 80,
      forbidsChiliP: true,
      wantsEdible: null,
      patience: 100,
      maxPatience: 30,
      isBoss: true,
      isRare: false,
      status: 'waiting' as const,
      stepIcons: ['ico-coffee-bean', 'ico-flask', 'ico-blue-crystal'],
    };
    const evalRes = BalanceEngine.calculateCup({
      cup: this.cup,
      customer: dummyTwinsCust,
      stageId: this.save.currentStage,
      streak: this.streak,
      companions: this.save.companions,
      hypeFrenzyActive: false,
      deaHeat: this.save.deaHeat,
    });
    const hadChili = this.cup.reagent === 'chili_p';

    this.rv.triggerCupServeTransfer();
    this.edibles.clearPlacedEdible();
    this.cup = createEmptyCup();
    this.rv.updateCupVisual({ hasBean: false, brewed: false, burnt: false, hasMilk: false, reagent: 'none' });
    this.walterRig.triggerAction('serve');

    if (this.twinsCupsServed === 0) {
      this.twinsCupsServed = 1;
      this.twinsFirstCupPurity = evalRes.purity;
      this.twinsFirstCupHadChili = hadChili;
      this.twinsSyncRemaining = 5.0;
      this.audio.getSfx()?.playPipetteDrop();
      this.emitWindowFloatingTag('TWIN 1/2 SERVED', '5.0s SYNC WINDOW!', '#E2E8F0');
      this.showModeBCallout(
        'Salamancafe Twins',
        'SYNC WINDOW OPEN (5.0s)',
        'twins',
        '#E2E8F0',
        `Cup 1 delivered (${evalRes.purity.toFixed(1)}%). Serve the SECOND identical 80%+ cup within 5.0 seconds!`
      );
      this.emitSnapshot();
      return;
    }

    // Second cup served — evaluate Dual-Sync!
    const syncElapsed = Math.max(0, 5.0 - this.twinsSyncRemaining);
    const result = BalanceEngine.evaluateTwinsDualSync({
      firstCupPurity: this.twinsFirstCupPurity,
      secondCupPurity: evalRes.purity,
      elapsedBetweenCupsSec: syncElapsed,
      hadChiliP: this.twinsFirstCupHadChili || hadChili,
      hadBurnt: evalRes.isBurntSludge,
    });
    this.resolveTwinsEncounter(result.passed, result.cashReward, result.turfDelta);
  }

  private resolveTwinsEncounter(passed: boolean, cashBonus: number, turfDelta: number): void {
    this.audio.setThreatDucking(false);
    this.twinsSyncRemaining = 0;
    this.twinsCupsServed = 0;
    const curTurf = this.save.turfByStage[this.save.currentStage] ?? 0;
    const nextTurf = Math.max(0, Math.min(100, Math.round((curTurf + turfDelta) * 10) / 10));
    this.save.turfByStage[this.save.currentStage] = nextTurf;

    if (passed) {
      this.save.cash += cashBonus;
      this.shiftCashEarned += cashBonus;
      this.save.stats.twinsSyncPassed += 1;
      this.twinsPhase = 'departing';
      this.twinsPhaseTimer = 2.4;
      this.twinsRig.setFormationState('departing', 0);
      this.audio.getSfx()?.playCrystalline99();
      this.emitWindowFloatingTag(`+$${cashBonus}`, `+${turfDelta}% TURF · TWINS SATISFIED`, '#00E5FF');
      this.showModeBCallout(
        'Salamancafe Twins',
        'DUAL SYNC PASSED',
        'twins',
        '#00E5FF',
        `*Twin silent nods.* Both silver cups accepted simultaneously. (+$${cashBonus}, +${turfDelta}% Turf)`
      );
      this.eventDirector.resolveActiveInterrupt();

      if (nextTurf >= 100 && this.save.currentStage === 4 && !this.save.part2Completed && !this.save.freeplayMode) {
        this.save.part2Completed = true;
        this.audio.getSfx()?.playVictoryFanfare();
        this.finishShift(true, false, true);
      }
    } else {
      this.twinsPhase = 'axe_slam';
      this.twinsPhaseTimer = 1.6;
      this.twinsRig.setFormationState('axe_slam', 0);
      this.trauma = 0.96;
      this.rv.applyTraumaImpulse(1.65);
      this.bunsen.applySloshImpulse(1.8, -1.4);
      this.hitstopTimer = 0.065;
      this.audio.getSfx()?.playTamperAxeSlam();
      triggerHaptic([120, 40, 120], this.save.settings.hapticsEnabled);
      this.customerQueue.dismissCurrent(true, 0);
      this.emitWindowFloatingTag('SILVER TAMPER-AXE', `${turfDelta}% TURF · QUEUE WIPED`, '#EF4444');
      this.showModeBCallout(
        'Salamancafe Twins',
        'DUAL SYNC FAILED',
        'twins',
        '#EF4444',
        `*CLANG!* The Silver Tamper-Axe splits the window sill! Shoppers scatter in terror (${turfDelta}% Turf).`
      );
    }

    SaveManager.save(this.save);
    this.emitSnapshot();
  }

  serveStreetRunnerThermos(): void {
    if (!this.streetRunners.isActive()) return;
    if (!this.cup.brewed || this.cup.burntSludge) {
      this.showModeBCallout(
        'Jesse Drinkman',
        'Express Curb',
        'jesse',
        '#F59E0B',
        'Brew a fresh cup first [1 -> 2], then click the bike at the Side Express Curb!'
      );
      return;
    }
    const res = this.streetRunners.fillOneThermos();
    this.rv.triggerCupServeTransfer();
    this.edibles.clearPlacedEdible();
    this.walterRig.triggerAction('serve');
    this.cup = createEmptyCup();
    this.rv.updateCupVisual({ hasBean: false, brewed: false, burnt: false, hasMilk: false, reagent: 'none' });

    this.save.cash += res.cashBonus;
    this.shiftCashEarned += res.cashBonus;
    this.audio.getSfx()?.playCashRegister();

    if (res.completed) {
      const curTurf = this.save.turfByStage[this.save.currentStage] ?? 0;
      this.save.turfByStage[this.save.currentStage] = Math.min(100, Math.round((curTurf + res.turfSpike) * 10) / 10);
      this.emitWindowFloatingTag(`+$${res.cashBonus}`, `EXPRESS BURST +${res.turfSpike.toFixed(1)}% TURF`, '#00E5FF');
      this.showModeBCallout(
        'Jesse Drinkman',
        'Express Curb Out',
        'jesse',
        '#10B981',
        `2-cup Express Curb burst loaded! +$${res.cashBonus} & +${res.turfSpike.toFixed(1)}% flat Turf Dominance!`
      );
    } else {
      this.emitWindowFloatingTag(`+$${res.cashBonus}`, 'EXPRESS CUP 1/2 LOADED', '#F59E0B');
    }

    SaveManager.save(this.save);
    this.emitSnapshot();
  }

  private handleCustomerWalkout(lost: { name: string; archetype: CustomerArchetype }): void {
    this.shiftWalkouts += 1;
    this.streak = 0;
    const pen = BalanceEngine.calculateWalkoutTurfPenalty(this.save.currentStage);
    const cur = this.save.turfByStage[this.save.currentStage] ?? 0;
    this.save.turfByStage[this.save.currentStage] = Math.max(0, Math.round((cur - pen) * 10) / 10);

    if (lost.archetype === 'tuco') {
      this.tucoBanner = null;
      this.audio.setThreatDucking(false);
      this.eventDirector.resolveActiveInterrupt();
    }

    this.showModeBCallout('Jesse Drinkman', 'Customer Walkout', 'jesse', '#EF4444', `${lost.name} got the shakes and bounced! (-${pen.toFixed(1)}% Turf)`);
    this.emitSnapshot();
  }

  private finishShift(stageConquered: boolean, part1Victory: boolean, part2Victory = false): void {
    const territory = getTerritoryById(this.save.currentStage);
    const pushback = stageConquered ? 0 : territory.shiftPushback;
    const curTurf = this.save.turfByStage[this.save.currentStage] ?? 0;
    const turfAfter = Math.max(0, Math.min(100, Math.round((curTurf - pushback) * 10) / 10));
    this.save.turfByStage[this.save.currentStage] = turfAfter;
    this.save.shiftsSinceJolz += 1;

    // Overnight DEA Heat cooldown (-8.0 per shift)
    const heatBefore = this.save.deaHeat;
    const heatAfter = BalanceEngine.applyOvernightHeatDecay(heatBefore);
    const heatDecay = Math.round((heatBefore - heatAfter) * 10) / 10;
    this.save.deaHeat = heatAfter;
    this.deaManager.setHeatLevel(heatAfter, this.save.currentStage);

    this.shiftSummary = {
      shiftNumber: this.save.shiftNumber,
      stageId: this.save.currentStage,
      stageName: territory.name,
      cupsServed: this.shiftCupsServed,
      walkouts: this.shiftWalkouts,
      averagePurity: this.shiftCupsServed > 0 ? Math.round((this.shiftPuritySum / this.shiftCupsServed) * 10) / 10 : 0,
      peakPurity: this.shiftPeakPurity,
      cashEarned: this.shiftCashEarned,
      tipBonusEarned: this.shiftTipEarned,
      turfBefore: this.shiftTurfStart,
      turfAfter,
      rivalPushback: pushback,
      stageConquered,
      part1Victory,
      part2Victory,
      deaHeatBefore: this.shiftHeatStart,
      deaHeatAfter: heatAfter,
      rvImpounded: this.shiftRvImpounded,
      impoundSeizedCash: this.shiftImpoundSeizedCash,
    };

    this.save.shiftNumber += 1;
    SaveManager.save(this.save);
    this.setPhase(part1Victory || part2Victory ? 'victory' : 'manifest');
  }

  startNextShift(targetStageId?: number): void {
    if (targetStageId && targetStageId <= this.save.highestUnlockedStage) {
      this.syncStageWorld(targetStageId);
    }
    this.beginShift();
    this.setPhase('playing');
  }

  enterFreeplay(): void {
    this.save.freeplayMode = true;
    this.save.highestUnlockedStage = Math.max(this.save.highestUnlockedStage, 4);
    SaveManager.save(this.save);
    this.beginShift();
    this.setPhase('playing');
    this.showModeBCallout(
      'Jesse Drinkman',
      'Freeplay Active',
      'jesse',
      '#00E5FF',
      'Freeplay unlocked across Stages 1-4! Chase 99.1% streaks, outsmart the Twins, and stack cash for Part 3.'
    );
  }

  travelToStage(stageId: number): boolean {
    if (stageId < 1 || stageId > 4) return false; // Stages 5-8 locked for Parts 3-4
    if (stageId > this.save.highestUnlockedStage && !this.save.freeplayMode) return false;
    this.syncStageWorld(stageId);
    this.beginShift();
    SaveManager.save(this.save);
    this.emitSnapshot();
    return true;
  }

  restockIngredient(id: keyof PantryInventory): boolean {
    const spec = getIngredientById(id);
    if (!spec) return false;
    if (this.save.cash < spec.restockCost) return false;
    this.save.cash -= spec.restockCost;
    this.save.inventory[id] = Math.min(spec.maxStock, (this.save.inventory[id] ?? 0) + spec.restockAmount);
    this.audio.getSfx()?.playCashRegister();
    SaveManager.save(this.save);
    this.emitSnapshot();
    return true;
  }

  purchaseUpgrade(upgradeId: string): boolean {
    const upg = UPGRADES.find((u) => u.id === upgradeId);
    if (!upg) return false;
    if (this.save.unlockedItems.includes(upg.id) || (upg.companionId && this.save.companions.includes(upg.companionId))) {
      return false;
    }
    if (this.save.cash < upg.cost) return false;

    this.save.cash -= upg.cost;
    if (upg.companionId) {
      this.save.companions.push(upg.companionId);
    } else {
      this.save.unlockedItems.push(upg.id);
      if (upg.grantsInventoryKey && upg.grantsInventoryQty) {
        const key = upg.grantsInventoryKey as keyof PantryInventory;
        this.save.inventory[key] = (this.save.inventory[key] ?? 0) + upg.grantsInventoryQty;
      }
    }
    this.syncVisualUnlocks();
    this.audio.getSfx()?.playCashRegister();
    SaveManager.save(this.save);
    this.emitSnapshot();
    return true;
  }

  setStereoStation(station: StereoStationId): void {
    this.audio.unlock();
    this.save.activeStereoStation = station;
    this.syncAudioSettings();
    SaveManager.save(this.save);
    this.emitSnapshot();
  }

  updateSettings(patch: Partial<SaveDataV1['settings']>): void {
    this.save.settings = { ...this.save.settings, ...patch };
    this.syncAudioSettings();
    this.walterRig.setOutfit(this.save.settings.walterOutfit);
    if (patch.graphicsPreset) {
      document.body.classList.toggle('gfx-low', patch.graphicsPreset === 'LOW');
      setProceduralDetailPreset(patch.graphicsPreset);
      this.fpsMonitor.resetWatchdog();
      this.fpsMonitor.resetDynamicResolution();
      this.worldComposer.configureShadows(patch.graphicsPreset);
      this.rv.setQualityPreset(patch.graphicsPreset);
      this.bunsen.setPracticalLightEnabled(patch.graphicsPreset !== 'LOW');
      this.volumetrics.setQualityPreset(patch.graphicsPreset);
      this.particles.setActiveCount(GRAPHICS_PRESETS[patch.graphicsPreset].particleCount);
      this.rendererBundle?.applyPreset(patch.graphicsPreset, this.worldComposer.getSunLight());
      this.rendererBundle?.setResolutionScale(1.0);
      const cfg = GRAPHICS_PRESETS[patch.graphicsPreset];
      this.worldComposer.setShadowMapSize(cfg.shadowMapSize);
      this.worldComposer.setClutterScale(cfg.clutterScale);
      this.syncStageWorld(this.save.currentStage);
    }
    if (typeof patch.bloomEnabled === 'boolean') {
      this.rendererBundle?.setBloomEnabled(patch.bloomEnabled);
    }
    if (typeof patch.vignetteEnabled === 'boolean') {
      this.rendererBundle?.setVignetteEnabled(patch.vignetteEnabled);
    }
    if (typeof patch.aoEnabled === 'boolean') {
      this.rendererBundle?.setAoEnabled(patch.aoEnabled);
    }
    if (typeof patch.ssrEnabled === 'boolean') {
      this.rendererBundle?.setSsrEnabled(patch.ssrEnabled);
    }
    if (typeof patch.colorGradingEnabled === 'boolean') {
      this.rendererBundle?.setColorGradingEnabled(patch.colorGradingEnabled);
    }
    if (typeof patch.filmGrainEnabled === 'boolean') {
      this.rendererBundle?.setFilmGrainEnabled(patch.filmGrainEnabled);
    }
    if (typeof patch.dofEnabled === 'boolean') {
      this.rendererBundle?.setDofEnabled(patch.dofEnabled);
    }
    if (typeof patch.volumetricsEnabled === 'boolean') {
      this.volumetrics.setEnabled(patch.volumetricsEnabled);
    }
    if (typeof patch.dynamicResEnabled === 'boolean' && !patch.dynamicResEnabled) {
      this.fpsMonitor.resetDynamicResolution();
      this.rendererBundle?.setResolutionScale(1.0);
    }
    SaveManager.save(this.save);
    this.emitSnapshot();
  }

  advanceModeADialogue(): void {
    this.audio.getSfx()?.playClick();
    this.dialogueModeA = null;
    this.jesseRig.setTutorialCue(false, false);
    this.raycaster?.setEnabled(this.phase === 'playing' && !this.modalPauseLock);
    this.emitSnapshot();
  }

  skipTutorial(): void {
    this.tutorial.skip();
    this.save.tutorialCompleted = true;
    this.dialogueModeA = null;
    this.jesseRig.setTutorialCue(false, false);
    this.raycaster?.setEnabled(this.phase === 'playing' && !this.modalPauseLock);
    SaveManager.save(this.save);
    this.emitSnapshot();
  }

  private advanceTutorialIfNeeded(station: StationId): void {
    if (!this.tutorial.isActive()) return;
    const nextStep = this.tutorial.onStationUsed(station);
    if (nextStep) {
      this.showModeADialogue(nextStep.dialogue);
      this.jesseRig.setTutorialCue(true, true);
    } else if (!this.tutorial.isActive()) {
      this.save.tutorialCompleted = true;
      this.jesseRig.setTutorialCue(false, false);
      SaveManager.save(this.save);
    }
  }

  private showModeADialogue(msg: DialogueMessage): void {
    this.dialogueModeA = msg;
    this.raycaster?.setEnabled(false);
    this.emitSnapshot();
  }

  private showModeBCallout(speaker: string, role: string, portraitId: string, accentColor: string, text: string): void {
    this.dialogueModeB = {
      id: `callout-${Date.now()}`,
      mode: 'B',
      speaker,
      role,
      portraitId,
      accentColor,
      text,
      durationSec: 3.6,
    };
    this.dialogueModeBTimer = 3.6;
    this.emitSnapshot();
  }

  private executeTucoCutIn(): void {
    this.audio.setThreatDucking(true);
    this.audio.getSfx()?.playLowriderHorn();
    this.lowriderRig.triggerHop();
    this.tucoBanner = 'TUCO TASTE TEST — >=75% PURITY · ZERO CHILI-P!';
    this.customerQueue.spawnCustomer({
      stageId: this.save.currentStage,
      unlockedItems: this.save.unlockedItems,
      archetype: 'tuco',
    });
    this.showModeBCallout(
      'Tuco Salamancafe',
      'CUT-IN TASTE TEST',
      'tuco',
      '#EF4444',
      "Hey! Move aside! Let's see what you're cooking, old man. At least 75% pure — and NO CHILI POWDER!"
    );
    this.emitSnapshot();
  }

  private executeBellRush(): void {
    this.audio.setThreatDucking(true);
    this.audio.getSfx()?.playTioBellRush();
    triggerHaptic([40, 40, 40, 40, 40], this.save.settings.hapticsEnabled);
    this.tioRig.triggerBellDing();
    this.bellRushRemaining = 12;
    this.showModeBCallout(
      'Tio Salaman-café',
      'BRASS BELL RUSH (12s)',
      'tio',
      '#F59E0B',
      '*DING! DING! DING!* Withdrawal decay DOUBLED for 12s! Tio Cortados boil 50% faster during the rush!'
    );
    this.emitSnapshot();
  }

  private executeJaneVisit(): void {
    this.audio.getSfx()?.playJaneMotoRev();
    this.janeVisitRemaining = 26;
    this.janeRig.setActive(true);
    this.showModeBCallout(
      'Jane Margo-latte',
      'MOTORCYCLE VISIT (26s)',
      'jane',
      '#C084FC',
      'Jesse is distracted chatting with Jane! Serve her a clean >=65% cup for Gothic Latte Art (+35% tips, 5 cups).'
    );
    this.emitSnapshot();
  }

  private executeDeaSpotCheck(): void {
    const hasStrayCat = this.save.companions.includes('junkyard_cat');
    this.audio.setThreatDucking(true);
    this.audio.getSfx()?.playDeaSiren();
    triggerHaptic([60, 40, 60], this.save.settings.hapticsEnabled);
    this.deaManager.startSpotCheck(hasStrayCat);
    const blueExposed = this.isBlueSyrupExposed();
    this.floorboardStash.setUrgentHighlight(blueExposed);
    this.showModeBCallout(
      'ASAC Hank Brew-der',
      hasStrayCat ? 'DEA SPOT CHECK (+5s STRAY CAT WARNING)' : 'DEA SPOT CHECK INBOUND',
      'hank',
      '#EF4444',
      blueExposed
        ? 'Hank is walking toward the window! Press [X] or click the Floorboard Hatch to stash Blue Crysta-Syrup!'
        : 'Hank is inspecting the window! Contraband is safely stashed — keep brewing clean.'
    );
    this.emitSnapshot();
  }

  private executeBurnerPhoneWarning(): void {
    this.audio.setThreatDucking(true);
    this.audio.getSfx()?.playBurnerPhoneBuzz();
    triggerHaptic([50, 30, 50, 30, 50], this.save.settings.hapticsEnabled);
    this.burnerPhone.setVisible(true);
    this.burnerPhone.setRinging(true);
    this.burnerPhoneCountdown = 10;
    this.burnerPhoneAnswered = false;
    this.showModeBCallout(
      'RV Burner Phone',
      '1 MINUTE WARNING (10s PREP)',
      'twins',
      '#EF4444',
      'Burner flip-phone buzzing on the window frame! Tap [B] to answer and prep TWO identical 80%+ cups!'
    );
    this.emitSnapshot();
  }

  private isBlueSyrupExposed(): boolean {
    return (
      !this.blueSyrupStashed &&
      this.save.unlockedItems.includes('blue_syrup') &&
      (this.save.inventory.blue_syrup > 0 || this.cup.reagent === 'blue_syrup')
    );
  }

  private handleBlueJarClick(): void {
    const now = performance.now();
    if (now - this.blueJarLastClick > 2600) {
      this.blueJarClicks = 0;
    }
    this.blueJarLastClick = now;
    this.blueJarClicks += 1;
    this.audio.getSfx()?.playPipetteDrop();
    if (this.blueJarClicks >= 7) {
      this.blueJarClicks = 0;
      this.save.usedDevTools = true;
      SaveManager.save(this.save);
      this.callbacks.onBlueJarTrigger();
    }
  }

  private handleDesertSproutClick(): void {
    if (!this.desertSproutActive) return;
    this.desertSproutActive = false;
    this.secretCats.setDesertSproutVisible(false);
    if (!this.save.companions.includes('pixelilo')) {
      this.save.companions.push('pixelilo');
      this.syncVisualUnlocks();
      this.audio.getSfx()?.playPixeliloChime();
      this.showModeADialogue({
        id: 'pixelilo-unlock',
        mode: 'A',
        speaker: 'Pixelilo',
        role: "Lilo's Garden Easter Egg",
        portraitId: 'pixelilo',
        accentColor: '#00E5FF',
        text: "You spotted the Desert Sprout! Pixelilo hopped onto the RV windowsill. Cozy Aura slows customer withdrawal decay by 10% and adds +10% tips on clean non-Blue Crema orders.",
        actionLabel: 'Pet Pixelilo',
      });
      SaveManager.save(this.save);
      this.emitSnapshot();
    }
  }

  // === DEV CHEAT DRAWER ACTIONS (7-Click Blue Jar / HEISENBREW) ===

  devAction(action: string, payload?: string): void {
    this.save.usedDevTools = true;
    this.audio.unlock();

    switch (action) {
      case 'add_cash':
        this.save.cash += 500;
        this.audio.getSfx()?.playCashRegister();
        break;
      case 'refill_stock':
        (Object.keys(this.save.inventory) as (keyof PantryInventory)[]).forEach((k) => {
          const spec = getIngredientById(k);
          this.save.inventory[k] = spec?.maxStock ?? 30;
        });
        this.save.unlockedItems = Array.from(
          new Set([
            ...this.save.unlockedItems,
            'distilled_h2o',
            'cartel_reserve',
            'madrigal_origin',
            'blue_syrup',
            'ricin_amon',
            'crustless_sandwich',
          ])
        );
        this.syncVisualUnlocks();
        break;
      case 'set_turf_95':
        this.save.turfByStage[this.save.currentStage] = 95;
        this.save.highestUnlockedStage = Math.max(this.save.highestUnlockedStage, 4);
        if (this.save.currentStage === 1) this.krazyRig.setTurfPercent(95);
        break;
      case 'jump_stage_1':
        this.syncStageWorld(1);
        this.beginShift();
        break;
      case 'jump_stage_2':
        this.save.highestUnlockedStage = Math.max(this.save.highestUnlockedStage, 2);
        this.syncStageWorld(2);
        this.beginShift();
        break;
      case 'jump_stage_3':
        this.save.highestUnlockedStage = Math.max(this.save.highestUnlockedStage, 3);
        this.syncStageWorld(3);
        this.beginShift();
        break;
      case 'jump_stage_4':
        this.save.highestUnlockedStage = Math.max(this.save.highestUnlockedStage, 4);
        this.syncStageWorld(4);
        this.beginShift();
        break;
      case 'unlock_stage_3_4':
        this.save.highestUnlockedStage = 4;
        this.save.part1Completed = true;
        break;
      case 'unlock_all_dev':
        this.save = applyDevFullUnlock(this.save);
        this.tutorial.skip();
        this.syncVisualUnlocks();
        if (this.save.currentStage === 1) this.krazyRig.setTurfPercent(100);
        this.audio.getSfx()?.playCrystalline99();
        if (this.phase === 'playing') {
          this.showModeBCallout(
            'BoostedByCaffeine QA',
            'DEV SANDBOX UNLOCKED',
            'walter',
            '#00E5FF',
            'All territories (Stages 1-4 at 100% turf), gear, max pantry stock, 5 companions, and $5,000 unlocked.'
          );
        }
        break;
      case 'set_heat': {
        const val = Number(payload ?? '55');
        this.save.deaHeat = Math.max(0, Math.min(100, Number.isFinite(val) ? val : 55));
        this.deaManager.setHeatLevel(this.save.deaHeat, this.save.currentStage);
        break;
      }
      case 'spawn_hank':
        this.eventDirector.requestInterrupt({ type: 'DEA_SPOT_CHECK', priority: 12 }, true);
        break;
      case 'toggle_stash':
        this.toggleFloorboardStash();
        break;
      case 'trigger_bell_rush':
        this.eventDirector.requestInterrupt({ type: 'BELL_RUSH', priority: 9 }, true);
        break;
      case 'spawn_jane':
        this.eventDirector.requestInterrupt({ type: 'JANE_VISIT', priority: 8 }, true);
        break;
      case 'trigger_twins':
        this.eventDirector.requestInterrupt({ type: 'BURNER_PHONE', priority: 14 }, true);
        break;
      case 'spawn_tuco':
        this.eventDirector.requestInterrupt({ type: 'TUCO_TASTE_TEST', priority: 10 }, true);
        break;
      case 'spawn_runner':
        this.streetRunners.spawnRunner((payload as StreetRunnerId) || 'batcher', this.save.currentStage);
        break;
      case 'spawn_jolz':
        this.customerQueue.spawnCustomer({
          stageId: this.save.currentStage,
          unlockedItems: this.save.unlockedItems,
          archetype: 'jolz_duminiki',
        });
        break;
      case 'spawn_secret':
        this.customerQueue.spawnCustomer({
          stageId: this.save.currentStage,
          unlockedItems: this.save.unlockedItems,
          archetype: (payload as CustomerArchetype) || 'secret_hiker',
        });
        break;
      case 'spawn_sprout':
        this.desertSproutActive = true;
        this.secretCats.setDesertSproutVisible(true);
        this.showModeBCallout('Desert Sprout', 'Easter Egg Spotted', 'pixelilo', '#00E5FF', 'A glowing pixel flower sprouted outside the serving window — click it to unlock Pixelilo!');
        break;
      case 'trigger_krazy_promo':
        if (this.save.currentStage === 1) {
          this.rivalTraffic.triggerPromoNow();
        }
        break;
      case 'poach_customer':
        if (this.save.currentStage === 1) {
          this.rivalTraffic.tryPoachCustomer(
            {
              avgPurity: 95,
              streak: 4,
              rvQueueLength: 0,
              krazyQueueLength: this.rivalTraffic.getQueueLength(),
              krazyPromoActive: false,
              turfPercent: this.save.turfByStage[1] ?? 20,
            },
            true
          );
        }
        break;
      case 'unlock_companions':
        this.save.companions = ['cartel_tortoise', 'junkyard_cat', 'coyote_pup', 'pixelilo', 'lilo_3d'];
        this.syncVisualUnlocks();
        break;
      case 'test_mode_a':
        this.showModeADialogue({
          id: `dev-a-${Date.now()}`,
          mode: 'A',
          speaker: 'Walter Roast',
          role: 'Chemistry Protocol',
          portraitId: 'walter',
          accentColor: '#10B981',
          text: 'Respect the chemistry. Exact 94.0C extraction with Madrigal Pure-Origin, Distilled H2O, and 2 drops of Blue Crysta-Syrup yields 99.1% purity and a 4.31x multiplier.',
          actionLabel: 'Understood',
        });
        break;
      case 'test_mode_b':
        this.showModeBCallout('Jesse Drinkman', 'Live Callout Check', 'jesse', '#00E5FF', 'Yeah science! Mode B callout stays completely non-blocking over the 3D lab.');
        break;
      case 'trigger_victory':
        this.save.turfByStage[2] = 100;
        this.save.currentStage = 2;
        this.save.part1Completed = true;
        this.save.highestUnlockedStage = Math.max(this.save.highestUnlockedStage, 3);
        this.finishShift(true, true, false);
        break;
      case 'preview_part2_victory':
        this.save.turfByStage[4] = 100;
        this.save.currentStage = 4;
        this.save.part2Completed = true;
        this.finishShift(true, false, true);
        break;
      case 'preview_credits':
        this.setPhase('credits');
        break;
      case 'reset_clean':
        this.save = SaveManager.reset();
        this.blueSyrupStashed = false;
        this.syncStageWorld(1);
        this.syncVisualUnlocks();
        this.syncAudioSettings();
        this.beginShift();
        this.setPhase('playing');
        break;
    }

    SaveManager.save(this.save);
    this.emitSnapshot();
  }

  private emitWindowFloatingTag(text: string, subtext: string, color: string): void {
    this._projVec.copy(this._windowAnchor).project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    const x = (this._projVec.x * 0.5 + 0.5) * rect.width;
    const y = (-this._projVec.y * 0.5 + 0.5) * rect.height;
    this.callbacks.onFloatingTag({
      id: this.floatingTagId++,
      text,
      subtext,
      color,
      x: Math.max(180, Math.min(rect.width - 180, x)),
      y: Math.max(120, Math.min(rect.height - 160, y)),
    });
  }

  // === MAIN IMPERATIVE 60FPS SIMULATION LOOP ===

  private tickFrame(): void {
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    const dt = Math.min(rawDt, 0.05); // Clamped dt <= 0.05s
    this.elapsed += dt;
    const canAutoDowngrade =
      this.phase === 'playing' &&
      this.save.settings.graphicsPreset !== 'LOW' &&
      !this.rendererBundle?.isSoftwareGl;
    this.fpsMonitor.sample(rawDt, canAutoDowngrade);

    const simActive = this.phase === 'playing' && !this.modalPauseLock && !this.dialogueModeA;

    // 2-second rolling Dynamic Resolution controller (0.72..1.00, 2.5s hysteresis)
    const nextResScale = this.fpsMonitor.updateDynamicResolution(
      rawDt,
      this.save.settings.dynamicResEnabled && !this.rendererBundle?.isSoftwareGl,
      simActive
    );
    this.rendererBundle?.setResolutionScale(nextResScale);

    // Hitstop brief freeze on heavy impact (rendering + shake still tick!)
    let simDt = dt;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      simDt = 0;
    }

    // 1. Camera Choreography (Heroic 3/4 Title Vista vs Free-Roam RV Cabin)
    if (this.phase === 'title') {
      const sway = Math.sin(this.elapsed * 0.24);
      this._camTargetPos.set(8.6 + sway * 0.75, 2.95 + Math.sin(this.elapsed * 0.36) * 0.12, 6.2 - sway * 0.55);
      this._camTargetLook.set(1.7, 1.52, -1.2);
      const k = 1 - Math.exp(-3.2 * dt);
      this.camPos.lerp(this._camTargetPos, k);
      this.camLook.lerp(this._camTargetLook, k);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.walterRig.group.visible = false;
    } else if (this.phase === 'credits') {
      const orbitAngle = this.elapsed * 0.16 + 0.65;
      const radius = 8.8;
      this._camTargetPos.set(
        Math.cos(orbitAngle) * radius,
        3.15 + Math.sin(this.elapsed * 0.4) * 0.25,
        Math.sin(orbitAngle) * radius
      );
      this._camTargetLook.set(0.4, 1.55, -0.5);
      const k = 1 - Math.exp(-3.2 * dt);
      this.camPos.lerp(this._camTargetPos, k);
      this.camLook.lerp(this._camTargetLook, k);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.walterRig.group.visible = false;
    } else {
      const roam = this.freeRoam.update(dt, this.camera, simActive);
      this.walterRig.setWalkMotion(roam.walkSpeedNorm, roam.bobPhase);
      this.walterRig.group.visible = this.phase === 'playing' && !roam.cabPeekActive;

      // Feed camera rotational velocity into Walter's 1st-person gloved hands for tactile sway inertia
      this._camEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');
      if (this.hasPrevCamEuler && dt > 0.0001) {
        let dYaw = this._camEuler.y - this.prevCamYaw;
        if (dYaw > Math.PI) dYaw -= Math.PI * 2;
        if (dYaw < -Math.PI) dYaw += Math.PI * 2;
        const dPitch = this._camEuler.x - this.prevCamPitch;
        this.walterRig.setLookVelocity(dYaw / dt, dPitch / dt);
      }
      this.prevCamYaw = this._camEuler.y;
      this.prevCamPitch = this._camEuler.x;
      this.hasPrevCamEuler = true;
    }

    // Trauma-squared decaying camera shake (Tuco Slam / Twins Axe Slam)
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 2.8);
      const shake = this.trauma * this.trauma;
      this.camera.position.x += (Math.random() - 0.5) * 0.14 * shake;
      this.camera.position.y += (Math.random() - 0.5) * 0.14 * shake;
      this.camera.rotation.z += (Math.random() - 0.5) * 0.06 * shake;
    }

    // 2. Gameplay Simulation Tick
    if (simActive && simDt > 0) {
      if (!this.save.freeplayMode && !this.tutorial.isActive()) {
        this.shiftTimeLeft = Math.max(0, this.shiftTimeLeft - simDt);
        if (this.shiftTimeLeft <= 0) {
          this.finishShift(false, false, false);
        }
      }

      if (this.hypeFrenzyRemaining > 0) {
        this.hypeFrenzyRemaining = Math.max(0, this.hypeFrenzyRemaining - simDt);
      }
      if (this.boilerDebuffRemaining > 0) {
        this.boilerDebuffRemaining = Math.max(0, this.boilerDebuffRemaining - simDt);
      }
      if (this.withdrawalFrozenRemaining > 0) {
        this.withdrawalFrozenRemaining = Math.max(0, this.withdrawalFrozenRemaining - simDt);
      }

      // Stage 3 Bell Rush countdown
      if (this.bellRushRemaining > 0) {
        this.bellRushRemaining = Math.max(0, this.bellRushRemaining - simDt);
        if (this.bellRushRemaining <= 0) {
          this.audio.setThreatDucking(false);
          if (this.eventDirector.getActiveInterrupt()?.type === 'BELL_RUSH') {
            this.eventDirector.resolveActiveInterrupt();
          }
        }
      }

      // Stage 3 Jane Margo-latte visit timer
      if (this.janeVisitRemaining > 0) {
        this.janeVisitRemaining = Math.max(0, this.janeVisitRemaining - simDt);
        if (this.janeVisitRemaining <= 0) {
          this.janeRig.setActive(false);
          this.jesseSlowedByJane = true;
          if (this.eventDirector.getActiveInterrupt()?.type === 'JANE_VISIT') {
            this.eventDirector.resolveActiveInterrupt();
          }
          this.showModeBCallout(
            'Jesse Drinkman',
            'Heartbreak Slow',
            'jesse',
            '#EF4444',
            'Jane rode off before we poured her cup... Jesse is moving 50% slower for the rest of the shift.'
          );
        }
      }

      // Stage 4 Burner Phone ("1 MINUTE") -> Salamancafe Twins Ambush choreography
      if (this.burnerPhoneCountdown > 0) {
        this.burnerPhoneCountdown = Math.max(0, this.burnerPhoneCountdown - simDt);
        if (this.burnerPhoneCountdown <= 0) {
          this.burnerPhone.setRinging(false);
          this.twinsPhase = 'approaching';
          this.twinsPhaseTimer = 2.6;
          this.twinsCupsServed = 0;
          this.twinsSyncRemaining = 0;
          this.twinsWaitPatience = 30;
          this.twinsRig.setFormationState('approaching', 0);
          this.showModeBCallout(
            'Salamancafe Twins',
            'LOCKSTEP APPROACH',
            'twins',
            '#E2E8F0',
            'Leonel & Marco are marching to the serving window. Serve TWO identical >=80% cups within 5.0 seconds!'
          );
        }
      }

      if (this.twinsPhase === 'approaching') {
        this.twinsPhaseTimer = Math.max(0, this.twinsPhaseTimer - simDt);
        this.twinsRig.setFormationState('approaching', 1 - this.twinsPhaseTimer / 2.6);
        if (this.twinsPhaseTimer <= 0) {
          this.twinsPhase = 'waiting';
          this.twinsRig.setFormationState('waiting', 1);
        }
      } else if (this.twinsPhase === 'waiting') {
        if (this.twinsCupsServed === 1) {
          this.twinsSyncRemaining = Math.max(0, this.twinsSyncRemaining - simDt);
          if (this.twinsSyncRemaining <= 0) {
            this.resolveTwinsEncounter(false, 0, -12);
          }
        } else {
          this.twinsWaitPatience = Math.max(0, this.twinsWaitPatience - simDt);
          if (this.twinsWaitPatience <= 0) {
            this.resolveTwinsEncounter(false, 0, -12);
          }
        }
      } else if (this.twinsPhase === 'axe_slam') {
        this.twinsPhaseTimer = Math.max(0, this.twinsPhaseTimer - simDt);
        if (this.twinsPhaseTimer <= 0) {
          this.twinsPhase = 'departing';
          this.twinsPhaseTimer = 2.2;
          this.twinsRig.setFormationState('departing', 0);
          this.eventDirector.resolveActiveInterrupt();
        }
      } else if (this.twinsPhase === 'departing') {
        this.twinsPhaseTimer = Math.max(0, this.twinsPhaseTimer - simDt);
        this.twinsRig.setFormationState('departing', 1 - this.twinsPhaseTimer / 2.2);
        if (this.twinsPhaseTimer <= 0) {
          this.twinsPhase = 'hidden';
          this.twinsRig.setFormationState('hidden', 0);
        }
      }

      // ASAC Hank Spot Check update
      const hankEvent = this.deaManager.update(
        simDt,
        this.elapsed,
        this.isBlueSyrupExposed(),
        this.camera.position
      );
      if (hankEvent) {
        this.audio.setThreatDucking(false);
        this.floorboardStash.setUrgentHighlight(false);
        this.eventDirector.resolveActiveInterrupt();
        const outcome = BalanceEngine.calculateHankCheckOutcome(hankEvent.type === 'busted');
        if (!outcome.passed) {
          this.save.cash = Math.max(0, this.save.cash - outcome.cashPenalty);
          const curTurf = this.save.turfByStage[this.save.currentStage] ?? 0;
          this.save.turfByStage[this.save.currentStage] = Math.max(
            0,
            Math.round((curTurf - outcome.turfPenalty) * 10) / 10
          );
          this.trauma = 0.72;
          this.rv.applyTraumaImpulse(1.1);
          this.bunsen.applySloshImpulse(1.1, 0.85);
          this.audio.getSfx()?.playTucoSlam();
          this.emitWindowFloatingTag(`-$${outcome.cashPenalty}`, 'DEA CONTRABAND FINE', '#EF4444');
          this.showModeBCallout(
            'ASAC Hank Brew-der',
            'SPOT CHECK FAILED',
            'hank',
            '#EF4444',
            `Hank spotted glowing Blue Crysta-Syrup on the rack! (-$${outcome.cashPenalty}, -${outcome.turfPenalty}% Turf)`
          );
        } else {
          this.save.stats.hankChecksPassed += 1;
          this.audio.getSfx()?.playCashRegister();
          this.emitWindowFloatingTag('CLEAN INSPECTION', 'HANK CLEARED LOT', '#10B981');
          this.showModeBCallout(
            'ASAC Hank Brew-der',
            'SPOT CHECK PASSED',
            'hank',
            '#10B981',
            '"Looks like plain desert coffee to me. Stay out of trouble, pal."'
          );
        }
        SaveManager.save(this.save);
      }

      // Bunsen boiler skill-based heating curve + Tio Cortado 50% Bell Rush boost + audio chimes
      if (this.boilerActive) {
        const bounds = BalanceEngine.getSweetSpotBounds(this.save.companions);
        const curCust = this.customerQueue.getActiveSnapshot();
        const bellCortadoBoost =
          this.bellRushRemaining > 0 &&
          (curCust?.recipeId === 'tio_cortado' || this.selectedReagent === 'ricin_amon');
        const rate = computeBoilerHeatRate(
          this.boilerTempC,
          bounds.min,
          bounds.max,
          this.boilerDebuffRemaining > 0,
          bellCortadoBoost
        );
        this.boilerTempC += rate * simDt;
        const zone = classifyBoilerZone(true, this.boilerTempC, bounds.min, bounds.max);
        if (zone === 'sweet' && !this.boilerSweetCuePlayed) {
          this.boilerSweetCuePlayed = true;
          this.audio.getSfx()?.playSweetSpotChime();
        }
        if (zone === 'danger' && !this.boilerOverheatCuePlayed) {
          this.boilerOverheatCuePlayed = true;
          this.audio.getSfx()?.playOverheatWarning();
        }
        if (this.boilerTempC >= 103.5) {
          this.stopBoilerExtraction();
        }
      }

      // EventDirector & Stage 2/3/4 Encounter Schedulers
      this.eventDirector.update(simDt);
      if (this.save.currentStage === 2 && this.tucoTriggersThisShift < 2 && !this.eventDirector.isLocked()) {
        this.tucoTimer -= simDt;
        if (this.tucoTimer <= 0) {
          this.tucoTriggersThisShift += 1;
          this.tucoTimer = 58;
          this.eventDirector.requestInterrupt({ type: 'TUCO_TASTE_TEST', priority: 10 });
        }
      }

      if (this.save.currentStage === 3 && !this.eventDirector.isLocked()) {
        this.bellRushTimer -= simDt;
        if (this.bellRushTimer <= 0) {
          this.bellRushTimer = 45;
          this.eventDirector.requestInterrupt({ type: 'BELL_RUSH', priority: 9 });
        } else if (!this.janeTriggeredThisShift) {
          this.janeTimer -= simDt;
          if (this.janeTimer <= 0) {
            this.janeTriggeredThisShift = true;
            this.eventDirector.requestInterrupt({ type: 'JANE_VISIT', priority: 8 });
          }
        }
      }

      if (this.save.currentStage >= 3 && this.save.deaHeat >= 50 && !this.eventDirector.isLocked()) {
        this.deaCheckTimer -= simDt;
        if (this.deaCheckTimer <= 0) {
          this.deaCheckTimer = 54;
          this.eventDirector.requestInterrupt({ type: 'DEA_SPOT_CHECK', priority: 12 });
        }
      }

      if (this.save.currentStage === 4 && this.twinsTriggersThisShift < 2 && !this.eventDirector.isLocked()) {
        this.burnerPhoneTimer -= simDt;
        if (this.burnerPhoneTimer <= 0) {
          this.twinsTriggersThisShift += 1;
          this.burnerPhoneTimer = 64;
          this.eventDirector.requestInterrupt({ type: 'BURNER_PHONE', priority: 14 });
        }
      }

      // Desert Sprout Easter Egg timer (paused during major interrupts per EventDirector Priority Preservation)
      if (!this.save.companions.includes('pixelilo') && !this.desertSproutActive && !this.eventDirector.areRareTimersPaused()) {
        this.desertSproutTimer -= simDt;
        if (this.desertSproutTimer <= 0) {
          this.desertSproutActive = true;
          this.secretCats.setDesertSproutVisible(true);
        }
      }

      // Populate shared 2D pedestrian separation solver before updating exterior NPCs
      this.separationSolver.clearFrame();
      this.customerQueue.registerForSeparation(this.separationSolver);
      this.rivalTraffic.registerForSeparation(this.separationSolver);
      const runnerPos = this.streetRunners.getActivePositionXZ();
      if (runnerPos) {
        this.separationSolver.registerStaticObstacle(runnerPos.x, runnerPos.z, 0.78);
      }
      if (this.janeVisitRemaining > 0) {
        this.separationSolver.registerStaticObstacle(this.janeRig.group.position.x, this.janeRig.group.position.z, 0.56);
      }
      if (this.deaManager.isActive()) {
        this.deaManager.getHankHeadWorldPosition(this._projVec);
        this.separationSolver.registerStaticObstacle(this._projVec.x, this._projVec.z, 0.52);
      }
      if (this.save.currentStage === 1) {
        this.separationSolver.registerStaticObstacle(this.krazyRig.group.position.x, this.krazyRig.group.position.z, 0.54);
      }

      // Customer Queue & Street Runners
      const twinsOccupyingWindow = this.twinsPhase !== 'hidden' || this.burnerPhoneCountdown > 0;
      this.customerQueue.update(simDt, this.elapsed, {
        allowSpawning: !this.eventDirector.isLocked() && !twinsOccupyingWindow,
        pausePatience: this.tutorial.isActive() || this.janeVisitRemaining > 0,
        stageId: this.save.currentStage,
        unlockedItems: this.save.unlockedItems,
        companions: this.save.companions,
        shiftsSinceJolz: this.save.shiftsSinceJolz,
        bellRushActive: this.bellRushRemaining > 0,
        gothicLatteBuffActive: this.gothicLatteCupsLeft > 0,
        withdrawalFrozen: this.withdrawalFrozenRemaining > 0,
        stakeoutSpawnSlowdown: this.save.deaHeat >= 75,
        stepBackForTwins: twinsOccupyingWindow,
        walterWorldPos: this.camera.position,
        separationSolver: this.separationSolver,
      });

      this.streetRunners.update(
        simDt,
        this.elapsed,
        !this.tutorial.isActive() && !this.eventDirector.isLocked() && !twinsOccupyingWindow,
        this.save.currentStage
      );

      if (this.dialogueModeB) {
        this.dialogueModeBTimer -= simDt;
        if (this.dialogueModeBTimer <= 0) {
          this.dialogueModeB = null;
          this.emitSnapshot();
        }
      }
    }

    // 3. Update 3D Scene Animations & Smart Next-Step Highlights
    const activeCustSnap = this.customerQueue.getActiveSnapshot();
    const sweetBounds = BalanceEngine.getSweetSpotBounds(this.save.companions);
    const liveAdvice = computeNextBrewStep({
      cup: this.cup,
      boilerActive: this.boilerActive,
      boilerTempC: this.boilerTempC,
      sweetMin: sweetBounds.min,
      sweetMax: sweetBounds.max,
      activeCustomer: activeCustSnap,
      inventory: this.save.inventory,
      unlockedItems: this.save.unlockedItems,
      runnerActive: this.streetRunners.isActive(),
      blueSyrupStashed: this.blueSyrupStashed,
      bellRushActive: this.bellRushRemaining > 0,
    });
    const tutHighlight = this.tutorial.getHighlightStation();
    const smartTarget = tutHighlight ?? (liveAdvice.nextStation !== 'dump' ? liveAdvice.nextStation : null);

    this.grinder.setHighlight(smartTarget === 'grinder' || this.hoveredStation === 'grinder');
    this.bunsen.setHighlight(smartTarget === 'bunsen' || this.hoveredStation === 'bunsen' || this.boilerActive);
    this.pipette.setMilkHighlight(smartTarget === 'milk' || this.hoveredStation === 'milk');
    this.pipette.setPipetteHighlight(smartTarget === 'pipette' || this.hoveredStation === 'pipette');
    this.edibles.setHighlight(smartTarget === 'edibles' || this.hoveredStation === 'edibles');
    this.rv.setWindowHighlight(
      smartTarget === 'window' || this.hoveredStation === 'window' || this.twinsPhase === 'waiting'
    );

    this.bunsen.setState(this.boilerActive, this.boilerTempC);
    this.particles.setBoilerTemp(this.boilerTempC);
    this.worldComposer.setShiftProgress(Math.max(0, Math.min(1, 1 - this.shiftTimeLeft / 180)));
    const sunPos = this.worldComposer.getSunLight().position;
    syncGlobalSunDirection(sunPos);
    this.worldComposer.update(dt, this.elapsed);
    this.volumetrics.update(dt, this.elapsed, sunPos);
    this.rv.update(dt, this.elapsed);
    this.particles.update(dt, this.camera.quaternion);
    this.grinder.update(dt, this.elapsed);
    this.bunsen.update(dt, this.elapsed);
    this.pipette.update(dt, this.elapsed);
    this.edibles.update(dt, this.elapsed);
    this.floorboardStash.update(dt, this.elapsed);
    this.burnerPhone.update(dt, this.elapsed);
    this.walterRig.update(dt, this.elapsed, this.boilerActive, this.boilerTempC);
    const activeRecipe = activeCustSnap ? getRecipeById(activeCustSnap.recipeId) : null;
    const milkKey: MilkId = this.selectedMilk !== 'none' ? this.selectedMilk : 'whole_milk';
    const jesseDt = this.jesseSlowedByJane ? dt * 0.5 : dt;
    this.jesseController.update({
      dt: jesseDt,
      elapsed: this.elapsed,
      simActive: simActive && simDt > 0 && this.janeVisitRemaining <= 0,
      autoPrepEnabled: this.save.settings.jesseAutoPrep && this.janeVisitRemaining <= 0,
      tutorialActive: this.tutorial.isActive(),
      activeCustomer: activeCustSnap,
      customerRequiresMilk: Boolean(activeRecipe?.requiresMilk),
      cup: this.cup,
      boilerActive: this.boilerActive,
      boilerTempC: this.boilerTempC,
      sweetSpotMin: sweetBounds.min,
      hasSelectedBeanStock: (this.save.inventory[this.selectedBean] ?? 0) > 0,
      hasSelectedMilkStock: (this.save.inventory[milkKey] ?? 0) > 0,
      walterWorldPos: this.camera.position,
      alertWindowActive:
        this.deaManager.isActive() || this.twinsPhase !== 'hidden' || Boolean(activeCustSnap?.isBoss),
      calloutTalking: this.dialogueModeB?.portraitId === 'jesse',
    });
    this.krazyRig.update(dt, this.elapsed);
    const avgPurity = this.shiftCupsServed > 0 ? this.shiftPuritySum / this.shiftCupsServed : 65;
    this.rivalTraffic.update(
      dt,
      this.elapsed,
      this.save.currentStage,
      simActive && simDt > 0,
      {
        avgPurity,
        streak: this.streak,
        rvQueueLength: activeCustSnap ? 1 : 0,
        krazyQueueLength: this.rivalTraffic.getQueueLength(),
        krazyPromoActive: this.rivalTraffic.isPromoActive(),
        turfPercent: this.save.turfByStage[this.save.currentStage] ?? 0,
      },
      this.separationSolver
    );
    this.lowriderRig.update(dt, this.elapsed);
    if (this.tioRig.group.visible) this.tioRig.update(dt, this.elapsed);
    if (this.janeRig.group.visible) this.janeRig.update(dt, this.elapsed);
    if (this.twinsPhase !== 'hidden') this.twinsRig.update(dt, this.elapsed);
    this.companions3D.update(dt, this.elapsed, {
      hankAlertActive: this.deaManager.isActive(),
      streak: this.streak,
    });
    this.secretCats.update(dt, this.elapsed);

    // Contextual Modal-Only Depth of Field (strictly 0.0 blur during active gameplay & Cab Peek!)
    const wantsModalDof = this.phase !== 'playing' || this.modalPauseLock || Boolean(this.dialogueModeA);
    this.rendererBundle?.setModalDofActive(wantsModalDof, dt);

    // 4. Render WebGPU / WebGL2 Frame
    this.rendererBundle?.renderFrame(this.scene, this.camera);

    // 5. Project 3D-to-2D World Bubbles via Zero-GC translate3d
    if (this.phase === 'playing') {
      this.emitProjections();
    }

    // 6. Throttled React HUD snapshot (~10Hz)
    this.snapshotAccum += dt;
    if (this.snapshotAccum >= 0.1) {
      this.snapshotAccum = 0;
      this.emitSnapshot();
    }
  }

  private projectWorldPoint(worldPos: THREE.Vector3, rect: DOMRect): { x: number; y: number; visible: boolean } {
    this.camera.getWorldDirection(this._camForward);
    this._toTarget.subVectors(worldPos, this.camera.position);
    const dot = this._toTarget.dot(this._camForward);
    if (dot <= 0.15) {
      this._projResult.x = -999;
      this._projResult.y = -999;
      this._projResult.visible = false;
      return this._projResult;
    }
    this._projVec2.copy(worldPos).project(this.camera);
    const inFrustum =
      this._projVec2.z >= -1 &&
      this._projVec2.z <= 1 &&
      this._projVec2.x >= -1.08 &&
      this._projVec2.x <= 1.08 &&
      this._projVec2.y >= -1.08 &&
      this._projVec2.y <= 1.08;
    this._projResult.x = (this._projVec2.x * 0.5 + 0.5) * rect.width;
    this._projResult.y = (-this._projVec2.y * 0.5 + 0.5) * rect.height;
    this._projResult.visible = inFrustum;
    return this._projResult;
  }

  private emitProjections(): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const bubbles = this._bubbleBuffer;
    bubbles.length = 0;

    // 1. Stage 4 Salamancafe Twins: Monochrome Silver Diamond + Icon-Only Dual-Sync Signifier
    if (this.twinsPhase === 'waiting') {
      const twinIcons = ['ico-coffee-bean', 'ico-flask', 'ico-blue-crystal'];
      this.twinsRig.leftHeadPos(this._projVec);
      const pL = this.projectWorldPoint(this._projVec, rect);
      if (pL.visible) {
        bubbles.push({
          id: 'twins-left-bubble',
          kind: 'twins',
          x: pL.x,
          y: pL.y,
          visible: true,
          title: 'LEONEL',
          subtitle: this.twinsCupsServed >= 1 ? 'SERVED' : '80%+ PURE',
          accent: '#E2E8F0',
          icons: twinIcons,
          badge: this.twinsCupsServed >= 1 ? 'READY' : 'SYNC 1',
          iconOnly: true,
          monochrome: true,
          isSpecial: true,
          specialIcon: 'ico-skull',
          actionPrompt: this.twinsCupsServed >= 1 ? 'CUP 1 LOCKED' : 'SERVE 80%+',
          actionKey: this.twinsCupsServed >= 1 ? undefined : '5',
          syncTimer: this.twinsCupsServed === 1 ? this.twinsSyncRemaining : undefined,
          urgencyRatio: this.twinsCupsServed === 0 ? Math.max(0.02, this.twinsWaitPatience / 30) : undefined,
        });
      }
      this.twinsRig.rightHeadPos(this._projVec);
      const pR = this.projectWorldPoint(this._projVec, rect);
      if (pR.visible) {
        bubbles.push({
          id: 'twins-right-bubble',
          kind: 'twins',
          x: pR.x,
          y: pR.y,
          visible: true,
          title: 'MARCO',
          subtitle: this.twinsCupsServed === 1 ? `${this.twinsSyncRemaining.toFixed(1)}s` : '80%+ PURE',
          accent: '#E2E8F0',
          icons: twinIcons,
          badge: this.twinsCupsServed === 1 ? `${Math.ceil(this.twinsSyncRemaining)}s` : 'SYNC 2',
          iconOnly: true,
          monochrome: true,
          isSpecial: true,
          specialIcon: 'ico-skull',
          actionPrompt: this.twinsCupsServed === 1 ? 'SYNC CUP 2/2' : 'SERVE 2x 80%+',
          actionKey: '5',
          syncTimer: this.twinsCupsServed === 1 ? this.twinsSyncRemaining : undefined,
          urgencyRatio: this.twinsCupsServed === 0 ? Math.max(0.02, this.twinsWaitPatience / 30) : undefined,
        });
      }
    } else if (this.janeVisitRemaining > 0) {
      // 2. Stage 3 Jane Margo-latte: Special Diamond Signifier
      this._projVec.copy(this.janeRig.group.position);
      this._projVec.y += 1.92;
      const pJ = this.projectWorldPoint(this._projVec, rect);
      if (pJ.visible) {
        bubbles.push({
          id: 'jane-bubble',
          kind: 'customer',
          x: pJ.x,
          y: pJ.y,
          visible: true,
          title: 'Jane Margo-latte',
          subtitle: 'Gothic Pour',
          patience: (this.janeVisitRemaining / 26) * 100,
          urgencyRatio: Math.max(0.02, this.janeVisitRemaining / 26),
          accent: '#C084FC',
          icons: ['ico-coffee-bean', 'ico-flask', 'ico-milk'],
          badge: `${Math.ceil(this.janeVisitRemaining)}s`,
          isSpecial: true,
          specialIcon: 'ico-sparkle',
          actionPrompt: 'SERVE >=65%',
          actionKey: '5',
        });
      }
    } else {
      // 3. Active Customer Head Order Bubble (Regular vs Special Boss/Rare Diamond Signifier)
      const cust = this.customerQueue.getActiveSnapshot();
      if (cust && this.customerQueue.getHeadWorldPosition(this._projVec)) {
        const p = this.projectWorldPoint(this._projVec, rect);
        if (p.visible) {
          const isSpecialCust = cust.isBoss || cust.isRare;
          let specialIcon: string | undefined;
          let actionPrompt: string | undefined;
          let actionKey: string | undefined;
          if (cust.archetype === 'tuco') {
            specialIcon = 'ico-bolt';
            actionPrompt = 'SERVE >=75% · NO CHILI';
            actionKey = '5';
          } else if (cust.archetype === 'jolz_duminiki') {
            specialIcon = 'ico-coffee-bean';
            actionPrompt = 'SERVE 95%+ CLEAN';
            actionKey = '5';
          } else if (cust.isRare) {
            specialIcon = 'ico-sparkle';
            actionPrompt = 'SERVE CLEAN POUR';
            actionKey = '5';
          }
          bubbles.push({
            id: 'customer-bubble',
            kind: 'customer',
            x: p.x,
            y: p.y,
            visible: true,
            title: cust.name,
            subtitle: cust.recipeName,
            patience: cust.patience,
            accent: cust.isBoss ? '#EF4444' : cust.isRare ? '#00E5FF' : '#F59E0B',
            icons: cust.stepIcons,
            badge: cust.forbidsChiliP ? 'NO CHILI-P' : cust.wantsEdible ? '+ EDIBLE' : undefined,
            isSpecial: isSpecialCust,
            specialIcon,
            actionPrompt,
            actionKey,
          });
        }
      }
    }

    // 4. ASAC Hank Spot Check World Tag (Special Diamond Signifier)
    if (this.deaManager.isActive()) {
      this.deaManager.getHankHeadWorldPosition(this._projVec);
      const pH = this.projectWorldPoint(this._projVec, rect);
      if (pH.visible) {
        const exposed = this.isBlueSyrupExposed();
        const rem = this.deaManager.getRemainingSec();
        bubbles.push({
          id: 'hank-bubble',
          kind: 'rival',
          x: pH.x,
          y: pH.y,
          visible: true,
          title: 'ASAC Hank',
          accent: exposed ? '#EF4444' : '#10B981',
          badge: `${Math.ceil(rem)}s`,
          isSpecial: true,
          specialIcon: 'ico-shield-warning',
          actionPrompt: exposed ? 'STASH BLUE SYRUP' : 'CONTRABAND CLEAR',
          actionKey: exposed ? 'X' : undefined,
          urgencyRatio: Math.max(0.02, Math.min(1, rem / 16)),
        });
      }
    }

    // 5. Side Express Curb Runner Bubble (Special Diamond Signifier + Direct Click Bike Cue)
    const runner = this.streetRunners.getSnapshot();
    if (runner.active && this.twinsPhase === 'hidden' && this.streetRunners.getHeadWorldPosition(this._projVec)) {
      const p = this.projectWorldPoint(this._projVec, rect);
      if (p.visible) {
        bubbles.push({
          id: 'runner-bubble',
          kind: 'runner',
          x: p.x,
          y: p.y,
          visible: true,
          title: runner.name,
          accent: '#00E5FF',
          badge: `${runner.timeRemaining}s`,
          isSpecial: true,
          specialIcon: 'ico-cup',
          actionPrompt: `LOAD CUP ${runner.thermosesFilled}/${runner.thermosesNeeded}`,
          actionKey: 'CLICK BIKE',
          urgencyRatio: Math.max(0.02, Math.min(1, runner.timeRemaining / 45)),
        });
      }
    }

    // 6. Stage 3 Tio Salamancafe Patio Bell Rush Signifier (shown only during active Bell Rush)
    if (this.save.currentStage === 3 && this.bellRushRemaining > 0 && this.tioRig.group.visible) {
      this._projVec.copy(this.tioRig.group.position);
      this._projVec.y += 1.68;
      const pT = this.projectWorldPoint(this._projVec, rect);
      if (pT.visible) {
        bubbles.push({
          id: 'tio-bell-bubble',
          kind: 'rival',
          x: pT.x,
          y: pT.y,
          visible: true,
          title: 'Tio Bell Rush',
          accent: '#F59E0B',
          badge: `${Math.ceil(this.bellRushRemaining)}s`,
          isSpecial: true,
          specialIcon: 'ico-bell-ringing',
          actionPrompt: 'CORTADO +50% BOIL',
          urgencyRatio: Math.max(0.02, this.bellRushRemaining / 12),
        });
      }
    }

    // 7. Desert Sprout Easter Egg Signifier
    if (this.desertSproutActive) {
      this._projVec.copy(this.secretCats.desertSproutGroup.position);
      this._projVec.y += 0.65;
      const p = this.projectWorldPoint(this._projVec, rect);
      if (p.visible) {
        bubbles.push({
          id: 'sprout-bubble',
          kind: 'sprout',
          x: p.x,
          y: p.y,
          visible: true,
          title: 'Desert Sprout',
          accent: '#00E5FF',
          isSpecial: true,
          specialIcon: 'ico-pixelilo-badge',
          actionPrompt: 'HARVEST SPROUT',
          actionKey: 'CLICK',
        });
      }
    }

    const laidOut = resolveBubbleOverlaps(bubbles, rect.width, rect.height);

    // Structural-diff optimization: ONLY trigger React reconciliation when bubble content/membership changes.
    // Continuous 60Hz screen coordinates & urgency bars update directly in DOM via onProjectionTransforms.
    let sig = '';
    for (let i = 0; i < laidOut.length; i++) {
      const b = laidOut[i];
      sig += `${b.id}|${b.visible ? 1 : 0}|${b.title}|${b.subtitle ?? ''}|${b.badge ?? ''}|${b.accent ?? ''}|${b.actionPrompt ?? ''}|${b.actionKey ?? ''}|${b.isSpecial ? 1 : 0}|${b.specialIcon ?? ''}|${(b.icons ?? []).join(',')};`;
    }
    if (sig !== this.lastBubbleSignature) {
      this.lastBubbleSignature = sig;
      this.callbacks.onProjections(laidOut);
    }
    this.callbacks.onProjectionTransforms?.(laidOut);
  }

  private computeActiveThreatBanner(): ThreatBannerSnapshot | null {
    if (this.twinsPhase === 'waiting' || this.twinsPhase === 'approaching') {
      return {
        id: 'twins-ambush',
        title: this.twinsCupsServed === 1 ? 'TWINS 5s SYNC' : 'SALAMANCAFE TWINS',
        detail:
          this.twinsCupsServed === 1
            ? 'Serve Cup 2/2 (>=80%, No Chili-P)'
            : '2 Identical >=80% Cups · Zero Chili-P',
        accent: '#E2E8F0',
        iconId: 'ico-skull',
        remainingSec:
          this.twinsCupsServed === 1
            ? Math.ceil(this.twinsSyncRemaining)
            : Math.ceil(this.twinsWaitPatience),
      };
    }
    if (this.burnerPhoneCountdown > 0) {
      return {
        id: 'burner-phone',
        title: this.burnerPhoneAnswered ? '1 MINUTE' : 'BURNER PHONE [B]',
        detail: this.burnerPhoneAnswered ? 'Twins Inbound — Prep 2 Pure Cups' : 'Answer Flip-Phone Warning',
        accent: '#EF4444',
        iconId: 'ico-phone-incoming',
        remainingSec: Math.ceil(this.burnerPhoneCountdown),
      };
    }
    if (this.deaManager.isActive()) {
      const exposed = this.isBlueSyrupExposed();
      return {
        id: 'dea-check',
        title: 'DEA SPOT CHECK',
        detail: exposed ? 'STASH BLUE SYRUP [X] NOW!' : 'Contraband Stashed — Stay Clean',
        accent: exposed ? '#EF4444' : '#10B981',
        iconId: 'ico-shield-warning',
        remainingSec: Math.ceil(this.deaManager.getRemainingSec()),
      };
    }
    if (this.tucoBanner) {
      return {
        id: 'tuco-test',
        title: 'TUCO TASTE TEST',
        detail: this.tucoBanner,
        accent: '#EF4444',
        iconId: 'ico-bolt',
      };
    }
    if (this.bellRushRemaining > 0) {
      return {
        id: 'bell-rush',
        title: 'TIO BELL RUSH',
        detail: '2x Withdrawal · Cortado +50% Boil',
        accent: '#F59E0B',
        iconId: 'ico-bell-ringing',
        remainingSec: Math.ceil(this.bellRushRemaining),
      };
    }
    if (this.janeVisitRemaining > 0) {
      return {
        id: 'jane-visit',
        title: 'JANE VISITING',
        detail: 'Serve >=65% Cup for Gothic Latte Art',
        accent: '#C084FC',
        iconId: 'ico-sparkle',
        remainingSec: Math.ceil(this.janeVisitRemaining),
      };
    }
    if (this.boilerDebuffRemaining > 0) {
      return {
        id: 'boiler-debuff',
        title: 'CRACKED VALVE',
        detail: '-30% Boiler Heating Speed',
        accent: '#F59E0B',
        iconId: 'ico-flame',
        remainingSec: Math.ceil(this.boilerDebuffRemaining),
      };
    }
    if (this.hypeFrenzyRemaining > 0) {
      return {
        id: 'hype-frenzy',
        title: 'TIGHT! HYPE FRENZY',
        detail: '2x Tip Bonus Active',
        accent: '#00E5FF',
        iconId: 'ico-bolt',
        remainingSec: Math.ceil(this.hypeFrenzyRemaining),
      };
    }
    if (this.gothicLatteCupsLeft > 0) {
      return {
        id: 'gothic-buff',
        title: 'GOTHIC LATTE ART',
        detail: `+35% Tips · -25% Decay (${this.gothicLatteCupsLeft} cups)`,
        accent: '#C084FC',
        iconId: 'ico-sparkle',
      };
    }
    if (this.withdrawalFrozenRemaining > 0) {
      return {
        id: 'ricin-freeze',
        title: 'RICIN-AMON CALM',
        detail: 'Customer Withdrawal Frozen',
        accent: '#FF8F00',
        iconId: 'ico-flask',
        remainingSec: Math.ceil(this.withdrawalFrozenRemaining),
      };
    }
    return null;
  }

  emitSnapshot(): void {
    const territory = getTerritoryById(this.save.currentStage);
    const bounds = BalanceEngine.getSweetSpotBounds(this.save.companions);
    const lowStockIds = (Object.keys(this.save.inventory) as (keyof PantryInventory)[]).filter((k) => {
      if (!this.save.unlockedItems.includes(k)) return false;
      return (this.save.inventory[k] ?? 0) <= 3;
    });

    const activeCustomerSnap = this.customerQueue.getActiveSnapshot();
    const advice = computeNextBrewStep({
      cup: this.cup,
      boilerActive: this.boilerActive,
      boilerTempC: this.boilerTempC,
      sweetMin: bounds.min,
      sweetMax: bounds.max,
      activeCustomer: activeCustomerSnap,
      inventory: this.save.inventory,
      unlockedItems: this.save.unlockedItems,
      runnerActive: this.streetRunners.isActive(),
      blueSyrupStashed: this.blueSyrupStashed,
      bellRushActive: this.bellRushRemaining > 0,
    });

    const snap: GameSnapshot = {
      phase: this.phase,
      stageId: this.save.currentStage,
      stageName: territory.name,
      rivalName: territory.rivalName,
      cash: Math.round(this.save.cash),
      turfPercent: this.save.turfByStage[this.save.currentStage] ?? 0,
      shiftNumber: this.save.shiftNumber,
      shiftCupsServed: this.shiftCupsServed,
      shiftCupQuota: this.shiftCupQuota,
      shiftTimeLeft: Math.ceil(this.shiftTimeLeft),
      streak: this.streak,
      hypeFrenzyRemaining: Math.ceil(this.hypeFrenzyRemaining),
      boilerDebuffRemaining: Math.ceil(this.boilerDebuffRemaining),
      boilerActive: this.boilerActive,
      boilerTempC: Math.round(this.boilerTempC * 10) / 10,
      boilerSweetMin: bounds.min,
      boilerSweetMax: bounds.max,
      activeStation: this.activeStation,
      hoveredStation: this.hoveredStation,
      hoveredLabel: this.hoveredLabel,
      cup: { ...this.cup },
      activeCustomer: activeCustomerSnap,
      queueLength: this.customerQueue.getActive() ? 1 : 0,
      runner: this.streetRunners.getSnapshot(),
      desertSproutActive: this.desertSproutActive,
      selectedBean: this.selectedBean,
      selectedWater: this.selectedWater,
      selectedMilk: this.selectedMilk,
      selectedReagent: this.selectedReagent,
      inventory: { ...this.save.inventory },
      unlockedItems: [...this.save.unlockedItems],
      companions: [...this.save.companions],
      freeplayMode: this.save.freeplayMode,
      part1Completed: this.save.part1Completed,
      part2Completed: this.save.part2Completed,
      highestUnlockedStage: this.save.highestUnlockedStage,
      turfByStage: { ...this.save.turfByStage },
      activeStereoStation: this.save.activeStereoStation,
      stereoBpm: STEREO_STATIONS.find((s) => s.id === this.save.activeStereoStation)?.bpm ?? 116,
      tutorialStep: this.tutorial.getStepIndex(),
      tucoBanner: this.tucoBanner,
      lowStockIds,
      dialogueModeA: this.dialogueModeA,
      dialogueModeB: this.dialogueModeB,
      shiftSummary: this.shiftSummary,
      stats: { ...this.save.stats },
      settings: { ...this.save.settings },
      usedDevTools: this.save.usedDevTools,
      jesseStatus:
        this.janeVisitRemaining > 0
          ? 'Distracted (Jane)'
          : this.jesseSlowedByJane
            ? 'Slowed (-50%)'
            : this.jesseController.getStatusLabel(),
      jesseAutoPrep: this.save.settings.jesseAutoPrep,
      cabPeekActive: this.freeRoam.isCabPeekActive(),
      fanSpinning: this.rv.isFanSpinning(),
      krazyQueueLength: this.rivalTraffic.getQueueLength(),
      krazyPromoActive: this.rivalTraffic.isPromoActive(),
      rivalSalesCount: this.rivalTraffic.getRivalSalesCount(),
      customersPoached: this.rivalTraffic.getCustomersPoached(),
      nextStepStation: advice.nextStation,
      nextStepLabel: advice.actionLabel,
      boilerZone: advice.boilerZone,
      deaHeat: Math.round(this.save.deaHeat * 10) / 10,
      deaTierLabel: BalanceEngine.getDeaTierLabel(this.save.deaHeat),
      blueSyrupStashed: this.blueSyrupStashed,
      hankSpotCheckRemaining: Math.ceil(this.deaManager.getRemainingSec()),
      bellRushRemaining: Math.ceil(this.bellRushRemaining),
      janeActive: this.janeVisitRemaining > 0,
      janeTimeRemaining: Math.ceil(this.janeVisitRemaining),
      gothicLatteBuffCups: this.gothicLatteCupsLeft,
      jesseSlowedByJane: this.jesseSlowedByJane,
      burnerPhoneRinging: this.burnerPhoneCountdown > 0 && !this.burnerPhoneAnswered,
      burnerPhoneCountdown: Math.ceil(this.burnerPhoneCountdown),
      twinsAmbushPhase:
        this.twinsPhase === 'axe_slam'
          ? 'axe'
          : this.twinsPhase === 'waiting' || this.twinsPhase === 'approaching'
            ? 'active'
            : this.burnerPhoneCountdown > 0
              ? 'prep'
              : 'idle',
      twinsPrepRemaining: Math.ceil(this.burnerPhoneCountdown),
      twinsSyncRemaining: Math.round(this.twinsSyncRemaining * 10) / 10,
      twinsFirstServed: this.twinsCupsServed === 1,
      twinsIcons: ['ico-coffee-bean', 'ico-flame', 'ico-blue-crystal', 'ico-cup'],
      activeThreatBanner: this.computeActiveThreatBanner(),
      lowFpsWarning: this.fpsMonitor.isLowFpsWarning(),
      fps: this.fpsMonitor.getFps(),
      drawCalls: this.rendererBundle?.getDrawCalls() ?? 0,
      resolutionScale: this.rendererBundle?.getResolutionScale() ?? 1.0,
      rendererBackend: this.rendererBundle?.backendName ?? 'WebGL2',
    };
    this.callbacks.onSnapshot(snap);
  }

  dispose(): void {
    this.disposed = true;
    this.running = false;
    window.clearTimeout(this.softwareTimerId);
    this.rendererBundle?.renderer.setAnimationLoop(null);
    document.removeEventListener('visibilitychange', this.visibilityHandler);
    this.resizeObserver?.disconnect();
    this.freeRoam.detach();
    this.raycaster?.dispose();
    this.audio.dispose();
    this.worldComposer.dispose();
    this.rv.dispose();
    this.particles.dispose();
    this.volumetrics.dispose();
    this.grinder.dispose();
    this.bunsen.dispose();
    this.pipette.dispose();
    this.edibles.dispose();
    this.floorboardStash.dispose();
    this.burnerPhone.dispose();
    this.deaManager.dispose();
    this.walterRig.dispose();
    this.jesseRig.dispose();
    this.krazyRig.dispose();
    this.tioRig.dispose();
    this.janeRig.dispose();
    this.twinsRig.dispose();
    this.rivalTraffic.dispose();
    this.lowriderRig.dispose();
    this.companions3D.dispose();
    this.secretCats.dispose();
    this.customerQueue.dispose();
    this.streetRunners.dispose();
    this.rendererBundle?.dispose();
    if (this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
  }
}
