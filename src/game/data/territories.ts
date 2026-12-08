export interface TerritorySpec {
  id: number;
  part: number;
  partLabel: string;
  name: string;
  subtitle: string;
  rivalName: string;
  syndicateName: string;
  syndicateHP: number;
  shiftPushback: number;
  targetPurity: string;
  estShifts: string;
  signatureMechanics: string;
  mapX: number; // 0..100 SVG coords
  mapY: number;
  playableInPart1: boolean;
  comingSoonStamp?: string;
  diorama: {
    skyTop: string;
    skyMid: string;
    skyBottom: string;
    mesaColor: string;
    groundColor: string;
    accentColor: string;
    silhouetteKind: 'desert_shack' | 'junkyard' | 'south_valley' | 'superstore' | 'courthouse' | 'laundry' | 'compound' | 'superlab';
  };
}

export const TERRITORIES: TerritorySpec[] = [
  {
    id: 1,
    part: 1,
    partLabel: 'Part 1 (v1.0)',
    name: "To'hajiilee Desert",
    subtitle: 'Red-rock mesa turnout & dirt shoulder',
    rivalName: 'Krazy-Bake',
    syndicateName: 'Krazy Cake',
    syndicateHP: 650,
    shiftPushback: 3.0,
    targetPurity: '50% - 72%',
    estShifts: '2 shifts',
    signatureMechanics: 'Shift 1 Tutorial, Street Runners (Batcher & Skinny Latte), Desert Sprout (Pixelilo).',
    mapX: 16,
    mapY: 72,
    playableInPart1: true,
    diorama: {
      skyTop: '#2D4B6E',
      skyMid: '#C87841',
      skyBottom: '#EAB676',
      mesaColor: '#9C4A2A',
      groundColor: '#C48B54',
      accentColor: '#F59E0B',
      silhouetteKind: 'desert_shack',
    },
  },
  {
    id: 2,
    part: 1,
    partLabel: 'Part 1 (v1.0)',
    name: 'The Junkyard',
    subtitle: 'Crushed-car salvage lot off I-40',
    rivalName: 'Tuco Salamancafe',
    syndicateName: 'Salamancafe Crew',
    syndicateHP: 1400,
    shiftPushback: 4.0,
    targetPurity: '75% - 85%',
    estShifts: '2 - 3 shifts',
    signatureMechanics: 'Tuco Cut-In Taste Test (Zero Chili-P, >=75%), Pulsing Gold Lowrider, Jolz & Duminiki (Lilo 3D).',
    mapX: 31,
    mapY: 56,
    playableInPart1: true,
    diorama: {
      skyTop: '#312A48',
      skyMid: '#B85D3B',
      skyBottom: '#E09A55',
      mesaColor: '#5B3D2E',
      groundColor: '#7A5B47',
      accentColor: '#D4AF37',
      silhouetteKind: 'junkyard',
    },
  },
  {
    id: 3,
    part: 2,
    partLabel: 'Part 2 (v1.2)',
    name: 'The South Valley',
    subtitle: 'Sun-bleached adobe corner',
    rivalName: 'Tio Salaman-cafe',
    syndicateName: 'SalamanCafe Family',
    syndicateHP: 2600,
    shiftPushback: 5.0,
    targetPurity: '80% - 88%',
    estShifts: '3 - 4 shifts',
    signatureMechanics: 'Tio Bell Rush (45s), Jane Margo-latte visit, Persistent DEA Heat & ASAC Hank Spot Checks.',
    mapX: 46,
    mapY: 68,
    playableInPart1: false,
    comingSoonStamp: 'COMING IN PART 2 — v1.2',
    diorama: {
      skyTop: '#2A3A52',
      skyMid: '#A65B3F',
      skyBottom: '#D49A6A',
      mesaColor: '#6D4334',
      groundColor: '#8B6852',
      accentColor: '#F59E0B',
      silhouetteKind: 'south_valley',
    },
  },
  {
    id: 4,
    part: 2,
    partLabel: 'Part 2 (v1.2)',
    name: 'Superstore Parking Lot',
    subtitle: 'Sun-baked concrete tarmac',
    rivalName: 'Salamancafe Twins',
    syndicateName: 'Cartel Enforcers',
    syndicateHP: 4200,
    shiftPushback: 6.0,
    targetPurity: '85% - 93%',
    estShifts: '4 - 5 shifts',
    signatureMechanics: 'Burner Phone "1 MINUTE" warning, Silent Icon-Only Dual Orders (5s sync), Silver Tamper-Axe.',
    mapX: 55,
    mapY: 46,
    playableInPart1: false,
    comingSoonStamp: 'COMING IN PART 2 — v1.2',
    diorama: {
      skyTop: '#1F2A3A',
      skyMid: '#6E4C52',
      skyBottom: '#C78A68',
      mesaColor: '#3B3F4A',
      groundColor: '#4A4E57',
      accentColor: '#EF4444',
      silhouetteKind: 'superstore',
    },
  },
  {
    id: 5,
    part: 3,
    partLabel: 'Part 3 (v1.4)',
    name: 'Courthouse Plaza',
    subtitle: 'Downtown civic marble steps',
    rivalName: 'Howeird Hamlin',
    syndicateName: 'Brewing Brewing McGill',
    syndicateHP: 6800,
    shiftPushback: 7.0,
    targetPurity: '90% - 95%',
    estShifts: '5 - 6 shifts',
    signatureMechanics: 'BBM Intern poaching, Skyler A1A Car Wash laundering, Saul Brewman, Mike & Huell.',
    mapX: 67,
    mapY: 36,
    playableInPart1: false,
    comingSoonStamp: 'COMING IN PART 3 — v1.4',
    diorama: {
      skyTop: '#1B2D4B',
      skyMid: '#3C5F8C',
      skyBottom: '#9BBBD4',
      mesaColor: '#34475E',
      groundColor: '#566270',
      accentColor: '#3B82F6',
      silhouetteKind: 'courthouse',
    },
  },
  {
    id: 6,
    part: 3,
    partLabel: 'Part 3 (v1.4)',
    name: 'Industrial Laundry',
    subtitle: 'Lavanderia Brillante loading dock',
    rivalName: 'Gus Frappe & Gale',
    syndicateName: 'Los Cafe Hermanos',
    syndicateHP: 11500,
    shiftPushback: 8.5,
    targetPurity: '95% - 99.1%',
    estShifts: '6 - 7 shifts',
    signatureMechanics: 'Gus zero-error AI rival, Gale opera critique (-15% boiler; 99.1% = +10% Turf), Heavy DEA Raids.',
    mapX: 77,
    mapY: 54,
    playableInPart1: false,
    comingSoonStamp: 'COMING IN PART 3 — v1.4',
    diorama: {
      skyTop: '#13202E',
      skyMid: '#24414D',
      skyBottom: '#4E7A72',
      mesaColor: '#25333A',
      groundColor: '#354147',
      accentColor: '#10B981',
      silhouetteKind: 'laundry',
    },
  },
  {
    id: 7,
    part: 4,
    partLabel: 'Part 4 (v1.6)',
    name: 'The Desert Compound',
    subtitle: 'Chain-link razorwire perimeter at midnight',
    rivalName: 'Uncle Jack, Todd & Lydia',
    syndicateName: 'Compound Crew',
    syndicateHP: 19500,
    shiftPushback: 10.0,
    targetPurity: '99.1% Mandatory',
    estShifts: '7 - 8 shifts',
    signatureMechanics: "Todd's 85.0% Purity Floor, 60s Shakedowns + Remote Espresso Turret, Lydia Czech Exports.",
    mapX: 85,
    mapY: 32,
    playableInPart1: false,
    comingSoonStamp: 'COMING IN PART 4 — v1.6',
    diorama: {
      skyTop: '#080C14',
      skyMid: '#182032',
      skyBottom: '#3A3236',
      mesaColor: '#1E1E24',
      groundColor: '#2B2624',
      accentColor: '#EF4444',
      silhouetteKind: 'compound',
    },
  },
  {
    id: 8,
    part: 4,
    partLabel: 'Part 4 (v1.6)',
    name: 'Underground Superlab',
    subtitle: 'Stainless steel subterranean vault',
    rivalName: 'Endless Export Cartels',
    syndicateName: 'Global Distribution',
    syndicateHP: 99999,
    shiftPushback: 0,
    targetPurity: '99.1% Endless',
    estShifts: 'Endless',
    signatureMechanics: "Superlab interior swap, Gale's Automated Vacuum Siphon Rig (96.0% cup / 18s), Grand Credits.",
    mapX: 91,
    mapY: 64,
    playableInPart1: false,
    comingSoonStamp: 'COMING IN PART 4 — v1.6',
    diorama: {
      skyTop: '#071419',
      skyMid: '#0B2F3B',
      skyBottom: '#0E4E5E',
      mesaColor: '#133540',
      groundColor: '#1C2E35',
      accentColor: '#00E5FF',
      silhouetteKind: 'superlab',
    },
  },
];

export function getTerritoryById(id: number): TerritorySpec {
  return TERRITORIES.find((t) => t.id === id) ?? TERRITORIES[0];
}
