import type { FabricPattern } from '../core/ProceduralPBRFactory';

export type CustomerOutfitStyle = 'flannel_open' | 'denim_vest' | 'hoodie' | 'work_jacket' | 'henley';
export type CustomerHeadwearStyle = 'trucker_cap' | 'desert_hat' | 'beanie' | 'bandana' | 'hair_swept' | 'hair_ponytail';

export interface WardrobePalette {
  id: string;
  label: string;
  skin: number;
  hair: number;
  eyeHex: string;
  shirt: number;
  shirtAccent: number;
  shirtPattern: FabricPattern;
  outerColor: number;
  pants: number;
  shoeColor: number;
  isBoot: boolean;
  outfitStyle: CustomerOutfitStyle;
  headwear: CustomerHeadwearStyle;
  hatColor: number | null;
  eyewear: 'none' | 'aviators' | 'glasses';
  facialHair: 'none' | 'stubble' | 'mustache' | 'goatee';
  hasBackpack?: boolean;
  heightScale: number;
  torsoBulk: number;
}

export const STAGE_WARDROBES: Record<number, WardrobePalette[]> = {
  1: [
    {
      id: 'desert_fiend_a',
      label: 'Mesa Drifter',
      skin: 0xd9a782,
      hair: 0x3b2a1e,
      eyeHex: '#5A4A36',
      shirt: 0x9b3b2c,
      shirtAccent: 0x262d36,
      shirtPattern: 'flannel',
      outerColor: 0x8d5b3e,
      pants: 0x374554,
      shoeColor: 0x4a3222,
      isBoot: true,
      outfitStyle: 'flannel_open',
      headwear: 'desert_hat',
      hatColor: 0x5c4738,
      eyewear: 'none',
      facialHair: 'stubble',
      heightScale: 1.0,
      torsoBulk: 1.04,
    },
    {
      id: 'desert_fiend_b',
      label: 'Route 66 Regular',
      skin: 0xc9936d,
      hair: 0x221b18,
      eyeHex: '#3B4F5C',
      shirt: 0x4b5d4e,
      shirtAccent: 0x2d352e,
      shirtPattern: 'cotton',
      outerColor: 0x33475b,
      pants: 0x2f3640,
      shoeColor: 0x22252a,
      isBoot: false,
      outfitStyle: 'denim_vest',
      headwear: 'trucker_cap',
      hatColor: 0x8c2f23,
      eyewear: 'aviators',
      facialHair: 'mustache',
      heightScale: 1.02,
      torsoBulk: 1.06,
    },
    {
      id: 'desert_fiend_c',
      label: 'Sunburnt Commuter',
      skin: 0xe3b695,
      hair: 0x6b472b,
      eyeHex: '#4A7368',
      shirt: 0xa67c37,
      shirtAccent: 0x523b18,
      shirtPattern: 'fleece',
      outerColor: 0x424e59,
      pants: 0x4b433a,
      shoeColor: 0x332b26,
      isBoot: false,
      outfitStyle: 'hoodie',
      headwear: 'hair_ponytail',
      hatColor: null,
      eyewear: 'glasses',
      facialHair: 'none',
      hasBackpack: true,
      heightScale: 0.95,
      torsoBulk: 0.92,
    },
    {
      id: 'desert_fiend_d',
      label: 'Highway Hiker',
      skin: 0xd19f7c,
      hair: 0x2e231c,
      eyeHex: '#596E51',
      shirt: 0x3a6152,
      shirtAccent: 0xd8c39e,
      shirtPattern: 'flannel',
      outerColor: 0x6e543b,
      pants: 0x43484e,
      shoeColor: 0x4f3524,
      isBoot: true,
      outfitStyle: 'work_jacket',
      headwear: 'beanie',
      hatColor: 0x3a4a52,
      eyewear: 'none',
      facialHair: 'goatee',
      hasBackpack: true,
      heightScale: 0.99,
      torsoBulk: 1.0,
    },
  ],
  2: [
    {
      id: 'scrapper_a',
      label: 'Salvage Welder',
      skin: 0xcf9a74,
      hair: 0x1f1d1d,
      eyeHex: '#3A4652',
      shirt: 0x424a52,
      shirtAccent: 0x262b30,
      shirtPattern: 'canvas',
      outerColor: 0x5c3e2b,
      pants: 0x2a2d34,
      shoeColor: 0x2b1d14,
      isBoot: true,
      outfitStyle: 'work_jacket',
      headwear: 'trucker_cap',
      hatColor: 0x7c3424,
      eyewear: 'aviators',
      facialHair: 'goatee',
      heightScale: 1.04,
      torsoBulk: 1.12,
    },
    {
      id: 'scrapper_b',
      label: 'Parts Runner',
      skin: 0xb6815c,
      hair: 0x26201c,
      eyeHex: '#4E3B2B',
      shirt: 0x78442a,
      shirtAccent: 0x261c17,
      shirtPattern: 'flannel',
      outerColor: 0x2c343d,
      pants: 0x323942,
      shoeColor: 0x1d1e22,
      isBoot: false,
      outfitStyle: 'flannel_open',
      headwear: 'bandana',
      hatColor: 0x9e2a2b,
      eyewear: 'none',
      facialHair: 'stubble',
      heightScale: 0.98,
      torsoBulk: 1.02,
    },
    {
      id: 'scrapper_c',
      label: 'Crusher Operator',
      skin: 0xdcb08e,
      hair: 0x523b2a,
      eyeHex: '#4F6D7A',
      shirt: 0x3c4f44,
      shirtAccent: 0x202b24,
      shirtPattern: 'cotton',
      outerColor: 0x45494e,
      pants: 0x2c3038,
      shoeColor: 0x3b2619,
      isBoot: true,
      outfitStyle: 'denim_vest',
      headwear: 'beanie',
      hatColor: 0x363a40,
      eyewear: 'glasses',
      facialHair: 'mustache',
      heightScale: 1.01,
      torsoBulk: 1.08,
    },
    {
      id: 'scrapper_d',
      label: 'Lot Mechanic',
      skin: 0xe2b796,
      hair: 0x291e17,
      eyeHex: '#3E5C54',
      shirt: 0x2f4858,
      shirtAccent: 0x1c2c36,
      shirtPattern: 'cotton',
      outerColor: 0x6b4730,
      pants: 0x333942,
      shoeColor: 0x262320,
      isBoot: true,
      outfitStyle: 'henley',
      headwear: 'hair_swept',
      hatColor: null,
      eyewear: 'none',
      facialHair: 'none',
      heightScale: 0.96,
      torsoBulk: 0.95,
    },
  ],
};

export const GENERIC_CUSTOMER_NAMES: Record<number, string[]> = {
  1: ['Dusty Ray', 'Cactus Pete', 'Tumbleweed Lou', 'Mesa Carl', 'Gravel Gina', 'Sunbelt Sam'],
  2: ['Torq Manny', 'Axle Vic', 'Rusty Hal', 'Crusher Dom', 'Carburetor Sal', 'Scrapper Dee'],
};
