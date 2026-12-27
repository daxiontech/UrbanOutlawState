export const LOADING_SLIDES = [
  {
    id: 'splash',
    image: './assets/art/bg_loading_splash.png',
    isNative16x9: true,
    isSplashWithBar: true,
    title: 'URBAN OUTLAW STATE',
    tag: '77.4 KM² NEW YORK STATE',
    tip: 'Explore Westbridge, Midtown, Brooklyn Crossing, Westbridge Correctional, and Liberty Beach in 3D.',
    status: 'Initializing World Engine...'
  },
  {
    id: 'duo',
    image: './assets/art/bg_loading_duo.png',
    isNative16x9: true,
    isSplashWithBar: false,
    title: 'ETHAN COLE & NADIA REYES',
    tag: 'DUAL PROTAGONISTS',
    tip: 'Equip firearms or fists from the Radial Wheel, drag to orbit 360°, and customize outfits and gear.',
    status: 'Loading Protagonists & Combat Gear...'
  },
  {
    id: 'bridge',
    image: './assets/art/bg_loading_bridge.png',
    isNative16x9: true,
    isSplashWithBar: false,
    title: 'EAST RIVER CROSSING',
    tag: 'BROOKLYN & MANHATTAN',
    tip: 'Cross the Brooklyn suspension span or visit Liberty Harbor Beach where locals and tourists gather.',
    status: 'Streaming Skyline & Landmarks...'
  },
  {
    id: 'highway',
    image: './assets/art/bg_loading_highway.png',
    isNative16x9: false,
    isSplashWithBar: false,
    title: 'NEW YORK APPROACH',
    tag: 'I-87 & WESTBRIDGE CORRIDOR',
    tip: 'Walk into any open store across Westbridge or Manhattan to buy armor and medkits—or rob the register.',
    status: 'Populating Stores & Street Life...'
  },
  {
    id: 'police',
    image: './assets/art/bg_loading_police.png',
    isNative16x9: false,
    isSplashWithBar: false,
    title: 'NYPD CONTAINMENT',
    tag: 'PATROLS & ARREST UNITS',
    tip: 'NYPD cruisers conduct street stops and officers exit patrol cars on foot to pursue and arrest suspects.',
    status: 'Calibrating NYPD Pursuit AI...'
  },
  {
    id: 'liberty',
    image: './assets/art/bg_loading_liberty.png',
    isNative16x9: false,
    isSplashWithBar: false,
    title: 'LIBERTY HARBOR',
    tag: 'SOUTHERN WATERWAYS',
    tip: 'Watch the sunset behind Lady Liberty from the sandy Westbridge Shoreline Beach or Battery Pier.',
    status: 'Finalizing 77.4 km² World State...'
  }
];

export const PRISON_BOUNDS = {
  cx: -200,
  cz: -330,
  w: 84,
  d: 64
};

// Sandy beachfront overlooking Liberty Harbor
export const BEACH_BOUNDS = {
  cx: -275,
  cz: 185,
  w: 250,
  d: 58
};

// Enterable, interactable & robbable 3D storefronts positioned cleanly facing roads
export const STORES_LIST = [
  {
    id: 'westbridge_bodega',
    name: 'Westbridge 24/7 Bodega',
    type: 'convenience',
    x: -446,
    z: -396,
    facing: 0, // +Z faces road at z = -420.. or let's face +X/-Z carefully: road is at x=-420, z=-420!
    // Facing +Math.PI/2 (+X) faces straight onto x=-420 avenue!
    rotY: Math.PI / 2,
    accent: '#e6c367',
    lootMin: 1250,
    lootMax: 2400
  },
  {
    id: 'westbridge_arms',
    name: 'Westbridge Pawn & Arms',
    type: 'armory',
    x: -394,
    z: -346,
    rotY: -Math.PI / 2, // Faces -X onto x=-420 avenue!
    accent: '#e04856',
    lootMin: 2200,
    lootMax: 3900
  },
  {
    id: 'docks_market',
    name: 'Docks Liquor & Lotto',
    type: 'convenience',
    x: -446,
    z: -36,
    rotY: Math.PI / 2, // Faces +X onto x=-420 avenue
    accent: '#3cb371',
    lootMin: 1100,
    lootMax: 2100
  },
  {
    id: 'midtown_apparel',
    name: 'Midtown Outfitter',
    type: 'clothing',
    x: 214,
    z: -215,
    rotY: Math.PI / 2, // Faces +X onto x=240 Fifth Ave!
    accent: '#60a5fa',
    lootMin: 1800,
    lootMax: 3200
  },
  {
    id: 'fifth_ave_jewelry',
    name: 'Fifth Ave Watch & Vault',
    type: 'jewelry',
    x: 266,
    z: -105,
    rotY: -Math.PI / 2, // Faces -X onto x=240 Fifth Ave!
    accent: '#f3e5ab',
    lootMin: 3100,
    lootMax: 5200
  },
  {
    id: 'financial_express',
    name: 'Wall St 24/7 Express',
    type: 'convenience',
    x: 214,
    z: 195,
    rotY: Math.PI / 2, // Faces +X onto x=240!
    accent: '#3cb371',
    lootMin: 1500,
    lootMax: 2900
  }
];

