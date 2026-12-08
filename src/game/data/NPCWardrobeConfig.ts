export interface WardrobePalette {
  id: string;
  label: string;
  skin: number;
  hair: number;
  shirt: number;
  pants: number;
  hatColor: number | null;
  heightScale: number;
}

export const STAGE_WARDROBES: Record<number, WardrobePalette[]> = {
  1: [
    {
      id: 'desert_fiend_a',
      label: 'Mesa Drifter',
      skin: 0xd9a782,
      hair: 0x3b2a1e,
      shirt: 0x8d5b3e,
      pants: 0x3c444d,
      hatColor: 0x5c4738,
      heightScale: 0.99,
    },
    {
      id: 'desert_fiend_b',
      label: 'Route 66 Regular',
      skin: 0xc9936d,
      hair: 0x221b18,
      shirt: 0x4b5d4e,
      pants: 0x2f3640,
      hatColor: null,
      heightScale: 1.02,
    },
    {
      id: 'desert_fiend_c',
      label: 'Sunburnt Commuter',
      skin: 0xe3b695,
      hair: 0x6b472b,
      shirt: 0xa67c37,
      pants: 0x4b433a,
      hatColor: 0x394b59,
      heightScale: 0.96,
    },
  ],
  2: [
    {
      id: 'scrapper_a',
      label: 'Salvage Welder',
      skin: 0xcf9a74,
      hair: 0x1f1d1d,
      shirt: 0x424a52,
      pants: 0x2a2d34,
      hatColor: 0x7c3424,
      heightScale: 1.03,
    },
    {
      id: 'scrapper_b',
      label: 'Parts Runner',
      skin: 0xb6815c,
      hair: 0x26201c,
      shirt: 0x78442a,
      pants: 0x323942,
      hatColor: null,
      heightScale: 0.98,
    },
    {
      id: 'scrapper_c',
      label: 'Crusher Operator',
      skin: 0xdcb08e,
      hair: 0x523b2a,
      shirt: 0x3c4f44,
      pants: 0x2c3038,
      hatColor: 0x3d3a35,
      heightScale: 1.01,
    },
  ],
};

export const GENERIC_CUSTOMER_NAMES: Record<number, string[]> = {
  1: ['Dusty Ray', 'Cactus Pete', 'Tumbleweed Lou', 'Mesa Carl', 'Gravel Gina', 'Sunbelt Sam'],
  2: ['Torq Manny', 'Axle Vic', 'Rusty Hal', 'Crusher Dom', 'Carburetor Sal', 'Scrapper Dee'],
};
