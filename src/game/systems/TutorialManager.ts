import type { DialogueMessage, StationId } from '../types';

export interface TutorialStepSpec {
  step: number;
  highlightStation: StationId | null;
  dialogue: DialogueMessage;
}

export const SHIFT_1_TUTORIAL_STEPS: TutorialStepSpec[] = [
  {
    step: 0,
    highlightStation: 'grinder',
    dialogue: {
      id: 'tut-0',
      mode: 'A',
      speaker: 'Jesse Drinkman',
      role: 'Brewing Partner',
      portraitId: 'jesse',
      accentColor: '#F59E0B',
      text: "Yo, Mr. Roast! Welcome to To'hajiilee. Krazy-Bake is selling stale donuts across the dirt lot, so let's show these desert fiends real chemistry. Start by clicking the Grinder (or press [1]) to dose fresh beans.",
      actionLabel: 'Got it — Hit Grinder',
      skipLabel: 'Skip Tutorial',
    },
  },
  {
    step: 1,
    highlightStation: 'bunsen',
    dialogue: {
      id: 'tut-1',
      mode: 'A',
      speaker: 'Jesse Drinkman',
      role: 'Brewing Partner',
      portraitId: 'jesse',
      accentColor: '#00E5FF',
      text: "Nice! Now click the Bunsen Boiler (or press [2]) to ignite the flask. Watch the thermometer climb into the 92C - 96C Lab Sweet Spot, then hit [Space] or click the Boiler again to lock your brew temperature!",
      actionLabel: 'Light the Bunsen',
      skipLabel: 'Skip Tutorial',
    },
  },
  {
    step: 2,
    highlightStation: 'pipette',
    dialogue: {
      id: 'tut-2',
      mode: 'A',
      speaker: 'Jesse Drinkman',
      role: 'Brewing Partner',
      portraitId: 'jesse',
      accentColor: '#EF4444',
      text: "Clean extraction! Before we pass this out the window, click the Pipette Rack ([4]) to add a dash of my signature Chili-P Powder (caps purity at 72.0%, but Stage 1 regulars love the kick — just NEVER give Chili-P to Tuco in Stage 2!).",
      actionLabel: 'Add Chili-P',
      skipLabel: 'Skip Tutorial',
    },
  },
  {
    step: 3,
    highlightStation: 'window',
    dialogue: {
      id: 'tut-3',
      mode: 'A',
      speaker: 'Jesse Drinkman',
      role: 'Brewing Partner',
      portraitId: 'jesse',
      accentColor: '#10B981',
      text: "Cup's hot and ready. Click the Serving Window (or press [5]) to hand it off, stack cash, and push Krazy-Bake's Turf Dominance to 100%. Use [M] for Turf Map, [I] for Pantry, and [F] for Lab Gear!",
      actionLabel: "Let's Cook",
      skipLabel: 'Skip Tutorial',
    },
  },
];

export class TutorialManager {
  private currentStep = -1;
  private active = false;

  start(): TutorialStepSpec {
    this.active = true;
    this.currentStep = 0;
    return SHIFT_1_TUTORIAL_STEPS[0];
  }

  isActive(): boolean {
    return this.active;
  }

  getStepIndex(): number {
    return this.active ? this.currentStep : -1;
  }

  getHighlightStation(): StationId | null {
    if (!this.active || this.currentStep < 0) return null;
    return SHIFT_1_TUTORIAL_STEPS[this.currentStep]?.highlightStation ?? null;
  }

  onStationUsed(station: StationId): TutorialStepSpec | null {
    if (!this.active) return null;
    const expected = this.getHighlightStation();
    if (station !== expected) return null;

    this.currentStep += 1;
    if (this.currentStep >= SHIFT_1_TUTORIAL_STEPS.length) {
      this.active = false;
      this.currentStep = -1;
      return null;
    }
    return SHIFT_1_TUTORIAL_STEPS[this.currentStep];
  }

  skip(): void {
    this.active = false;
    this.currentStep = -1;
  }
}
