from pathlib import Path
import sys
ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else "fuji-drift")

def replace_once(path_name, old, new):
    path = ROOT / path_name
    source = path.read_text(encoding="utf-8")
    count = source.count(old)
    if count != 1:
        raise SystemExit(f"{path_name}: expected one anchor, found {count}: {old[:80]!r}")
    path.write_text(source.replace(old, new, 1), encoding="utf-8")

replace_once("src/circuits.ts", """    id: 'village-drift',
    name: 'Village Drift',
    type: 'TECHNICAL ATTACK',
    description: 'Petites transitions, ponts et virages serrés autour du village.',
    start: nearby(795, 780).s,
    distance: 760,
    fullLap: false,
    difficulty: 4
  }
]

const STORAGE_KEY = 'fuji-circuit-v1'""", """    id: 'village-drift',
    name: 'Village Drift',
    type: 'TECHNICAL ATTACK',
    description: 'Petites transitions, ponts et virages serrés autour du village.',
    start: nearby(795, 780).s,
    distance: 760,
    fullLap: false,
    difficulty: 4
  },
  {
    id: 'shrine-descent',
    name: 'Shrine Descent',
    type: 'DOWNHILL TOUGE',
    description: 'Une descente technique depuis les abords du sanctuaire, entre les arbres et les épingles.',
    start: nearby(172, 242).s,
    distance: 1340,
    fullLap: false,
    difficulty: 4
  },
  {
    id: 'fuji-crest-run',
    name: 'Fuji Crest Run',
    type: 'MOUNTAIN ATTACK',
    description: 'Une attaque rapide sur les hauteurs, avec des changements de rythme et des virages aveugles.',
    start: nearby(1312.5, 447.3).s,
    distance: 1080,
    fullLap: false,
    difficulty: 5
  },
  {
    id: 'cherry-lane-sprint',
    name: 'Cherry Lane Sprint',
    type: 'LAKESIDE TOUGE',
    description: 'Un sprint sinueux au-dessus du lac, avec une sortie rapide vers Cherry Lane.',
    start: nearby(1105, 725).s,
    distance: 1210,
    fullLap: false,
    difficulty: 3
  },
  {
    id: 'upper-cedar-pass',
    name: 'Upper Cedar Pass',
    type: 'FOREST SPRINT',
    description: 'Un passage étroit dans la forêt de cèdres, pensé pour les autos agiles et les trajectoires propres.',
    start: nearby(477.4, 138).s,
    distance: 990,
    fullLap: false,
    difficulty: 4
  }
]

const STORAGE_KEY = 'fuji-circuit-v1'""")

replace_once("src/vehicleSetup.ts", "aero: 'street' | 'drift' | 'timeattack' | 'touge'", "aero: 'street' | 'drift' | 'timeattack' | 'touge' | 'rally' | 'widebody' | 'night'")
replace_once("src/vehicleSetup.ts", """    id: 'touge', name: 'R34 Touge Club', subtitle: 'PEARL WHITE · PRECISION',
    paint: 0xd7e2ee, accent: 0xff8b46, aero: 'touge',
    power: 0.985, grip: 1.055, steering: 1.045, brake: 1.035,
    powerLabel: '590 HP', handlingLabel: 'TOUGE SETUP',
    description: 'Une auto plus progressive, réglée pour les routes de montagne.'
  }
]

type TuneKey""", """    id: 'touge', name: 'R34 Touge Club', subtitle: 'PEARL WHITE · PRECISION',
    paint: 0xd7e2ee, accent: 0xff8b46, aero: 'touge',
    power: 0.985, grip: 1.055, steering: 1.045, brake: 1.035,
    powerLabel: '590 HP', handlingLabel: 'TOUGE SETUP',
    description: 'Une auto plus progressive, réglée pour les routes de montagne.'
  },
  {
    id: 'rally', name: 'R34 Rally Spec', subtitle: 'FOREST GREEN · GRAVEL',
    paint: 0x879b55, accent: 0xf0d36d, aero: 'rally',
    power: 1.025, grip: 0.975, steering: 1.035, brake: 1.015,
    powerLabel: '615 HP', handlingLabel: 'GRAVEL CONTROL',
    description: 'Préparation inspirée du rallye : protections, éclairage additionnel et contrôle sur les surfaces meubles.'
  },
  {
    id: 'night-run', name: 'R34 Midnight Runner', subtitle: 'MIDNIGHT VIOLET · NEON',
    paint: 0x35264f, accent: 0x4de8f2, aero: 'night',
    power: 1.075, grip: 0.965, steering: 1.095, brake: 1.005,
    powerLabel: '645 HP', handlingLabel: 'NIGHT DRIFT',
    description: 'Une configuration vive, à la carrosserie sombre et aux accents néon discrets.'
  },
  {
    id: 'widebody', name: 'R34 Widebody GT', subtitle: 'SUNSET AMBER · WIDE TRACK',
    paint: 0xd18a3d, accent: 0x58e4ec, aero: 'widebody',
    power: 1.09, grip: 1.075, steering: 1.025, brake: 1.065,
    powerLabel: '655 HP', handlingLabel: 'WIDE TRACK',
    description: 'Voies élargies, ailes marquées et appui arrière pour attaquer les courbes rapides.'
  }
]

type TuneKey""")

print("Circuits and vehicle presets updated.")
