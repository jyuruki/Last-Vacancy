import { assetUrl } from './assets-manifest.js';
// Ported from the supplied Last Vacancy 0.24.0 Unreal project. Values are original.
export const WEAPONS = [
  {
    "burst": 1,
    "supportGrip": [
      1.3,
      -2.6,
      -1.2
    ],
    "maxBodies": 2,
    "retainedDamage": 0.38,
    "kind": "bullet",
    "id": "Pistol",
    "name": "Desk Clerk",
    "upgradedName": "Night Manager",
    "magazine": 12,
    "damage": 34,
    "interval": 0.165,
    "reload": 1.65,
    "pellets": 1,
    "automatic": false,
    "shot": "ShotPistol",
    "spread": 0,
    "recoil": 1,
    "aimFov": 73,
    "category": "Sidearms"
  },
  {
    "burst": 1,
    "supportGrip": [
      19.0,
      -0.6,
      3.2
    ],
    "maxBodies": 3,
    "retainedDamage": 0.65,
    "kind": "bullet",
    "id": "Carbine",
    "name": "Roadmaster",
    "upgradedName": "Midnight Express",
    "magazine": 24,
    "damage": 46,
    "interval": 0.14,
    "reload": 1.85,
    "pellets": 1,
    "automatic": true,
    "shot": "ShotRifle",
    "spread": 0,
    "recoil": 0.85,
    "aimFov": 70,
    "category": "Long guns"
  },
  {
    "burst": 1,
    "supportGrip": [
      23.0,
      -0.7,
      3.9
    ],
    "maxBodies": 2,
    "retainedDamage": 0.26,
    "kind": "bullet",
    "id": "Scattergun",
    "name": "Room Sweeper",
    "upgradedName": "Housekeeping",
    "magazine": 6,
    "damage": 23,
    "interval": 0.73,
    "reload": 2.1,
    "pellets": 7,
    "automatic": false,
    "shot": "ShotScatter",
    "spread": 4.4,
    "recoil": 1.35,
    "aimFov": 76,
    "category": "Scatterguns"
  },
  {
    "burst": 1,
    "supportGrip": [
      8.0,
      -0.6,
      -0.2
    ],
    "maxBodies": 2,
    "retainedDamage": 0.43,
    "kind": "bullet",
    "id": "SMG",
    "name": "Switchboard",
    "upgradedName": "Party Line",
    "magazine": 32,
    "damage": 25,
    "interval": 0.092,
    "reload": 1.95,
    "pellets": 1,
    "automatic": true,
    "shot": "ShotSMG",
    "spread": 0,
    "recoil": 0.61,
    "aimFov": 76,
    "category": "Long guns"
  },
  {
    "burst": 1,
    "supportGrip": [
      2.0,
      -1.25,
      0.3
    ],
    "maxBodies": 3,
    "retainedDamage": 0.72,
    "kind": "bullet",
    "id": "Magnum",
    "name": "Bellringer",
    "upgradedName": "Final Notice",
    "magazine": 6,
    "damage": 105,
    "interval": 0.42,
    "reload": 1.8,
    "pellets": 1,
    "automatic": false,
    "shot": "ShotMagnum",
    "spread": 0,
    "recoil": 1.53,
    "aimFov": 66,
    "category": "Sidearms"
  },
  {
    "burst": 3,
    "supportGrip": [
      23.0,
      -0.9,
      1.5
    ],
    "maxBodies": 3,
    "retainedDamage": 0.59,
    "kind": "bullet",
    "id": "Burst",
    "name": "Triplicate",
    "upgradedName": "Three-Night Stay",
    "magazine": 24,
    "damage": 39,
    "interval": 0.082,
    "reload": 1.95,
    "pellets": 1,
    "automatic": false,
    "shot": "ShotBurst",
    "spread": 0,
    "recoil": 0.72,
    "aimFov": 63,
    "category": "Long guns"
  },
  {
    "burst": 1,
    "supportGrip": [
      18.0,
      -0.8,
      4.3
    ],
    "maxBodies": 3,
    "retainedDamage": 0.67,
    "kind": "bullet",
    "id": "Drum",
    "name": "Night Porter",
    "upgradedName": "Double Shift",
    "magazine": 62,
    "damage": 38,
    "interval": 0.118,
    "reload": 3.25,
    "pellets": 1,
    "automatic": true,
    "shot": "ShotDrum",
    "spread": 0,
    "recoil": 1.12,
    "aimFov": 72,
    "category": "Long guns"
  },
  {
    "burst": 1,
    "supportGrip": [
      17.0,
      -0.7,
      3.7
    ],
    "maxBodies": 4,
    "retainedDamage": 0.79,
    "kind": "bullet",
    "id": "Marksman",
    "name": "Lookout",
    "upgradedName": "Bird's-Eye View",
    "magazine": 5,
    "damage": 152,
    "interval": 0.82,
    "reload": 2.45,
    "pellets": 1,
    "automatic": false,
    "shot": "ShotMarksman",
    "spread": 0,
    "recoil": 1.55,
    "aimFov": 33,
    "category": "Long guns"
  },
  {
    "burst": 1,
    "supportGrip": [
      15.0,
      -0.7,
      3.7
    ],
    "maxBodies": 2,
    "retainedDamage": 0.34,
    "kind": "bullet",
    "id": "Coach",
    "name": "Twin Pines",
    "upgradedName": "Double Booking",
    "magazine": 2,
    "damage": 26,
    "interval": 0.29,
    "reload": 1.48,
    "pellets": 10,
    "automatic": false,
    "shot": "ShotCoach",
    "spread": 7.25,
    "recoil": 1.7,
    "aimFov": 79,
    "category": "Scatterguns"
  },
  {
    "burst": 1,
    "supportGrip": [
      7.0,
      -0.65,
      -0.1
    ],
    "maxBodies": 2,
    "retainedDamage": 0.31,
    "kind": "bullet",
    "id": "MachinePistol",
    "name": "Wake-Up Call",
    "upgradedName": "Snooze Alarm",
    "magazine": 19,
    "damage": 21,
    "interval": 0.069,
    "reload": 1.23,
    "pellets": 1,
    "automatic": true,
    "shot": "ShotMachinePistol",
    "spread": 0,
    "recoil": 0.47,
    "aimFov": 78,
    "category": "Sidearms"
  },
  {
    "burst": 1,
    "supportGrip": [
      12.0,
      -2.0,
      2.0
    ],
    "maxBodies": 1,
    "retainedDamage": 1,
    "kind": "plasma",
    "id": "Plasma",
    "name": "Neon Comet",
    "upgradedName": "Vacancy Nova",
    "magazine": 10,
    "damage": 138,
    "interval": 0.53,
    "reload": 2.15,
    "pellets": 1,
    "automatic": false,
    "shot": "ShotPlasma",
    "spread": 0,
    "recoil": 1.25,
    "aimFov": 68,
    "category": "Wonder weapons"
  },
  {
    "burst": 1,
    "supportGrip": [
      14.0,
      -1.0,
      2.5
    ],
    "maxBodies": 2,
    "retainedDamage": 0.82,
    "kind": "blade",
    "id": "Blade",
    "name": "Keypunch",
    "upgradedName": "Master Key",
    "magazine": 4,
    "damage": 188,
    "interval": 0.44,
    "reload": 1.54,
    "pellets": 1,
    "automatic": false,
    "shot": "ShotBlade",
    "spread": 0,
    "recoil": 0.91,
    "aimFov": 61,
    "category": "Wonder weapons"
  },
  {
    "burst": 1,
    "supportGrip": [
      12.0,
      -2.0,
      3.6
    ],
    "maxBodies": 3,
    "retainedDamage": 0.78,
    "kind": "relay",
    "id": "Relay",
    "name": "Storm Dial",
    "upgradedName": "Party Circuit",
    "magazine": 8,
    "damage": 103,
    "interval": 0.57,
    "reload": 2.05,
    "pellets": 1,
    "automatic": false,
    "shot": "ShotRelay",
    "spread": 0,
    "recoil": 1.04,
    "aimFov": 66,
    "category": "Wonder weapons"
  },
  {
    "burst": 1,
    "supportGrip": [
      12.0,
      -2.0,
      3.0
    ],
    "maxBodies": 1,
    "retainedDamage": 1,
    "kind": "prototype",
    "id": "Singularity",
    "name": "Lodestar",
    "upgradedName": "Deadweight",
    "magazine": 4,
    "damage": 96,
    "interval": 0.88,
    "reload": 2.35,
    "pellets": 1,
    "automatic": false,
    "shot": "ShotSingularity",
    "spread": 0,
    "recoil": 1.25,
    "aimFov": 64,
    "category": "Wonder weapons"
  },
  {
    "burst": 1,
    "supportGrip": [
      12.0,
      -2.0,
      3.0
    ],
    "maxBodies": 1,
    "retainedDamage": 1,
    "kind": "prototype",
    "id": "Rewind",
    "name": "Return Ticket",
    "upgradedName": "Yesterday Express",
    "magazine": 5,
    "damage": 69,
    "interval": 0.67,
    "reload": 2.35,
    "pellets": 1,
    "automatic": false,
    "shot": "ShotRewind",
    "spread": 0,
    "recoil": 1.25,
    "aimFov": 64,
    "category": "Wonder weapons"
  },
  {
    "burst": 1,
    "supportGrip": [
      12.0,
      -2.0,
      3.0
    ],
    "maxBodies": 1,
    "retainedDamage": 1,
    "kind": "prototype",
    "id": "Hijacker",
    "name": "Switch Witch",
    "upgradedName": "Party Line Phantom",
    "magazine": 4,
    "damage": 58,
    "interval": 0.91,
    "reload": 2.35,
    "pellets": 1,
    "automatic": false,
    "shot": "ShotHijacker",
    "spread": 0,
    "recoil": 1.25,
    "aimFov": 64,
    "category": "Wonder weapons"
  },
  {
    "burst": 1,
    "supportGrip": [
      12.0,
      -2.0,
      3.0
    ],
    "maxBodies": 1,
    "retainedDamage": 1,
    "kind": "prototype",
    "id": "Horizon",
    "name": "Last Light",
    "upgradedName": "Redshift Express",
    "magazine": 3,
    "damage": 132,
    "interval": 1.1,
    "reload": 2.35,
    "pellets": 1,
    "automatic": false,
    "shot": "ShotHorizon",
    "spread": 0,
    "recoil": 1.25,
    "aimFov": 64,
    "category": "Wonder weapons"
  },
  {
    "burst": 1,
    "supportGrip": [
      12.0,
      -2.0,
      3.0
    ],
    "maxBodies": 1,
    "retainedDamage": 1,
    "kind": "prototype",
    "id": "Architect",
    "name": "Surveyor",
    "upgradedName": "City of Glass",
    "magazine": 4,
    "damage": 75,
    "interval": 0.8,
    "reload": 2.35,
    "pellets": 1,
    "automatic": false,
    "shot": "ShotArchitect",
    "spread": 0,
    "recoil": 1.25,
    "aimFov": 64,
    "category": "Wonder weapons"
  },
  {
    "burst": 1,
    "supportGrip": [
      12.0,
      -2.0,
      3.0
    ],
    "maxBodies": 1,
    "retainedDamage": 1,
    "kind": "prototype",
    "id": "Harvester",
    "name": "Toll Collector",
    "upgradedName": "Soul Dividend",
    "magazine": 7,
    "damage": 119,
    "interval": 0.54,
    "reload": 2.35,
    "pellets": 1,
    "automatic": false,
    "shot": "ShotHarvester",
    "spread": 0,
    "recoil": 1.25,
    "aimFov": 64,
    "category": "Wonder weapons"
  },
  {
    "burst": 1,
    "supportGrip": [
      12.0,
      -2.0,
      3.0
    ],
    "maxBodies": 1,
    "retainedDamage": 1,
    "kind": "prototype",
    "id": "Fracture",
    "name": "Broken Mirror",
    "upgradedName": "Hall of Glass",
    "magazine": 5,
    "damage": 90,
    "interval": 0.76,
    "reload": 2.35,
    "pellets": 1,
    "automatic": false,
    "shot": "ShotFracture",
    "spread": 0,
    "recoil": 1.25,
    "aimFov": 64,
    "category": "Wonder weapons"
  },
  {
    "burst": 1,
    "supportGrip": [
      12.0,
      -2.0,
      3.0
    ],
    "maxBodies": 1,
    "retainedDamage": 1,
    "kind": "prototype",
    "id": "RealityFracture",
    "name": "Reality Fracture",
    "upgradedName": "Infinite Echo",
    "magazine": 5,
    "damage": 104,
    "interval": 0.79,
    "reload": 2.35,
    "pellets": 1,
    "automatic": false,
    "shot": "ShotFracture",
    "spread": 0,
    "recoil": 1.32,
    "aimFov": 64,
    "category": "Wonder weapons"
  },
  {
    "burst": 1,
    "supportGrip": [
      12.0,
      -2.0,
      3.0
    ],
    "maxBodies": 1,
    "retainedDamage": 1,
    "kind": "prototype",
    "id": "GravityBreaker",
    "name": "Gravity Breaker",
    "upgradedName": "Terminal Velocity",
    "magazine": 4,
    "damage": 118,
    "interval": 0.95,
    "reload": 2.48,
    "pellets": 1,
    "automatic": false,
    "shot": "ShotSingularity",
    "spread": 0,
    "recoil": 1.46,
    "aimFov": 65,
    "category": "Wonder weapons"
  },
  {
    "burst": 1,
    "supportGrip": [
      12.0,
      -2.0,
      3.0
    ],
    "maxBodies": 1,
    "retainedDamage": 1,
    "kind": "prototype",
    "id": "Railstorm",
    "name": "Railstorm",
    "upgradedName": "Midnight Express Line",
    "magazine": 7,
    "damage": 135,
    "interval": 0.56,
    "reload": 2.2,
    "pellets": 1,
    "automatic": false,
    "shot": "ShotRelay",
    "spread": 0,
    "recoil": 1.27,
    "aimFov": 60,
    "category": "Wonder weapons"
  },
  {
    "burst": 1,
    "supportGrip": [
      12.0,
      -2.0,
      3.0
    ],
    "maxBodies": 1,
    "retainedDamage": 1,
    "kind": "prototype",
    "id": "PatientZero",
    "name": "Marsh Orchid",
    "upgradedName": "Night Bloom",
    "magazine": 6,
    "damage": 79,
    "interval": 0.64,
    "reload": 2.35,
    "pellets": 1,
    "automatic": false,
    "shot": "ShotPatientZero",
    "spread": 0,
    "recoil": 1.25,
    "aimFov": 64,
    "category": "Wonder weapons"
  }
];
export const PERKS = [
  {
    "id": "Jug",
    "name": "Juggernog",
    "cost": 1500,
    "color": "#ca4848",
    "description": "Raise maximum health from 100 to 200."
  },
  {
    "id": "Speed",
    "name": "Speed Cola",
    "cost": 1000,
    "color": "#59af70",
    "description": "Reload in 57% of the usual time."
  },
  {
    "id": "Revive",
    "name": "Quick Revive",
    "cost": 750,
    "color": "#5dbcca",
    "description": "Get back on your feet once after a fatal hit."
  },
  {
    "id": "DoubleTap",
    "name": "Double Tap",
    "cost": 1250,
    "color": "#e9a044",
    "description": "Double each shot’s damage."
  }
];
export const EVOLUTIONS = [
  {
    "id": "Incendiary",
    "name": "Incendiary",
    "color": "#ff4209",
    "description": "Ignite targets / spread embers / death burst"
  },
  {
    "id": "Electrical",
    "name": "Electrical",
    "color": "#29c7ff",
    "description": "Arc and stun / extra links / discharge field"
  },
  {
    "id": "Kinetic",
    "name": "Kinetic",
    "color": "#ffde38",
    "description": "Punch through / retain energy / ricochet"
  },
  {
    "id": "Cryogenic",
    "name": "Cryogenic",
    "color": "#78ffde",
    "description": "Chill targets / freeze / shatter burst"
  },
  {
    "id": "Explosive",
    "name": "Explosive",
    "color": "#ff4a7a",
    "description": "Blast rounds / larger radius / secondary blast"
  }
];
export const CASES = [
  {
    "id": "Outbreak",
    "index": 0,
    "name": "Outbreak Case",
    "finishes": [
      "Field dress",
      "Marsh line",
      "Brushstroke",
      "Forest patrol",
      "Moss viper",
      "Ghost canopy"
    ],
    "texture": "/assets/textures/Outbreak.png"
  },
  {
    "id": "Containment",
    "index": 1,
    "name": "Containment Case",
    "finishes": [
      "Safety stripe",
      "Airlock",
      "Hazard pay",
      "Reactor nine",
      "Hot cell",
      "Critical mass"
    ],
    "texture": "/assets/textures/Containment.png"
  },
  {
    "id": "Aftermath",
    "index": 2,
    "name": "Aftermath Case",
    "finishes": [
      "Oxide",
      "Dust storm",
      "Rust belt",
      "Shipbreaker",
      "Sundown",
      "Last light"
    ],
    "texture": "/assets/textures/Aftermath.png"
  },
  {
    "id": "Singularity",
    "index": 3,
    "name": "Singularity Case",
    "finishes": [
      "Cold circuit",
      "Phase line",
      "Ion veil",
      "Parallax",
      "Event horizon",
      "Dark matter"
    ],
    "texture": "/assets/textures/Singularity.png"
  },
  {
    "id": "BloodMoon",
    "index": 4,
    "name": "Blood Moon Case",
    "finishes": [
      "Sanguine",
      "Omen",
      "Vesper",
      "Night vigil",
      "Total eclipse",
      "Red harvest"
    ],
    "texture": "/assets/textures/BloodMoon.png"
  },
  {
    "id": "Relic",
    "index": 5,
    "name": "Relic Case",
    "finishes": [
      "Machine brass",
      "Scrimshaw",
      "Tide mark",
      "Filigree",
      "Gilded wake",
      "Royal tide"
    ],
    "texture": "/assets/textures/Relic.png"
  },
  {
    "id": "Inbetween",
    "index": 6,
    "name": "The Inbetween Case",
    "finishes": [
      "Night register",
      "Key blank",
      "Brocatelle",
      "No vacancy",
      "Black mirror",
      "Missing guest"
    ],
    "texture": "/assets/textures/Inbetween.png"
  },
  {
    "id": "Vertigo",
    "index": 7,
    "name": "Vertigo Case",
    "finishes": [
      "Brushed steel",
      "Blue elevation",
      "Carbon lattice",
      "Night skyline",
      "Spire",
      "Skyfall"
    ],
    "texture": "/assets/textures/Vertigo.png"
  },
  {
    "id": "TerminalZero",
    "index": 8,
    "name": "Terminal Zero Case",
    "finishes": [
      "Paper ticket",
      "Local service",
      "Transfer line",
      "Signal amber",
      "Sakura express",
      "Last departure"
    ],
    "texture": "/assets/textures/TerminalZero.png"
  }
].map(item=>({...item,texture:assetUrl(item.texture)}));
export const RARITIES = [
  {
    "id": 0,
    "name": "Common",
    "color": "#bdc2ba",
    "probability": 0.55
  },
  {
    "id": 1,
    "name": "Uncommon",
    "color": "#63cf94",
    "probability": 0.25
  },
  {
    "id": 2,
    "name": "Rare",
    "color": "#4fa1ff",
    "probability": 0.12
  },
  {
    "id": 3,
    "name": "Epic",
    "color": "#b869fa",
    "probability": 0.055
  },
  {
    "id": 4,
    "name": "Legendary",
    "color": "#ff9e30",
    "probability": 0.02
  },
  {
    "id": 5,
    "name": "Mythic",
    "color": "#ff455e",
    "probability": 0.005
  }
];
export const SOURCE_CONSTANTS = {
  "sourceVersion": "0.24.0",
  "startingHealth": 100,
  "startingPoints": 500,
  "boxCost": 950,
  "packCost": 2500,
  "packedDamageMultiplier": 1.85,
  "packedMagazineMultiplier": 2,
  "knifeDamage": 114,
  "knifeReach": 1.4,
  "knifeInterval": 0.46,
  "careerLevelThresholdBase": 400,
  "masteryKillGoals": [
    100,
    500,
    1000,
    5000,
    10000
  ],
  "masteryTitles": [
    "Service ribbon",
    "Veteran",
    "Gold",
    "Obsidian",
    "Black star"
  ]
};
export const WEAPON_BY_ID = Object.fromEntries(WEAPONS.map(w => [w.id,w]));
export const KNIFE_SHAPES = ['Service knife','Clip point','Harbor cleaver','Talon','Deck dirk','Recurve'];