export const DISTRICTS = [
  {
    id: 'westbridge_town',
    name: 'Westbridge Old Town',
    subtitle: 'Upstate Hub • Bodega, Arms & Customs',
    x: -420,
    z: -420,
    radius: 210,
    color: '#d4af37',
    threat: 'LOW',
    landmark: 'Westbridge Customs'
  },
  {
    id: 'westbridge_prison',
    name: 'Westbridge Correctional',
    subtitle: 'Maximum Security • Cell Blocks & Yard',
    x: -200,
    z: -330,
    radius: 130,
    color: '#fb923c',
    threat: 'RESTRICTED',
    landmark: 'State Penitentiary'
  },
  {
    id: 'westbridge_docks',
    name: 'Westbridge Rail & Docks',
    subtitle: 'Freight Yards • Waterfront Liquor',
    x: -460,
    z: -10,
    radius: 185,
    color: '#e0a96d',
    threat: 'MEDIUM',
    landmark: 'Metro Freight Yard'
  },
  {
    id: 'liberty_beach',
    name: 'Westbridge Shoreline Beach',
    subtitle: 'Boardwalk • Palms & Sunbathers',
    x: -275,
    z: 185,
    radius: 150,
    color: '#fde68a',
    threat: 'LOW',
    landmark: 'Sandy Boardwalk'
  },
  {
    id: 'hudson_corridor',
    name: 'Hudson Expressway (I-87)',
    subtitle: 'Toll Gantries • High-Speed Span',
    x: -60,
    z: -240,
    radius: 190,
    color: '#e2e8f0',
    threat: 'MEDIUM',
    landmark: 'NY Highway Gantry'
  },
  {
    id: 'midtown',
    name: 'Midtown Skyline',
    subtitle: 'Empire Spire • Outfitter & Jewelry',
    x: 280,
    z: -220,
    radius: 220,
    color: '#cbd5e1',
    threat: 'HIGH',
    landmark: 'Empire Spire'
  },
  {
    id: 'brooklyn_bridge',
    name: 'Brooklyn Crossing',
    subtitle: 'Suspension Span • East River',
    x: 470,
    z: 220,
    radius: 180,
    color: '#e5989b',
    threat: 'MEDIUM',
    landmark: 'Brooklyn Bridge'
  },
  {
    id: 'financial',
    name: 'Financial District',
    subtitle: 'Wall Canyon • NYPD Precinct 1',
    x: 180,
    z: 260,
    radius: 190,
    color: '#93c5fd',
    threat: 'HIGH',
    landmark: 'One World & Precinct 1'
  },
  {
    id: 'liberty_harbor',
    name: 'Liberty Harbor',
    subtitle: 'Liberty Island • Statue & Ferry Bay',
    x: -260,
    z: 420,
    radius: 200,
    color: '#a7f3d0',
    threat: 'LOW',
    landmark: 'Statue of Liberty'
  }
];

export const WEAPONS_LIST = [
  { id: 'unarmed', name: 'Fists / Unarmed', short: 'FISTS', slot: 0, dmg: 22, fireRate: 0.42, desc: 'Close-quarters street brawling' },
  { id: 'pistol', name: '9mm Heavy Pistol', short: 'PISTOL', slot: 1, dmg: 45, fireRate: 0.34, desc: 'Standard semi-auto sidearm' },
  { id: 'smg', name: 'Micro SMG', short: 'SMG', slot: 2, dmg: 24, fireRate: 0.11, desc: 'Compact drive-by rapid fire' },
  { id: 'rifle', name: 'Tactical Carbine', short: 'CARBINE', slot: 3, dmg: 38, fireRate: 0.14, desc: 'Mid-range precision assault rifle' },
  { id: 'shotgun', name: 'Pump Shotgun', short: 'SHOTGUN', slot: 4, dmg: 95, fireRate: 0.72, desc: 'Heavy close-range breaching scattergun' }
];

export const ACCESSORIES_LIST = [
  { id: 'shades', name: 'Dark Aviators', short: 'SHADES', desc: 'Polarized eyewear' },
  { id: 'jewelry', name: 'Chain & Hoops', short: 'JEWELRY', desc: 'Silver Cuban link / Hoop earrings' },
  { id: 'vest', name: 'Kevlar Plate Vest', short: 'ARMOR', desc: 'Ballistic torso carrier' },
  { id: 'duffel', name: 'Heist Duffel Bag', short: 'DUFFEL', desc: 'Tactical cash & gear pack' }
];

