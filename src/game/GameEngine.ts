import * as THREE from 'three/webgpu';
import { createBrewingBadRenderer, type BrewingBadRendererBundle } from './core/createBrewingBadRenderer';
import { EventDirector } from './core/EventDirector';
import { FPSMonitor, GRAPHICS_PRESETS } from './core/GraphicsConfig';
import { RaycastController } from './core/RaycastController';
import { SaveManager } from './core/SaveManager';
import { setProceduralDetailPreset } from './core/ProceduralPBRFactory';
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
import { RVInterior } from './scene/RVInterior';
import { LabComputeParticles } from './scene/LabComputeParticles';
import { DesertCompanions } from './scene/DesertCompanions';
import { SecretCats } from './scene/SecretCats';
import { GrinderStation } from './stations/GrinderStation';
import { BunsenBoiler } from './stations/BunsenBoiler';
import { PipetteRack } from './stations/PipetteRack';
import { EdiblesStation } from './stations/EdiblesStation';
import { createWalterFirstPersonRig, type WalterFirstPersonRig } from './assets/characters/walterRoast';
import { createJesseDrinkmanRig, type JesseDrinkmanRig } from './assets/characters/jesseDrinkman';
import { createKrazyBakeRig, type KrazyBakeRig } from './assets/characters/krazyBake';
import { createGoldLowriderRig, type GoldLowriderRig } from './assets/characters/tucoSalamancafe';
import { CustomerQueue } from './ai/CustomerQueue';
import { JessePartnerController } from './ai/JessePartnerController';
import { RivalShopTraffic } from './ai/RivalShopTraffic';
import { StreetRunners } from './ai/StreetRunners';
import { AudioEngine } from './audio/AudioEngine';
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
  private grinder: GrinderStation;
  private bunsen: BunsenBoiler;
  private pipette: PipetteRack;
  private edibles: EdiblesStation;
  private walterRig: WalterFirstPersonRig;
  private jesseRig: JesseDrinkmanRig;
  private jesseController: JessePartnerController;
  private krazyRig: KrazyBakeRig;
  private lowriderRig: GoldLowriderRig;
  private companions3D: DesertCompanions;
  private secretCats: SecretCats;
  private customerQueue: CustomerQueue;
  private streetRunners: StreetRunners;
  private rivalTraffic: RivalShopTraffic;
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
  private shiftTimeLeft = 180;
  private readonly shiftCupQuota = 10;

  private tucoTriggersThisShift = 0;
  private tucoTimer = 32;
  private tucoBanner: string | null = null;
  private desertSproutActive = false;
  private desertSproutTimer = 42;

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
  private readonly _camForward = new THREE.Vector3();
  private readonly _toTarget = new THREE.Vector3();
  private readonly _camTargetPos = new THREE.Vector3();
  private readonly _camTargetLook = new THREE.Vector3();
  private readonly _windowAnchor = new THREE.Vector3(1.22, 1.56, -0.05);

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

    this.particles = new LabComputeParticles(GRAPHICS_PRESETS[this.save.settings.graphicsPreset].particleCount);
    this.scene.add(this.particles.group);

    // Stations mounted inside RV
    this.grinder = new GrinderStation();
    this.bunsen = new BunsenBoiler();
    this.pipette = new PipetteRack();
    this.edibles = new EdiblesStation();
    this.rv.group.add(
      this.grinder.group,
      this.bunsen.group,
      this.pipette.milkGroup,
      this.pipette.pipetteGroup,
      this.edibles.group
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

    // EventDirector interrupt hook
    this.eventDirector.setTriggerHandler((ev) => {
      if (ev.type === 'TUCO_TASTE_TEST') {
        this.executeTucoCutIn();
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

    this.freeRoam.attach(this.canvas, () => this.phase === 'playing' && !this.modalPauseLock && !this.dialogueModeA);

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
    const clampedStage = stageId === 2 ? 2 : 1;
    this.save.currentStage = clampedStage;
    this.eventDirector.setStage(clampedStage);
    this.worldComposer.setClutterScale(GRAPHICS_PRESETS[this.save.settings.graphicsPreset].clutterScale);
    this.worldComposer.setShadowMapSize(GRAPHICS_PRESETS[this.save.settings.graphicsPreset].shadowMapSize);

    if (clampedStage === 1) {
      this.worldComposer.mountBackdrop(new Stage1Desert());
      this.krazyRig.group.visible = true;
      this.krazyRig.setTurfPercent(this.save.turfByStage[1] ?? 0);
      this.lowriderRig.group.visible = false;
      this.rivalTraffic.resetForStage(1, true);
    } else {
      this.worldComposer.mountBackdrop(new Stage2Junkyard());
      this.krazyRig.group.visible = false;
      this.lowriderRig.group.visible = true;
      this.lowriderRig.setHydraulicPulse(true, this.audio.getStationBpm());
      this.rivalTraffic.resetForStage(2, false);
    }
  }

  private syncVisualUnlocks(): void {
    this.edibles.setSandwichesUnlocked(this.save.unlockedItems.includes('crustless_sandwich'));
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
      this.showModeBCallout(
        'Jesse Drinkman',
        'Brewing Partner',
        'jesse',
        '#F59E0B',
        this.save.currentStage === 2
          ? "Welcome to The Junkyard. Watch out for Tuco — NO Chili-P in his cup, ever!"
          : "Generators hummin', Bunsen's hot. Let's move some coffee, Mr. Roast!"
      );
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
    this.shiftTimeLeft = 180;
    this.tucoTriggersThisShift = 0;
    this.tucoTimer = 28;
    this.tucoBanner = null;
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

  cycleReagent(): void {
    if (this.phase !== 'playing' || this.modalPauseLock || this.dialogueModeA) return;
    const options: ReagentId[] = this.save.unlockedItems.includes('blue_syrup')
      ? ['chili_p', 'blue_syrup', 'none']
      : ['chili_p', 'none'];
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
    });

    if (advice.nextStation === 'dump') {
      this.dumpCup();
      return;
    }
    if (advice.nextStation === 'pipette' && advice.recommendedReagent && this.selectedReagent !== advice.recommendedReagent) {
      this.selectedReagent = advice.recommendedReagent;
      this.walterRig.setReagentHint(this.selectedReagent);
    }
    if (advice.nextStation === 'window' && !this.customerQueue.getActive() && this.streetRunners.isActive()) {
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
        this.audio.getSfx()?.playMilkSteam();
      }
    } else if (station === 'pipette') {
      if (!this.cup.brewed) {
        this.showModeBCallout('Walter Roast', 'Procedure Error', 'walter', '#F59E0B', 'Brew the coffee base [2] before titrating reagents.');
        return;
      }
      if (this.selectedReagent === 'none') {
        this.showModeBCallout('Walter Roast', 'Pipette Rack', 'walter', '#9CA3AF', 'Select Chili-P or Blue Crysta-Syrup on the bench selector.');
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
      this.walterRig.triggerAction('pipette');
      this.pipette.triggerDropPulse();
      this.audio.getSfx()?.playPipetteDrop();
      if (this.cup.reagent === 'blue_syrup' && this.cup.reagentDrops === 2) {
        this.particles.emitBlueCremaBurst();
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
    this.walterRig.triggerAction('boil');
    this.cup.brewed = true;
    this.cup.brewTempC = Math.round(this.boilerTempC * 10) / 10;
    this.cup.burntSludge = this.cup.brewTempC > 100;

    if (this.cup.burntSludge) {
      this.audio.getSfx()?.playDumpSludge();
      this.showModeBCallout('Walter Roast', 'Overheated', 'walter', '#EF4444', 'Exceeded 100C — Brown Sludge! Hit Dump Cup and start clean.');
    } else {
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
    this.rv.updateCupVisual({ hasBean: false, brewed: false, burnt: false, hasMilk: false, reagent: 'none' });
    this.emitSnapshot();
  }

  private serveCurrentCup(): void {
    if (!this.cup.brewed) {
      this.showModeBCallout('Walter Roast', 'Not Ready', 'walter', '#F59E0B', 'Grind [1] and Boil [2] a cup before serving at the window.');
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
    });

    // Apply stats & economy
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

    // Reset cup for next brew
    this.cup = createEmptyCup();
    this.rv.updateCupVisual({ hasBean: false, brewed: false, burnt: false, hasMilk: false, reagent: 'none' });
    this.advanceTutorialIfNeeded('window');

    // Check Stage Conquest / Shift Completion
    if (nextTurf >= 100 && !this.save.freeplayMode) {
      if (this.save.currentStage === 1 && this.save.highestUnlockedStage < 2) {
        this.save.highestUnlockedStage = 2;
        this.krazyRig.setSlumped(true);
        this.audio.getSfx()?.playVictoryFanfare();
        this.finishShift(true, false);
      } else if (this.save.currentStage === 2 && !this.save.part1Completed) {
        this.save.part1Completed = true;
        this.audio.getSfx()?.playVictoryFanfare();
        this.finishShift(true, true);
      }
    } else if (this.shiftCupsServed >= this.shiftCupQuota && !this.save.freeplayMode) {
      this.finishShift(false, false);
    }

    SaveManager.save(this.save);
    this.emitSnapshot();
  }

  serveStreetRunnerThermos(): void {
    if (!this.streetRunners.isActive()) return;
    if (!this.cup.brewed || this.cup.burntSludge) {
      this.showModeBCallout('Jesse Drinkman', 'Runner Order', 'jesse', '#F59E0B', 'Brew a fresh cup first [1 -> 2], then fill the runner thermos!');
      return;
    }
    const res = this.streetRunners.fillOneThermos();
    this.cup = createEmptyCup();
    this.rv.updateCupVisual({ hasBean: false, brewed: false, burnt: false, hasMilk: false, reagent: 'none' });

    this.save.cash += res.cashBonus;
    this.shiftCashEarned += res.cashBonus;
    this.audio.getSfx()?.playCashRegister();

    if (res.completed) {
      const curTurf = this.save.turfByStage[this.save.currentStage] ?? 0;
      this.save.turfByStage[this.save.currentStage] = Math.min(100, Math.round((curTurf + res.turfSpike) * 10) / 10);
      this.emitWindowFloatingTag(`+$${res.cashBonus}`, `RUNNER SPIKE +${res.turfSpike.toFixed(1)}% TURF`, '#00E5FF');
      this.showModeBCallout('Jesse Drinkman', 'Street Runner Out', 'jesse', '#10B981', `All 3 thermoses loaded! +${res.turfSpike.toFixed(1)}% flat Turf Dominance spike!`);
    } else {
      this.emitWindowFloatingTag(`+$${res.cashBonus}`, 'THERMOS FILLED', '#F59E0B');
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

  private finishShift(stageConquered: boolean, part1Victory: boolean): void {
    const territory = getTerritoryById(this.save.currentStage);
    const pushback = stageConquered ? 0 : territory.shiftPushback;
    const curTurf = this.save.turfByStage[this.save.currentStage] ?? 0;
    const turfAfter = Math.max(0, Math.min(100, Math.round((curTurf - pushback) * 10) / 10));
    this.save.turfByStage[this.save.currentStage] = turfAfter;
    this.save.shiftsSinceJolz += 1;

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
    };

    this.save.shiftNumber += 1;
    SaveManager.save(this.save);
    this.setPhase(part1Victory ? 'victory' : 'manifest');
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
    this.save.highestUnlockedStage = 2;
    SaveManager.save(this.save);
    this.beginShift();
    this.setPhase('playing');
    this.showModeBCallout('Jesse Drinkman', 'Freeplay Active', 'jesse', '#00E5FF', 'Freeplay unlocked! Chase 99.1% streaks, unlock Pixelilo & Lilo 3D, and stack cash for Part 2.');
  }

  travelToStage(stageId: number): boolean {
    if (stageId > 2) return false; // Stages 3-8 locked for Parts 2-4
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
      setProceduralDetailPreset(patch.graphicsPreset);
      this.rendererBundle?.applyPreset(patch.graphicsPreset);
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
          new Set([...this.save.unlockedItems, 'distilled_h2o', 'cartel_reserve', 'madrigal_origin', 'blue_syrup', 'crustless_sandwich'])
        );
        this.syncVisualUnlocks();
        break;
      case 'set_turf_95':
        this.save.turfByStage[this.save.currentStage] = 95;
        this.save.highestUnlockedStage = 2;
        if (this.save.currentStage === 1) this.krazyRig.setTurfPercent(95);
        break;
      case 'jump_stage_1':
        this.save.highestUnlockedStage = 2;
        this.syncStageWorld(1);
        this.beginShift();
        break;
      case 'jump_stage_2':
        this.save.highestUnlockedStage = 2;
        this.syncStageWorld(2);
        this.beginShift();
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
        this.finishShift(true, true);
        break;
      case 'preview_credits':
        this.setPhase('credits');
        break;
      case 'reset_clean':
        this.save = SaveManager.reset();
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
    this.fpsMonitor.sample(rawDt);

    const simActive = this.phase === 'playing' && !this.modalPauseLock && !this.dialogueModeA;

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
    }

    // Trauma-squared decaying camera shake (Tuco Counter Slam)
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
          this.finishShift(false, false);
        }
      }

      if (this.hypeFrenzyRemaining > 0) {
        this.hypeFrenzyRemaining = Math.max(0, this.hypeFrenzyRemaining - simDt);
      }
      if (this.boilerDebuffRemaining > 0) {
        this.boilerDebuffRemaining = Math.max(0, this.boilerDebuffRemaining - simDt);
      }

      // Bunsen boiler gentler skill-based heating curve + audio sweet-spot & burn telegraphs
      if (this.boilerActive) {
        const bounds = BalanceEngine.getSweetSpotBounds(this.save.companions);
        const rate = computeBoilerHeatRate(this.boilerTempC, bounds.min, bounds.max, this.boilerDebuffRemaining > 0);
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

      // EventDirector & Stage 2 Tuco Cut-In Scheduler (twice per shift)
      this.eventDirector.update(simDt);
      if (this.save.currentStage === 2 && this.tucoTriggersThisShift < 2 && !this.eventDirector.isLocked()) {
        this.tucoTimer -= simDt;
        if (this.tucoTimer <= 0) {
          this.tucoTriggersThisShift += 1;
          this.tucoTimer = 58;
          this.eventDirector.requestInterrupt({ type: 'TUCO_TASTE_TEST', priority: 10 });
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

      // Customer Queue & Street Runners
      this.customerQueue.update(simDt, this.elapsed, {
        allowSpawning: !this.eventDirector.isLocked(),
        pausePatience: this.tutorial.isActive(),
        stageId: this.save.currentStage,
        unlockedItems: this.save.unlockedItems,
        companions: this.save.companions,
        shiftsSinceJolz: this.save.shiftsSinceJolz,
      });

      this.streetRunners.update(simDt, this.elapsed, !this.tutorial.isActive() && !this.eventDirector.isLocked(), this.save.currentStage);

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
    });
    const tutHighlight = this.tutorial.getHighlightStation();
    const smartTarget = tutHighlight ?? (liveAdvice.nextStation !== 'dump' ? liveAdvice.nextStation : null);

    this.grinder.setHighlight(smartTarget === 'grinder' || this.hoveredStation === 'grinder');
    this.bunsen.setHighlight(smartTarget === 'bunsen' || this.hoveredStation === 'bunsen' || this.boilerActive);
    this.pipette.setMilkHighlight(smartTarget === 'milk' || this.hoveredStation === 'milk');
    this.pipette.setPipetteHighlight(smartTarget === 'pipette' || this.hoveredStation === 'pipette');
    this.edibles.setHighlight(smartTarget === 'edibles' || this.hoveredStation === 'edibles');
    this.rv.setWindowHighlight(smartTarget === 'window' || this.hoveredStation === 'window');

    this.bunsen.setState(this.boilerActive, this.boilerTempC);
    this.worldComposer.update(dt, this.elapsed);
    this.rv.update(dt, this.elapsed);
    this.particles.update(dt);
    this.grinder.update(dt, this.elapsed);
    this.bunsen.update(dt, this.elapsed);
    this.pipette.update(dt, this.elapsed);
    this.edibles.update(dt, this.elapsed);
    this.walterRig.update(dt, this.elapsed, this.boilerActive);
    const activeRecipe = activeCustSnap ? getRecipeById(activeCustSnap.recipeId) : null;
    const milkKey: MilkId = this.selectedMilk !== 'none' ? this.selectedMilk : 'whole_milk';
    this.jesseController.update({
      dt,
      elapsed: this.elapsed,
      simActive: simActive && simDt > 0,
      autoPrepEnabled: this.save.settings.jesseAutoPrep,
      tutorialActive: this.tutorial.isActive(),
      activeCustomer: activeCustSnap,
      customerRequiresMilk: Boolean(activeRecipe?.requiresMilk),
      cup: this.cup,
      boilerActive: this.boilerActive,
      boilerTempC: this.boilerTempC,
      sweetSpotMin: sweetBounds.min,
      hasSelectedBeanStock: (this.save.inventory[this.selectedBean] ?? 0) > 0,
      hasSelectedMilkStock: (this.save.inventory[milkKey] ?? 0) > 0,
    });
    this.krazyRig.update(dt, this.elapsed);
    const avgPurity = this.shiftCupsServed > 0 ? this.shiftPuritySum / this.shiftCupsServed : 65;
    this.rivalTraffic.update(dt, this.elapsed, this.save.currentStage, simActive && simDt > 0, {
      avgPurity,
      streak: this.streak,
      rvQueueLength: activeCustSnap ? 1 : 0,
      krazyQueueLength: this.rivalTraffic.getQueueLength(),
      krazyPromoActive: this.rivalTraffic.isPromoActive(),
      turfPercent: this.save.turfByStage[this.save.currentStage] ?? 0,
    });
    this.lowriderRig.update(dt, this.elapsed);
    this.companions3D.update(dt, this.elapsed);
    this.secretCats.update(dt, this.elapsed);

    // 4. Render WebGPU / WebGL2 Frame
    this.rendererBundle?.renderFrame(this.scene, this.camera);

    // 5. Project 3D-to-2D World Bubbles via translate3d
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

  private projectWorldPoint(
    worldPos: THREE.Vector3,
    rect: DOMRect
  ): { x: number; y: number; visible: boolean } {
    this.camera.getWorldDirection(this._camForward);
    this._toTarget.subVectors(worldPos, this.camera.position);
    const dot = this._toTarget.dot(this._camForward);
    if (dot <= 0.15) {
      return { x: -999, y: -999, visible: false };
    }
    this._projVec.copy(worldPos).project(this.camera);
    const inFrustum =
      this._projVec.z >= -1 &&
      this._projVec.z <= 1 &&
      this._projVec.x >= -1.08 &&
      this._projVec.x <= 1.08 &&
      this._projVec.y >= -1.08 &&
      this._projVec.y <= 1.08;
    const x = (this._projVec.x * 0.5 + 0.5) * rect.width;
    const y = (-this._projVec.y * 0.5 + 0.5) * rect.height;
    return { x, y, visible: inFrustum };
  }

  private emitProjections(): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const bubbles: ProjectedBubble[] = [];

    // Active Customer Head Order Bubble
    const cust = this.customerQueue.getActiveSnapshot();
    if (cust && this.customerQueue.getHeadWorldPosition(this._projVec)) {
      const p = this.projectWorldPoint(this._projVec, rect);
      if (p.visible) {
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
        });
      }
    }

    // Street Runner Bulk Thermos Bubble
    const runner = this.streetRunners.getSnapshot();
    if (runner.active && this.streetRunners.getHeadWorldPosition(this._projVec)) {
      const p = this.projectWorldPoint(this._projVec, rect);
      if (p.visible) {
        bubbles.push({
          id: 'runner-bubble',
          kind: 'runner',
          x: p.x,
          y: p.y,
          visible: true,
          title: runner.name,
          subtitle: `Thermos ${runner.thermosesFilled}/${runner.thermosesNeeded} (+${runner.turfReward.toFixed(1)}% Turf)`,
          accent: '#00E5FF',
          badge: `${runner.timeRemaining}s`,
        });
      }
    }

    // Desert Sprout Easter Egg indicator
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
          subtitle: 'Click flower',
          accent: '#00E5FF',
        });
      }
    }

    // Stage 1 Krazy Cake Rival Competition Status Bubble (when promo or queue active)
    if (this.save.currentStage === 1 && (this.rivalTraffic.isPromoActive() || this.rivalTraffic.getQueueLength() > 0)) {
      const p = this.projectWorldPoint(this.rivalTraffic.getBubbleAnchorWorld(), rect);
      if (p.visible) {
        const qLen = this.rivalTraffic.getQueueLength();
        const promo = this.rivalTraffic.isPromoActive();
        bubbles.push({
          id: 'rival-krazy-bubble',
          kind: 'rival',
          x: p.x,
          y: p.y,
          visible: true,
          title: 'Krazy Cake',
          subtitle: promo ? '$1 Donut Flash Sale' : `${qLen} ${qLen === 1 ? 'shopper' : 'shoppers'} in line`,
          accent: promo ? '#EF4444' : '#F59E0B',
          badge: promo ? 'PROMO' : `QUEUE ${qLen}`,
        });
      }
    }

    const laidOut = resolveBubbleOverlaps(bubbles, rect.width, rect.height);
    this.callbacks.onProjections(laidOut);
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
      jesseStatus: this.jesseController.getStatusLabel(),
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
      fps: this.fpsMonitor.getFps(),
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
    this.grinder.dispose();
    this.bunsen.dispose();
    this.pipette.dispose();
    this.edibles.dispose();
    this.walterRig.dispose();
    this.jesseRig.dispose();
    this.krazyRig.dispose();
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