export const INITIAL_PROFILES = {
  ethan: {
    id: 'ethan',
    name: 'Ethan Cole',
    codename: 'WESTBRIDGE RUNNER',
    origin: 'Westbridge Old Town',
    bio: 'Precision wheelman raised on the Westbridge rail yards. Knows every shortcut between the I-95 gantries and Manhattan.',
    cash: 14500,
    outfit: 'open_hoodie',
    hairStyle: 'taper_fade',
    vehicle: 'Dominator GT Coupe',
    vehicleColor: '#13161d',
    weapon: 'pistol',
    accessories: ['jewelry'],
    perk: 'Wheelman Reflex',
    stats: { driving: 92, stealth: 74, stamina: 82, cred: 80 }
  },
  nadia: {
    id: 'nadia',
    name: 'Nadia Reyes',
    codename: 'MIDTOWN PHANTOM',
    origin: 'Midtown Skyline',
    bio: 'High-stakes infiltrator operating out of Midtown penthouses. Reads NYPD frequencies and slips through harbor blockades.',
    cash: 22800,
    outfit: 'noir_top',
    hairStyle: 'high_ponytail',
    vehicle: 'Unmarked Interceptor',
    vehicleColor: '#1c2029',
    weapon: 'smg',
    accessories: ['jewelry'],
    perk: 'Ghost Signal',
    stats: { driving: 84, stealth: 95, stamina: 79, cred: 91 }
  }
};

export const CUSTOMIZATION_OPTIONS = {
  outfits: {
    ethan: [
      { id: 'open_hoodie', label: 'Open Black Hoodie', note: 'White tee, dark hoodie & jeans', topColor: '#17191f', innerColor: '#e9ecef', pantsColor: '#1b2230', shoeColor: '#f1f5f9' },
      { id: 'tactical_bomber', label: 'Olive Bomber Jacket', note: 'Flight bomber & charcoal cargos', topColor: '#2d3b2d', innerColor: '#1a1c20', pantsColor: '#24272e', shoeColor: '#18181b' },
      { id: 'racer_leather', label: 'Crimson Street Leather', note: 'Two-tone moto jacket & denim', topColor: '#5c1922', innerColor: '#141418', pantsColor: '#161b26', shoeColor: '#d4d4d8' },
      { id: 'exec_suit', label: 'Midtown Tailored Suit', note: 'Charcoal blazer, dress shirt & slacks', topColor: '#232730', innerColor: '#f8fafc', pantsColor: '#1b1e26', shoeColor: '#111114' }
    ],
    nadia: [
      { id: 'noir_top', label: 'Midnight Noir Outfit', note: 'Black fitted top & dark tailored pants', topColor: '#14151a', innerColor: '#14151a', pantsColor: '#191b22', shoeColor: '#16161a' },
      { id: 'cropped_moto', label: 'Burgundy Cropped Jacket', note: 'Fitted racer leather & high-waist jeans', topColor: '#591c2b', innerColor: '#f1f5f9', pantsColor: '#1b2436', shoeColor: '#111318' },
      { id: 'harbor_ops', label: 'Slate Tactical Cargo', note: 'Fitted utility top & combat cargos', topColor: '#2c3540', innerColor: '#181b20', pantsColor: '#262b33', shoeColor: '#18181b' },
      { id: 'fifth_ave', label: 'Ivory Blazer & Trousers', note: 'Sharp Midtown blazer & dark heels', topColor: '#dcd7cc', innerColor: '#14151a', pantsColor: '#1b1d24', shoeColor: '#121216' }
    ]
  },
  hair: {
    ethan: [
      { id: 'taper_fade', label: 'Curly Taper Fade', note: 'Signature textured top & fade' },
      { id: 'buzz_cut', label: 'Clean Street Buzz', note: 'Low fade precision cut' },
      { id: 'twists', label: 'Short Box Locs', note: 'Textured street twists' }
    ],
    nadia: [
      { id: 'high_ponytail', label: 'High Wavy Ponytail', note: 'Signature ponytail & framing strands' },
      { id: 'loose_waves', label: 'Long Loose Waves', note: 'Flowing dark chestnut hair' },
      { id: 'sleek_bun', label: 'Midtown Sleek Bun', note: 'Pulled-back tactical bun' }
    ]
  },
  vehicles: [
    { id: 'Dominator GT Coupe', note: '174 MPH Widebody V8', color: '#13161d', maxSpeed: 174 },
    { id: 'Westbridge RS4', note: 'AWD Asphalt & Gravel', color: '#273647', maxSpeed: 162 },
    { id: 'Unmarked Interceptor', note: 'Twin-Turbo Pursuit Sedan', color: '#1c2029', maxSpeed: 168 },
    { id: 'Burgundy Nightrunner', note: 'Metallic Wine Coupe', color: '#4d1620', maxSpeed: 178 }
  ],
  perks: [
    { id: 'Wheelman Reflex', note: 'Sharper cornering & faster boost' },
    { id: 'Ghost Signal', note: 'Police cooldown 35% faster' },
    { id: 'State Syndicate', note: '+25% cash from stashes' }
  ]
};

export function getDistrictAt(x, z) {
  let best = DISTRICTS[0];
  let bestDistSq = Infinity;
  for (const d of DISTRICTS) {
    const dx = x - d.x;
    const dz = z - d.z;
    const distSq = dx * dx + dz * dz;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      best = d;
    }
  }
  return best;
}
