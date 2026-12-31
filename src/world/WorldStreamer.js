import * as THREE from 'three';
import { createGLTFModelLoader } from '../core/GLTFModelLoader.js';
import { clamp, hash2, seeded } from '../utils/math.js';
import { PedestrianSystem } from './PedestrianSystem.js';
import { resolveAABBCollision } from './Collision.js';
import { createPBRTextures } from './PBRTextures.js';
import { loadGLTFWithStatus } from '../core/AssetLoading.js';
import { loadDiagnostics } from '../core/LoadDiagnostics.js';
import { createCityFacadeMaterial } from './CityFacadeMaterial.js';
import { LE_MANS_24H_POINTS, LE_MANS_24H_WIDTHS } from './data/LeMans24hCenterline.js';

const CHUNK = 120;
const alpineRoadCenter = (z) => 14 * Math.sin(z / 62) + 4 * Math.sin(z / 19);
const alpineRoadSlope = (z) => (14 / 62) * Math.cos(z / 62) + (4 / 19) * Math.cos(z / 19);

export const TRACKS = {
  'tokyo-expressway': { label: 'TOKYO EXPRESSWAY · WANGAN', code: 'JPN / WGN', city: 'tokyo', closed: true, start: [7,-48], startYaw: 0, points: [[7,-53],[7,-21],[10,-12],[20,-7],[53,-7],[53,7],[20,7],[12,10],[7,21],[7,53],[-7,53],[-7,21],[-10,12],[-20,7],[-53,7],[-53,-7],[-20,-7],[-12,-10],[-7,-21],[-7,-53]] },
  'paris-ring': { label: 'PARIS RING · RIVE DROITE', code: 'FRA / PRX', city: 'paris', closed: true, start: [-42,-49], startYaw: Math.PI/2, points: [[-42,-49],[34,-49],[49,-36],[49,31],[37,48],[-38,48],[-51,33],[-51,-25],[-48,-39]] },
  'la-grand-prix': { label: 'LOS ANGELES · GRAND PRIX', code: 'USA / LAX', city: 'la', closed: true, start: [-36,-35], startYaw: Math.PI/2, points: [[-36,-35],[26,-35],[51,-22],[51,22],[36,35],[-28,35],[-52,20],[-52,-24]] },
  'miami-bayside-gp': { label: 'MIAMI BAYSIDE · NIGHT GRAND PRIX', code: 'USA / MIA', city: 'la', closed: true, start: [-112,-96], startYaw: 2.58, halfWidth: 7.2, points: [[-112,-96],[-92,-128],[-48,-145],[4,-142],[54,-123],[96,-94],[124,-48],[132,4],[114,52],[78,88],[34,112],[-18,118],[-68,98],[-108,64],[-126,18],[-108,-16],[-68,-24],[-32,-2],[4,-18],[38,6],[24,42],[-12,56],[-48,36],[-80,8],[-102,-42]] },
  'yokohama-night-dock': { label: 'YOKOHAMA NIGHT DOCK · SPRINT', code: 'JPN / YND', city: 'port', closed: true, start: [-118,-88], startYaw: 2.38, halfWidth: 7.6, points: [[-118,-88],[-82,-126],[-24,-142],[44,-128],[102,-96],[128,-44],[116,8],[138,56],[96,108],[34,126],[-32,112],[-96,84],[-130,32],[-118,-12],[-72,-38],[-24,-18],[18,10],[58,-4],[76,38],[38,68],[-14,58],[-60,26],[-92,-18]] },
  'alpine-touge': { label: 'ALPINE TOUGE · COL DE MONTAGNE', code: 'ALP / TOG', city: 'alps', closed: false, start: [alpineRoadCenter(-54),-54], startYaw: 0, points: [-54,-44,-34,-24,-14,-4,6,16,26,36,46,54].map((z)=>[alpineRoadCenter(z),z]) },
  'forest-park': { label: 'FOREST PARK · MOUNTAIN SPRINT', code: 'FRA / FST', city: 'forest', closed: true, start: [-28,-52], startYaw: 0, points: [[-28,-52],[-4,-48],[24,-34],[42,-14],[26,4],[39,25],[20,45],[-8,52],[-32,34],[-43,12],[-24,-9],[-44,-31]] },
  'desert-park': { label: 'DESERT PARK · SUNSET LOOP', code: 'USA / DST', city: 'desert', closed: true, start: [-44,-38], startYaw: Math.PI/2, points: [[-44,-38],[-16,-49],[24,-46],[48,-25],[45,22],[23,44],[-20,45],[-48,22]] },
  'coastal-ring': { label: 'PACIFIC COAST · CLIFFSIDE RING', code: 'USA / PCH', city: 'la', closed: true, start: [-102,-75], startYaw: 2.28, points: [[-102,-75],[-70,-103],[-18,-112],[48,-104],[96,-70],[112,-10],[90,58],[32,104],[-34,108],[-95,70],[-112,12],[-98,-46]] },
  'port-drift': { label: 'TOKYO PORT · CONTAINER YARD', code: 'JPN / BAY', city: 'port', closed: true, start: [-104,-90], startYaw: 1.48, points: [[-104,-90],[-48,-100],[15,-96],[102,-75],[110,-22],[68,-8],[40,36],[103,75],[66,108],[-18,100],[-105,65],[-93,8],[-44,-15],[-104,-46]] },
  'airport-loop': { label: 'AIRPORT LOOP · NIGHT RUNWAY', code: 'USA / LAX', city: 'la', closed: true, start: [-108,-76], startYaw: 1.28, points: [[-108,-76],[20,-105],[103,-80],[110,-14],[78,8],[110,74],[70,105],[-60,104],[-110,65],[-100,10],[-45,-8]] },
  'mountain-pass': { label: 'MOUNTAIN PASS · HAIRPIN DESCENT', code: 'ALP / MPN', city: 'alps', closed: false, start: [-90,-112], startYaw: .48, points: [[-90,-112],[-110,-84],[-82,-55],[-32,-35],[18,-12],[65,8],[95,38],[76,68],[28,92],[-20,112]] },
  'ebisu-east': { label: 'EBISU EAST · TECHNICAL DRIFT PARK', code: 'JPN / EBS', city: 'forest', closed: true, start: [-96,-64], startYaw: 1.36, layoutScale: 2, halfWidth: 5.8, points: [[-96,-64],[-52,-98],[8,-104],[78,-88],[104,-38],[88,18],[42,72],[-18,100],[-82,78],[-106,28],[-70,-10],[-24,-32],[22,-18],[56,20],[28,48],[-26,40],[-62,8],[-46,-34]] },
  'hakone-touge': { label: 'HAKONE TOUGE · MOUNTAIN DRIFT', code: 'JPN / HKN', city: 'alps', closed: false, start: [-100,-108], startYaw: .35, points: [[-100,-108],[-108,-78],[-78,-56],[-38,-68],[-2,-42],[35,-54],[72,-20],[105,-5],[92,28],[52,12],[12,42],[-24,32],[-56,62],[-95,83],[-110,108]] },
  'akina-pass': { label: 'AKINA PASS · FIVE HAIRPINS', code: 'JPN / AKN', city: 'alps', closed: false, start: [-104,-104], startYaw: .55, points: [[-104,-104],[-82,-80],[-40,-92],[-4,-66],[28,-78],[60,-48],[96,-58],[108,-22],[70,-8],[36,12],[4,2],[-28,28],[-58,18],[-90,48],[-108,84],[-74,106],[-34,94],[4,112]] },
  'osaka-docklands': { label: 'OSAKA DOCKLANDS · CONTAINER CIRCUIT', code: 'JPN / OSA', city: 'port', closed: true, start: [-108,-86], startYaw: 1.57, points: [[-108,-86],[-50,-108],[24,-106],[102,-82],[108,-22],[82,4],[108,76],[58,108],[-20,104],[-100,74],[-108,10],[-62,-20],[-16,-4],[38,-20],[62,30],[20,52],[-38,42],[-74,12]] },
  'nevada-desert': { label: 'NEVADA DESERT · HIGH SPEED LOOP', code: 'USA / NVD', city: 'desert', closed: true, start: [-105,-72], startYaw: 1.42, points: [[-105,-72],[-40,-108],[44,-104],[104,-60],[108,28],[54,104],[-34,108],[-104,54],[-76,-8],[-18,12],[22,-16],[70,12],[46,62],[-18,72],[-68,36],[-48,-30]] },
  'red-rock-canyon': { label: 'RED ROCK CANYON · DESERT RUN', code: 'USA / RRC', city: 'desert', closed: false, start: [-96,-108], startYaw: .42, points: [[-96,-108],[-108,-76],[-70,-44],[-88,-2],[-42,30],[-60,72],[-16,108],[20,82],[4,42],[48,4],[34,-38],[78,-72],[108,-36],[92,18],[108,64]] },
  'alpine-sprint': { label: 'ALPINE SPRINT · VALLEY CIRCUIT', code: 'ALP / ASP', city: 'alps', closed: true, start: [-98,-84], startYaw: 1.25, points: [[-98,-84],[-48,-108],[14,-104],[74,-84],[106,-28],[92,38],[46,98],[-18,106],[-78,78],[-108,22],[-86,-28],[-34,-52],[16,-26],[44,12],[12,46],[-40,40],[-72,2]] },
  'fuji-touge-xl': { label: 'FUJI TOUGE XL · MOUNTAIN DESCENT', code: 'JPN / FJX', city: 'alps', closed: false, start: [-236,-214], startYaw: 0.68, points: [[-236,-214],[-192,-158],[-214,-112],[-162,-76],[-121,-104],[-82,-56],[-35,-21],[24,4],[76,19],[126,58],[175,104],[214,162],[174,202],[120,172],[66,187],[18,151],[-24,177],[-78,151],[-134,126],[-184,78],[-220,28]] },
  'harbor-grand-prix': { label: 'YOKOHAMA HARBOR · GRAND PRIX', code: 'JPN / YHG', city: 'port', closed: true, start: [-222,-138], startYaw: 2.42, points: [[-222,-138],[-154,-214],[-42,-226],[92,-210],[194,-154],[224,-48],[181,54],[212,157],[112,222],[-28,205],[-164,174],[-224,82],[-172,2],[-98,-28],[-67,48],[12,75],[85,27],[154,73],[129,136],[42,151],[-49,124],[-101,63],[-155,29],[-222,-20]] },
  'forest-endurance': { label: 'FOREST RIDGE · ENDURANCE LOOP', code: 'FRA / FRX', city: 'forest', closed: true, start: [-230,-184], startYaw: 1.12, points: [[-230,-184],[-142,-228],[-28,-220],[94,-206],[205,-142],[226,-38],[182,74],[216,180],[116,228],[-8,218],[-126,188],[-222,108],[-208,-8],[-142,-76],[-54,-52],[24,-87],[106,-36],[168,36],[118,112],[21,147],[-88,124],[-172,52],[-184,-66]] },
  'le-mans-24h': {
    label: 'LE MANS · CIRCUIT DES 24 HEURES', code: 'FRA / LMS', city: 'lemans',
    closed: true, start: [0, 0], startYaw: 0.0356, targetLength: 13625.7, halfWidth: 10.8, widthProfile: LE_MANS_24H_WIDTHS,
    landscape: 'sarthe', circuitType: 'endurance', roadTextureScale: 14, recommendedTime: 'day',
    checkpointT: [0,.06808,.13075,.30626,.45943,.57251,.74530,.83473,.91063],
    kerbZones: [[0.03838,0.04338,-1],[0.05115,0.05615,1],[0.0554,0.0604,-1],[0.09922,0.10422,1],[0.10553,0.11053,-1],[0.12983,0.13483,-1],[0.28667,0.29167,-1],[0.43226,0.43726,1],[0.55729,0.56229,-1],[0.69822,0.70322,-1],[0.71285,0.71785,1],[0.73496,0.73996,-1],[0.81315,0.81815,1],[0.84019,0.84519,-1],[0.85201,0.85701,1],[0.8795,0.8845,-1],[0.90074,0.90574,1],[0.9622,0.9672,1],[0.96527,0.97027,-1],[0.97337,0.97837,1],[0.97546,0.98046,-1]],
    runoffZones: [[.048,.065],[.095,.115],[.28,.302],[.425,.447],[.55,.575],[.69,.725],[.73,.75],[.83,.87],[.96,.985]],
    fenceZones: [[.02,.13],[.15,.28],[.30,.56],[.58,.73],[.76,.94],[.95,.995]],
    floodlightZones: [[.0,.13],[.28,.57],[.69,.995]],
    pitLaneRange: [.99002,.03012], pitSide: -1,
    landmarks: [
      {t:0.005,label:"START / FINISH",detail:"LIGNE DE CHRONOMETRAGE"},
      {t:0.03012,label:"PIT EXIT",detail:"SORTIE DES STANDS"},
      {t:0.04088,label:"T1 · DUNLOP CURVE",detail:"Courbe Dunlop · RIGHT"},
      {t:0.05365,label:"T2 · DUNLOP CHICANE",detail:"Chicane Dunlop · LEFT"},
      {t:0.0579,label:"T3 · DUNLOP CHICANE",detail:"Chicane Dunlop · RIGHT"},
      {t:0.10172,label:"T4 · ESSES DE LA FORÊT",detail:"Esses de la Forêt · LEFT"},
      {t:0.10803,label:"T5 · ESSES DE LA FORÊT",detail:"Esses de la Forêt · RIGHT"},
      {t:0.13233,label:"T6 · TERTRE ROUGE",detail:"Virage du Tertre Rouge · RIGHT"},
      {t:0.28917,label:"T7 · FIRST CHICANE",detail:"Chicane Daytona · RIGHT"},
      {t:0.43476,label:"T8 · SECOND CHICANE",detail:"Chicane Michelin · LEFT"},
      {t:0.55979,label:"T9 · MULSANNE",detail:"Virage de Mulsanne · RIGHT"},
      {t:0.70072,label:"T10 · INDIANAPOLIS",detail:"Virage d'Indianapolis · RIGHT"},
      {t:0.71535,label:"T11 · INDIANAPOLIS",detail:"Virage d'Indianapolis · LEFT"},
      {t:0.73746,label:"T12 · ARNAGE",detail:"Virage d'Arnage · RIGHT"},
      {t:0.81565,label:"T13 · TURN 13",detail:"Turn 13 · LEFT"},
      {t:0.84269,label:"T14 · PORSCHE CURVES",detail:"Virage Porsche · RIGHT"},
      {t:0.85451,label:"T15 · PORSCHE CURVES",detail:"Virage du Pont · LEFT"},
      {t:0.882,label:"T16 · KARTING",detail:"Virage du Karting · RIGHT"},
      {t:0.90324,label:"T17 · CORVETTE",detail:"Virage Corvette · LEFT"},
      {t:0.9647,label:"T18 · FORD CHICANE",detail:"Chicane Ford · LEFT"},
      {t:0.96777,label:"T19 · FORD CHICANE",detail:"Chicane Ford · RIGHT"},
      {t:0.97587,label:"T20 · FORD CHICANE",detail:"Chicane du Raccordement · LEFT"},
      {t:0.97796,label:"T21 · FORD CHICANE",detail:"Virage du Raccordement · RIGHT"},
      {t:0.99002,label:"PIT ENTRY",detail:"ENTREE DES STANDS"}
    ],
    points: LE_MANS_24H_POINTS
  },
  // Real-world-inspired layouts: adapted for the game's scale, not survey-accurate replicas.  // Real-world-inspired layouts: adapted for the game's scale, not survey-accurate replicas.
  'tsukuba-circuit': { label: 'TSUKUBA CIRCUIT · TECHNICAL DRIFT', code: 'JPN / TSK', city: 'tokyo', closed: true, start: [-48,-32], startYaw: 1.38, halfWidth: 6.4, points: [[-48,-32],[-22,-46],[14,-46],[38,-32],[46,-8],[28,4],[8,4],[4,24],[32,36],[16,49],[-16,44],[-44,26],[-48,1],[-28,-12],[-2,-4],[8,15],[-14,12],[-34,-4]] },
  'fuji-speedway': { label: 'FUJI SPEEDWAY · GRAND PRIX', code: 'JPN / FSW', city: 'tokyo', closed: true, start: [-236,-130], startYaw: 1.05, layoutScale: 1.1, halfWidth: 7.8, points: [[-236,-130],[-152,-194],[-30,-205],[84,-182],[180,-120],[214,-34],[186,58],[112,122],[22,136],[-64,112],[-144,76],[-202,24],[-216,-54],[-152,-92],[-72,-70],[8,-82],[84,-42],[104,22],[48,70],[-30,68],[-100,28],[-152,-12]] },
  'monaco-street-circuit': { label: 'MONACO · STREET GRAND PRIX', code: 'MCO / MNC', city: 'paris', closed: true, start: [-116,-82], startYaw: 1.12, halfWidth: 6.0, points: [[-116,-82],[-58,-114],[18,-108],[78,-68],[104,-8],[82,46],[40,78],[-22,92],[-84,60],[-110,16],[-84,-24],[-28,-28],[12,2],[44,34],[12,46],[-42,30],[-72,-8]] },
  'spa-francorchamps': { label: 'SPA-FRANCORCHAMPS · FOREST GP', code: 'BEL / SPA', city: 'forest', closed: true, start: [-176,-126], startYaw: 1.0, layoutScale: 1.05, halfWidth: 7.2, points: [[-176,-126],[-102,-188],[-6,-194],[98,-154],[182,-82],[206,8],[170,100],[88,162],[-8,176],[-108,140],[-190,74],[-206,-20],[-144,-82],[-60,-72],[20,-28],[64,32],[8,78],[-74,54],[-124,-4]] },
  // Fictional destinations built specifically for SLIDE DISTRICT.
  'neo-tokyo-flyover': { label: 'NEO TOKYO · SKYLINE FLYOVER', code: 'SD / NEO', city: 'neo', closed: true, start: [-160,-110], startYaw: 1.0, layoutScale: 1.05, halfWidth: 7.4, points: [[-160,-110],[-84,-174],[14,-172],[112,-132],[172,-48],[152,44],[88,116],[-12,160],[-112,132],[-180,52],[-156,-28],[-86,-50],[-18,-14],[50,-22],[86,42],[28,92],[-50,70],[-110,18]] },
  'dragon-coast': { label: 'DRAGON COAST · CLIFFSIDE RUN', code: 'SD / DGC', city: 'la', closed: true, start: [-160,-70], startYaw: .82, layoutScale: 1.1, halfWidth: 7.0, points: [[-160,-70],[-108,-142],[-18,-174],[82,-146],[150,-88],[170,-8],[136,74],[62,130],[-26,144],[-116,102],[-174,34],[-138,-18],[-66,-28],[8,8],[64,54],[18,82],[-62,46],[-112,0]] },
  'volcano-ridge': { label: 'VOLCANO RIDGE · LAVA LOOP', code: 'SD / VOL', city: 'desert', closed: true, start: [-140,-140], startYaw: .72, layoutScale: 1.12, halfWidth: 7.8, points: [[-140,-140],[-62,-192],[34,-176],[126,-126],[174,-42],[142,48],[76,126],[-8,170],[-104,126],[-166,52],[-144,-22],[-86,-60],[-22,-28],[28,24],[0,78],[-70,58],[-122,0]] },
  // New daytime urban destinations; layouts are original SLIDE DISTRICT routes.
  'newyork-midtown-day': { label: 'NEW YORK · MIDTOWN DAY LOOP', code: 'USA / NYC', city: 'newyork', recommendedTime: 'day', closed: true, start: [-164,-98], startYaw: 1.55, layoutScale: 1.12, halfWidth: 7.4, points: [[-164,-98],[-88,-106],[-8,-108],[78,-98],[148,-60],[158,16],[118,92],[42,134],[-48,128],[-130,84],[-174,18],[-172,-58]] },
  'barcelona-seafront-day': { label: 'BARCELONA · SEAFRONT CRUISE', code: 'ESP / BCN', city: 'barcelona', recommendedTime: 'day', closed: true, start: [-152,-64], startYaw: .95, layoutScale: 1.1, halfWidth: 7.2, points: [[-152,-64],[-90,-112],[-4,-128],[88,-102],[154,-44],[160,32],[114,102],[26,130],[-70,116],[-146,62],[-176,-10],[-170,-50]] },
  'rome-historic-day': { label: 'ROME · CENTRO STORICO', code: 'ITA / ROM', city: 'rome', recommendedTime: 'day', closed: true, start: [-122,-112], startYaw: 1.35, layoutScale: 1.08, halfWidth: 6.8, points: [[-122,-112],[-32,-132],[62,-112],[132,-60],[146,20],[104,96],[28,132],[-62,120],[-132,62],[-150,-24],[-116,-86]] },
  'sydney-harbour-day': { label: 'SYDNEY · HARBOUR LOOP', code: 'AUS / SYD', city: 'sydney', recommendedTime: 'day', closed: true, start: [-164,-42], startYaw: 1.2, layoutScale: 1.12, halfWidth: 7.5, points: [[-164,-42],[-92,-104],[0,-126],[96,-94],[160,-24],[148,58],[78,112],[-16,130],[-112,96],[-174,28]] },
  'london-west-end-day': { label: 'LONDON · WEST END DAY RUN', code: 'GBR / LON', city: 'london', recommendedTime: 'day', closed: true, start: [-146,-88], startYaw: 1.1, layoutScale: 1.1, halfWidth: 7.0, points: [[-146,-88],[-76,-124],[20,-116],[110,-80],[150,-10],[126,70],[52,116],[-46,112],[-124,58],[-162,-8]] },
  'seoul-gangnam-day': { label: 'SEOUL · GANGNAM DAY CIRCUIT', code: 'KOR / SEL', city: 'seoul', recommendedTime: 'day', closed: true, start: [-158,-106], startYaw: 1.2, layoutScale: 1.1, halfWidth: 7.3, points: [[-158,-106],[-70,-132],[20,-110],[112,-80],[168,-8],[134,74],[58,126],[-34,136],[-124,82],[-166,0]] },
  'dubai-marina-day': { label: 'DUBAI · MARINA DAY DRIVE', code: 'ARE / DXB', city: 'dubai', recommendedTime: 'day', closed: true, start: [-154,-82], startYaw: 1.1, layoutScale: 1.12, halfWidth: 7.4, points: [[-154,-82],[-64,-126],[26,-118],[118,-76],[166,-6],[142,76],[58,128],[-42,112],[-126,64],[-172,-8]] },
  'alpine-lakeside-day': { label: 'ALPINE LAKESIDE · SCENIC RUN', code: 'SD / ALP', city: 'alps', recommendedTime: 'day', closed: true, start: [-174,-72], startYaw: .72, layoutScale: 1.12, halfWidth: 7.0, points: [[-174,-72],[-126,-128],[-54,-156],[24,-132],[90,-82],[112,-8],[84,64],[20,110],[-52,96],[-114,50],[-174,-8],[-194,-48]] },
};
const TRACK_SCALE_CACHE = new Map();

export function getTrackWorldScale(trackOrId) {
  const trackId = typeof trackOrId === 'string' ? trackOrId : null;
  const track = trackId ? TRACKS[trackId] : trackOrId;
  if (!track?.points?.length) return 1;
  const cacheKey = trackId ?? track;
  if (TRACK_SCALE_CACHE.has(cacheKey)) return TRACK_SCALE_CACHE.get(cacheKey);
  const basePoints = [];
  for (const point of track.points) {
    const x = Number(point?.[0]), z = Number(point?.[1]);
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw new Error('Point de piste non fini dans ' + (track.label ?? 'circuit'));
    const next = new THREE.Vector3(x, 0, z);
    if (!basePoints.length || basePoints[basePoints.length - 1].distanceToSquared(next) > .04) basePoints.push(next);
  }
  if (track.closed && basePoints.length > 4 && basePoints[0].distanceToSquared(basePoints[basePoints.length - 1]) <= .04) basePoints.pop();
  if (basePoints.length < (track.closed ? 4 : 3)) throw new Error('Le tracé ne contient pas assez de points distincts.');
  const curve = new THREE.CatmullRomCurve3(basePoints, track.closed, 'centripetal', .45);
  curve.arcLengthDivisions = Math.max(12000, basePoints.length * 8);
  curve.needsUpdate = true;
  const baseLength = curve.getLength();
  if (!Number.isFinite(baseLength) || baseLength < 1) throw new Error('Longueur de piste invalide.');
  const scale = (track.layoutScale ?? 1) * (track.targetLength ? track.targetLength / baseLength : 1);
  TRACK_SCALE_CACHE.set(cacheKey, scale);
  return scale;
}

const CITY = {
  tokyo: { label: 'TOKYO · SHINJUKU', height: [24, 76], mats: [0x273440, 0x3e4a55, 0x5b4b42, 0x344653], neon: 0x20d8ef, style: 'glass', tree: 0x315e4d },
  paris: { label: 'PARIS · RIVE DROITE', height: [14, 42], mats: [0xc1ab8c, 0x9d8c78, 0xd0c1a8, 0x7d7770], neon: 0xf0b875, style: 'stone', tree: 0x476947 },
  la: { label: 'LOS ANGELES · DOWNTOWN', height: [12, 38], mats: [0x9b8068, 0x8c9498, 0xb5a58b, 0x565e66], neon: 0xff8a55, style: 'concrete', tree: 0x4c754b },
  alps: { label: 'ALPINE PASS · VALLÉE', height: [9, 28], mats: [0x847b71, 0x9d9587, 0x6d7777, 0xa59a84], neon: 0xffdf8a, style: 'stone', tree: 0x31553b },
  forest: { label: 'FOREST PARK · PINE RIDGE', height: [7, 18], mats: [0x536d5b, 0x70826b, 0x405a4d, 0x8c8a73], neon: 0xa2d77a, style: 'stone', tree: 0x244d37 },
  desert: { label: 'DESERT PARK · RED ROCK', height: [4, 15], mats: [0x9a8065, 0xb18f68, 0x7d6953, 0xc3a17a], neon: 0xffbd66, style: 'concrete', tree: 0x7b7f4e },
  port: { label: 'YOKOHAMA · CONTAINER TERMINAL', height: [9, 28], mats: [0x39464d, 0x56636a, 0x7a5a45, 0x29343b], neon: 0xffb64d, style: 'industrial', tree: 0x415447 },
  london: { label: 'LONDON · WEST END', height: [12, 38], mats: [0x6a5145, 0x8c7668, 0xb5a18e, 0x3e3532], neon: 0xe7bd70, style: 'stone', tree: 0x496b48 },
  seoul: { label: 'SEOUL · GANGNAM', height: [20, 62], mats: [0x273b4d, 0x40576b, 0x647d8e, 0x172b3b], neon: 0x55aaff, style: 'glass', tree: 0x44694f },
  dubai: { label: 'DUBAI · MARINA', height: [20, 74], mats: [0x8a806f, 0xb2a58f, 0xd4c5ab, 0x46525c], neon: 0xffc36b, style: 'glass', tree: 0x53744d },
  neo: { label: 'NEO TOKYO · FUTURE DISTRICT', height: [24, 82], mats: [0x211d3c, 0x36315a, 0x4c4874, 0x111a31], neon: 0xff4de1, style: 'glass', tree: 0x355d64 },
  newyork: { label: 'NEW YORK · MIDTOWN', height: [28, 92], mats: [0x28343e, 0x40515d, 0x71838c, 0x17232d], neon: 0x8edcff, style: 'glass', tree: 0x31543d },
  barcelona: { label: 'BARCELONA · EIXAMPLE', height: [10, 34], mats: [0xba8f70, 0xd0aa86, 0xe7c7a2, 0x835f4b], neon: 0xffb36e, style: 'stone', tree: 0x477149 },
  rome: { label: 'ROME · CENTRO STORICO', height: [9, 30], mats: [0x9b806b, 0xb79b80, 0xd5b997, 0x6b5144], neon: 0xf0c18b, style: 'stone', tree: 0x536d42 },
  sydney: { label: 'SYDNEY · HARBOUR', height: [18, 68], mats: [0x2b4d60, 0x467087, 0x7ea2b2, 0x173344], neon: 0x8ee4f5, style: 'glass', tree: 0x476d50 },
  lemans: { label: 'CIRCUIT DES 24 HEURES · SARTHE', height: [2, 9], mats: [0x405b36, 0x526a3e, 0x394f31, 0x63764a], neon: 0xffc857, style: 'stone', tree: 0x315338 },
};

function makeSoftTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.25, 'rgba(220,230,240,0.38)'); g.addColorStop(1, 'rgba(180,195,210,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

function makeCircuitGravelTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#817b6a';
  ctx.fillRect(0, 0, 512, 512);
  let seed = 0x51a7e;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const stones = ['#b2aa95', '#6c695e', '#d0c7b1', '#565b57', '#928b79', '#c0b79e'];
  for (let i = 0; i < 28000; i++) {
    const x = random() * 512;
    const y = random() * 512;
    const radius = 0.35 + random() * 2.25;
    ctx.globalAlpha = 0.18 + random() * 0.38;
    ctx.fillStyle = stones[Math.floor(random() * stones.length)];
    ctx.beginPath();
    ctx.ellipse(x, y, radius, radius * (0.42 + random() * 0.72), random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.anisotropy = 8;
  return texture;
}

function makeCircuitGrassTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d'); ctx.fillStyle = '#5d7146'; ctx.fillRect(0,0,512,512);
  let seed = 0x24a11;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const palette = ['#344b2e','#49613a','#5b7043','#293f2b','#65774b','#3c5835'];
  for(let i=0;i<14500;i++){
    const x=random()*512,y=random()*512;ctx.strokeStyle=palette[Math.floor(random()*palette.length)];
    ctx.globalAlpha=.22+random()*.34;ctx.lineWidth=.4+random()*1.2;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(random()-.5)*2.4,y-1.5-random()*4.5);ctx.stroke();
  }
  ctx.globalAlpha=1;
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(2,2);texture.anisotropy=8;
  return texture;
}

export class WorldStreamer {
  constructor(scene, { city = 'tokyo', mode = 'free', track = 'tokyo-expressway', quality, weather = 'dry', diagnostics = loadDiagnostics, urbanEnvironment = false, renderer } = {}) {
    this.scene = scene;
    this.diagnostics = diagnostics; this.city = city; this.mode = mode; this.track = track; this.profile = quality; this.weather = weather;
    this.urbanEnvironment = urbanEnvironment === true;
    this.usesUrbanWorld = this.mode === 'free' || this.urbanEnvironment;
    this.chunks = new Map(); this.colliders = []; this.trackColliders = []; this.trackGroup = null; this.trackLayoutBuilt = false; this.trackCorridorChunks = new Set(); this.trackSpatialSamples = []; this.trackLayoutScale = 1; this.lastCenter = null; this.lastRadius = null; this.disposed = false; this.ready = false; this.trackCheckpoints = []; this.trackCurve = null;
    this.lastWeatherApplied = null; this.lastNightFactor = -1; this.environmentClock = 0; this.chunkProcessClock = 0;
    this.makeMaterials();
    this.buildSharedGeometries();
    this.externalPbrTextures = [];
    this.loadPhotogrammetryRoad();
    this.loadAdditionalPhotogrammetry();
    this.pedestrians = this.usesUrbanWorld ? new PedestrianSystem(scene, Math.min(quality.pedestrians, 22), { renderer }) : null;
    this.softTexture = makeSoftTexture();
    this.rain = this.createRain();
    this.rain.visible = weather === 'rain';
    this.assetLoader = createGLTFModelLoader(renderer);
    this.detailTemplates = new Map();
    if (this.usesUrbanWorld) {
      this.loadConstructionAsset();
      this.loadDetailedWorldAssets();
    }
  }

  makeMaterials() {
    const cityStyle = CITY[this.city] ?? CITY.tokyo;
    const mapSize = this.profile.name === 'ÉLEVÉ' ? 768 : this.profile.name === 'ÉCONOMIE' ? 256 : 512;
    const asphalt = createPBRTextures('asphalt', [5, 5], mapSize);
    const concrete = createPBRTextures('concrete', [3, 3], mapSize);
    const brick = createPBRTextures('brick', [4, 3], mapSize);
    const sidewalk = createPBRTextures('sidewalk', [8, 8], mapSize);
    const metal = createPBRTextures('metal', [2, 2], mapSize);
    const asphaltAlt = createPBRTextures('asphalt', [5, 5], mapSize);
    const constructionGround = createPBRTextures('concrete', [7, 7], mapSize);
    const circuitGrassTexture = makeCircuitGrassTexture();
    const circuitGravelTexture = makeCircuitGravelTexture();
    const facade = createCityFacadeMaterial(this.city);
    this.facadeTextures = facade.textures;
    this.pbrMaps = [asphalt, concrete, brick, sidewalk, metal, asphaltAlt, constructionGround, circuitGrassTexture, circuitGravelTexture];
    this.materials = {
      cityFacade: facade.material,
      asphalt: new THREE.MeshPhysicalMaterial({ map: asphalt.map, normalMap: asphalt.normalMap, roughnessMap: asphalt.roughnessMap, roughness: this.weather === 'rain' ? 0.22 : 0.88, metalness: 0.025, clearcoat: this.weather === 'rain' ? 0.98 : 0.12, clearcoatRoughness: this.weather === 'rain' ? 0.065 : 0.55 }),
      asphaltAlt: new THREE.MeshPhysicalMaterial({ map: asphaltAlt.map, normalMap: asphaltAlt.normalMap, roughnessMap: asphaltAlt.roughnessMap, roughness: this.weather === 'rain' ? 0.20 : 0.84, metalness: 0.03, clearcoat: this.weather === 'rain' ? 0.98 : 0.16, clearcoatRoughness: this.weather === 'rain' ? 0.055 : 0.48 }),
      concrete: new THREE.MeshStandardMaterial({ map: concrete.map, normalMap: concrete.normalMap, roughnessMap: concrete.roughnessMap, roughness: 0.88 }),
      brick: new THREE.MeshStandardMaterial({ map: brick.map, normalMap: brick.normalMap, roughnessMap: brick.roughnessMap, roughness: 0.9 }),
      sidewalk: new THREE.MeshStandardMaterial({ map: sidewalk.map, normalMap: sidewalk.normalMap, roughnessMap: sidewalk.roughnessMap, roughness: 0.92 }),
      metal: new THREE.MeshStandardMaterial({ map: metal.map, normalMap: metal.normalMap, roughnessMap: metal.roughnessMap, metalness: 0.72, roughness: 0.32 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0x182b39, metalness: 0.55, roughness: 0.13, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.5 }),
      windowLit: new THREE.MeshStandardMaterial({ color: 0xffdfaa, emissive: 0xffb95b, emissiveIntensity: 0.35, roughness: 0.48 }),
      windowDark: new THREE.MeshStandardMaterial({ color: 0x263e50, metalness: 0.58, roughness: 0.18 }),
      shopGlass: new THREE.MeshPhysicalMaterial({ color: 0x274653, metalness: 0.32, roughness: 0.13, clearcoat: 1, clearcoatRoughness: 0.055, envMapIntensity: 1.85, transparent: true, opacity: 0.88, depthWrite: false }),
      shopAwning: new THREE.MeshStandardMaterial({ color: cityStyle.neon, emissive: cityStyle.neon, emissiveIntensity: 0.045, metalness: 0.16, roughness: 0.58 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x68432e, roughness: 0.82 }),
      chaletRoof: new THREE.MeshStandardMaterial({ color: 0x33383d, metalness: 0.35, roughness: 0.63 }),
      vending: new THREE.MeshStandardMaterial({ color: 0xd83932, metalness: 0.34, roughness: 0.3 }),
      vendingScreen: new THREE.MeshBasicMaterial({ color: 0x8ddff4 }),
      rock: new THREE.MeshStandardMaterial({ color: 0x686b67, roughness: 0.96 }),
      trackKerb: new THREE.MeshStandardMaterial({ color: 0xf0f0ea, roughness: 0.76 }),
      trackGrid: new THREE.MeshStandardMaterial({ color: 0xf1f1ed, roughness: 0.86 }),
      cityNeon: new THREE.MeshStandardMaterial({ color: cityStyle.neon, emissive: cityStyle.neon, emissiveIntensity: 0.08, metalness: 0.22, roughness: 0.28 }),
      whiteLine: new THREE.MeshStandardMaterial({ color: 0xe9e5d7, roughness: 0.9 }),
      yellowLine: new THREE.MeshStandardMaterial({ color: 0xe5b74d, roughness: 0.9 }),
      roadReflector: new THREE.MeshStandardMaterial({ color: 0xe8eadb, emissive: 0x8daec0, emissiveIntensity: 0.12, metalness: 0.32, roughness: 0.24 }),
      curb: new THREE.MeshStandardMaterial({ color: 0xaaa99f, roughness: 0.95 }),
      black: new THREE.MeshStandardMaterial({ color: 0x171b1e, roughness: 0.75 }),
      portContainerBlue: new THREE.MeshPhysicalMaterial({ color: 0x315e78, metalness: .58, roughness: .62, clearcoat: .18 }),
      portContainerRed: new THREE.MeshPhysicalMaterial({ color: 0x8e4338, metalness: .54, roughness: .68, clearcoat: .12 }),
      portContainerOchre: new THREE.MeshPhysicalMaterial({ color: 0xa0783e, metalness: .5, roughness: .7, clearcoat: .1 }),
      portSafetyYellow: new THREE.MeshStandardMaterial({ color: 0xe7b442, metalness: .42, roughness: .48 }),
      portRib: new THREE.MeshStandardMaterial({ color: 0x7c8588, metalness: .72, roughness: .46 }),
      foliage: new THREE.MeshStandardMaterial({ color: 0x3e6945, roughness: 0.9 }),
      trunk: new THREE.MeshStandardMaterial({ color: 0x564134, roughness: 1 }),
      red: new THREE.MeshStandardMaterial({ color: 0xd9452d, roughness: 0.62 }),
      construction: new THREE.MeshStandardMaterial({ color: 0xf3a62d, roughness: 0.72 }),
      puddle: new THREE.MeshPhysicalMaterial({ color: 0x9db8c8, roughness: 0.075, metalness: 0.28, clearcoat: 1, clearcoatRoughness: 0.035, transparent: true, opacity: this.weather === 'rain' ? 0.68 : 0.0, depthWrite: false, side: THREE.DoubleSide }),
      roadPatch: new THREE.MeshStandardMaterial({ color: 0x252a2d, roughness: 0.96, polygonOffset: true, polygonOffsetFactor: -1 }),
      constructionGround: new THREE.MeshStandardMaterial({ map: constructionGround.map, normalMap: constructionGround.normalMap, roughnessMap: constructionGround.roughnessMap, roughness: 0.94 }),
      circuitGrass: new THREE.MeshStandardMaterial({ map: circuitGrassTexture, color: 0xffffff, roughness: 1, metalness: 0, vertexColors: true }),
      circuitSoil: new THREE.MeshStandardMaterial({ color: 0x594a35, roughness: 1 }),
      circuitGravel: new THREE.MeshStandardMaterial({ map: circuitGravelTexture, color: 0xffffff, roughness: 1, metalness: 0, side: THREE.DoubleSide }),
      circuitRubber: new THREE.MeshStandardMaterial({ color: 0x1b2022, roughness: .98, metalness: 0, transparent: true, opacity: .34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide }),
      circuitRunoff: new THREE.MeshStandardMaterial({ color: 0x44784e, roughness: .96 }),
      circuitConcrete: new THREE.MeshStandardMaterial({ color: 0x7d8587, roughness: .9 }),
      circuitWhitePaint: new THREE.MeshStandardMaterial({ color: 0xf1f0e8, roughness: .88 }),
      circuitRedPaint: new THREE.MeshStandardMaterial({ color: 0xc84436, roughness: .86 }),
      circuitYellowPaint: new THREE.MeshStandardMaterial({ color: 0xe7bc38, roughness: .82 }),
      circuitTire: new THREE.MeshStandardMaterial({ color: 0x151719, roughness: .94 }),
      circuitFence: new THREE.MeshStandardMaterial({ color: 0x45535a, metalness: .72, roughness: .48 }),
      circuitSeat: new THREE.MeshStandardMaterial({ color: 0x22445b, roughness: .82 }),
      circuitRoof: new THREE.MeshStandardMaterial({ color: 0x28343b, metalness: .62, roughness: .44 }),
      circuitGlass: new THREE.MeshPhysicalMaterial({ color: 0x72909b, metalness: .25, roughness: .18, clearcoat: .9, transparent: true, opacity: .76 }),
      circuitSign: new THREE.MeshStandardMaterial({ color: 0x172b37, metalness: .18, roughness: .6 }),
      manhole: new THREE.MeshStandardMaterial({ color: 0x4c555a, metalness: 0.82, roughness: 0.58 }),
      manholeInset: new THREE.MeshStandardMaterial({ color: 0x23292d, metalness: 0.35, roughness: 0.86 }),
      roadCrack: new THREE.LineBasicMaterial({ color: 0x202426, transparent: true, opacity: 0.62 }),
      volumetric: new THREE.MeshBasicMaterial({ color: 0xffd7a1, transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
      volumetricSoft: new THREE.MeshBasicMaterial({ color: 0xb9d7ff, transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
    };
  }

  async loadPhotogrammetrySet({ id, label, base, material, repeat = [4, 4], normalScale = 1, timeoutMs = 6500 }) {
    const loader = new THREE.TextureLoader();
    const loadTexture = (url) => new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error(`Délai dépassé après ${Math.round(timeoutMs / 1000)} s`));
      }, timeoutMs);
      loader.load(url, (texture) => {
        if (settled) { texture.dispose(); return; }
        settled = true; clearTimeout(timer); resolve(texture);
      }, undefined, (error) => {
        if (settled) return;
        settled = true; clearTimeout(timer);
        reject(error instanceof Error ? error : new Error('Texture inaccessible'));
      });
    });

    this.diagnostics.start(id, label, 'Chargement des cartes couleur, normale et rugosité locales ; le matériau procédural reste actif.');
    const loaded = [];
    try {
      const results = await Promise.allSettled([
        loadTexture(`${base}Color.jpg`),
        loadTexture(`${base}NormalGL.jpg`),
        loadTexture(`${base}Roughness.jpg`),
      ]);
      for (const result of results) if (result.status === 'fulfilled') loaded.push(result.value);
      const failed = results.find((result) => result.status === 'rejected');
      if (failed) throw failed.reason;
      const [color, normal, roughness] = results.map((result) => result.value);
      if (this.disposed) { loaded.forEach((texture) => texture.dispose()); return false; }
      for (const texture of [color, normal, roughness]) {
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(repeat[0], repeat[1]);
        texture.anisotropy = 4;
        texture.generateMipmaps = true;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
      }
      color.colorSpace = THREE.SRGBColorSpace;
      normal.colorSpace = THREE.NoColorSpace;
      roughness.colorSpace = THREE.NoColorSpace;
      material.map = color;
      material.normalMap = normal;
      material.roughnessMap = roughness;
      material.normalScale?.set(normalScale, normalScale);
      material.needsUpdate = true;
      this.externalPbrTextures.push(...loaded);
      this.diagnostics.done(id, label, 'Trois cartes photogrammétriques 1K appliquées au matériau 3D.');
      return true;
    } catch (error) {
      loaded.forEach((texture) => texture.dispose());
      if (!this.disposed) this.diagnostics.fallback(id, label, `Textures locales absentes ou illisibles (${error.message}). Le matériau procédural reste actif.`);
      return false;
    }
  }

  loadPhotogrammetryRoad() {
    const base = `${import.meta.env.BASE_URL}assets/pbr/asphalt/Asphalt030_1K_`;
    return this.loadPhotogrammetrySet({
      id: 'pbr-asphalt-photogrammetry',
      label: 'Asphalte principal photogrammétrique 1K',
      base,
      material: this.materials.asphalt,
      repeat: [54.5, 10],
      normalScale: 0.62,
    });
  }

  async loadAdditionalPhotogrammetry() {
    const root = `${import.meta.env.BASE_URL}assets/pbr/`;
    const surfaces = [
      { id: 'pbr-asphalt-alternate', label: 'Asphalte granuleux photogrammétrique', base: `${root}asphalt/Asphalt033_1K_`, material: this.materials.asphaltAlt, repeat: [54.5, 10], normalScale: 0.72 },
      { id: 'pbr-concrete-photogrammetry', label: 'Béton urbain photogrammétrique', base: `${root}concrete/Concrete047A_1K_`, material: this.materials.concrete, repeat: [5, 5], normalScale: 0.82 },
      { id: 'pbr-brick-photogrammetry', label: 'Briques de façade photogrammétriques', base: `${root}brick/Bricks105_1K_`, material: this.materials.brick, repeat: [6, 8], normalScale: 0.88 },
      { id: 'pbr-construction-ground', label: 'Gravats et terre de chantier photogrammétriques', base: `${root}ground/Ground107_1K_`, material: this.materials.constructionGround, repeat: [8, 8], normalScale: 0.9 },
      { id: 'pbr-asphalt-damage', label: 'Enrobé fissuré pour réparations de chaussée', base: `${root}asphalt-damage/AsphaltDamage001_1K_`, material: this.materials.roadPatch, repeat: [3, 2], normalScale: 1.0 },
    ];
    for (let offset = 0; offset < surfaces.length; offset += 2) {
      if (this.disposed) return;
      await Promise.allSettled(surfaces.slice(offset, offset + 2).map((surface) => this.loadPhotogrammetrySet(surface)));
      // Let the browser render and release decoded maps before the next pair.
      await new Promise((resolve) => requestAnimationFrame(() => resolve()));
    }
  }

  buildSharedGeometries() {
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    this.geos = {
      road: box(CHUNK, 0.15, 22), sidewalkX: box(CHUNK, 0.28, 5), sidewalkZ: box(5, 0.28, CHUNK),
      laneX: box(4.2, 0.018, 0.13), laneZ: box(0.13, 0.018, 4.2),
      curbX: box(CHUNK, 0.42, 0.35), curbZ: box(0.35, 0.42, CHUNK),
      building: box(1, 1, 1), window: box(1.16, 1.32, 0.08), windowSide: box(0.08, 1.32, 1.16),
      ledgeX: box(1.45, 0.12, 0.24), ledgeZ: box(0.24, 0.12, 1.45),
      ac: box(0.95, 0.62, 0.55), roofBox: box(2.4, 1.2, 2.0),
      treeTrunk: new THREE.CylinderGeometry(0.18, 0.25, 3.2, 8), treeCrown: new THREE.IcosahedronGeometry(1.45, 1),
      palmTrunk: new THREE.CylinderGeometry(0.22, 0.34, 7.4, 9), palmLeaf: new THREE.PlaneGeometry(3.8, 0.62, 1, 1),
      pineTrunk: new THREE.CylinderGeometry(0.16, 0.3, 3.4, 8), pineCrown: new THREE.ConeGeometry(2.15, 4.8, 9), rock: new THREE.DodecahedronGeometry(1.0, 1), trackPost: new THREE.CylinderGeometry(0.055, 0.075, 0.85, 8),
      lampPole: new THREE.CylinderGeometry(0.065, 0.095, 7.3, 8), lampHead: new THREE.BoxGeometry(0.5, 0.18, 0.85),
      lampGlow: new THREE.SphereGeometry(0.16, 8, 6), bollard: new THREE.CylinderGeometry(0.12, 0.15, 0.85, 8),
      crosswalk: box(1.4, 0.022, 5.3), drain: box(1.3, 0.025, 0.28),
      barrier: box(2.4, 1.15, 0.65), cone: new THREE.ConeGeometry(0.22, 0.65, 12),
      puddle: new THREE.CircleGeometry(1, 24), manhole: new THREE.CircleGeometry(0.48, 24), manholeRing: new THREE.TorusGeometry(0.46, 0.045, 6, 28), patch: new THREE.CircleGeometry(1, 18), roadStud: box(0.22, 0.045, 0.13), lampBeam: new THREE.ConeGeometry(1.05, 7.6, 12, 1, true),
      neonTrim: box(0.095, 1, 0.055), shopGlass: box(1, 1, 0.08), shopFrame: box(0.09, 1, 0.13), shopAwning: box(1, 0.15, 0.72), balconySlab: box(2.6, 0.13, 0.62), balconyRail: box(2.55, 0.08, 0.08), vendingMachine: box(0.92, 1.82, 0.72), vendingScreen: box(0.56, 1.06, 0.045), billboard: box(1, 1, 0.18), trackKerb: box(1.7, 0.14, 0.55),
      trafficPole: new THREE.CylinderGeometry(0.07, 0.09, 4.7, 8), trafficBox: box(0.46, 1.05, 0.38),
      carBody: box(1.75, 0.62, 3.8), carCabin: box(1.48, 0.72, 1.75), tire: new THREE.CylinderGeometry(0.38, 0.38, 0.28, 20),
      roofTank: new THREE.CylinderGeometry(0.58, 0.62, 1.35, 16), roofTankLeg: box(0.10, 0.78, 0.10),
      roofFan: new THREE.CylinderGeometry(0.28, 0.28, 0.14, 16),
      roofAntenna: new THREE.CylinderGeometry(0.045, 0.065, 3.8, 8), roofAntennaRing: new THREE.TorusGeometry(0.24, 0.035, 6, 16),
      roofBillboard: box(8, 2.4, 0.22), roofChimney: box(0.75, 1.8, 0.72),
      trackPlanter: box(2.6, 0.52, 1.65), trackPlanterGlow: box(1.9, 0.055, 0.06),
      trackBenchSeat: box(1.8, 0.14, 0.56), trackBenchLeg: box(0.12, 0.48, 0.12),
      trackShrub: new THREE.IcosahedronGeometry(0.82, 1),
    };
  }

  chunkKey(x, z) { return `${x},${z}`; }

  chunkTargets(cx, cz, radiusOverride = null) {
    const radius = Number.isInteger(radiusOverride)
      ? Math.max(0, Math.min(2, radiusOverride))
      : (this.profile.far > 450 ? 2 : 1);
    const targets = [];
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        targets.push({ gx: cx + dx, gz: cz + dz, distance: dx * dx + dz * dz });
      }
    }
    // Centre-first order means the next playable road segment is always built first.
    return targets.sort((a, b) => a.distance - b.distance);
  }

  scheduleChunks(cx, cz, radiusOverride = null) {
    const radius = Number.isInteger(radiusOverride)
      ? Math.max(0, Math.min(2, radiusOverride))
      : (this.profile.far > 450 ? 2 : 1);
    const targets = this.chunkTargets(cx, cz, radius);
    this.lastRadius = radius;
    const wanted = new Set(targets.map(({ gx, gz }) => this.chunkKey(gx, gz)));
    for (const [key, chunk] of this.chunks) {
      if (!wanted.has(key)) {
        this.disposeChunk(chunk);
        this.chunks.delete(key);
      }
    }
    this.pendingChunkJobs = targets.filter(({ gx, gz }) => !this.chunks.has(this.chunkKey(gx, gz)));
    this.pendingChunkCenter = { x: cx, z: cz };
    this.rebuildColliders();
    return targets.length;
  }

  processChunkQueue(maxChunks = 1) {
    if (this.disposed || !this.pendingChunkJobs?.length) return 0;
    let built = 0;
    while (built < maxChunks && this.pendingChunkJobs.length) {
      const { gx, gz } = this.pendingChunkJobs.shift();
      const key = this.chunkKey(gx, gz);
      if (this.chunks.has(key)) continue;
      const chunk = this.createChunk(gx, gz);
      this.chunks.set(key, chunk);
      this.colliders.push(...chunk.colliders);
      built++;
    }
    return built;
  }

  updateAround(x, z) {
    const cx = Math.round(x / CHUNK), cz = Math.round(z / CHUNK);
    const targetRadius = this.profile.far > 450 ? 2 : 1;
    const sameCenter = this.lastCenter && this.lastCenter.x === cx && this.lastCenter.z === cz;
    if (sameCenter && (this.lastRadius ?? -1) >= targetRadius) return;
    this.lastCenter = { x: cx, z: cz };
    this.scheduleChunks(cx, cz, targetRadius);
  }

  async prepareInitialArea(x, z, onProgress = () => {}) {
    if (this.disposed) throw new Error('La ville a été détruite avant la fin du chargement.');
    const cx = Math.round(x / CHUNK), cz = Math.round(z / CHUNK);
    this.lastCenter = { x: cx, z: cz };
    // Reserve the complete racing corridor before procedural city chunks are created.
    if (this.mode === 'circuit' && !this.trackLayoutBuilt) this.addCircuitLayout(null);
    // Open World only needs its current city sector to become playable.
    // Once the session is live, updateAround expands the city ring progressively.
    // Circuits need the central (0,0) sector as well as the spawn sector for the
    // complete racing line and sector gates, so they keep the compact 3x3 start.
    const initialRadius = this.mode === 'free' ? 0 : 1;
    const total = this.scheduleChunks(cx, cz, initialRadius);
    let completed = this.chunks.size;
    onProgress(completed, total);
    while (this.pendingChunkJobs.length) {
      if (this.disposed) throw new Error('Chargement de la ville annulé.');
      this.processChunkQueue(1);
      completed = this.chunks.size;
      onProgress(Math.min(completed, total), total);
      // Yield to the browser between sectors so the progress display can paint
      // and the tab does not freeze while the city is generated.
      await new Promise((resolve) => requestAnimationFrame(() => resolve()));
    }
    this.rebuildColliders();
    this.ready = true;
    onProgress(total, total);
    return this.chunks.size;
  }

  createChunk(gx, gz) {
    const group = new THREE.Group(); group.name = `city-sector-${gx}-${gz}`;
    group.position.set(gx * CHUNK, 0, gz * CHUNK); this.scene.add(group);
    const rnd = seeded((gx * 73856093) ^ (gz * 19349663) ^ 0x9e3779b9);
    const props = { colliders: [], group, gx, gz, seed: rnd() };
    const addMesh = (geo, mat, pos, scale, cast = false, receive = true) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(...pos); if (scale) m.scale.set(...scale); m.castShadow = cast; m.receiveShadow = receive; group.add(m); return m;
    };
    // Closed circuits are independent countryside venues, never a city chunk with asphalt laid over it.
    if (this.mode === 'circuit' && !this.urbanEnvironment) {
      group.name = `circuit-land-sector-${gx}-${gz}`;
      this.addCircuitEnvironmentChunk(props, rnd);
      this.addTrackDetails(props);
      return props;
    }
    const alpine = this.city === 'alps';
    const ruralCircuit = this.mode === 'circuit' && ['alps', 'forest', 'desert'].includes(this.city);
    // Every streamed chunk intersecting the track corridor stays clear of city props.
    const circuitCore = this.mode === 'circuit' && this.trackCorridorChunks.has(this.chunkKey(gx, gz));
    if (alpine) {
      if (this.mode !== 'circuit') this.addAlpineRoad(props);
    } else if (!circuitCore && !ruralCircuit) {
      const roadScale = this.city === 'port' ? 1.34 : this.city === 'la' ? 1.5 : this.city === 'paris' ? 1.16 : 1.0;
      const roadHalfWidth = 11 * roadScale;
      const asphaltMaterial = Math.abs(gx * 17 + gz * 13) % 4 === 0 ? this.materials.asphaltAlt : this.materials.asphalt;
      addMesh(this.geos.road, asphaltMaterial, [0, -0.07, 0], [1, 1, roadScale], false, true);
      const roadZ = new THREE.Mesh(this.geos.road, asphaltMaterial);
      roadZ.rotation.y = Math.PI / 2;
      roadZ.position.set(0, -0.07, 0);
      roadZ.scale.set(1, 1, roadScale);
      roadZ.receiveShadow = true;
      group.add(roadZ);

      const sidewalkOffset = roadHalfWidth + 2.5;
      const curbOffset = roadHalfWidth + 0.18;
      for (const side of [-1, 1]) {
        addMesh(this.geos.sidewalkX, this.materials.sidewalk, [0, 0.02, side * sidewalkOffset], null, false, true);
        const sZ = new THREE.Mesh(this.geos.sidewalkZ, this.materials.sidewalk);
        sZ.position.set(side * sidewalkOffset, 0.02, 0);
        sZ.receiveShadow = true;
        group.add(sZ);
        addMesh(this.geos.curbX, this.materials.curb, [0, 0.12, side * curbOffset], null, false, true);
        const curbZ = new THREE.Mesh(this.geos.curbZ, this.materials.curb);
        curbZ.position.set(side * curbOffset, 0.12, 0);
        group.add(curbZ);
      }

      const centreLine = this.city === 'la' || this.city === 'port' ? this.materials.yellowLine : this.materials.whiteLine;
      const lineX = new THREE.InstancedMesh(this.geos.laneX, centreLine, 2);
      const lineZ = new THREE.InstancedMesh(this.geos.laneZ, centreLine, 2);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < 2; i++) {
        dummy.position.set(0, 0.018, (i - 0.5) * 0.34);
        dummy.updateMatrix();
        lineX.setMatrixAt(i, dummy.matrix);
        dummy.position.set((i - 0.5) * 0.34, 0.018, 0);
        dummy.updateMatrix();
        lineZ.setMatrixAt(i, dummy.matrix);
      }
      group.add(lineX, lineZ);

      const laneOffsets = this.city === 'la' ? [-10.7, -5.35, 5.35, 10.7] : this.city === 'paris' ? [-5.4, 5.4] : [-5.15, 5.15];
      const dashedX = [], dashedZ = [];
      for (let p = -54; p <= 54; p += 12) {
        if (Math.abs(p) < 14) continue;
        for (const offset of laneOffsets) {
          dashedX.push([p, 0.025, offset]);
          dashedZ.push([offset, 0.025, p]);
        }
      }
      const dx = new THREE.InstancedMesh(this.geos.laneX, this.materials.whiteLine, dashedX.length);
      const dz = new THREE.InstancedMesh(this.geos.laneZ, this.materials.whiteLine, dashedZ.length);
      dashedX.forEach((v, i) => { dummy.position.set(...v); dummy.updateMatrix(); dx.setMatrixAt(i, dummy.matrix); });
      dashedZ.forEach((v, i) => { dummy.position.set(...v); dummy.updateMatrix(); dz.setMatrixAt(i, dummy.matrix); });
      group.add(dx, dz);

      const stripes = [];
      for (const sign of [-1, 1]) for (let i = 0; i < 7; i++) {
        const off = roadHalfWidth + 2 + i * 1.65;
        stripes.push([sign * off, 0.026, -roadHalfWidth * 0.7], [sign * off, 0.026, roadHalfWidth * 0.7],
          [-roadHalfWidth * 0.7, 0.026, sign * off], [roadHalfWidth * 0.7, 0.026, sign * off]);
      }
      const cross = new THREE.InstancedMesh(this.geos.crosswalk, this.materials.whiteLine, stripes.length);
      stripes.forEach((v, i) => {
        dummy.position.set(...v);
        dummy.rotation.y = i % 4 >= 2 ? Math.PI / 2 : 0;
        dummy.updateMatrix();
        cross.setMatrixAt(i, dummy.matrix);
      });
      group.add(cross);
      for (const sign of [-1, 1]) {
        const drain = addMesh(this.geos.drain, this.materials.metal, [sign * (roadHalfWidth - 0.8), 0.03, -24], null, false, true);
        drain.rotation.y = sign * 0.01;
        const drainZ = addMesh(this.geos.drain, this.materials.metal, [-24, 0.03, sign * (roadHalfWidth - 0.8)], null, false, true);
        drainZ.rotation.y = Math.PI / 2;
      }
    }
    // Keep the central racing sector free of buildings, cafés, trees, parked cars,
    // street lamps and traffic props; they otherwise overlap the racing line and gates.
    if (!circuitCore) {
      // Keep rural scenery (cabins, rocks and forest) separate from city street dressing.
      if (!alpine && !ruralCircuit) this.addRoadSurfaceDetails(props, rnd);
      this.addBuildings(props, rnd);
      if (!ruralCircuit) {
        this.addDistrictArchitecture(props);
        this.addCityLandmarks(props, rnd);
        this.addStreetFurniture(props, rnd);
        if (!alpine && this.city !== 'forest' && this.city !== 'desert') this.addConstruction(props, rnd);
        if (!alpine && this.city !== 'forest' && this.city !== 'desert') this.addParkedCars(props, rnd);
        if (!alpine && this.city !== 'forest' && this.city !== 'desert') this.addTrafficSignals(props);
        this.applyDetailedAssetsToChunk(props);
      }
    }
    this.addTrackDetails(props);
    return props;
  }

  addCircuitEnvironmentChunk(chunk, rnd) {
    const { group, gx, gz, colliders } = chunk;
    const track = TRACKS[this.track] ?? TRACKS['tokyo-expressway'];
    const isSarthe = track.landscape === 'sarthe';
    const divisions = isSarthe ? 18 : 12;
    const positions = [], colors = [], indices = [];
    const vertexTint = new THREE.Color();
    const palette = isSarthe ? [0xd4ddbe,0xe3e3c2,0xc0d0a6,0xe7e1c4] : [0xe3e4d7,0xd7e2cc,0xf0e3c8,0xc9d5bd];
    const noise = (x,z) => Math.sin((x+31)*.071+z*.037)*.34 + Math.cos(x*.029-(z-11)*.083)*.22 + Math.sin((x+z)*.013)*.18;
    for(let iz=0;iz<=divisions;iz++){
      for(let ix=0;ix<=divisions;ix++){
        const lx=-CHUNK*.5+ix*CHUNK/divisions,lz=-CHUNK*.5+iz*CHUNK/divisions;
        const wx=gx*CHUNK+lx,wz=gz*CHUNK+lz,n=noise(wx,wz);
        positions.push(lx,-.085+n*(isSarthe?.16:.42),lz);
        vertexTint.setHex(palette[Math.abs(Math.floor(n*11+wx*.01+wz*.02))%palette.length]);
        vertexTint.multiplyScalar(.92+rnd()*.12);colors.push(vertexTint.r,vertexTint.g,vertexTint.b);
        if(ix<divisions&&iz<divisions){const a=iz*(divisions+1)+ix,b=a+1,c=a+divisions+1,d=c+1;indices.push(a,c,b,b,c,d);}
      }
    }
    const terrainGeometry=new THREE.BufferGeometry();
    terrainGeometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    terrainGeometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    terrainGeometry.setIndex(indices);terrainGeometry.computeVertexNormals();
    const terrain=new THREE.Mesh(terrainGeometry,this.materials.circuitGrass);
    terrain.name=isSarthe?'le-mans-grass-field-terrain':'circuit-rural-grass-terrain';terrain.receiveShadow=true;group.add(terrain);
    const earth=new THREE.Mesh(new THREE.BoxGeometry(CHUNK,.24,CHUNK),this.materials.circuitSoil);
    earth.name='circuit-earth-subgrade';earth.position.y=-.245;earth.receiveShadow=true;group.add(earth);

    const candidates=isSarthe?34:22;
    const trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.16,.29,isSarthe?5.4:6.4,10),this.materials.trunk,candidates);
    const crowns=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(isSarthe?2.45:3,1),this.materials.foliage,candidates);
    const pines=new THREE.InstancedMesh(new THREE.ConeGeometry(2.55,8.2,10),this.materials.foliage,candidates);
    const hedges=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.92,1),this.materials.foliage,candidates*2);
    trunks.name='circuit-land-tree-trunks';crowns.name='circuit-land-deciduous-canopies';
    pines.name='circuit-land-pine-canopies';hedges.name='circuit-land-hedgerow-shrubs';
    const dummy=new THREE.Object3D();let treeCount=0,pineCount=0,hedgeCount=0;
    for(let i=0;i<candidates;i++){
      const x=(rnd()-.5)*(CHUNK-12),z=(rnd()-.5)*(CHUNK-12),wx=gx*CHUNK+x,wz=gz*CHUNK+z;
      if(this.isNearTrack(wx,wz,(track.halfWidth??7)+(isSarthe?25:20)))continue;
      const size=.72+rnd()*.72,yaw=rnd()*Math.PI*2;
      if(rnd()>(isSarthe?.38:.66)){
        dummy.position.set(x,2.05*size,z);dummy.rotation.set(0,yaw,0);dummy.scale.set(size,size,size);dummy.updateMatrix();trunks.setMatrixAt(treeCount,dummy.matrix);
        dummy.position.set(x,(isSarthe?5.05:6)*size,z);dummy.scale.set(size*1.1,size*1.24,size*1.1);dummy.updateMatrix();crowns.setMatrixAt(treeCount,dummy.matrix);treeCount++;
      }else{
        dummy.position.set(x,4*size,z);dummy.rotation.set(0,yaw,0);dummy.scale.set(size,size,size);dummy.updateMatrix();pines.setMatrixAt(pineCount++,dummy.matrix);
      }
      if(isSarthe&&rnd()>.64)colliders.push({minX:wx-.34,maxX:wx+.34,minZ:wz-.34,maxZ:wz+.34,type:'circuit-tree-trunk'});
    }
    for(let i=0;i<candidates*2;i++){
      const x=(rnd()-.5)*(CHUNK-8),z=(rnd()-.5)*(CHUNK-8);
      if(this.isNearTrack(gx*CHUNK+x,gz*CHUNK+z,(track.halfWidth??7)+13))continue;
      const size=.6+rnd()*.8;dummy.position.set(x,size*.38,z);
      dummy.rotation.set(.04,rnd()*Math.PI,.05);dummy.scale.set(size*1.5,size*.72,size);dummy.updateMatrix();hedges.setMatrixAt(hedgeCount++,dummy.matrix);
    }
    trunks.count=treeCount;crowns.count=treeCount;pines.count=pineCount;hedges.count=hedgeCount;
    for(const mesh of [trunks,crowns,pines,hedges]){mesh.instanceMatrix.needsUpdate=true;if(mesh.count)group.add(mesh);}
    if(isSarthe&&Math.abs(gx*7+gz*13)%3===0){
      const posts=new THREE.InstancedMesh(new THREE.BoxGeometry(.13,1.35,.13),this.materials.circuitFence,12);
      const rails=new THREE.InstancedMesh(new THREE.BoxGeometry(10,.075,.075),this.materials.circuitFence,24);
      let pi=0,ri=0;
      for(const side of [-1,1])for(let i=0;i<6;i++){
        const x=-52+i*20,z=side*54;dummy.position.set(x,.35,z);dummy.updateMatrix();posts.setMatrixAt(pi++,dummy.matrix);
        for(const y of [.22,.72,1.17]){dummy.position.set(x+5,y,z);dummy.updateMatrix();rails.setMatrixAt(ri++,dummy.matrix);}
      }
      posts.instanceMatrix.needsUpdate=true;rails.instanceMatrix.needsUpdate=true;group.add(posts,rails);
    }
  }

  isNearTrack(x,z,minimumDistance=25){
    for(const point of this.trackSpatialSamples??[]){const dx=point.x-x,dz=point.z-z;if(dx*dx+dz*dz<minimumDistance*minimumDistance)return true;}
    return false;
  }

  async loadConstructionAsset() {
    const candidates = [
      { url: `${import.meta.env.BASE_URL}assets/models/construction-kit.glb`, id: 'construction-kit-local', label: 'Kit de chantier local', timeoutMs: 6500 },
    ];
    for (const candidate of candidates) {
      const gltf = await loadGLTFWithStatus(this.assetLoader, candidate.url, candidate.id, candidate.label, { timeoutMs: candidate.timeoutMs });
      if (!gltf) continue;
      if (this.disposed) { this.disposeAssetScene(gltf.scene); return; }
      this.constructionTemplate = gltf.scene;
      this.chunks.forEach((chunk) => this.applyConstructionAsset(chunk));
      this.diagnostics.done('construction-details', 'Détails de chantier', `Kit 3D installé depuis ${candidate.label}.`);
      return;
    }
    this.diagnostics.fallback('construction-details', 'Détails de chantier', 'Kit 3D local et distant indisponibles ; barrières, cônes et rampes procéduraux conservés.');
  }

  applyConstructionAsset(chunk) {
    const site = chunk.constructionSite;
    if (!this.constructionTemplate || !site || site.assetApplied) return;
    site.fallbackGroup.parent?.remove(site.fallbackGroup);
    const detailed = new THREE.Group();
    detailed.name = 'construction-props-cc0';
    // Each imported kit contains a moulded barrier, three reflective cones and a bollard.
    for (let i = 0; i < 4; i++) {
      const kit = this.constructionTemplate.clone(true);
      kit.position.set(site.bx - 9.5 + i * 5.3, 0, site.bz + 11.6);
      kit.rotation.y = Math.PI;
      kit.scale.setScalar(0.94);
      kit.traverse((object) => {
        if (object.isMesh) {
          object.castShadow = false;
          object.receiveShadow = true;
          object.frustumCulled = true;
          object.userData.assetShared = true;
        }
      });
      detailed.add(kit);
    }
    chunk.group.add(detailed);
    site.assetGroup = detailed;
    site.assetApplied = true;
  }

  disposeAssetScene(root) {
    root?.traverse((object) => {
      if (!object.isMesh) return;
      object.geometry?.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => {
        if (!material) return;
        for (const key of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap']) material[key]?.dispose();
        material.dispose();
      });
    });
  }

  async loadDetailedWorldAssets() {
    const assets = [
      { id: 'japanese-bookshop', file: 'japanese-bookshop.glb', url: 'https://cdn.3dassets.dev/assets/30058/v1/model.glb', label: 'Vitrine de librairie japonaise CC0' },
      { id: 'japanese-external-staircase', file: 'japanese-external-staircase.glb', url: 'https://cdn.3dassets.dev/assets/36413/v1/model.glb', label: 'Escalier extérieur japonais CC0' },
      { id: 'modern-led-street-light', file: 'modern-led-street-light.glb', url: 'https://cdn.3dassets.dev/assets/28261/v1/model.glb', label: 'Lampadaire urbain détaillé CC0' },
      { id: 'realistic-black-car', file: 'realistic-black-car.glb', url: 'https://cdn.3dassets.dev/assets/32514/v1/model.glb', label: 'Berline sportive stationnée CC0' },
      { id: 'neon-transit-bench', file: 'neon-transit-bench.glb', url: 'https://cdn.3dassets.dev/assets/178/v1/model.glb', label: 'Banc urbain métallique lumineux CC0' },
      { id: 'slatted-park-bench', file: 'slatted-park-bench.glb', url: 'https://cdn.3dassets.dev/assets/33673/v1/model.glb', label: 'Banc de parc à lattes bois et acier CC0' },
      { id: 'platform-shelter', file: 'platform-shelter.glb', url: 'https://cdn.3dassets.dev/assets/34206/v1/model.glb', label: 'Abribus vitré urbain CC0' },
      { id: 'recycling-station', file: 'recycling-station.glb', url: 'https://cdn.3dassets.dev/assets/183/v1/model.glb', label: 'Station de tri et recyclage urbaine CC0' },
      { id: 'japanese-school-street', file: 'japanese-school-street.glb', url: 'https://cdn.3dassets.dev/assets/30098/v1/model.glb', label: 'École et rue commerçante japonaise CC0 · 56k triangles' },
      { id: 'izakaya-alley', file: 'izakaya-alley.glb', url: 'https://cdn.3dassets.dev/assets/36462/v1/model.glb', label: 'Ruelle japonaise izakaya et ramen CC0 · 71k triangles' },
    ];
    // Two downloads max: a real fallback scene is already visible throughout.
    for (let i = 0; i < assets.length; i += 2) {
      if (this.disposed) return;
      await Promise.all(assets.slice(i, i + 2).map((asset) => this.loadDetailedAsset(asset)));
      await new Promise((resolve) => requestAnimationFrame(() => resolve()));
    }
  }

  async loadDetailedAsset(asset) {
    const apply = (scene) => {
      if (this.disposed || this.detailTemplates.has(asset.id)) { this.disposeAssetScene(scene); return; }
      scene.traverse((object) => {
        if (object.isMesh) {
          object.castShadow = true;
          object.receiveShadow = true;
          object.frustumCulled = true;
        }
      });
      this.detailTemplates.set(asset.id, scene);
      this.chunks.forEach((chunk) => this.applyDetailedAssetsToChunk(chunk));
      this.diagnostics.done(`world-detail-${asset.id}`, asset.label, 'Modèle 3D intégré à la ville.');
    };
    const candidates = [
      { url: `${import.meta.env.BASE_URL}assets/models/${asset.file}`, id: `world-${asset.id}-local`, label: `${asset.label} · fichier local`, timeoutMs: 4800, late: true },
    ];
    for (const candidate of candidates) {
      if (this.disposed || this.detailTemplates.has(asset.id)) return;
      const gltf = await loadGLTFWithStatus(this.assetLoader, candidate.url, candidate.id, candidate.label, {
        timeoutMs: candidate.timeoutMs,
        onLateSuccess: (late) => apply(late.scene),
      });
      if (gltf) { apply(gltf.scene); return; }
    }
    if (!this.detailTemplates.has(asset.id)) {
      this.diagnostics.fallback(`world-detail-${asset.id}`, asset.label, 'Modèle non accessible ; la version procédurale optimisée reste en place.');
    }
  }

  applyDetailedAssetsToChunk(chunk) {
    if (!chunk || !chunk.group || this.disposed) return;
    const economy = this.profile.name === 'ÉCONOMIE';
    let colliderChanged = false;

    // High-detail Tokyo landmarks are inserted sparingly. Each 50–70k-triangle
    // scene replaces one procedural building slot and is never duplicated in
    // Economy mode. The rest of the streamed city remains instanced/procedural.
    const insertTokyoLandmark = (assetId, flag, cadence, maxFootprint = [15, 20]) => {
      const template = this.detailTemplates.get(assetId);
      if (this.city !== 'tokyo' || economy || !template || chunk[flag]) return false;
      if (Math.abs(chunk.gx * 19 + chunk.gz * 23) % cadence !== 0) return false;
      const slots = (chunk.buildingSlots || []).filter((entry) => !entry.detailed && entry.group?.visible !== false);
      if (!slots.length) return false;
      const slot = slots[Math.abs(chunk.gx * 7 + chunk.gz * 11) % slots.length];
      const model = template.clone(true);
      const sourceBounds = new THREE.Box3().setFromObject(model);
      const sourceSize = sourceBounds.getSize(new THREE.Vector3());
      const fit = Math.min(
        maxFootprint[0] / Math.max(sourceSize.x, 0.01),
        Math.min(maxFootprint[1], slot.d * 0.94) / Math.max(sourceSize.z, 0.01),
        Math.max(4.5, slot.h) / Math.max(sourceSize.y, 0.01),
      );
      model.scale.multiplyScalar(fit);
      const fitted = new THREE.Box3().setFromObject(model);
      const center = fitted.getCenter(new THREE.Vector3());
      model.position.x += slot.bx - center.x;
      model.position.y += -fitted.min.y;
      model.position.z += slot.bz - center.z;
      model.name = `${assetId}-${chunk.gx}-${chunk.gz}`;
      model.traverse((object) => {
        if (!object.isMesh) return;
        object.userData.assetShared = true;
        object.castShadow = !economy;
        object.receiveShadow = true;
        object.frustumCulled = true;
      });
      slot.group.visible = false;
      slot.detailed = true;
      chunk.group.add(model);
      model.updateMatrixWorld(true);
      const worldBounds = new THREE.Box3().setFromObject(model);
      // Keep a conservative footprint collider so the player cannot drive
      // through the imported façade/yard while the procedural fallback is hidden.
      chunk.colliders.push({
        minX: worldBounds.min.x - 0.18,
        maxX: worldBounds.max.x + 0.18,
        minZ: worldBounds.min.z - 0.18,
        maxZ: worldBounds.max.z + 0.18,
        type: 'detailed-tokyo-landmark',
      });
      chunk[flag] = true;
      colliderChanged = true;
      return true;
    };
    // A school/shopfront block and a narrow izakaya alley create distinct
    // pockets of architecture instead of repeating the same façade everywhere.
    insertTokyoLandmark('japanese-school-street', 'japaneseSchoolStreetAdded', 13, [15.5, 19.5]);
    if (!chunk.japaneseSchoolStreetAdded) insertTokyoLandmark('izakaya-alley', 'izakayaAlleyAdded', 9, [13.5, 18]);

    // Tokyo shopfront modules attach to a procedural façade, adding a true GLB
    // storefront without replacing the collision-ready building shell.
    const shopTemplate = this.detailTemplates.get('japanese-bookshop');
    if (this.city === 'tokyo' && shopTemplate && !chunk.japaneseShopAdded && Math.abs(chunk.gx * 5 + chunk.gz * 3) % (economy ? 7 : 4) === 0) {
      const slot = chunk.buildingSlots?.[Math.abs(chunk.gx * 11 + chunk.gz * 7) % (chunk.buildingSlots?.length || 1)];
      if (slot) {
        const model = shopTemplate.clone(true);
        const source = new THREE.Box3().setFromObject(model);
        const sourceSize = source.getSize(new THREE.Vector3());
        const fit = Math.min(7.2 / Math.max(sourceSize.x, .01), 4.0 / Math.max(sourceSize.y, .01), 1.4 / Math.max(sourceSize.z, .01));
        model.scale.multiplyScalar(fit);
        const bounds = new THREE.Box3().setFromObject(model);
        const center = bounds.getCenter(new THREE.Vector3());
        const face = slot.bz < 0 ? 1 : -1;
        model.rotation.y = face > 0 ? 0 : Math.PI;
        model.position.x += slot.bx - center.x;
        model.position.y += -bounds.min.y;
        model.position.z += slot.bz + face * (slot.d * .5 + .045) - center.z;
        model.name = `japanese-bookshop-${chunk.gx}-${chunk.gz}`;
        model.traverse((object) => { if (object.isMesh) { object.userData.assetShared = true; object.castShadow = !economy; object.receiveShadow = true; } });
        chunk.group.add(model);
        chunk.japaneseShopAdded = true;
      }
    }

    // A compact exterior stair is only used on selected Tokyo sectors and is
    // kept off the road. It supplements the existing building geometry.
    const stairTemplate = this.detailTemplates.get('japanese-external-staircase');
    if (this.city === 'tokyo' && stairTemplate && !chunk.japaneseStairAdded && !economy && Math.abs(chunk.gx * 13 + chunk.gz * 17) % 8 === 0) {
      const slot = chunk.buildingSlots?.[Math.abs(chunk.gx * 3 + chunk.gz * 5) % (chunk.buildingSlots?.length || 1)];
      if (slot) {
        const model = stairTemplate.clone(true);
        const source = new THREE.Box3().setFromObject(model);
        const sourceSize = source.getSize(new THREE.Vector3());
        const fit = Math.min(4.65 / Math.max(sourceSize.x, .01), 4.5 / Math.max(sourceSize.y, .01), 1.55 / Math.max(sourceSize.z, .01));
        model.scale.multiplyScalar(fit);
        const bounds = new THREE.Box3().setFromObject(model);
        const center = bounds.getCenter(new THREE.Vector3());
        const face = slot.bx < 0 ? 1 : -1;
        model.rotation.y = face > 0 ? Math.PI / 2 : -Math.PI / 2;
        model.position.x += slot.bx + face * (slot.w * .5 + .08) - center.x;
        model.position.y += -bounds.min.y;
        model.position.z += slot.bz - center.z;
        model.name = `japanese-staircase-${chunk.gx}-${chunk.gz}`;
        model.traverse((object) => { if (object.isMesh) { object.userData.assetShared = true; object.castShadow = true; object.receiveShadow = true; } });
        chunk.group.add(model);
        chunk.colliders.push({ minX: chunk.gx * CHUNK + slot.bx + face * (slot.w * .5 - .25) - .8, maxX: chunk.gx * CHUNK + slot.bx + face * (slot.w * .5 + 1.25) + .8, minZ: chunk.gz * CHUNK + slot.bz - 2.5, maxZ: chunk.gz * CHUNK + slot.bz + 2.5, type: 'exterior-staircase' });
        colliderChanged = true;
        chunk.japaneseStairAdded = true;
      }
    }

    const ledTemplate = this.detailTemplates.get('modern-led-street-light');
    const lampFrequency = economy ? 7 : 3;
    if (this.city !== 'alps' && ledTemplate && !chunk.detailLampAdded && Math.abs(chunk.gx * 13 + chunk.gz * 5) % lampFrequency === 0) {
      const model = ledTemplate.clone(true);
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const scale = Math.min(1.45 / Math.max(size.x, .01), 7.1 / Math.max(size.y, .01), 2.6 / Math.max(size.z, .01));
      model.scale.multiplyScalar(scale);
      const fitted = new THREE.Box3().setFromObject(model);
      const center = fitted.getCenter(new THREE.Vector3());
      model.position.x += 24.2 - center.x;
      model.position.y += -fitted.min.y;
      model.position.z += -23.8 - center.z;
      model.name = `detailed-street-light-${chunk.gx}-${chunk.gz}`;
      model.traverse((object) => { if (object.isMesh) { object.userData.assetShared = true; object.castShadow = !economy; object.receiveShadow = true; } });
      chunk.group.add(model);
      chunk.colliders.push({ minX: chunk.gx * CHUNK + 24.2 - .18, maxX: chunk.gx * CHUNK + 24.2 + .18, minZ: chunk.gz * CHUNK - 23.8 - .18, maxZ: chunk.gz * CHUNK - 23.8 + .18, type: 'detailed-street-lamp' });
      colliderChanged = true;
      chunk.detailLampAdded = true;
    }

    const parkedTemplate = this.detailTemplates.get('realistic-black-car');
    if (parkedTemplate && !chunk.detailedParkedCarAdded && chunk.parkedCarSlots?.length) {
      const economy = this.profile.name === 'ÉCONOMIE';
      const selected = Math.abs(chunk.gx * 9 + chunk.gz * 5) % chunk.parkedCarSlots.length;
      if (!economy || Math.abs(chunk.gx * 7 + chunk.gz * 3) % 2 === 0) {
        const slot = chunk.parkedCarSlots[selected];
        const model = parkedTemplate.clone(true);
        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        const scale = Math.min(1.95 / Math.max(size.x, .01), 1.72 / Math.max(size.y, .01), 4.25 / Math.max(size.z, .01));
        model.scale.multiplyScalar(scale);
        const fitted = new THREE.Box3().setFromObject(model);
        const center = fitted.getCenter(new THREE.Vector3());
        model.position.x += -center.x;
        model.position.y += -fitted.min.y;
        model.position.z += -center.z;
        model.name = `detailed-parked-car-${chunk.gx}-${chunk.gz}`;
        model.traverse((object) => { if (object.isMesh) { object.userData.assetShared = true; object.castShadow = true; object.receiveShadow = true; } });
        const wrapper = new THREE.Group();
        wrapper.position.copy(slot.fallback.position);
        wrapper.rotation.y = slot.fallback.rotation.y;
        wrapper.add(model);
        chunk.group.add(wrapper);
        slot.fallback.visible = false;
        slot.detailed = true;
        chunk.detailedParkedCarAdded = true;
      }
    }
    // Street furniture uses real CC0 GLB models where the quality budget permits it.
    // The simple meshes remain as immediate fallbacks until each model has loaded.
    const addFittedStreetProp = (template, slot, maxSize, name) => {
      if (!template || !slot || slot.detailed || !slot.fallback) return false;
      const model = template.clone(true);
      const sourceBounds = new THREE.Box3().setFromObject(model);
      const sourceSize = sourceBounds.getSize(new THREE.Vector3());
      const scale = Math.min(
        maxSize[0] / Math.max(sourceSize.x, 0.01),
        maxSize[1] / Math.max(sourceSize.y, 0.01),
        maxSize[2] / Math.max(sourceSize.z, 0.01),
      );
      model.scale.multiplyScalar(scale);
      const fitted = new THREE.Box3().setFromObject(model);
      const center = fitted.getCenter(new THREE.Vector3());
      model.position.x -= center.x;
      model.position.y -= fitted.min.y;
      model.position.z -= center.z;
      model.name = name;
      model.traverse((object) => {
        if (!object.isMesh) return;
        object.userData.assetShared = true;
        object.castShadow = !economy;
        object.receiveShadow = true;
        object.frustumCulled = true;
      });
      const wrapper = new THREE.Group();
      wrapper.name = `${name}-instance-${chunk.gx}-${chunk.gz}`;
      wrapper.position.set(slot.fallback.position.x, 0, slot.fallback.position.z);
      wrapper.rotation.y = slot.fallback.rotation.y;
      wrapper.add(model);
      chunk.group.add(wrapper);
      slot.fallback.visible = false;
      slot.detailed = true;
      slot.wrapper = wrapper;
      chunk.group.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(wrapper);
      if (slot.collider) {
        slot.collider.minX = bounds.min.x - 0.18;
        slot.collider.maxX = bounds.max.x + 0.18;
        slot.collider.minZ = bounds.min.z - 0.18;
        slot.collider.maxZ = bounds.max.z + 0.18;
      }
      colliderChanged = true;
      return true;
    };

    // A shelter appears occasionally, not on every block, to keep the skyline and sidewalks varied.
    const shelterTemplate = this.detailTemplates.get('platform-shelter');
    const shelterCadence = economy ? 17 : 9;
    if (shelterTemplate && this.city !== 'alps' && Math.abs(chunk.gx * 11 + chunk.gz * 7) % shelterCadence === 0) {
      const shelterSlot = chunk.benchSlots?.[0];
      if (addFittedStreetProp(shelterTemplate, shelterSlot, [4.2, 2.75, 2.55], 'platform-shelter')) {
        // The procedural bin beside this bench would sit inside the shelter footprint.
        // Hide it and remove its small collider; the shelter collider already covers that space.
        const pairedBin = chunk.binSlots?.[0];
        if (pairedBin && !pairedBin.detailed) {
          pairedBin.fallback.visible = false;
          pairedBin.detailed = true;
          const binColliderIndex = chunk.colliders.indexOf(pairedBin.collider);
          if (binColliderIndex >= 0) chunk.colliders.splice(binColliderIndex, 1);
        }
      }
    }

    const benchTemplate = this.detailTemplates.get(
      this.city === 'tokyo' || this.city === 'la' ? 'neon-transit-bench' : 'slatted-park-bench',
    ) || this.detailTemplates.get('neon-transit-bench') || this.detailTemplates.get('slatted-park-bench');
    const detailedBenchCount = economy ? 0 : this.profile.name === 'ULTRA' || this.profile.name === 'ÉLEVÉ' ? 2 : 1;
    let detailedBenches = 0;
    for (let i = 0; i < (chunk.benchSlots?.length || 0) && detailedBenches < detailedBenchCount; i++) {
      if (addFittedStreetProp(benchTemplate, chunk.benchSlots[i], [2.28, 1.12, 0.86], 'detailed-street-bench')) detailedBenches++;
    }

    const recyclingTemplate = this.detailTemplates.get('recycling-station');
    if (recyclingTemplate && !economy && chunk.binSlots?.length) {
      const binIndex = Math.abs(chunk.gx * 5 + chunk.gz * 3) % chunk.binSlots.length;
      addFittedStreetProp(recyclingTemplate, chunk.binSlots[binIndex], [1.42, 1.18, 0.86], 'recycling-station');
    }

    if (colliderChanged && this.chunks.get(this.chunkKey(chunk.gx, chunk.gz)) === chunk) this.rebuildColliders();
  }

  addRoadSurfaceDetails(chunk, rnd) {
    const { group, gx, gz } = chunk;
    const dummy = new THREE.Object3D();
    // Wet-road reflection patches are cheap instanced decals; the same set
    // remains hidden on dry weather and becomes reflective in the rain.
    const puddleCount = this.profile.name === 'ÉCONOMIE' ? 7 : this.profile.name === 'ÉLEVÉ' ? 22 : 14;
    const puddles = new THREE.InstancedMesh(this.geos.puddle, this.materials.puddle, puddleCount);
    puddles.name = `road-puddles-${gx}-${gz}`;
    for (let i = 0; i < puddleCount; i++) {
      const onX = rnd() > 0.5;
      const laneOffset = (rnd() > 0.5 ? 1 : -1) * (8.0 + rnd() * 2.5);
      const along = -54 + rnd() * 108;
      dummy.position.set(onX ? along : laneOffset, 0.018 + i * 0.00015, onX ? laneOffset : along);
      dummy.rotation.set(-Math.PI / 2, 0, rnd() * Math.PI);
      dummy.scale.set(0.55 + rnd() * 1.45, 0.24 + rnd() * 0.52, 1);
      dummy.updateMatrix(); puddles.setMatrixAt(i, dummy.matrix);
    }
    puddles.instanceMatrix.needsUpdate = true;
    group.add(puddles);
    chunk.puddleMeshes = [puddles];

    // Manholes and asphalt repairs add small-scale landmarks to the road surface.
    for (let i = 0; i < 4; i++) {
      const axis = i % 2 === 0;
      const x = axis ? (i < 2 ? -8.8 : 8.8) : (i < 2 ? -34 : 34);
      const z = axis ? (i < 2 ? -34 : 34) : (i < 2 ? -8.8 : 8.8);
      const plate = new THREE.Mesh(this.geos.manhole, this.materials.manhole);
      plate.rotation.x = -Math.PI / 2; plate.position.set(x, 0.035, z); plate.scale.set(1, 0.78, 1); plate.receiveShadow = true; group.add(plate);
      const ring = new THREE.Mesh(this.geos.manholeRing, this.materials.manholeInset);
      ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.039, z); group.add(ring);
      // Radial cast slots on each cover are instanced by a small ring of lines.
      const slots = new THREE.InstancedMesh(this.geos.laneX, this.materials.manholeInset, 8);
      for (let j = 0; j < 8; j++) {
        const a = j / 8 * Math.PI * 2;
        dummy.position.set(x + Math.cos(a) * 0.22, 0.042, z + Math.sin(a) * 0.22);
        dummy.rotation.set(0, -a, 0); dummy.scale.set(0.22, 1, 1); dummy.updateMatrix(); slots.setMatrixAt(j, dummy.matrix);
      }
      slots.instanceMatrix.needsUpdate = true; group.add(slots);
    }

    const patchCount = this.profile.name === 'ÉCONOMIE' ? 4 : 9;
    const patches = new THREE.InstancedMesh(this.geos.patch, this.materials.roadPatch, patchCount);
    for (let i = 0; i < patchCount; i++) {
      const onX = rnd() > 0.5; const along = -51 + rnd() * 102; const offset = (rnd() > .5 ? 1 : -1) * (2.5 + rnd() * 5.2);
      dummy.position.set(onX ? along : offset, 0.012, onX ? offset : along);
      dummy.rotation.set(-Math.PI / 2, 0, rnd() * Math.PI);
      dummy.scale.set(0.35 + rnd() * 1.0, 0.12 + rnd() * 0.28, 1); dummy.updateMatrix(); patches.setMatrixAt(i, dummy.matrix);
    }
    patches.instanceMatrix.needsUpdate = true; group.add(patches);

    // Hairline cracks are low-count line segments, avoiding heavy decal geometry.
    const crackPoints = [];
    const crackCount = this.profile.name === 'ÉCONOMIE' ? 5 : 12;
    for (let i = 0; i < crackCount; i++) {
      const onX = rnd() > .5; const start = -50 + rnd() * 100; const side = (rnd() > .5 ? 1 : -1) * (1.2 + rnd() * 9.0);
      let x = onX ? start : side, z = onX ? side : start;
      for (let j = 0; j < 4; j++) {
        crackPoints.push(new THREE.Vector3(x, 0.024, z));
        x += (rnd() - .5) * 0.7; z += (rnd() - .5) * 0.7;
      }
    }
    const crackGeometry = new THREE.BufferGeometry().setFromPoints(crackPoints);
    const cracks = new THREE.LineSegments(crackGeometry, this.materials.roadCrack); cracks.name = 'asphalt-micro-cracks'; group.add(cracks);

    // Low-profile retroreflective cat's-eyes on the outer lane edges, with the junction kept clear.
    const roadScale = this.city === 'port' ? 1.34 : this.city === 'la' ? 1.5 : this.city === 'paris' ? 1.16 : 1.0;
    const roadEdge = 11 * roadScale - 0.82;
    const studPositions = [];
    for (let along = -48; along <= 48; along += 12) {
      if (Math.abs(along) < 18) continue;
      for (const side of [-1, 1]) {
        studPositions.push([along, roadEdge * side, 0]);
        studPositions.push([roadEdge * side, along, Math.PI / 2]);
      }
    }
    const studs = new THREE.InstancedMesh(this.geos.roadStud, this.materials.roadReflector, studPositions.length);
    studs.name = 'raised-road-reflectors';
    studPositions.forEach(([x, z, yaw], index) => {
      dummy.position.set(x, 0.045, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      studs.setMatrixAt(index, dummy.matrix);
    });
    studs.instanceMatrix.needsUpdate = true;
    group.add(studs);
  }

  addAlpineRoad(chunk) {
    const { group, gx, gz, colliders } = chunk;
    const segments = 48;
    const halfWidth = 6.4;
    const positions = [];
    const uvs = [];
    const indices = [];
    const leftRail = [], rightRail = [];
    const centerSamples = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const globalZ = gz * CHUNK - CHUNK * 0.5 + t * CHUNK;
      const localZ = globalZ - gz * CHUNK;
      const centerX = alpineRoadCenter(globalZ) - gx * CHUNK;
      const slope = alpineRoadSlope(globalZ);
      const invLength = 1 / Math.sqrt(1 + slope * slope);
      const normalX = invLength;
      const normalZ = -slope * invLength;
      const y = 0.025 + 0.035 * Math.sin(globalZ / 34);
      const lx = centerX + normalX * halfWidth;
      const lz = localZ + normalZ * halfWidth;
      const rx = centerX - normalX * halfWidth;
      const rz = localZ - normalZ * halfWidth;
      positions.push(lx, y, lz, rx, y, rz);
      uvs.push(0, t * 7.5, 1, t * 7.5);
      centerSamples.push({ x: centerX, z: localZ, globalZ, slope, normalX, normalZ });
      leftRail.push(new THREE.Vector3(centerX + normalX * (halfWidth + 1.15), y + 0.78, localZ + normalZ * (halfWidth + 1.15)));
      rightRail.push(new THREE.Vector3(centerX - normalX * (halfWidth + 1.15), y + 0.78, localZ - normalZ * (halfWidth + 1.15)));
      if (i < segments) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }

    const roadGeometry = new THREE.BufferGeometry();
    roadGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeometry.setIndex(indices);
    roadGeometry.computeVertexNormals();
    const road = new THREE.Mesh(roadGeometry, this.materials.asphalt);
    road.name = 'alpine-touge-curved-pbr-road';
    road.receiveShadow = true;
    group.add(road);

    // Metal guardrails follow the same sampled curve on both sides of the pass.
    for (const points of [leftRail, rightRail]) {
      const curve = new THREE.CatmullRomCurve3(points);
      const rail = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, 0.075, 7, false), this.materials.metal);
      rail.name = 'alpine-curved-metal-guardrail';
      rail.castShadow = true;
      group.add(rail);
    }

    const postCount = 18;
    const posts = new THREE.InstancedMesh(this.geos.trackPost, this.materials.metal, postCount * 2);
    const reflectors = new THREE.InstancedMesh(this.geos.trackPost, this.materials.red, postCount * 2);
    const dummy = new THREE.Object3D();
    let postIndex = 0;
    for (let sideIndex = 0; sideIndex < 2; sideIndex++) {
      const sign = sideIndex === 0 ? 1 : -1;
      for (let n = 0; n < postCount; n++) {
        const sample = centerSamples[Math.round((n + 0.5) * segments / postCount)];
        const offset = halfWidth + 1.15;
        const x = sample.x + sample.normalX * offset * sign;
        const z = sample.z + sample.normalZ * offset * sign;
        const y = 0.43 + 0.035 * Math.sin(sample.globalZ / 34);
        dummy.position.set(x, y, z);
        dummy.updateMatrix();
        posts.setMatrixAt(postIndex, dummy.matrix);
        dummy.position.set(x, y + 0.22, z);
        dummy.scale.set(0.55, 0.18, 0.55);
        dummy.updateMatrix();
        reflectors.setMatrixAt(postIndex, dummy.matrix);
        dummy.scale.set(1, 1, 1);
        postIndex++;
      }
    }
    posts.instanceMatrix.needsUpdate = true;
    reflectors.instanceMatrix.needsUpdate = true;
    group.add(posts, reflectors);

    // Collider posts make the guardrail visible and physical rather than decorative only.
    for (const points of [leftRail, rightRail]) {
      for (let i = 2; i < points.length; i += 6) {
        const p = points[i];
        colliders.push({ minX: gx * CHUNK + p.x - 0.14, maxX: gx * CHUNK + p.x + 0.14, minZ: gz * CHUNK + p.z - 0.42, maxZ: gz * CHUNK + p.z + 0.42, type: 'alpine-guardrail-post' });
      }
    }

    // Centre-line reflectors are instanced along the winding road.
    const markers = new THREE.InstancedMesh(this.geos.laneX, this.materials.whiteLine, 20);
    for (let i = 0; i < 20; i++) {
      const sample = centerSamples[2 + i * 2];
      dummy.position.set(sample.x, 0.055, sample.z);
      dummy.rotation.y = Math.atan2(-1, sample.slope);
      dummy.scale.set(0.7, 1, 0.13);
      dummy.updateMatrix();
      markers.setMatrixAt(i, dummy.matrix);
      dummy.scale.set(1, 1, 1);
    }
    markers.instanceMatrix.needsUpdate = true;
    group.add(markers);
  }

  addAlpineCabins(chunk, rnd) {
    const { group, gx, gz, colliders } = chunk;
    chunk.buildingSlots = [];
    for (const side of [-1, 1]) for (let i = 0; i < 2; i++) {
      const bx = side * (34 + rnd() * 5);
      const bz = -34 + i * 68 + (rnd() - 0.5) * 8;
      const width = 10.5, depth = 8.6, wallHeight = 4.4;
      const cabin = new THREE.Group();
      cabin.name = 'alpine-timber-chalet';
      const base = new THREE.Mesh(new THREE.BoxGeometry(width + 0.35, 0.8, depth + 0.35), this.materials.concrete);
      base.position.set(bx, 0.4, bz);
      base.castShadow = true;
      cabin.add(base);
      const walls = new THREE.Mesh(new THREE.BoxGeometry(width, wallHeight, depth), this.materials.wood);
      walls.position.set(bx, 0.8 + wallHeight / 2, bz);
      walls.castShadow = true;
      walls.receiveShadow = true;
      cabin.add(walls);

      for (const sideZ of [-1, 1]) {
        const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 1.0, 0.32, depth * 0.61), this.materials.chaletRoof);
        roof.position.set(bx, 5.72, bz + sideZ * depth * 0.225);
        roof.rotation.x = sideZ * 0.57;
        roof.castShadow = true;
        cabin.add(roof);
      }
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.15, 0.12), this.materials.black);
      door.position.set(bx + width * 0.25, 1.9, bz + depth * 0.505);
      cabin.add(door);
      for (const windowX of [-2.7, 0, 2.7]) {
        const window = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.15, 0.09), this.materials.windowLit);
        window.position.set(bx + windowX, 2.8, bz + depth * 0.505);
        cabin.add(window);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.09, 0.12), this.materials.metal);
        frame.position.set(bx + windowX, 2.8, bz + depth * 0.53);
        cabin.add(frame);
      }
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.15, 0.75), this.materials.concrete);
      chimney.position.set(bx - width * 0.28, 6.2, bz - depth * 0.16);
      cabin.add(chimney);
      group.add(cabin);
      colliders.push({ minX: gx * CHUNK + bx - width / 2 - 0.3, maxX: gx * CHUNK + bx + width / 2 + 0.3, minZ: gz * CHUNK + bz - depth / 2 - 0.3, maxZ: gz * CHUNK + bz + depth / 2 + 0.3, type: 'alpine-chalet' });
    }
  }

  addAlpineRoadside(chunk, rnd) {
    const { group, gx, gz } = chunk;
    const treeCount = 26;
    const trunks = new THREE.InstancedMesh(this.geos.pineTrunk, this.materials.trunk, treeCount);
    const crowns = new THREE.InstancedMesh(this.geos.pineCrown, this.materials.foliage, treeCount * 2);
    const rocks = new THREE.InstancedMesh(this.geos.rock, this.materials.rock, 22);
    const dummy = new THREE.Object3D();
    let crownIndex = 0;

    for (let i = 0; i < treeCount; i++) {
      const globalZ = gz * CHUNK - CHUNK * 0.46 + (i / (treeCount - 1)) * CHUNK * 0.92;
      const localZ = globalZ - gz * CHUNK;
      const side = i % 2 === 0 ? -1 : 1;
      const centerX = alpineRoadCenter(globalZ) - gx * CHUNK;
      const x = centerX + side * (14 + rnd() * 11);
      const scale = 0.82 + rnd() * 0.62;
      dummy.position.set(x, 1.7 * scale, localZ);
      dummy.scale.set(scale, scale, scale);
      dummy.rotation.set(0, rnd() * Math.PI, 0);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      for (let layer = 0; layer < 2; layer++) {
        dummy.position.set(x, (3.4 + layer * 1.18) * scale, localZ);
        dummy.scale.set((1.0 - layer * 0.18) * scale, (1.0 - layer * 0.12) * scale, (1.0 - layer * 0.18) * scale);
        dummy.updateMatrix();
        crowns.setMatrixAt(crownIndex++, dummy.matrix);
      }
    }
    for (let i = 0; i < 22; i++) {
      const globalZ = gz * CHUNK - 55 + rnd() * 110;
      const localZ = globalZ - gz * CHUNK;
      const side = rnd() > 0.5 ? 1 : -1;
      const centerX = alpineRoadCenter(globalZ) - gx * CHUNK;
      dummy.position.set(centerX + side * (22 + rnd() * 16), 1.0, localZ);
      dummy.scale.set(3.5 + rnd() * 5, 2.2 + rnd() * 5, 3.5 + rnd() * 5);
      dummy.rotation.set(rnd() * 0.25, rnd() * Math.PI, rnd() * 0.2);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    rocks.instanceMatrix.needsUpdate = true;
    group.add(trunks, crowns, rocks);
  }

  addBuildings(chunk, rnd) {
    const { group, gx, gz, colliders } = chunk;
    if (this.city === 'alps') { this.addAlpineCabins(chunk, rnd); return; }
    if (this.city === 'forest') {
      const treeCount = 18;
      const trunks = new THREE.InstancedMesh(this.geos.pineTrunk, this.materials.trunk, treeCount);
      const crowns = new THREE.InstancedMesh(this.geos.pineCrown, this.materials.foliage, treeCount);
      trunks.name = 'forest-chunk-instanced-tree-trunks';
      crowns.name = 'forest-chunk-instanced-tree-canopies';
      const dummy = new THREE.Object3D();
      for (let i = 0; i < treeCount; i++) {
        const angle = i / treeCount * Math.PI * 2 + rnd() * .18;
        const radius = 34 + rnd() * 18;
        const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
        const scale = .82 + rnd() * .58;
        dummy.position.set(x, 1.7 * scale, z);
        dummy.rotation.set(0, rnd() * Math.PI, 0);
        dummy.scale.set(scale, scale, scale);
        dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
        dummy.position.set(x, 4.5 * scale, z);
        dummy.scale.set(1.05 * scale, 1.1 * scale, 1.05 * scale);
        dummy.updateMatrix(); crowns.setMatrixAt(i, dummy.matrix);
        colliders.push({ minX: gx * CHUNK + x - .34, maxX: gx * CHUNK + x + .34,
          minZ: gz * CHUNK + z - .34, maxZ: gz * CHUNK + z + .34, type: 'forest-tree' });
      }
      trunks.instanceMatrix.needsUpdate = true;
      crowns.instanceMatrix.needsUpdate = true;
      chunk.group.add(trunks, crowns);
      return;
    }
    if (this.city === 'desert') {
      const rockGeo=new THREE.DodecahedronGeometry(1,1);
      for(let i=0;i<14;i++){
        const angle=i/14*Math.PI*2+rnd()*.24, radius=34+rnd()*20;
        const rock=new THREE.Mesh(rockGeo,this.materials.rock);rock.position.set(Math.cos(angle)*radius,.8+rnd()*1.3,Math.sin(angle)*radius);
        rock.scale.set(2.2+rnd()*3,1.6+rnd()*2.8,2.4+rnd()*3.5);rock.rotation.set(rnd()*.22,rnd()*Math.PI,rnd()*.18);rock.castShadow=true;chunk.group.add(rock);
      }
      return;
    }
    const style = CITY[this.city] ?? CITY.tokyo;
    const buildingMat = this.materials.cityFacade ?? (style.style === 'stone' ? this.materials.concrete : style.style === 'glass' ? this.materials.glass : this.materials.brick);
    chunk.buildingSlots = [];
    // Each block is split into independent street-facing plots instead of one oversized,
    // repeated slab. Tokyo gets narrow mixed-use parcels; other cities use wider lots.
    const lotsPerBlock = this.city === 'tokyo' ? 3 : 2;
    const neonTrims = new THREE.InstancedMesh(this.geos.neonTrim, this.materials.cityNeon, 4 * lotsPerBlock * 2);
    neonTrims.name = 'city-neon-architectural-trims';
    const roofParapets = new THREE.InstancedMesh(
      this.geos.building,
      this.city === 'paris' ? this.materials.concrete : this.materials.metal,
      4 * lotsPerBlock * 4
    );
    roofParapets.name = 'procedural-roof-parapets';
    const neonTransform = new THREE.Object3D();
    const roofTransform = new THREE.Object3D();
    let neonIndex = 0;
    let roofParapetIndex = 0;
    const profileNames = ['slab', 'setback', 'twin-tower', 'terraced', 'podium-tower', 'offset-stack', 'courtyard', 'stepped'];

    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const blockX = sx * (37 + rnd() * 5);
      const blockZ = sz * (37 + rnd() * 5);
      const blockW = 29 + rnd() * 8;
      const blockD = 29 + rnd() * 8;
      const alleyGap = this.city === 'tokyo' ? 1.8 : 2.4;
      const lotWidth = (blockW - alleyGap * (lotsPerBlock - 1)) / lotsPerBlock;

      for (let lotIndex = 0; lotIndex < lotsPerBlock; lotIndex++) {
        const lotOffset = (lotIndex - (lotsPerBlock - 1) / 2) * (lotWidth + alleyGap);
        const bx = blockX + lotOffset + (rnd() - 0.5) * 0.45;
        const bz = blockZ + (rnd() - 0.5) * 2.1;
        const w = lotWidth * (0.92 + rnd() * 0.08);
        const d = blockD * (0.76 + rnd() * 0.18);
        let h = style.height[0] + rnd() * (style.height[1] - style.height[0]);
      if (this.city === 'paris') h = Math.round(h / 3.2) * 3.2;

      // A city block is no longer four copies of the same cuboid. Each building
      // gets a seeded skyline profile while retaining one coherent collision box.
      const profileName = profileNames[Math.floor(rnd() * profileNames.length)];
      let masses;
      if (profileName === 'setback') {
        const podiumHeight = h * 0.62;
        masses = [
          { cx: bx, cz: bz, w, d, y: 0, h: podiumHeight },
          {
            cx: bx + (rnd() - 0.5) * w * 0.14,
            cz: bz + (rnd() - 0.5) * d * 0.12,
            w: w * 0.68, d: d * 0.72, y: podiumHeight, h: h - podiumHeight,
          },
        ];
      } else if (profileName === 'twin-tower') {
        const podiumHeight = h * 0.36;
        masses = [
          { cx: bx, cz: bz, w, d, y: 0, h: podiumHeight },
          { cx: bx - w * 0.215, cz: bz - d * 0.035, w: w * 0.34, d: d * 0.58, y: podiumHeight, h: h * 0.50 },
          { cx: bx + w * 0.215, cz: bz + d * 0.035, w: w * 0.34, d: d * 0.58, y: podiumHeight, h: h * 0.62 },
        ];
      } else if (profileName === 'terraced') {
        const lowerHeight = h * 0.46;
        const middleHeight = h * 0.28;
        masses = [
          { cx: bx, cz: bz, w, d, y: 0, h: lowerHeight },
          {
            cx: bx + (rnd() - 0.5) * w * 0.08,
            cz: bz + (rnd() - 0.5) * d * 0.08,
            w: w * 0.84, d: d * 0.84, y: lowerHeight, h: middleHeight,
          },
          {
            cx: bx + (rnd() - 0.5) * w * 0.12,
            cz: bz + (rnd() - 0.5) * d * 0.12,
            w: w * 0.62, d: d * 0.68,
            y: lowerHeight + middleHeight, h: h - lowerHeight - middleHeight,
          },
        ];
      } else if (profileName === 'podium-tower') {
        const podiumHeight = h * 0.27;
        masses = [
          { cx: bx, cz: bz, w, d, y: 0, h: podiumHeight },
          {
            cx: bx + (rnd() - 0.5) * w * 0.12,
            cz: bz + (rnd() - 0.5) * d * 0.10,
            w: w * 0.58, d: d * 0.64, y: podiumHeight, h: h - podiumHeight,
          },
        ];
      } else if (profileName === 'offset-stack') {
        const first = h * 0.42;
        const second = h * 0.31;
        masses = [
          { cx: bx, cz: bz, w, d, y: 0, h: first },
          { cx: bx - w * 0.08, cz: bz + d * 0.035, w: w * 0.78, d: d * 0.82, y: first, h: second },
          { cx: bx + w * 0.07, cz: bz - d * 0.04, w: w * 0.58, d: d * 0.65, y: first + second, h: h - first - second },
        ];
      } else if (profileName === 'courtyard') {
        const podiumHeight = h * 0.34;
        masses = [
          { cx: bx, cz: bz, w, d, y: 0, h: podiumHeight },
          { cx: bx - w * 0.255, cz: bz, w: w * 0.31, d: d * 0.72, y: podiumHeight, h: h - podiumHeight },
          { cx: bx + w * 0.255, cz: bz, w: w * 0.31, d: d * 0.72, y: podiumHeight, h: h * 0.53 },
        ];
      } else if (profileName === 'stepped') {
        const fractions = [1, 0.87, 0.73, 0.58];
        const depths = [1, 0.9, 0.78, 0.66];
        masses = fractions.map((fraction, index) => ({
          cx: bx + (index % 2 === 0 ? -1 : 1) * w * index * 0.025,
          cz: bz + (index % 2 === 0 ? 1 : -1) * d * index * 0.018,
          w: w * fraction,
          d: d * depths[index],
          y: h * index / 4,
          h: h / 4,
        }));
      } else {
        masses = [{ cx: bx, cz: bz, w, d, y: 0, h }];
      }

      const buildingGroup = new THREE.Group();
      buildingGroup.name = `procedural-building-${sx}-${sz}-${profileName}`;
      group.add(buildingGroup);
      const slot = { group: buildingGroup, bx, bz, w, d, h, profile: profileName, detailed: false };
      chunk.buildingSlots.push(slot);
      const windowLit = [], windowDark = [];
      const addWindow = (x, y, z, rotationY, lit) => (lit ? windowLit : windowDark).push({ x, y, z, rotationY });

      const podium = masses[0];
      const plinth = new THREE.Mesh(this.geos.building, this.materials.concrete);
      plinth.scale.set(w + 0.3, 2.3, d + 0.3);
      plinth.position.set(bx, 1.15, bz); plinth.castShadow = true; buildingGroup.add(plinth);

      for (const mass of masses) {
        const shell = new THREE.Mesh(this.geos.building, buildingMat);
        shell.scale.set(mass.w, mass.h, mass.d);
        shell.position.set(mass.cx, mass.y + mass.h / 2, mass.cz);
        shell.castShadow = true; shell.receiveShadow = true; buildingGroup.add(shell);
        const roof = new THREE.Mesh(this.geos.building, this.materials.metal);
        roof.scale.set(mass.w + 0.7, 0.38, mass.d + 0.7);
        roof.position.set(mass.cx, mass.y + mass.h + 0.18, mass.cz);
        roof.castShadow = true; buildingGroup.add(roof);

        const colsX = Math.max(2, Math.floor(mass.w / 2.8));
        const colsZ = Math.max(2, Math.floor(mass.d / 2.8));
        const windowHalfHeight = 0.66;
        const plinthTop = 2.3;
        const firstWindowY = mass.y + Math.min(2.1, mass.h * 0.38);
        const windowStartY = mass.y === 0
          ? Math.max(firstWindowY, plinthTop + windowHalfHeight + 0.12)
          : firstWindowY;
        const rows = Math.max(0, Math.floor((mass.y + mass.h - 0.2 - windowHalfHeight - windowStartY) / 3.25) + 1);
        for (let row = 0; row < rows; row++) {
          const y = windowStartY + row * 3.25;
          if (y + windowHalfHeight > mass.y + mass.h - 0.2) break;
          for (let col = 0; col < colsX; col++) {
            const x = mass.cx - mass.w / 2 + (col + 0.5) * mass.w / colsX;
            addWindow(x, y, mass.cz + mass.d / 2 + 0.045, 0, rnd() > (this.city === 'tokyo' ? 0.35 : 0.55));
            addWindow(x, y, mass.cz - mass.d / 2 - 0.045, Math.PI, rnd() > 0.48);
          }
          for (let col = 0; col < colsZ; col++) {
            const z = mass.cz - mass.d / 2 + (col + 0.5) * mass.d / colsZ;
            addWindow(mass.cx + mass.w / 2 + 0.045, y, z, Math.PI / 2, rnd() > 0.48);
            addWindow(mass.cx - mass.w / 2 - 0.045, y, z, -Math.PI / 2, rnd() > 0.48);
          }

          if (this.city !== 'tokyo' && row > 0 && row % 2 === 1) {
            const band = new THREE.Mesh(this.geos.building, this.materials.curb);
            band.scale.set(mass.w + 0.35, 0.10, mass.d + 0.35);
            band.position.set(mass.cx, y - 1.48, mass.cz);
            buildingGroup.add(band);
          }
        }
        if (this.city === 'tokyo' && mass.h > 8) {
          const band = new THREE.Mesh(this.geos.building, this.materials.metal);
          band.scale.set(mass.w + 0.4, 0.16, mass.d + 0.4);
          band.position.set(mass.cx, mass.y + mass.h * 0.48, mass.cz);
          buildingGroup.add(band);
        }
      }

      const roofMass = masses.reduce((highest, mass) =>
        mass.y + mass.h > highest.y + highest.h ? mass : highest, masses[0]);
      const roofY = roofMass.y + roofMass.h;
      // A low perimeter wall gives each flat roof a believable parapet and hides
      // the roof slab edge. The shared instanced mesh keeps the extra detail cheap.
      const parapetHeight = this.city === 'paris' ? 0.58 : 0.46;
      for (const side of [-1, 1]) {
        roofTransform.position.set(roofMass.cx, roofY + 0.64, roofMass.cz + side * (roofMass.d / 2 + 0.02));
        roofTransform.scale.set(roofMass.w + 0.18, parapetHeight, 0.22);
        roofTransform.rotation.set(0, 0, 0);
        roofTransform.updateMatrix();
        roofParapets.setMatrixAt(roofParapetIndex++, roofTransform.matrix);
        roofTransform.position.set(roofMass.cx + side * (roofMass.w / 2 + 0.02), roofY + 0.64, roofMass.cz);
        roofTransform.scale.set(0.22, parapetHeight, roofMass.d + 0.18);
        roofTransform.updateMatrix();
        roofParapets.setMatrixAt(roofParapetIndex++, roofTransform.matrix);
      }
      for (let i = 0; i < 1 + Math.floor(rnd() * 3); i++) {
        const ax = roofMass.cx + (rnd() - 0.5) * roofMass.w * 0.62;
        const az = roofMass.cz + (rnd() - 0.5) * roofMass.d * 0.62;
        const ac = new THREE.Mesh(this.geos.ac, this.materials.metal);
        ac.position.set(ax, roofY + 0.52, az); buildingGroup.add(ac);
        const fan = new THREE.Mesh(this.geos.roofFan, this.materials.black);
        fan.position.set(ax, roofY + 0.86, az); buildingGroup.add(fan);
      }

      // City-specific rooftop equipment is attached to the highest actual mass,
      // not an assumed flat roof, so every skyline profile keeps a clean silhouette.
      if (this.city === 'tokyo' && rnd() > 0.24) {
        const tx = roofMass.cx + (rnd() - 0.5) * roofMass.w * 0.32;
        const tz = roofMass.cz + (rnd() - 0.5) * roofMass.d * 0.32;
        const tank = new THREE.Mesh(this.geos.roofTank, this.materials.metal);
        tank.position.set(tx, roofY + 1.15, tz); tank.castShadow = true; buildingGroup.add(tank);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          const leg = new THREE.Mesh(this.geos.roofTankLeg, this.materials.black);
          leg.position.set(tx + sx * 0.43, roofY + 0.36, tz + sz * 0.43); buildingGroup.add(leg);
        }
        const mast = new THREE.Mesh(this.geos.roofAntenna, this.materials.black);
        mast.position.set(tx + 1.2, roofY + 2.15, tz - 0.8); buildingGroup.add(mast);
        const ring = new THREE.Mesh(this.geos.roofAntennaRing, this.materials.metal);
        ring.position.set(tx + 1.2, roofY + 2.4, tz - 0.8); ring.rotation.x = Math.PI / 2; buildingGroup.add(ring);
      } else if (this.city === 'la' && rnd() > 0.38) {
        const tx = roofMass.cx + (rnd() - 0.5) * roofMass.w * 0.28;
        const tz = roofMass.cz + (rnd() - 0.5) * roofMass.d * 0.28;
        const tank = new THREE.Mesh(this.geos.roofTank, this.materials.black);
        tank.position.set(tx, roofY + 1.08, tz); buildingGroup.add(tank);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          const leg = new THREE.Mesh(this.geos.roofTankLeg, this.materials.metal);
          leg.position.set(tx + sx * 0.43, roofY + 0.34, tz + sz * 0.43); buildingGroup.add(leg);
        }
        const rooftopSign = new THREE.Mesh(this.geos.roofBillboard, this.materials.cityNeon);
        rooftopSign.scale.set(Math.min(1, roofMass.w / 8.5), 1, 1);
        rooftopSign.position.set(roofMass.cx + roofMass.w * 0.18, roofY + 1.95, roofMass.cz + roofMass.d * 0.5 + 0.28);
        rooftopSign.rotation.y = Math.PI; rooftopSign.castShadow = true; buildingGroup.add(rooftopSign);
      } else if (this.city === 'paris' && rnd() > 0.22) {
        for (let chimneyIndex = 0; chimneyIndex < 2; chimneyIndex++) {
          const chimney = new THREE.Mesh(this.geos.roofChimney, this.materials.concrete);
          chimney.position.set(
            roofMass.cx + (chimneyIndex ? 1 : -1) * roofMass.w * 0.24,
            roofY + 0.95,
            roofMass.cz + (rnd() - 0.5) * roofMass.d * 0.42
          );
          chimney.castShadow = true; buildingGroup.add(chimney);
          const cap = new THREE.Mesh(this.geos.ledgeX, this.materials.metal);
          cap.position.set(chimney.position.x, roofY + 1.88, chimney.position.z); buildingGroup.add(cap);
        }
      }

      if (this.city === 'paris') {
        const balconyCount = Math.min(5, Math.max(3, Math.floor(w / 5)));
        for (let i = 0; i < balconyCount; i++) {
          const x = bx - w / 2 + (i + 0.5) * w / balconyCount;
          const balcony = new THREE.Mesh(this.geos.ledgeX, this.materials.concrete);
          balcony.position.set(x, 4.2, bz + d / 2 + 0.55); buildingGroup.add(balcony);
          const rail = new THREE.Mesh(this.geos.building, this.materials.metal);
          rail.scale.set(1.35, 0.65, 0.07);
          rail.position.set(x, 4.57, bz + d / 2 + 0.66); buildingGroup.add(rail);
        }
      }

      const signCanvas = document.createElement('canvas'); signCanvas.width = 256; signCanvas.height = 64;
      const ctx = signCanvas.getContext('2d');
      ctx.fillStyle = this.city === 'tokyo' ? '#101d2a' : this.city === 'paris' ? '#25201b' : '#18222a';
      ctx.fillRect(0, 0, 256, 64);
      ctx.fillStyle = `#${style.neon.toString(16).padStart(6, '0')}`; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 18;
      const signWords = {
        tokyo: ['新宿', 'ラーメン', '居酒屋', '24H PARKING', 'DRIFT GARAGE'],
        paris: ['CAFÉ DE PARIS', 'BOULANGERIE', 'HÔTEL', 'GARAGE', 'PARKING'],
        la: ['AUTO SERVICE', 'MOTEL', 'DINER', 'GAS & GO', 'BODY SHOP'],
        london: ['MOTOR WORKS', 'FISH & CHIPS', 'WEST END', 'PARKING', 'MOTORS'],
        seoul: ['강남 DRIFT', '24H CONVENIENCE', 'SEOUL MOTOR', 'TUNING LAB', 'PARKING'],
        dubai: ['MARINA MOTORS', 'AUTO DETAIL', 'NIGHT DRIVE', 'SERVICE BAY', 'PARKING'],
        neo: ['NEO DISTRICT', 'HYPER GARAGE', 'NIGHT RUN', 'NEON MOTORS', 'LEVEL 08'],
        newyork: ['MIDTOWN AUTO', 'PARK AVENUE', 'CITY GARAGE', 'MANHATTAN MOTORS', 'BROADWAY'],
        barcelona: ['TALLER MOTOR', 'CAFE BCN', 'MERCAT', 'COSTA AUTO', 'EIXAMPLE'],
        rome: ['OFFICINA ROMA', 'CAFFE ROMA', 'CENTRO AUTO', 'TRATTORIA', 'MOTORS'],
        sydney: ['HARBOUR MOTORS', 'QUAYSIDE CAFE', 'SYDNEY AUTO', 'WATERFRONT', 'CITY PARKING'],
      };
      ctx.font = this.city === 'tokyo' ? 'bold 28px sans-serif' : 'bold 22px Arial';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText((signWords[this.city] || signWords.la)[Math.floor(rnd() * 5)], 128, 33);
      const signTex = new THREE.CanvasTexture(signCanvas); signTex.colorSpace = THREE.SRGBColorSpace;
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.min(9, w * 0.72), 1.125),
        new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
      );
      sign.position.set(bx, 3.55, bz + d / 2 + 0.18); buildingGroup.add(sign);

      if (this.city !== 'alps') {
        for (const side of [-1, 1]) {
          neonTransform.position.set(bx + side * (w * 0.5 - 0.16), podium.h * 0.44, bz + d * 0.5 + 0.19);
          neonTransform.rotation.set(0, 0, 0);
          neonTransform.scale.set(1, podium.h * 0.76, 1);
          neonTransform.updateMatrix();
          neonTrims.setMatrixAt(neonIndex++, neonTransform.matrix);
        }
      }

      const addWindows = (arr, material) => {
        if (!arr.length) return;
        const mesh = new THREE.InstancedMesh(this.geos.window, material, arr.length);
        mesh.frustumCulled = true;
        const object = new THREE.Object3D();
        arr.forEach((v, i) => {
          object.position.set(v.x, v.y, v.z);
          object.rotation.set(0, v.rotationY, 0);
          object.updateMatrix();
          mesh.setMatrixAt(i, object.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
        buildingGroup.add(mesh);
      };
      addWindows(windowLit, this.materials.windowLit);
      addWindows(windowDark, this.materials.windowDark);
      colliders.push({
        minX: gx * CHUNK + bx - w / 2,
        maxX: gx * CHUNK + bx + w / 2,
        minZ: gz * CHUNK + bz - d / 2,
        maxZ: gz * CHUNK + bz + d / 2,
        type: 'building',
      });
      }
    }
    neonTrims.count = neonIndex;
    neonTrims.instanceMatrix.needsUpdate = true;
    if (neonIndex > 0) group.add(neonTrims);
    roofParapets.count = roofParapetIndex;
    roofParapets.instanceMatrix.needsUpdate = true;
    if (roofParapetIndex > 0) group.add(roofParapets);
  }

  addDistrictArchitecture(chunk) {
    if (this.city === 'alps') return;
    if(this.city==='port'){
      const slots=chunk.buildingSlots||[];
      for(const slot of slots){
        const frontZ=slot.bz+slot.d*.5+.24;
        const width=Math.min(4.8,slot.w*.47);
        const doorHeight=Math.min(4.0,Math.max(2.6,slot.h*.24));
        const count=slot.w>15?2:1;
        for(let index=0;index<count;index++){
          const x=slot.bx+(index-(count-1)/2)*(width+1.25);
          const door=new THREE.Mesh(new THREE.BoxGeometry(width,doorHeight,.16),this.materials.black);
          door.position.set(x,doorHeight*.5+.18,frontZ);door.castShadow=true;chunk.group.add(door);
          for(const side of [-1,1]){
            const frame=new THREE.Mesh(new THREE.BoxGeometry(.14,doorHeight+.3,.25),this.materials.portSafetyYellow);
            frame.position.set(x+side*(width*.5+.1),doorHeight*.5+.18,frontZ+.05);chunk.group.add(frame);
          }
          const header=new THREE.Mesh(new THREE.BoxGeometry(width+.35,.18,.26),this.materials.portSafetyYellow);
          header.position.set(x,doorHeight+.34,frontZ+.05);chunk.group.add(header);
          const dock=new THREE.Mesh(new THREE.BoxGeometry(width+1,.4,1.35),this.materials.concrete);
          dock.position.set(x,.22,frontZ+.72);dock.receiveShadow=true;chunk.group.add(dock);
          for(let rib=-3;rib<=3;rib++){
            const line=new THREE.Mesh(new THREE.BoxGeometry(width/8,.035,.035),this.materials.metal);
            line.position.set(x+rib*width/8,doorHeight*.5+.18,frontZ+.105);chunk.group.add(line);
          }
        }
        const label=new THREE.Mesh(new THREE.BoxGeometry(1.1,.42,.075),this.materials.black);
        label.position.set(slot.bx,doorHeight+1.05,frontZ+.08);chunk.group.add(label);
        const dockLight=new THREE.Mesh(new THREE.BoxGeometry(.5,.16,.3),this.materials.cityNeon);
        dockLight.position.set(slot.bx,doorHeight+.62,frontZ+.22);chunk.group.add(dockLight);
      }
      return;
    }
    const group = chunk.group;
    const slots = chunk.buildingSlots || [];
    if (!slots.length) return;
    const glass = new THREE.InstancedMesh(this.geos.shopGlass, this.materials.shopGlass, slots.length * 3);
    const frames = new THREE.InstancedMesh(this.geos.shopFrame, this.materials.metal, slots.length * 4);
    const awnings = new THREE.InstancedMesh(this.geos.shopAwning, this.materials.shopAwning, slots.length);
    const balconySlabs = this.city === 'paris' ? new THREE.InstancedMesh(this.geos.balconySlab, this.materials.concrete, slots.length * 12) : null;
    const balconyRails = this.city === 'paris' ? new THREE.InstancedMesh(this.geos.balconyRail, this.materials.metal, slots.length * 12) : null;
    const mansard = this.city === 'paris' ? new THREE.InstancedMesh(this.geos.building, this.materials.black, slots.length * 2) : null;
    const vendingMachines = this.city === 'tokyo' ? new THREE.InstancedMesh(this.geos.vendingMachine, this.materials.vending, 4) : null;
    const vendingScreens = this.city === 'tokyo' ? new THREE.InstancedMesh(this.geos.vendingScreen, this.materials.vendingScreen, 4) : null;
    const laBillboards = this.city === 'la' ? new THREE.InstancedMesh(this.geos.billboard, this.materials.cityNeon, slots.length) : null;
    const cornices = this.city === 'paris'
      ? new THREE.InstancedMesh(this.geos.building, this.materials.concrete, slots.length)
      : null;
    const rooftop = this.city === 'tokyo'
      ? new THREE.InstancedMesh(this.geos.ac, this.materials.metal, slots.length * 2)
      : null;
    const dummy = new THREE.Object3D();
    let glassIndex = 0, frameIndex = 0, awningIndex = 0, corniceIndex = 0, roofIndex = 0;
    let balconyIndex = 0, mansardIndex = 0, vendingIndex = 0, billboardIndex = 0;

    for (const slot of slots) {
      // Ground-floor glazing and metal mullions turn blank procedural boxes into street-level storefronts.
      const paneWidth = Math.min(5.4, slot.w * 0.245);
      const gap = paneWidth * 1.07;
      const storefrontFaceZ = slot.bz + slot.d * 0.5 + 0.15;
      for (let column = -1; column <= 1; column++) {
        const x = slot.bx + column * gap;
        dummy.position.set(x, 1.32, storefrontFaceZ + 0.045);
        dummy.scale.set(paneWidth, 1.95, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        glass.setMatrixAt(glassIndex++, dummy.matrix);
      }
      for (let post = -2; post <= 1; post++) {
        dummy.position.set(slot.bx + post * gap + gap * 0.5, 1.32, storefrontFaceZ + 0.065);
        dummy.scale.set(1, 2.12, 1);
        dummy.updateMatrix();
        frames.setMatrixAt(frameIndex++, dummy.matrix);
      }
      dummy.position.set(slot.bx, 2.47, storefrontFaceZ + 0.27);
      dummy.scale.set(slot.w * 0.78, 1, 1);
      dummy.updateMatrix();
      awnings.setMatrixAt(awningIndex++, dummy.matrix);

      if (cornices) {
        dummy.position.set(slot.bx, slot.h - 0.34, slot.bz + slot.d * 0.5 + 0.22);
        dummy.scale.set(slot.w + 1.1, 0.27, 0.5);
        dummy.updateMatrix();
        cornices.setMatrixAt(corniceIndex++, dummy.matrix);
      }

      if (rooftop) {
        for (const side of [-1, 1]) {
          dummy.position.set(slot.bx + side * slot.w * 0.27, slot.h + 0.75, slot.bz);
          dummy.scale.set(1.05, 1.12, 1.05);
          dummy.updateMatrix();
          rooftop.setMatrixAt(roofIndex++, dummy.matrix);
        }
      }

      if (balconySlabs && balconyRails && mansard) {
        const levels = Math.min(4, Math.max(2, Math.floor(slot.h / 3.6) - 1));
        for (let floor = 0; floor < levels; floor++) {
          const y = 3.15 + floor * 3.15;
          for (let column = -1; column <= 1; column++) {
            const x = slot.bx + column * Math.min(5.1, slot.w * 0.29);
            dummy.position.set(x, y, slot.bz + slot.d * 0.5 + 0.36);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            balconySlabs.setMatrixAt(balconyIndex, dummy.matrix);
            dummy.position.set(x, y + 0.34, slot.bz + slot.d * 0.5 + 0.64);
            dummy.updateMatrix();
            balconyRails.setMatrixAt(balconyIndex++, dummy.matrix);
          }
        }
        for (const side of [-1, 1]) {
          dummy.position.set(slot.bx, slot.h + 0.36, slot.bz + side * slot.d * 0.24);
          dummy.rotation.set(side * 0.34, 0, 0);
          dummy.scale.set(slot.w * 0.55, 0.26, slot.d * 0.62);
          dummy.updateMatrix();
          mansard.setMatrixAt(mansardIndex++, dummy.matrix);
        }
      }

      if (laBillboards) {
        dummy.position.set(slot.bx, slot.h + 2.5, slot.bz + slot.d * 0.5 + 0.6);
        dummy.scale.set(Math.min(8.5, slot.w * 0.42), 2.8, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        laBillboards.setMatrixAt(billboardIndex++, dummy.matrix);
      }
    }

    glass.count = glassIndex;
    frames.count = frameIndex;
    awnings.count = awningIndex;
    glass.instanceMatrix.needsUpdate = true;
    frames.instanceMatrix.needsUpdate = true;
    awnings.instanceMatrix.needsUpdate = true;
    chunk.group.add(glass, frames, awnings);
    if (cornices && corniceIndex) {
      cornices.count = corniceIndex;
      cornices.instanceMatrix.needsUpdate = true;
      chunk.group.add(cornices);
    }
    if (rooftop && roofIndex) {
      rooftop.count = roofIndex;
      rooftop.instanceMatrix.needsUpdate = true;
      chunk.group.add(rooftop);
    }
    if (balconySlabs && balconyRails && balconyIndex) {
      balconySlabs.count = balconyIndex;
      balconyRails.count = balconyIndex;
      balconySlabs.instanceMatrix.needsUpdate = true;
      balconyRails.instanceMatrix.needsUpdate = true;
      chunk.group.add(balconySlabs, balconyRails);
      mansard.count = mansardIndex;
      mansard.instanceMatrix.needsUpdate = true;
      chunk.group.add(mansard);
    }
    if (laBillboards && billboardIndex) {
      laBillboards.count = billboardIndex;
      laBillboards.instanceMatrix.needsUpdate = true;
      chunk.group.add(laBillboards);
    }
    if (vendingMachines && vendingScreens) {
      const vendingPositions = [[-22, 14.8], [22, 14.8], [-22, -14.8], [22, -14.8]];
      vendingPositions.forEach(([x, z], i) => {
        dummy.position.set(x, 0.93, z);
        dummy.rotation.set(0, z < 0 ? Math.PI : 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        vendingMachines.setMatrixAt(i, dummy.matrix);
        dummy.position.set(x, 0.99, z + (z < 0 ? -0.375 : 0.375));
        dummy.updateMatrix();
        vendingScreens.setMatrixAt(i, dummy.matrix);
      });
      vendingMachines.instanceMatrix.needsUpdate = true;
      vendingScreens.instanceMatrix.needsUpdate = true;
      chunk.group.add(vendingMachines, vendingScreens);
    }

    // Shinjuku-style overhead utility cables add a distinct urban silhouette above the narrow streets.
    if (this.city === 'tokyo') {
      const wirePositions = [];
      const samples = 30;
      for (const side of [-1, 1]) for (const lane of [-1, 0, 1]) {
        const fixed = side * (20.2 + lane * 0.22);
        for (let i = 0; i < samples; i++) {
          const z0 = -58 + i * 116 / samples;
          const z1 = -58 + (i + 1) * 116 / samples;
          const sag0 = 8.15 - Math.sin(i / samples * Math.PI) * .34;
          const sag1 = 8.15 - Math.sin((i + 1) / samples * Math.PI) * .34;
          wirePositions.push(fixed, sag0, z0, fixed, sag1, z1);
        }
      }
      const wireGeometry = new THREE.BufferGeometry();
      wireGeometry.setAttribute('position', new THREE.Float32BufferAttribute(wirePositions, 3));
      const wires = new THREE.LineSegments(wireGeometry, new THREE.LineBasicMaterial({ color: 0x343b42, transparent: true, opacity: .8 }));
      wires.name = 'shinjuku-overhead-utility-wires';
      group.add(wires);
    }
  }

  addCityLandmarks(chunk, rnd) {
    const {group,gx,gz,colliders}=chunk;
    const dummy=new THREE.Object3D();

    // Original daytime city landmarks make each new destination recognisable at street level.
    if(this.city==='newyork' && Math.abs(gx*17+gz*11)%6===0){
      const tower=new THREE.Group();tower.name='newyork-midtown-stepped-glass-tower';
      const x=33,z=-33;
      const podium=new THREE.Mesh(new THREE.BoxGeometry(25,3,21),this.materials.concrete);
      podium.position.set(x,1.5,z);podium.receiveShadow=true;tower.add(podium);
      const lower=new THREE.Mesh(new THREE.BoxGeometry(17,34,15),this.materials.cityFacade);
      lower.position.set(x,20,z);lower.castShadow=true;lower.receiveShadow=true;tower.add(lower);
      const upper=new THREE.Mesh(new THREE.BoxGeometry(12,25,11),this.materials.shopGlass);
      upper.position.set(x+1.1,49.5,z-.8);upper.castShadow=true;tower.add(upper);
      for(const level of [5,13,21,29,39,49,58]){
        const width=level<34?18:13,depth=level<34?16:12;
        const band=new THREE.Mesh(new THREE.BoxGeometry(width,.18,depth),this.materials.metal);
        band.position.set(x,level,z);tower.add(band);
      }
      const antenna=new THREE.Mesh(new THREE.CylinderGeometry(.13,.2,18,8),this.materials.metal);
      antenna.position.set(x,71,z);tower.add(antenna);
      const beacon=new THREE.Mesh(new THREE.SphereGeometry(.38,10,8),this.materials.cityNeon);
      beacon.position.set(x,80,z);tower.add(beacon);
      group.add(tower);
      colliders.push({minX:gx*CHUNK+x-13,maxX:gx*CHUNK+x+13,minZ:gz*CHUNK+z-11,maxZ:gz*CHUNK+z+11,type:'newyork-midtown-landmark'});
    }

    if(this.city==='barcelona' && Math.abs(gx*13+gz*7)%6===0){
      const hall=new THREE.Group();hall.name='barcelona-modernist-market-hall';
      const x=-33,z=-32;
      const base=new THREE.Mesh(new THREE.BoxGeometry(27,10,19),this.materials.cityFacade);
      base.position.set(x,5,z);base.castShadow=true;base.receiveShadow=true;hall.add(base);
      const cornice=new THREE.Mesh(new THREE.BoxGeometry(28,.48,20),this.materials.concrete);
      cornice.position.set(x,10.1,z);hall.add(cornice);
      const dome=new THREE.Mesh(new THREE.SphereGeometry(8,16,10,0,Math.PI*2,0,Math.PI/2),this.materials.chaletRoof);
      dome.position.set(x,10.3,z);dome.scale.set(1.34,.9,1.05);dome.castShadow=true;hall.add(dome);
      const mosaicRing=new THREE.Mesh(new THREE.TorusGeometry(8.7,.32,8,32),this.materials.cityNeon);
      mosaicRing.position.set(x,10.55,z);hall.add(mosaicRing);
      for(let side=-1;side<=1;side++){
        const balcony=new THREE.Mesh(new THREE.BoxGeometry(6.6,.24,.85),this.materials.concrete);
        balcony.position.set(x+side*8,6.1,z+9.85);hall.add(balcony);
        const rail=new THREE.Mesh(new THREE.BoxGeometry(6.6,.62,.12),this.materials.metal);
        rail.position.set(x+side*8,6.52,z+10.2);hall.add(rail);
      }
      const tower=new THREE.Mesh(new THREE.CylinderGeometry(2.2,3.2,15,8),this.materials.cityFacade);
      tower.position.set(x+11,17,z-3);tower.castShadow=true;hall.add(tower);
      const cap=new THREE.Mesh(new THREE.ConeGeometry(3,4.2,8),this.materials.chaletRoof);
      cap.position.set(x+11,26.2,z-3);hall.add(cap);
      group.add(hall);
      colliders.push({minX:gx*CHUNK+x-14,maxX:gx*CHUNK+x+14,minZ:gz*CHUNK+z-10,maxZ:gz*CHUNK+z+10,type:'barcelona-modernist-hall'});
    }

    if(this.city==='rome' && Math.abs(gx*11+gz*19)%6===0){
      const arena=new THREE.Group();arena.name='rome-colosseum-style-stone-arena';
      const x=33,z=33;
      const shell=new THREE.Mesh(new THREE.CylinderGeometry(12.5,13.2,8.5,28,2,false),this.materials.cityFacade);
      shell.position.set(x,4.25,z);shell.castShadow=true;shell.receiveShadow=true;arena.add(shell);
      const lowerArcade=new THREE.Mesh(new THREE.TorusGeometry(12.9,.46,8,36),this.materials.concrete);
      lowerArcade.position.set(x,2.0,z);lowerArcade.rotation.x=Math.PI/2;arena.add(lowerArcade);
      const upperArcade=new THREE.Mesh(new THREE.TorusGeometry(12.55,.42,8,36),this.materials.chaletRoof);
      upperArcade.position.set(x,7.15,z);upperArcade.rotation.x=Math.PI/2;arena.add(upperArcade);
      for(let i=0;i<20;i++){
        const angle=i/20*Math.PI*2;
        const column=new THREE.Mesh(new THREE.BoxGeometry(.52,7.2,.72),this.materials.concrete);
        column.position.set(x+Math.cos(angle)*12.75,3.6,z+Math.sin(angle)*12.75);
        column.rotation.y=-angle;column.castShadow=true;arena.add(column);
      }
      const innerFloor=new THREE.Mesh(new THREE.CircleGeometry(9.7,32),this.materials.roadPatch);
      innerFloor.rotation.x=-Math.PI/2;innerFloor.position.set(x,.04,z);arena.add(innerFloor);
      group.add(arena);
      colliders.push({minX:gx*CHUNK+x-13.6,maxX:gx*CHUNK+x+13.6,minZ:gz*CHUNK+z-13.6,maxZ:gz*CHUNK+z+13.6,type:'rome-stone-arena'});
    }

    if(this.city==='sydney' && Math.abs(gx*7+gz*17)%6===0){
      const bridge=new THREE.Group();bridge.name='sydney-harbour-steel-arch-bridge';
      const x=-32,z=32;
      const deck=new THREE.Mesh(new THREE.BoxGeometry(56,.78,6.6),this.materials.concrete);
      deck.position.set(x,4.2,z);deck.castShadow=true;deck.receiveShadow=true;bridge.add(deck);
      const archPoints=[
        new THREE.Vector3(x-27,4.6,z),new THREE.Vector3(x-21,10.5,z),
        new THREE.Vector3(x-12,16,z),new THREE.Vector3(x,19,z),
        new THREE.Vector3(x+12,16,z),new THREE.Vector3(x+21,10.5,z),
        new THREE.Vector3(x+27,4.6,z),
      ];
      const archCurve=new THREE.CatmullRomCurve3(archPoints,false,'centripetal',.5);
      const arch=new THREE.Mesh(new THREE.TubeGeometry(archCurve,48,.58,10,false),this.materials.metal);
      arch.castShadow=true;bridge.add(arch);
      const hangers=[];
      for(let i=0;i<=12;i++){
        const t=i/12,point=archCurve.getPointAt(t),end=new THREE.Vector3(x-27+t*54,4.78,z);
        const delta=end.clone().sub(point),rod=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,delta.length(),6),this.materials.metal);
        rod.position.copy(point).add(end).multiplyScalar(.5);
        rod.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
        hangers.push(rod);
      }
      bridge.add(...hangers);
      for(const side of [-1,1]){
        const pylon=new THREE.Mesh(new THREE.BoxGeometry(.92,5.1,.92),this.materials.metal);
        pylon.position.set(x+side*25,2.55,z);bridge.add(pylon);
      }
      const lights=new THREE.InstancedMesh(new THREE.BoxGeometry(.42,.12,.32),this.materials.cityNeon,9);
      for(let i=0;i<9;i++){
        dummy.position.set(x-24+i*6,4.7,z+1.8);dummy.updateMatrix();lights.setMatrixAt(i,dummy.matrix);
      }
      lights.instanceMatrix.needsUpdate=true;bridge.add(lights);
      group.add(bridge);
      colliders.push({minX:gx*CHUNK+x-29,maxX:gx*CHUNK+x+29,minZ:gz*CHUNK+z-4.2,maxZ:gz*CHUNK+z+4.2,type:'sydney-harbour-bridge-deck'});
    }

    // Port terminal: container gantry cranes, stacked freight and hazard-marked aprons.
    if(this.city==='port' && Math.abs(gx*7+gz*11)%3===0){
      const yard=new THREE.Group();yard.name='yokohama-container-terminal-crane';
      const craneBaseX=(gx+gz)%2===0?-33:33;
      const craneZ=(gx-gz)%2===0?-31:31;
      for(const side of [-1,1]){
        const leg=new THREE.Mesh(new THREE.BoxGeometry(.72,14,.82),this.materials.portSafetyYellow);
        leg.position.set(craneBaseX+side*11,7,craneZ);leg.castShadow=true;yard.add(leg);
        const brace=new THREE.Mesh(new THREE.BoxGeometry(.3,10,.3),this.materials.metal);
        brace.position.set(craneBaseX+side*7.5,7,craneZ);brace.rotation.z=side*.62;yard.add(brace);
      }
      const beam=new THREE.Mesh(new THREE.BoxGeometry(25,.9,1.05),this.materials.portSafetyYellow);
      beam.position.set(craneBaseX,14.2,craneZ);beam.castShadow=true;yard.add(beam);
      const trolley=new THREE.Mesh(new THREE.BoxGeometry(4.2,1.1,2.1),this.materials.metal);
      trolley.position.set(craneBaseX+2,13.55,craneZ);yard.add(trolley);
      for(const side of [-1,1]){
        const cable=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,4.6,6),this.materials.black);
        cable.position.set(craneBaseX+2,10.65,craneZ+side*.54);yard.add(cable);
      }
      const spreader=new THREE.Mesh(new THREE.BoxGeometry(6.6,.24,1.6),this.materials.portSafetyYellow);
      spreader.position.set(craneBaseX+2,8.35,craneZ);yard.add(spreader);
      const palette=[this.materials.portContainerBlue,this.materials.portContainerRed,this.materials.portContainerOchre];
      const positions=[[-18,-9],[-4,-9],[10,-9],[-18,-9],[10,-9]];
      positions.forEach(([x,z],index)=>{
        const container=new THREE.Mesh(new THREE.BoxGeometry(12.4,2.55,2.5),palette[index%palette.length]);
        container.position.set(craneBaseX+x,index>=3?4.05:1.35,craneZ+z);container.castShadow=true;yard.add(container);
        for(let rib=-5;rib<=5;rib++){
          const corrugation=new THREE.Mesh(new THREE.BoxGeometry(.055,2.34,.04),this.materials.portRib);
          corrugation.position.set(craneBaseX+x+rib*1.08,index>=3?4.05:1.35,craneZ+z+1.27);yard.add(corrugation);
        }
      });
      const apron=new THREE.Mesh(new THREE.BoxGeometry(43,.06,26),this.materials.concrete);
      apron.position.set(craneBaseX,.035,craneZ-4);yard.add(apron);
      group.add(yard);
      colliders.push({minX:gx*CHUNK+craneBaseX-23,maxX:gx*CHUNK+craneBaseX+23,minZ:gz*CHUNK+craneZ-18,maxZ:gz*CHUNK+craneZ+10,type:'port-terminal-yard'});
    }

    // Tokyo: an elevated pedestrian crossing, with supports and lit wayfinding.
    if(this.city==='tokyo' && Math.abs(gx*7+gz*11)%4===0){
      const bridge=new THREE.Group();
      bridge.name='shinjuku-elevated-pedestrian-bridge';
      const deck=new THREE.Mesh(new THREE.BoxGeometry(37,.42,3.15),this.materials.metal);
      deck.position.set(0,6.35,0);deck.castShadow=true;bridge.add(deck);
      for(const side of [-1,1]){
        const rail=new THREE.Mesh(new THREE.BoxGeometry(37,.22,.12),this.materials.shopGlass);
        rail.position.set(0,6.72,side*1.48);bridge.add(rail);
        const post=new THREE.Mesh(new THREE.BoxGeometry(.52,6.0,.52),this.materials.concrete);
        post.position.set(side*15.8,3.0,0);post.castShadow=true;bridge.add(post);
        colliders.push({minX:gx*CHUNK+side*15.8-.38,maxX:gx*CHUNK+side*15.8+.38,minZ:gz*CHUNK-.38,maxZ:gz*CHUNK+.38,type:'pedestrian-bridge-support'});
      }
      const sign=new THREE.Mesh(new THREE.BoxGeometry(7,.85,.16),this.materials.cityNeon);
      sign.position.set(0,7.02,1.58);bridge.add(sign);
      group.add(bridge);
    }

    // Paris: a small café terrace with repeated tables and chairs on the pavement.
    if(this.city==='paris' && Math.abs(gx*13+gz*5)%4===0){
      const terrace=new THREE.Group();
      terrace.name='paris-sidewalk-cafe-terrace';
      const canopy=new THREE.Mesh(new THREE.BoxGeometry(9,.22,2.1),this.materials.shopAwning);
      canopy.position.set(27,3.1,-23.5);canopy.castShadow=true;terrace.add(canopy);
      const tables=new THREE.InstancedMesh(new THREE.CylinderGeometry(.56,.56,.11,18),this.materials.metal,3);
      const tableBases=new THREE.InstancedMesh(new THREE.CylinderGeometry(.09,.12,.72,10),this.materials.black,3);
      const chairs=new THREE.InstancedMesh(new THREE.BoxGeometry(.48,.12,.48),this.materials.wood,6);
      let chairIndex=0;
      for(let i=0;i<3;i++){
        const x=24+i*2.7;
        dummy.position.set(x,.76,-24.3);dummy.scale.set(1,1,1);dummy.updateMatrix();tables.setMatrixAt(i,dummy.matrix);
        dummy.position.set(x,.36,-24.3);dummy.updateMatrix();tableBases.setMatrixAt(i,dummy.matrix);
        for(const side of [-1,1]){
          dummy.position.set(x+side*.78,.43,-24.3);dummy.rotation.y=side*.15;dummy.updateMatrix();chairs.setMatrixAt(chairIndex++,dummy.matrix);
        }
      }
      tables.instanceMatrix.needsUpdate=true;tableBases.instanceMatrix.needsUpdate=true;chairs.instanceMatrix.needsUpdate=true;
      terrace.add(tables,tableBases,chairs);
      const menuSign=new THREE.Mesh(new THREE.BoxGeometry(1.05,1.5,.12),this.materials.black);
      menuSign.position.set(21.8,1.0,-23.3);terrace.add(menuSign);
      group.add(terrace);
    }

    // Los Angeles: a roadside service station with a canopy and three fuel pumps.
    if(this.city==='la' && Math.abs(gx*11+gz*17)%5===0){
      const station=new THREE.Group();
      station.name='los-angeles-corner-service-station';
      const slab=new THREE.Mesh(new THREE.BoxGeometry(18,.16,13),this.materials.concrete);
      slab.position.set(-29,.08,0);slab.receiveShadow=true;station.add(slab);
      const canopy=new THREE.Mesh(new THREE.BoxGeometry(17,.55,11),this.materials.shopAwning);
      canopy.position.set(-29,4.35,0);canopy.castShadow=true;station.add(canopy);
      const fascia=new THREE.Mesh(new THREE.BoxGeometry(17,.52,.42),this.materials.black);
      fascia.position.set(-29,4.0,5.25);station.add(fascia);
      const pumps=new THREE.InstancedMesh(new THREE.BoxGeometry(.82,1.62,.68),this.materials.vending,3);
      const screens=new THREE.InstancedMesh(new THREE.BoxGeometry(.54,.42,.045),this.materials.vendingScreen,3);
      const posts=new THREE.InstancedMesh(new THREE.CylinderGeometry(.14,.16,4.0,8),this.materials.metal,4);
      for(let i=0;i<3;i++){
        dummy.position.set(-34+i*5,1.02,0);dummy.updateMatrix();pumps.setMatrixAt(i,dummy.matrix);
        dummy.position.set(-34+i*5,1.32,.36);dummy.updateMatrix();screens.setMatrixAt(i,dummy.matrix);
      }
      for(let i=0;i<4;i++){
        dummy.position.set(-36.5+(i%2)*15,2.0,(i<2?-1:1)*4.3);dummy.updateMatrix();posts.setMatrixAt(i,dummy.matrix);
      }
      pumps.instanceMatrix.needsUpdate=true;screens.instanceMatrix.needsUpdate=true;posts.instanceMatrix.needsUpdate=true;
      station.add(pumps,screens,posts);
      group.add(station);
      colliders.push({minX:gx*CHUNK-37.0,maxX:gx*CHUNK-21.0,minZ:gz*CHUNK-6.5,maxZ:gz*CHUNK+6.5,type:'service-station'});
    }

    // London: a clock tower and a red street telephone kiosk.
    if(this.city==='london' && Math.abs(gx*13+gz*7)%5===0){
      const tower=new THREE.Group();tower.name='london-westminster-clock-tower';
      const body=new THREE.Mesh(new THREE.BoxGeometry(8,28,8),this.materials.cityFacade);
      body.position.set(34,14,-34);body.castShadow=true;tower.add(body);
      const roof=new THREE.Mesh(new THREE.ConeGeometry(6.2,7,4),this.materials.chaletRoof);
      roof.position.set(34,31.5,-34);roof.rotation.y=Math.PI/4;tower.add(roof);
      const face=new THREE.Mesh(new THREE.CircleGeometry(1.9,32),this.materials.windowLit);
      face.position.set(34,23,-29.88);tower.add(face);
      const rim=new THREE.Mesh(new THREE.TorusGeometry(2.02,.12,8,32),this.materials.metal);
      rim.position.set(34,23,-29.78);tower.add(rim);
      const hand=new THREE.Mesh(new THREE.BoxGeometry(.09,1.25,.06),this.materials.black);
      hand.position.set(34,23.12,-29.72);hand.rotation.z=-.42;tower.add(hand);
      const booth=new THREE.Mesh(new THREE.BoxGeometry(1.45,2.35,1.25),this.materials.red);
      booth.position.set(-34,1.18,34);tower.add(booth);
      for(const side of [-1,1]){
        const glass=new THREE.Mesh(new THREE.BoxGeometry(.06,1.72,.92),this.materials.shopGlass);
        glass.position.set(-34+side*.73,1.28,34);tower.add(glass);
      }
      group.add(tower);
      colliders.push({minX:gx*CHUNK+29.5,maxX:gx*CHUNK+38.5,minZ:gz*CHUNK-38.5,maxZ:gz*CHUNK-29.5,type:'london-clock-tower'});
      colliders.push({minX:gx*CHUNK-34.9,maxX:gx*CHUNK-33.1,minZ:gz*CHUNK+33.1,maxZ:gz*CHUNK+34.9,type:'london-telephone-kiosk'});
    }

    // Seoul: a raised metro crossing with a readable station sign and supports.
    if(this.city==='seoul' && Math.abs(gx*11+gz*5)%4===0){
      const metro=new THREE.Group();metro.name='seoul-gangnam-elevated-metro';
      const deck=new THREE.Mesh(new THREE.BoxGeometry(62,.72,4.8),this.materials.concrete);
      deck.position.set(0,7.25,0);deck.castShadow=true;metro.add(deck);
      const rail=new THREE.Mesh(new THREE.BoxGeometry(62,.42,.18),this.materials.metal);
      rail.position.set(0,7.82,2.25);metro.add(rail);
      const sign=new THREE.Mesh(new THREE.BoxGeometry(8,1.1,.22),this.materials.cityNeon);
      sign.position.set(0,8.1,2.54);metro.add(sign);
      for(const side of [-1,1]){
        const pillar=new THREE.Mesh(new THREE.BoxGeometry(.8,7.0,.9),this.materials.metal);
        pillar.position.set(side*25,3.5,0);pillar.castShadow=true;metro.add(pillar);
        colliders.push({minX:gx*CHUNK+side*25-.5,maxX:gx*CHUNK+side*25+.5,minZ:gz*CHUNK-.5,maxZ:gz*CHUNK+.5,type:'seoul-metro-pillar'});
      }
      group.add(metro);
    }

    // Dubai: a tapered marina tower with illuminated setbacks and a clear base collider.
    if(this.city==='dubai' && Math.abs(gx*7+gz*13)%5===0){
      const tower=new THREE.Group();tower.name='dubai-marina-signature-spire';
      const shaft=new THREE.Mesh(new THREE.CylinderGeometry(1.05,5.8,66,10,5,false),this.materials.cityFacade);
      shaft.position.set(34,33,-34);shaft.castShadow=true;tower.add(shaft);
      for(const level of [18,31,43,53]){
        const ring=new THREE.Mesh(new THREE.CylinderGeometry(3.9-(level*.045),4.3-(level*.045),.42,10),this.materials.cityNeon);
        ring.position.set(34,level,-34);tower.add(ring);
      }
      const spire=new THREE.Mesh(new THREE.ConeGeometry(.68,13,8),this.materials.metal);
      spire.position.set(34,72.5,-34);tower.add(spire);
      group.add(tower);
      colliders.push({minX:gx*CHUNK+27,maxX:gx*CHUNK+41,minZ:gz*CHUNK-41,maxZ:gz*CHUNK-27,type:'dubai-marina-tower'});
    }

    // Neo Tokyo: a luminous elevated gate marks the entrance to the imaginary district.
    if(this.city==='neo' && Math.abs(gx*7+gz*11)%4===0){
      const gate=new THREE.Group();gate.name='neo-tokyo-neon-portal';
      for(const side of [-1,1]){
        const pillar=new THREE.Mesh(new THREE.BoxGeometry(1.1,12,.9),this.materials.cityNeon);
        pillar.position.set(side*19,6,0);pillar.castShadow=true;gate.add(pillar);
        colliders.push({minX:gx*CHUNK+side*19-.7,maxX:gx*CHUNK+side*19+.7,minZ:gz*CHUNK-.6,maxZ:gz*CHUNK+.6,type:'neo-tokyo-gate-pillar'});
      }
      const beam=new THREE.Mesh(new THREE.BoxGeometry(39,.92,1.05),this.materials.metal);
      beam.position.set(0,12,0);gate.add(beam);
      const light=new THREE.Mesh(new THREE.BoxGeometry(35,.22,1.12),this.materials.cityNeon);
      light.position.set(0,11.38,.08);gate.add(light);
      const billboard=new THREE.Mesh(new THREE.BoxGeometry(7,1.2,.22),this.materials.black);
      billboard.position.set(0,9.85,.62);gate.add(billboard);
      group.add(gate);
    }

    // A compact bus shelter gives every downtown a human-scale street edge.
    if(['tokyo','paris','la','london','seoul','dubai','neo','newyork','barcelona','rome','sydney'].includes(this.city) && Math.abs(gx*11+gz*7)%6===0){
      const shelter=new THREE.Group();shelter.name='district-night-bus-shelter';
      const warm=['paris','london','la','dubai','barcelona','rome'].includes(this.city);
      const roofMat=this.city==='neo'?this.materials.cityNeon:this.materials.metal;
      const roof=new THREE.Mesh(new THREE.BoxGeometry(6.8,.22,2.3),roofMat);
      roof.position.set(-25,3.25,28);roof.castShadow=true;shelter.add(roof);
      const glass=new THREE.Mesh(new THREE.BoxGeometry(6.45,2.15,.10),this.materials.shopGlass);
      glass.position.set(-25,1.28,27.15);shelter.add(glass);
      for(const x of [-28.2,-21.8]){
        const post=new THREE.Mesh(new THREE.BoxGeometry(.12,3.15,.12),this.materials.metal);
        post.position.set(x,1.58,27.1);shelter.add(post);
        colliders.push({minX:gx*CHUNK+x-.10,maxX:gx*CHUNK+x+.10,minZ:gz*CHUNK+27.0,maxZ:gz*CHUNK+27.3,type:'bus-shelter-post'});
      }
      const bench=new THREE.Mesh(new THREE.BoxGeometry(3.4,.16,.48),this.materials.wood);
      bench.position.set(-25,.62,28.25);shelter.add(bench);
      const sign=new THREE.Mesh(new THREE.BoxGeometry(1.2,1.9,.15),this.materials.cityNeon);
      sign.position.set(-21.55,2.2,27.0);shelter.add(sign);
      const timetable=new THREE.Mesh(new THREE.BoxGeometry(1.05,1.5,.04),this.materials.black);
      timetable.position.set(-21.55,2.2,26.9);shelter.add(timetable);
      if(warm){
        const lamp=new THREE.Mesh(new THREE.BoxGeometry(3.8,.08,.36),new THREE.MeshBasicMaterial({color:0xffd59c}));
        lamp.position.set(-25,3.1,27.4);shelter.add(lamp);
      }
      group.add(shelter);
      colliders.push({minX:gx*CHUNK-28.6,maxX:gx*CHUNK-21.3,minZ:gz*CHUNK+26.6,maxZ:gz*CHUNK+28.6,type:'bus-shelter'});
    }

    // Alpine scenery receives extra rock faces and reflector chevrons around the pass.
    if(this.city==='alps' && this.mode!=='circuit' && Math.abs(gx*7+gz*13)%3===0){
      const cliff=new THREE.InstancedMesh(this.geos.rock,this.materials.rock,10);
      for(let i=0;i<10;i++){
        const z=-50+i*11;
        const centerX=alpineRoadCenter(gz*CHUNK+z)-gx*CHUNK;
        const side=i%2===0?-1:1;
        dummy.position.set(centerX+side*(23+rnd()*5),2.2+rnd()*2,z);
        dummy.scale.set(4+rnd()*4,3+rnd()*5,5+rnd()*5);
        dummy.rotation.set(rnd()*.12,rnd()*Math.PI,rnd()*.15);
        dummy.updateMatrix();cliff.setMatrixAt(i,dummy.matrix);
      }
      cliff.instanceMatrix.needsUpdate=true;
      cliff.name='alpine-granite-rock-face-instances';
      group.add(cliff);
    }
  }

  buildCircuitCorridorMask(curve, halfWidth) {
    const mask = new Set();
    if (!curve) return mask;
    const samples = Math.max(32, Math.ceil(curve.getLength() / 24));
    const padding = halfWidth + 18;
    const halfChunk = CHUNK * 0.5;
    let previous = curve.getPointAt(0);
    for (let i = 1; i <= samples; i++) {
      const current = curve.getPointAt(i / samples);
      const minGX = Math.ceil((Math.min(previous.x, current.x) - padding - halfChunk) / CHUNK);
      const maxGX = Math.floor((Math.max(previous.x, current.x) + padding + halfChunk) / CHUNK);
      const minGZ = Math.ceil((Math.min(previous.z, current.z) - padding - halfChunk) / CHUNK);
      const maxGZ = Math.floor((Math.max(previous.z, current.z) + padding + halfChunk) / CHUNK);
      for (let gz = minGZ; gz <= maxGZ; gz++) {
        for (let gx = minGX; gx <= maxGX; gx++) mask.add(this.chunkKey(gx, gz));
      }
      previous = current;
    }
    this.trackCorridorChunks = mask;
    return mask;
  }

  addCircuitLayout(chunk) {
    if (this.trackLayoutBuilt) return;
    const track=TRACKS[this.track]??TRACKS['tokyo-expressway'];
    this.trackGroup = new THREE.Group();
    this.trackGroup.name = 'slide-district-global-circuit-layout';
    this.scene.add(this.trackGroup);
    const group = this.trackGroup;
    this.trackColliders = [];
    const layoutScale = getTrackWorldScale(track);
    this.trackLayoutScale = layoutScale;
    // Closed Catmull-Rom curves close themselves. A repeated last point causes a
    // zero-length seam and unstable tangents, so discard duplicates and bad knots.
    const route = [];
    for (const point of track.points ?? []) {
      const x = Number(point?.[0]), z = Number(point?.[1]);
      if (!Number.isFinite(x) || !Number.isFinite(z)) throw new Error('Point de piste invalide dans ' + this.track);
      const next = new THREE.Vector3(x * layoutScale, 0.035, z * layoutScale);
      if (!route.length || route[route.length - 1].distanceToSquared(next) > .04) route.push(next);
    }
    if (track.closed && route.length > 4 && route[0].distanceToSquared(route[route.length - 1]) <= .04) route.pop();
    if (route.length < (track.closed ? 4 : 3)) throw new Error('Le tracé ' + this.track + ' ne contient pas assez de points distincts.');
    const curve = new THREE.CatmullRomCurve3(route, track.closed, 'centripetal', .45);
    curve.arcLengthDivisions = Math.max(12000, route.length * 8);
    curve.needsUpdate = true;
    this.trackLayoutBuilt = true;
    this.trackCurve = curve;
    this.trackLayoutScale = layoutScale;
    const spatialCount = Math.max(900, Math.ceil(curve.getLength() / 16));
    this.trackSpatialSamples = Array.from({ length: spatialCount }, (_, index) => curve.getPointAt(index / spatialCount));
    const widthProfile=Array.isArray(track.widthProfile)&&track.widthProfile.length>=2?track.widthProfile:null;
    const profileMaxWidth=widthProfile?Math.max(...widthProfile.flat().filter(Number.isFinite)):0;
    const halfWidth=Math.max(track.halfWidth??6.6,profileMaxWidth);
    const widthAt=(t)=>{
      if(!widthProfile)return {left:halfWidth,right:halfWidth};
      const position=THREE.MathUtils.clamp(t,0,1)*(widthProfile.length-1);
      const index=Math.min(widthProfile.length-2,Math.floor(position));
      const alpha=position-index;
      const a=widthProfile[index],b=widthProfile[index+1];
      return {left:a[0]+(b[0]-a[0])*alpha,right:a[1]+(b[1]-a[1])*alpha};
    };
    this.buildCircuitCorridorMask(curve, halfWidth);
    const checkpointParameters = track.checkpointT ?? [.14,.28,.42,.56,.70,.84];
    this.trackCheckpoints=checkpointParameters.map((t,index)=>{
      const point=curve.getPointAt(t), tangent=curve.getTangentAt(t).normalize();
      return {id:index+1,t,x:point.x,z:point.z,tangentX:tangent.x,tangentZ:tangent.z};
    });
    const segments = Math.min(4096, Math.max(720, Math.ceil(curve.getLength() / (track.circuitType === 'endurance' ? 4.2 : 3.2))));
    const positions = [];
    const uvs = [];
    const indices = [];
    const leftEdge = [];
    const rightEdge = [];
    const samples = [];

    for (let i=0;i<=segments;i++) {
      const t=i/segments;
      const point=curve.getPointAt(t);
      const tangent=curve.getTangentAt(t).normalize();
      const nx=-tangent.z;
      const nz=tangent.x;
      const localWidths=widthAt(t);
      const left=new THREE.Vector3(point.x+nx*localWidths.left,0.035,point.z+nz*localWidths.left);
      const right=new THREE.Vector3(point.x-nx*localWidths.right,0.035,point.z-nz*localWidths.right);
      positions.push(left.x,left.y,left.z,right.x,right.y,right.z);
      const textureDistance = curve.getLength() * t / (track.roadTextureScale ?? 12);
      uvs.push(0,textureDistance,1,textureDistance);
      leftEdge.push(new THREE.Vector3(point.x+nx*(localWidths.left+1.45),0.92,point.z+nz*(localWidths.left+1.45)));
      rightEdge.push(new THREE.Vector3(point.x-nx*(localWidths.right+1.45),0.92,point.z-nz*(localWidths.right+1.45)));
      samples.push({point,tangent,nx,nz,widthLeft:localWidths.left,widthRight:localWidths.right});
      if(i<segments){
        const a=i*2;
        // Counter-clockwise winding keeps the asphalt visible from above.
        indices.push(a,a+2,a+1,a+1,a+2,a+3);
      }
    }

    const roadGeometry=new THREE.BufferGeometry();
    roadGeometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    roadGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    roadGeometry.setIndex(indices);
    roadGeometry.computeVertexNormals();
    const road=new THREE.Mesh(roadGeometry,this.materials.asphaltAlt);
    road.name = track.circuitType === 'endurance' ? 'le-mans-main-asphalt' : 'district-grand-prix-closed-circuit';
    road.receiveShadow=true;
    group.add(road);

    // High-contrast edge lines and alternating red/white apex kerbs.
    const edgePositions=[];
    for(let i=0;i<segments;i++){
      for(const edge of [leftEdge,rightEdge]){
        const a=edge[i],b=edge[i+1];
        edgePositions.push(a.x,.078,a.z,b.x,.078,b.z);
      }
    }
    const edgeGeometry=new THREE.BufferGeometry();
    edgeGeometry.setAttribute('position',new THREE.Float32BufferAttribute(edgePositions,3));
    const edgeLines=new THREE.LineSegments(edgeGeometry,new THREE.LineBasicMaterial({color:0xe9edf0,transparent:true,opacity:.9}));
    edgeLines.name='circuit-white-boundary-lines';
    group.add(edgeLines);

    // Endurance kerbs are generated as continuous red/white zones from the
    // circuit's surveyed kerbZones below. Sparse 100 m boxes look like debris.
    const enduranceTrack = track.circuitType === 'endurance';
    const kerbStride = 8;
    const kerbCount = enduranceTrack ? 1 : Math.ceil(segments / kerbStride) * 2 + 2;
    const kerbs=new THREE.InstancedMesh(this.geos.trackKerb,this.materials.trackKerb,kerbCount);
    kerbs.name='real-circuit-inspired-apex-kerbs';
    const dummy=new THREE.Object3D();
    let index=0;
    for(let i=4;!enduranceTrack&&i<segments;i+=kerbStride){
      const sample=samples[i];
      for(const side of [-1,1]){
        const localWidth=side===1?sample.widthLeft:sample.widthRight;
        const x=sample.point.x+sample.nx*side*(localWidth-.42);
        const z=sample.point.z+sample.nz*side*(localWidth-.42);
        dummy.position.set(x,.12,z);
        dummy.rotation.set(0,Math.atan2(-sample.tangent.z,sample.tangent.x),0);
        dummy.scale.set(1,1,1);
        dummy.updateMatrix();
        kerbs.setMatrixAt(index,dummy.matrix);
        kerbs.setColorAt(index,index%2===0?new THREE.Color(0xe9e5df):new THREE.Color(0xd94a3f));
        index++;
      }
    }
    kerbs.count=index;
    kerbs.instanceMatrix.needsUpdate=true;
    if(kerbs.instanceColor)kerbs.instanceColor.needsUpdate=true;
    group.add(kerbs);

    // Visible sector gates give the campaign a physical route to follow.
    const gatePostGeometry=new THREE.BoxGeometry(.20,3.8,.20);
    for(const checkpoint of this.trackCheckpoints){
      const p=new THREE.Vector3(checkpoint.x,0,checkpoint.z), tangent=new THREE.Vector3(checkpoint.tangentX,0,checkpoint.tangentZ), normal=new THREE.Vector3(-tangent.z,0,tangent.x);
      const gateWidths=widthAt(checkpoint.t??0);
      const gate=new THREE.Group();gate.name='campaign-sector-gate';
      for(const side of [-1,1]){
        const edgeWidth=side===1?gateWidths.left:gateWidths.right;
        const post=new THREE.Mesh(gatePostGeometry,this.materials.cityNeon);
        post.position.set(p.x+normal.x*side*(edgeWidth+.45),1.9,p.z+normal.z*side*(edgeWidth+.45));
        post.castShadow=true;gate.add(post);
      }
      const beamWidth=Math.max(13.2,gateWidths.left+gateWidths.right+1);
      const beam=new THREE.Mesh(new THREE.BoxGeometry(beamWidth,.22,.24),this.materials.cityNeon);
      beam.position.set(p.x,3.8,p.z);beam.rotation.y=Math.atan2(tangent.x,tangent.z);gate.add(beam);group.add(gate);
    }

    // A proper start/finish gantry gives each circuit a recognisable race-game landmark.
    const startPoint = curve.getPointAt(0);
    const startTangent = curve.getTangentAt(0).normalize();
    const startNormal = new THREE.Vector3(-startTangent.z, 0, startTangent.x);
    const startYaw = Math.atan2(startTangent.x, startTangent.z);
    const gantry = new THREE.Group();
    gantry.name = 'circuit-start-finish-gantry';
    gantry.userData.role = 'slide-district-start-finish-gantry';
    const startWidths=widthAt(0);
    for (const side of [-1, 1]) {
      const edgeWidth=side===1?startWidths.left:startWidths.right;
      const column = new THREE.Mesh(new THREE.BoxGeometry(.48, 5.25, .58), this.materials.metal);
      column.position.set(startPoint.x + startNormal.x * side * (edgeWidth+.9), 2.62, startPoint.z + startNormal.z * side * (edgeWidth+.9));
      column.castShadow = true;
      gantry.add(column);
      const light = new THREE.Mesh(new THREE.BoxGeometry(.62, .16, .7), this.materials.cityNeon);
      light.position.set(column.position.x, 5.18, column.position.z);
      gantry.add(light);
    }
    const gantryBeam = new THREE.Mesh(new THREE.BoxGeometry(startWidths.left+startWidths.right+2,.52,.66), this.materials.metal);
    gantryBeam.position.set(startPoint.x, 5.18, startPoint.z);
    gantryBeam.rotation.y = startYaw;
    gantryBeam.castShadow = true;
    gantry.add(gantryBeam);

    const bannerCanvas = document.createElement('canvas');
    bannerCanvas.width = 1024;
    bannerCanvas.height = 128;
    const bannerContext = bannerCanvas.getContext('2d');
    const bannerGradient = bannerContext.createLinearGradient(0, 0, 1024, 0);
    bannerGradient.addColorStop(0, '#07131d');
    bannerGradient.addColorStop(.52, '#173447');
    bannerGradient.addColorStop(1, '#07131d');
    bannerContext.fillStyle = bannerGradient;
    bannerContext.fillRect(0, 0, 1024, 128);
    bannerContext.fillStyle = '#2bd9e8';
    bannerContext.fillRect(0, 0, 12, 128);
    bannerContext.fillRect(1012, 0, 12, 128);
    bannerContext.font = '900 42px Arial, sans-serif';
    bannerContext.textAlign = 'center';
    bannerContext.textBaseline = 'middle';
    bannerContext.fillStyle = '#f2f8fc';
    bannerContext.fillText('SLIDE DISTRICT  /  START  •  FINISH', 512, 66);
    const bannerTexture = new THREE.CanvasTexture(bannerCanvas);
    bannerTexture.colorSpace = THREE.SRGBColorSpace;
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(13.2, .88, .16),
      new THREE.MeshBasicMaterial({ map: bannerTexture, toneMapped: false, side: THREE.DoubleSide })
    );
    banner.name = 'slide-district-start-finish-banner';
    banner.position.set(startPoint.x, 4.68, startPoint.z);
    banner.rotation.y = startYaw;
    gantry.add(banner);
    group.add(gantry);

    const checkerCanvas = document.createElement('canvas');
    checkerCanvas.width = 256;
    checkerCanvas.height = 64;
    const checkerContext = checkerCanvas.getContext('2d');
    checkerContext.fillStyle = '#f4f6f7';
    checkerContext.fillRect(0, 0, 256, 64);
    checkerContext.fillStyle = '#111820';
    for (let y = 0; y < 2; y++) {
      for (let x = 0; x < 8; x++) {
        if ((x + y) % 2 === 0) checkerContext.fillRect(x * 32, y * 32, 32, 32);
      }
    }
    const checkerTexture = new THREE.CanvasTexture(checkerCanvas);
    checkerTexture.colorSpace = THREE.SRGBColorSpace;
    const checkerLine = new THREE.Mesh(
      new THREE.PlaneGeometry(13.1, 1.12),
      new THREE.MeshBasicMaterial({ map: checkerTexture, toneMapped: false, side: THREE.DoubleSide })
    );
    checkerLine.name = 'circuit-start-finish-grid';
    checkerLine.userData.role = 'start-finish-checkerboard';
    checkerLine.rotation.x = -Math.PI / 2;
    checkerLine.rotation.z = startYaw;
    checkerLine.position.set(startPoint.x, .09, startPoint.z);
    group.add(checkerLine);

    // Keep Armco outside the gravel on mountain/forest/desert circuits.
    // City tracks retain close barriers; rural routes get a visible triple rail.
    const ruralBarrier = ['alps', 'forest', 'desert'].includes(track.city) && track.landscape !== 'sarthe';
    const barrierOffset = halfWidth + (ruralBarrier ? 9.1 : 1.45);
    const barrierEdges = [-1, 1].map((side) => samples.map(({ point, nx, nz }) =>
      new THREE.Vector3(point.x + nx * side * barrierOffset, 0, point.z + nz * side * barrierOffset)
    ));
    const railHeights = ruralBarrier ? [.48, .97, 1.46] : [.92];
    const barrierPosts = ruralBarrier
      ? new THREE.InstancedMesh(new THREE.BoxGeometry(.15, 1.65, .15), this.materials.metal, Math.ceil(segments / 18) * 2 + 4)
      : null;
    let barrierPostIndex = 0;
    for (const edge of barrierEdges) {
      const railRoute = track.closed ? edge.slice(0, -1) : edge;
      for (const height of railHeights) {
        const railPoints = railRoute.map((point) => new THREE.Vector3(point.x, height, point.z));
        const barrierCurve = new THREE.CatmullRomCurve3(railPoints, track.closed, 'centripetal', .45);
        const barrier = new THREE.Mesh(
          new THREE.TubeGeometry(barrierCurve, segments, ruralBarrier ? .075 : .105, 8, false),
          this.materials.metal
        );
        barrier.name = ruralBarrier ? 'circuit-triple-rail-armco' : 'circuit-metal-safety-barrier';
        barrier.castShadow = true;
        group.add(barrier);
      }
      if (ruralBarrier) {
        for (let i = 9; i < segments; i += 18) {
          const point = edge[i];
          const tangent = samples[i].tangent;
          dummy.position.set(point.x, .82, point.z);
          dummy.rotation.set(0, Math.atan2(-tangent.z, tangent.x), 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          barrierPosts.setMatrixAt(barrierPostIndex++, dummy.matrix);
        }
      }
      for (let i = 6; i < segments; i += 8) {
        const point = edge[i];
        const tangent = samples[i].tangent;
        const nx = samples[i].nx, nz = samples[i].nz;
        const halfLength = 1.5, halfThickness = .42;
        const extentX = Math.abs(tangent.x) * halfLength + Math.abs(nx) * halfThickness;
        const extentZ = Math.abs(tangent.z) * halfLength + Math.abs(nz) * halfThickness;
        this.trackColliders.push({
          minX: point.x - extentX, maxX: point.x + extentX,
          minZ: point.z - extentZ, maxZ: point.z + extentZ,
          type: 'circuit-safety-barrier',
        });
      }
    }
    if (barrierPosts) {
      barrierPosts.count = barrierPostIndex;
      barrierPosts.instanceMatrix.needsUpdate = true;
      barrierPosts.name = 'circuit-guardrail-support-posts';
      group.add(barrierPosts);
    }

    // Broken centre markers, set flush to the racing surface.
    const markerPositions=[];
    for(let i=5;i<segments;i+=10){
      const p=curve.getPointAt(i/segments);
      const tangent=curve.getTangentAt(i/segments);
      const half=.9;
      markerPositions.push(
        p.x-tangent.x*half,.064,p.z-tangent.z*half,
        p.x+tangent.x*half,.064,p.z+tangent.z*half,
      );
    }
    const markerGeometry=new THREE.BufferGeometry();
    markerGeometry.setAttribute('position',new THREE.Float32BufferAttribute(markerPositions,3));
    const markers=new THREE.LineSegments(markerGeometry,new THREE.LineBasicMaterial({color:0xf4f3e8,transparent:true,opacity:.72}));
    markers.name='circuit-centre-dashes';
    group.add(markers);
    this.addCircuitSurfaceDetails(curve, track, halfWidth);
    this.addCircuitTracksideDressing(curve,track,halfWidth);
  }

  addCircuitSurfaceDetails(curve, track, halfWidth) {
    const group = this.trackGroup;
    const length = curve.getLength();
    if (!group || !Number.isFinite(length) || length < 30) return;

    const rural = ['alps', 'forest', 'desert'].includes(track.city) && track.landscape !== 'sarthe';
    const segmentCount = Math.max(180, Math.min(1400, Math.ceil(length / 6)));
    const shoulderPositions = [], shoulderUvs = [], shoulderIndices = [];

    // Continuous paved shoulders form the transition from asphalt to the verge.
    for (const side of [-1, 1]) {
      const base = shoulderPositions.length / 3;
      for (let i = 0; i <= segmentCount; i++) {
        const t = i / segmentCount;
        const point = curve.getPointAt(t);
        const tangent = curve.getTangentAt(t).normalize();
        const nx = -tangent.z, nz = tangent.x;
        shoulderPositions.push(
          point.x + nx * side * (halfWidth + .06), .052, point.z + nz * side * (halfWidth + .06),
          point.x + nx * side * (halfWidth + 1.28), .052, point.z + nz * side * (halfWidth + 1.28)
        );
        shoulderUvs.push(0, t * length / 7, 1, t * length / 7);
        if (i < segmentCount) {
          const a = base + i * 2;
          if (side > 0) shoulderIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
          else shoulderIndices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
    }
    const shoulderGeometry = new THREE.BufferGeometry();
    shoulderGeometry.setAttribute('position', new THREE.Float32BufferAttribute(shoulderPositions, 3));
    shoulderGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(shoulderUvs, 2));
    shoulderGeometry.setIndex(shoulderIndices);
    shoulderGeometry.computeVertexNormals();
    const shoulders = new THREE.Mesh(shoulderGeometry, this.materials.asphaltAlt);
    shoulders.name = 'circuit-track-shoulders';
    shoulders.receiveShadow = true;
    group.add(shoulders);

    // Curvature samples locate the outside of real bends rather than painting gravel on straights.
    const curvature = new Float32Array(segmentCount + 1);
    const probeT = Math.min(.012, Math.max(.0015, 3.2 / length));
    for (let i = 1; i < segmentCount; i++) {
      const t = i / segmentCount;
      const before = curve.getTangentAt(Math.max(0, t - probeT)).normalize();
      const after = curve.getTangentAt(Math.min(1, t + probeT)).normalize();
      const cross = before.x * after.z - before.z * after.x;
      const dot = THREE.MathUtils.clamp(before.x * after.x + before.z * after.z, -1, 1);
      curvature[i] = Math.atan2(cross, dot) / Math.max(1, 2 * probeT * length);
    }

    const zones = [];
    let zoneStart = -1, zoneEnd = -1, zoneSign = 0;
    const finishZone = () => {
      if (zoneStart >= 0 && zoneEnd > zoneStart && (zoneEnd - zoneStart) * length / segmentCount >= 10) {
        zones.push({ start: zoneStart, end: zoneEnd, sign: zoneSign });
      }
      zoneStart = -1;
      zoneEnd = -1;
      zoneSign = 0;
    };
    for (let i = 2; i < segmentCount - 2; i++) {
      const magnitude = Math.abs(curvature[i]);
      if (zoneStart < 0) {
        if (magnitude >= .007) {
          zoneStart = i;
          zoneEnd = i;
          zoneSign = Math.sign(curvature[i]);
        }
      } else if (magnitude >= .0042 && Math.sign(curvature[i]) === zoneSign) {
        zoneEnd = i;
      } else {
        finishZone();
        if (magnitude >= .007) {
          zoneStart = i;
          zoneEnd = i;
          zoneSign = Math.sign(curvature[i]);
        }
      }
    }
    finishZone();

    const gravelPositions = [], gravelUvs = [], gravelIndices = [];
    const rubberPositions = [], rubberIndices = [];
    zones.forEach((zone) => {
      const startT = Math.max(0, (zone.start - 2) / segmentCount);
      const endT = Math.min(1, (zone.end + 2) / segmentCount);
      const outsideSide = zone.sign < 0 ? 1 : -1;
      const insideSide = -outsideSide;
      const steps = Math.max(6, Math.ceil((endT - startT) * length / 3));

      if (rural) {
        const base = gravelPositions.length / 3;
        for (let i = 0; i <= steps; i++) {
          const t = startT + (endT - startT) * i / steps;
          const point = curve.getPointAt(t);
          const tangent = curve.getTangentAt(t).normalize();
          const nx = -tangent.z, nz = tangent.x;
          const inner = halfWidth + 1.52, outer = halfWidth + 8.45;
          gravelPositions.push(
            point.x + nx * outsideSide * inner, .056, point.z + nz * outsideSide * inner,
            point.x + nx * outsideSide * outer, .056, point.z + nz * outsideSide * outer
          );
          gravelUvs.push(0, t * length / 3.8, 1, t * length / 3.8);
          if (i < steps) {
            const a = base + i * 2;
            if (outsideSide > 0) gravelIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
            else gravelIndices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
          }
        }
      }

      // Twin rubber lines follow the inside rear-wheel paths through each bend.
      for (const wheelOffset of [-.72, .72]) {
        const base = rubberPositions.length / 3;
        for (let i = 0; i <= steps; i++) {
          const t = startT + (endT - startT) * i / steps;
          const point = curve.getPointAt(t);
          const tangent = curve.getTangentAt(t).normalize();
          const nx = -tangent.z, nz = tangent.x;
          const centreOffset = insideSide * halfWidth * .30 + wheelOffset;
          const x = point.x + nx * centreOffset;
          const z = point.z + nz * centreOffset;
          rubberPositions.push(x + nx * .105, .068, z + nz * .105, x - nx * .105, .068, z - nz * .105);
          if (i < steps) {
            const a = base + i * 2;
            rubberIndices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
          }
        }
      }
    });

    if (gravelIndices.length) {
      const gravelGeometry = new THREE.BufferGeometry();
      gravelGeometry.setAttribute('position', new THREE.Float32BufferAttribute(gravelPositions, 3));
      gravelGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(gravelUvs, 2));
      gravelGeometry.setIndex(gravelIndices);
      gravelGeometry.computeVertexNormals();
      const gravel = new THREE.Mesh(gravelGeometry, this.materials.circuitGravel);
      gravel.name = 'circuit-gravel-runoff';
      gravel.receiveShadow = true;
      group.add(gravel);
    }

    if (rubberIndices.length) {
      const rubberGeometry = new THREE.BufferGeometry();
      rubberGeometry.setAttribute('position', new THREE.Float32BufferAttribute(rubberPositions, 3));
      rubberGeometry.setIndex(rubberIndices);
      rubberGeometry.computeVertexNormals();
      const rubber = new THREE.Mesh(rubberGeometry, this.materials.circuitRubber);
      rubber.name = 'circuit-rubber-deposits';
      rubber.renderOrder = 2;
      group.add(rubber);
    }
  }

  addCircuitUrbanBuildings(points, halfWidth) {
    const urbanCities = ['tokyo', 'paris', 'la', 'london', 'seoul', 'dubai', 'neo'];
    if (!urbanCities.includes(this.city) || !this.trackGroup || !points?.length) return;

    const economy = this.profile.name === 'ÉCONOMIE';
    const stride = economy ? 2 : 1;
    const entries = points.filter((_, index) => index % stride === 0);
    const buildingCount = entries.length * 2;
    if (!buildingCount) return;

    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const shells = new THREE.InstancedMesh(unitBox, this.materials.cityFacade ?? this.materials.concrete, buildingCount);
    const roofs = new THREE.InstancedMesh(unitBox, this.materials.metal, buildingCount);
    const neonSigns = new THREE.InstancedMesh(unitBox, this.materials.cityNeon, buildingCount);
    const maxWindows = buildingCount * 8 * 19;
    const windowGeometry = new THREE.BoxGeometry(1, 1, 1);
    const litWindows = new THREE.InstancedMesh(windowGeometry, this.materials.windowLit, maxWindows);
    const darkWindows = new THREE.InstancedMesh(windowGeometry, this.materials.windowDark, maxWindows);
    const dummy = new THREE.Object3D();
    const foliage = this.city === 'neo' ? 0x29354d
      : this.city === 'tokyo' || this.city === 'seoul' ? 0x334a58
      : this.city === 'dubai' ? 0x887b69 : 0x77736a;
    const facadePalette = [0x6a7074, 0x39454d, 0x6d6258, 0x303b49, 0x85817a, 0x47535c];
    const litPalette = [0xffd69a, 0xffe6c2, 0x9de8ef, 0xffb7e7];
    let litCount = 0, darkCount = 0, windowCapacity = 0, signCount = 0;

    entries.forEach((entry, entryIndex) => {
      const yaw = Math.atan2(-entry.tangent.z, entry.tangent.x);
      for (const side of [-1, 1]) {
        const sideIndex = side === -1 ? 0 : 1;
        const width = 15.5 + (entryIndex % 4) * 2.6;
        const depth = 15 + (entryIndex % 3) * 2.2;
        const height = 22 + ((entryIndex * 7 + sideIndex * 3) % 8) * 5.4;
        const offset = halfWidth + 37 + (entryIndex % 3) * 3.2;
        const x = entry.point.x + entry.normal.x * side * offset;
        const z = entry.point.z + entry.normal.z * side * offset;
        dummy.position.set(x, height / 2, z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(width, height, depth);
        dummy.updateMatrix();
        shells.setMatrixAt(entryIndex * 2 + sideIndex, dummy.matrix);
        shells.setColorAt(entryIndex * 2 + sideIndex, new THREE.Color(facadePalette[(entryIndex * 3 + sideIndex) % facadePalette.length]));

        dummy.position.set(x, height + .16, z);
        dummy.scale.set(width + .7, .32, depth + .7);
        dummy.updateMatrix();
        roofs.setMatrixAt(entryIndex * 2 + sideIndex, dummy.matrix);

        const roadFace = -side;
        const facadeX = x + entry.normal.x * roadFace * (depth / 2 + .055);
        const facadeZ = z + entry.normal.z * roadFace * (depth / 2 + .055);
        const facadeYaw = yaw + (side === 1 ? 0 : Math.PI);
        const columns = Math.max(4, Math.floor(width / 2.35));
        const rows = Math.max(5, Math.min(19, Math.floor((height - 5) / 2.7)));
        for (let row = 0; row < rows; row++) {
          const y = 3.6 + row * 2.68;
          for (let column = 0; column < columns; column++) {
            const localX = -width / 2 + (column + .5) * width / columns;
            const wx = facadeX + entry.tangent.x * localX;
            const wz = facadeZ + entry.tangent.z * localX;
            const on = (entryIndex * 17 + sideIndex * 11 + row * 7 + column * 5) % 13 < 7;
            dummy.position.set(wx, y, wz);
            dummy.rotation.set(0, facadeYaw, 0);
            dummy.scale.set(1.03, 1.52, .075);
            dummy.updateMatrix();
            if (on) {
              if (litCount >= maxWindows) continue;
              litWindows.setMatrixAt(litCount, dummy.matrix);
              litWindows.setColorAt(litCount, new THREE.Color(litPalette[(entryIndex + row + column) % litPalette.length]));
              litCount++;
            } else {
              if (darkCount >= maxWindows) continue;
              darkWindows.setMatrixAt(darkCount++, dummy.matrix);
            }
          }
        }

        if (entryIndex % 3 === 0) {
          const signY = Math.min(height - 4, 7 + (entryIndex % 4) * 3.2);
          dummy.position.set(facadeX, signY, facadeZ + entry.normal.z * roadFace * .08);
          dummy.rotation.set(0, facadeYaw, 0);
          dummy.scale.set(width * .68, .68, .16);
          dummy.updateMatrix();
          neonSigns.setMatrixAt(signCount++, dummy.matrix);
        }

        const tangentHalf = width / 2 + 1.1;
        const normalHalf = depth / 2 + 1.1;
        const extentX = Math.abs(entry.tangent.x) * tangentHalf + Math.abs(entry.normal.x) * normalHalf;
        const extentZ = Math.abs(entry.tangent.z) * tangentHalf + Math.abs(entry.normal.z) * normalHalf;
        this.trackColliders.push({
          minX: x - extentX, maxX: x + extentX,
          minZ: z - extentZ, maxZ: z + extentZ,
          type: 'circuit-urban-building',
        });
      }
    });

    shells.name = 'night-city-trackside-building-facades';
    shells.castShadow = true;
    shells.receiveShadow = true;
    roofs.castShadow = true;
    roofs.name = 'night-city-trackside-rooftops';
    litWindows.name = 'night-city-illuminated-windows';
    darkWindows.name = 'night-city-dark-window-glass';
    neonSigns.name = 'night-city-trackside-neon-signs';
    shells.instanceMatrix.needsUpdate = true;
    roofs.instanceMatrix.needsUpdate = true;
    litWindows.count = litCount;
    darkWindows.count = darkCount;
    neonSigns.count = signCount;
    litWindows.instanceMatrix.needsUpdate = true;
    darkWindows.instanceMatrix.needsUpdate = true;
    neonSigns.instanceMatrix.needsUpdate = true;
    if (shells.instanceColor) shells.instanceColor.needsUpdate = true;
    if (litWindows.instanceColor) litWindows.instanceColor.needsUpdate = true;
    this.trackGroup.add(shells, roofs, litWindows, darkWindows, neonSigns);
    this.addCircuitUrbanStreetTrees(points, halfWidth);
  }

  addCircuitUrbanStreetTrees(points, halfWidth) {
    const group = this.trackGroup;
    if (!group || !points?.length) return;
    const economy = this.profile.name === 'ÉCONOMIE';
    const entries = economy ? points.filter((_, index) => index % 2 === 0) : points;
    const treeCount = entries.length * 2;
    if (!treeCount) return;

    // One instanced planter, trunk and three canopy clusters per tree keep draw calls low.
    const planters = new THREE.InstancedMesh(this.geos.trackPlanter, this.materials.concrete, treeCount);
    const trunks = new THREE.InstancedMesh(this.geos.treeTrunk, this.materials.trunk, treeCount);
    const canopies = new THREE.InstancedMesh(this.geos.treeCrown, this.materials.foliage, treeCount * 3);
    const planterLights = new THREE.InstancedMesh(this.geos.trackPlanterGlow, this.materials.cityNeon, treeCount);
    planters.name = 'night-city-trackside-tree-planters';
    trunks.name = 'night-city-trackside-tree-trunks';
    canopies.name = 'night-city-trackside-tree-canopies';
    planterLights.name = 'night-city-trackside-planter-light-strips';

    const foliagePalette = this.city === 'tokyo' || this.city === 'seoul'
      ? [0x294f43, 0x355d49, 0x426b4e, 0x24483e]
      : this.city === 'dubai' || this.city === 'la'
        ? [0x3e633f, 0x527448, 0x647b47, 0x35563a]
        : [0x31553c, 0x426747, 0x52724b, 0x385c40];
    const dummy = new THREE.Object3D();
    let treeIndex = 0, canopyIndex = 0;

    entries.forEach((entry, pointIndex) => {
      const yaw = Math.atan2(-entry.tangent.z, entry.tangent.x);
      for (const side of [-1, 1]) {
        const offset = halfWidth + 24.5 + (pointIndex % 3) * .55;
        const x = entry.point.x + entry.normal.x * side * offset;
        const z = entry.point.z + entry.normal.z * side * offset;

        dummy.position.set(x, .27, z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        planters.setMatrixAt(treeIndex, dummy.matrix);

        dummy.position.set(x, 1.86, z);
        dummy.rotation.set(0, yaw + (pointIndex % 2) * .24, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        trunks.setMatrixAt(treeIndex, dummy.matrix);

        const crownClusters = [
          { along: 0, height: 3.9, scale: [1.32, 1.08, 1.2] },
          { along: -.78, height: 3.5, scale: [.88, .92, .92] },
          { along: .78, height: 3.56, scale: [.92, 1.0, .94] },
        ];
        crownClusters.forEach((cluster, clusterIndex) => {
          dummy.position.set(
            x + entry.tangent.x * cluster.along,
            cluster.height + ((pointIndex + clusterIndex) % 3) * .08,
            z + entry.tangent.z * cluster.along
          );
          dummy.rotation.set(0, yaw + clusterIndex * .71 + pointIndex * .17, 0);
          dummy.scale.set(...cluster.scale);
          dummy.updateMatrix();
          canopies.setMatrixAt(canopyIndex, dummy.matrix);
          canopies.setColorAt(canopyIndex, new THREE.Color(foliagePalette[(pointIndex + clusterIndex) % foliagePalette.length]));
          canopyIndex++;
        });

        dummy.position.set(x + entry.normal.x * side * .76, .57, z + entry.normal.z * side * .76);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        planterLights.setMatrixAt(treeIndex, dummy.matrix);

        const extent = .42;
        this.trackColliders.push({
          minX: x - extent, maxX: x + extent,
          minZ: z - extent, maxZ: z + extent,
          type: 'circuit-urban-tree-trunk',
        });
        treeIndex++;
      }
    });

    for (const mesh of [planters, trunks, canopies, planterLights]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = true;
    }
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    trunks.castShadow = true;
    canopies.castShadow = true;
    canopies.receiveShadow = true;
    group.add(planters, trunks, canopies, planterLights);
  }

  addCircuitTracksideDressing(curve,track,halfWidth){
    const group=this.trackGroup;
    if(this.track==='le-mans-24h'){
      this.addLeMansTracksideDressing(curve,track,halfWidth);
      return;
    }
    const length=curve.getLength();
    const forestTrack = this.city === 'forest';
    const sampleCount = Math.max(forestTrack ? 16 : 10, Math.min(forestTrack ? 42 : 22, Math.floor(length / (forestTrack ? 48 : 82))));
    const points=[];
    for(let i=0;i<sampleCount;i++){
      const t=(i+.5)/sampleCount;
      const point=curve.getPointAt(t);
      const tangent=curve.getTangentAt(t).normalize();
      const normal=new THREE.Vector3(-tangent.z,0,tangent.x);
      points.push({point,tangent,normal,t});
    }
    this.addCircuitNightDetails(points,halfWidth);
    this.addCircuitPitBuilding(curve,halfWidth);
    this.addCircuitUrbanBuildings(points, halfWidth);

    if(this.city==='port'){
      const bodyGeo=new THREE.BoxGeometry(12.2,2.62,2.52);
      const ribGeo=new THREE.BoxGeometry(.055,2.36,.045);
      const bodyMats=[this.materials.portContainerBlue,this.materials.portContainerRed,this.materials.portContainerOchre];
      const bodies=bodyMats.map(material=>new THREE.InstancedMesh(bodyGeo,material,sampleCount*2));
      bodies.forEach((mesh,index)=>{mesh.name='port-trackside-container-stack-'+index;});
      const ribs=new THREE.InstancedMesh(ribGeo,this.materials.portRib,sampleCount*2*22);
      ribs.name='port-container-corrugated-ribs';
      const corners=new THREE.InstancedMesh(new THREE.BoxGeometry(.23,.23,.23),this.materials.portSafetyYellow,sampleCount*2*4);
      corners.name='port-container-corner-castings';
      const dummy=new THREE.Object3D();
      const bodyCounts=[0,0,0];
      let ribIndex=0,cornerIndex=0;
      points.forEach((entry,index)=>{
        const yaw=Math.atan2(-entry.tangent.z,entry.tangent.x);
        for(const side of [-1,1]){
          const sideIndex=side===-1?0:1;
          const offset=halfWidth+18+(index%3)*2.8;
          const x=entry.point.x+entry.normal.x*side*offset;
          const z=entry.point.z+entry.normal.z*side*offset;
          const y=1.34;
          const materialIndex=(index+sideIndex)%3;
          dummy.position.set(x,y,z);dummy.rotation.set(0,yaw,0);dummy.scale.set(1,1,1);dummy.updateMatrix();
          bodies[materialIndex].setMatrixAt(bodyCounts[materialIndex]++,dummy.matrix);
          for(let rib=-5;rib<=5;rib++){
            const along=rib*1.04;
            for(const face of [-1,1]){
              const rx=x+entry.tangent.x*along+entry.normal.x*face*1.29;
              const rz=z+entry.tangent.z*along+entry.normal.z*face*1.29;
              dummy.position.set(rx,y,rz);dummy.rotation.set(0,yaw,0);dummy.scale.set(1,1,1);dummy.updateMatrix();
              ribs.setMatrixAt(ribIndex++,dummy.matrix);
            }
          }
          for(const along of [-5.95,5.95])for(const face of [-1,1]){
            const cx=x+entry.tangent.x*along+entry.normal.x*face*1.29;
            const cz=z+entry.tangent.z*along+entry.normal.z*face*1.29;
            dummy.position.set(cx,y,cz);dummy.rotation.set(0,yaw,0);dummy.updateMatrix();corners.setMatrixAt(cornerIndex++,dummy.matrix);
          }
          const extentX=Math.abs(entry.tangent.x)*6.2+Math.abs(entry.normal.x)*1.35;
          const extentZ=Math.abs(entry.tangent.z)*6.2+Math.abs(entry.normal.z)*1.35;
          this.trackColliders.push({minX:x-extentX,maxX:x+extentX,minZ:z-extentZ,maxZ:z+extentZ,type:'port-container'});
        }
      });
      bodies.forEach((mesh,index)=>{mesh.count=bodyCounts[index];mesh.instanceMatrix.needsUpdate=true;group.add(mesh);});
      ribs.count=ribIndex;ribs.instanceMatrix.needsUpdate=true;group.add(ribs);
      corners.count=cornerIndex;corners.instanceMatrix.needsUpdate=true;group.add(corners);

      let craneIndex=0;
      for(const pointIndex of [Math.floor(sampleCount*.27),Math.floor(sampleCount*.73)]){
        const entry=points[pointIndex],crane=new THREE.Group();crane.name='port-trackside-gantry-crane';
        const yaw=Math.atan2(-entry.tangent.z,entry.tangent.x);
        const side=craneIndex++===0?-1:1,offset=halfWidth+34;
        crane.position.set(entry.point.x+entry.normal.x*side*offset,0,entry.point.z+entry.normal.z*side*offset);
        crane.rotation.y=yaw;
        const legMat=this.materials.portSafetyYellow,steel=this.materials.metal;
        for(const x of [-10.5,10.5]){
          const leg=new THREE.Mesh(new THREE.BoxGeometry(.62,13,.72),legMat);
          leg.position.set(x,6.5,0);leg.castShadow=true;crane.add(leg);
          const brace=new THREE.Mesh(new THREE.BoxGeometry(.25,9.5,.25),steel);
          brace.position.set(x*.78,6.4,0);brace.rotation.z=x<0?-.48:.48;crane.add(brace);
        }
        const beam=new THREE.Mesh(new THREE.BoxGeometry(23,.75,1.15),legMat);
        beam.position.set(0,13.15,0);beam.castShadow=true;crane.add(beam);
        const trolley=new THREE.Mesh(new THREE.BoxGeometry(4.2,1.1,2.1),steel);
        trolley.position.set(1.5,12.35,0);crane.add(trolley);
        for(const z of [-.65,.65]){
          const cable=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,4.4,6),this.materials.black);
          cable.position.set(1.5,9.6,z);crane.add(cable);
        }
        const spreader=new THREE.Mesh(new THREE.BoxGeometry(6,.22,1.2),legMat);
        spreader.position.set(1.5,7.35,0);crane.add(spreader);
        group.add(crane);
      }
      return;
    }

    if(this.city==='alps'||this.city==='forest'){
      const treeCount=sampleCount*2;
      const trunkGeo=new THREE.CylinderGeometry(.16,.27,2.4,8);
      const crownGeo=new THREE.ConeGeometry(2.8,8.8,8);
      const trunks=new THREE.InstancedMesh(trunkGeo,this.materials.trunk,treeCount);
      const crowns=new THREE.InstancedMesh(crownGeo,this.materials.foliage,treeCount);
      const rockGeo=new THREE.DodecahedronGeometry(1,1);
      const rocks=new THREE.InstancedMesh(rockGeo,this.materials.rock,treeCount);
      const dummy=new THREE.Object3D();
      let treeIndex=0,rockIndex=0;
      points.forEach((entry,index)=>{
        for(const side of [-1,1]){
          const offset=halfWidth+17+(index%4)*4;
          const x=entry.point.x+entry.normal.x*side*offset;
          const z=entry.point.z+entry.normal.z*side*offset;
          const scale=.8+(index%5)*.11;
          dummy.position.set(x,1.2*scale,z);dummy.scale.set(1,scale,1);dummy.rotation.set(0,index*.37,0);dummy.updateMatrix();trunks.setMatrixAt(treeIndex,dummy.matrix);
          dummy.position.set(x,5.8*scale,z);dummy.scale.set(scale,scale,scale);dummy.updateMatrix();crowns.setMatrixAt(treeIndex,dummy.matrix);
          treeIndex++;
          if(index%2===0){
            dummy.position.set(x+entry.normal.x*side*4,.9*scale,z+entry.normal.z*side*4);
            dummy.scale.set(2.5*scale,1.3*scale,2.9*scale);dummy.rotation.set(.1,index*.6,.08);dummy.updateMatrix();rocks.setMatrixAt(rockIndex++,dummy.matrix);
          }
        }
      });
      trunks.count=treeIndex;crowns.count=treeIndex;rocks.count=rockIndex;
      trunks.instanceMatrix.needsUpdate=true;crowns.instanceMatrix.needsUpdate=true;rocks.instanceMatrix.needsUpdate=true;
      group.add(trunks,crowns,rocks);
      return;
    }

    if(this.city==='desert'){
      const rockGeo=new THREE.DodecahedronGeometry(1,1);
      const rocks=new THREE.InstancedMesh(rockGeo,this.materials.rock,sampleCount*2);
      const dummy=new THREE.Object3D();let index=0;
      points.forEach((entry,i)=>{for(const side of [-1,1]){
        const scale=3.5+(i%4)*1.25;
        dummy.position.set(entry.point.x+entry.normal.x*side*(halfWidth+20),scale*.38,entry.point.z+entry.normal.z*side*(halfWidth+20));
        dummy.scale.set(scale*1.6,scale,scale*1.2);dummy.rotation.set(.12,i*.33,.08);dummy.updateMatrix();rocks.setMatrixAt(index++,dummy.matrix);
      }});
      rocks.count=index;rocks.instanceMatrix.needsUpdate=true;group.add(rocks);return;
    }

    this.addCircuitUrbanDressing(points,halfWidth);

    const boardCanvas=document.createElement('canvas');boardCanvas.width=768;boardCanvas.height=128;
    const boardContext=boardCanvas.getContext('2d');
    const gradient=boardContext.createLinearGradient(0,0,768,0);
    gradient.addColorStop(0,'#07131d');gradient.addColorStop(.5,'#173447');gradient.addColorStop(1,'#07131d');
    boardContext.fillStyle=gradient;boardContext.fillRect(0,0,768,128);
    boardContext.fillStyle='#32d8e5';boardContext.fillRect(0,0,12,128);boardContext.fillRect(756,0,12,128);
    boardContext.fillStyle='#f2f8fb';boardContext.font='900 39px Arial';boardContext.textAlign='center';boardContext.fillText('SLIDE DISTRICT  /  MOTORSPORT',384,77);
    const boardTexture=new THREE.CanvasTexture(boardCanvas);boardTexture.colorSpace=THREE.SRGBColorSpace;
    const boardMat=new THREE.MeshBasicMaterial({map:boardTexture,toneMapped:false,side:THREE.DoubleSide});
    const boardGeo=new THREE.BoxGeometry(9.4,1.65,.18);
    for(let i=0;i<sampleCount;i+=2){
      const entry=points[i],side=i%4===0?1:-1,yaw=Math.atan2(-entry.tangent.z,entry.tangent.x);
      const sign=new THREE.Group();sign.name='district-trackside-billboard';
      sign.position.set(entry.point.x+entry.normal.x*side*(halfWidth+14),0,entry.point.z+entry.normal.z*side*(halfWidth+14));
      sign.rotation.y=yaw;
      const panel=new THREE.Mesh(boardGeo,boardMat);panel.position.y=4.2;panel.castShadow=true;sign.add(panel);
      for(const x of [-4.25,4.25]){
        const post=new THREE.Mesh(new THREE.BoxGeometry(.18,4.2,.18),this.materials.metal);post.position.set(x,2.1,0);sign.add(post);
      }
      group.add(sign);
    }
  }

  addCircuitUrbanDressing(points,halfWidth){
    const urbanCities=['tokyo','paris','la','london','seoul','dubai','neo'];
    if(!urbanCities.includes(this.city)||!this.trackGroup||!points?.length)return;
    const economy=this.profile.name==='ÉCONOMIE';
    const stride=economy?3:2;
    const trees=[],benches=[];
    points.forEach((entry,index)=>{
      const yaw=Math.atan2(-entry.tangent.z,entry.tangent.x);
      if(index%stride===0){
        for(const side of [-1,1]){
          const offset=halfWidth+23.5+(index%3)*2.1;
          const x=entry.point.x+entry.normal.x*side*offset;
          const z=entry.point.z+entry.normal.z*side*offset;
          trees.push({x,z,yaw,side,index});
        }
      }else if(index%stride===1){
        const side=index%4===1?-1:1;
        const offset=halfWidth+23.5+(index%3)*2.1;
        const x=entry.point.x+entry.normal.x*side*offset+entry.tangent.x*3.4;
        const z=entry.point.z+entry.normal.z*side*offset+entry.tangent.z*3.4;
        benches.push({x,z,yaw,side,index});
      }
    });
    if(!trees.length)return;
    const group=this.trackGroup;
    const dummy=new THREE.Object3D();
    const planters=new THREE.InstancedMesh(this.geos.trackPlanter,this.materials.concrete,trees.length);
    const trunks=new THREE.InstancedMesh(this.geos.treeTrunk,this.materials.trunk,trees.length);
    const crowns=new THREE.InstancedMesh(this.geos.treeCrown,this.materials.foliage,trees.length);
    const shrubs=new THREE.InstancedMesh(this.geos.trackShrub,this.materials.foliage,trees.length*2);
    const planterLeds=new THREE.InstancedMesh(this.geos.trackPlanterGlow,this.materials.cityNeon,trees.length);
    planters.name='urban-circuit-sidewalk-planters';
    trunks.name='urban-circuit-street-tree-trunks';
    crowns.name='urban-circuit-street-tree-canopies';
    shrubs.name='urban-circuit-planter-shrubs';
    planterLeds.name='urban-circuit-neon-planter-accents';
    const foliagePalette=this.city==='neo'?[0x345d69,0x456b75,0x31535f]
      :this.city==='paris'||this.city==='london'?[0x476947,0x5c794c,0x6c8954]
      :this.city==='seoul'?[0x355d4a,0x477b61,0x577d54]
      :[0x315e45,0x47724b,0x557c4a];
    let shrubIndex=0;
    trees.forEach((tree,index)=>{
      const {x,z,yaw,side}=tree;
      dummy.position.set(x,.28,z);dummy.rotation.set(0,yaw,0);dummy.scale.set(1,1,1);dummy.updateMatrix();
      planters.setMatrixAt(index,dummy.matrix);
      dummy.position.set(x,1.58,z);dummy.rotation.set(0,yaw,0);dummy.scale.set(.76,.88,.76);dummy.updateMatrix();
      trunks.setMatrixAt(index,dummy.matrix);
      dummy.position.set(x,3.83,z);dummy.scale.set(1.02,1.16,1.02);dummy.updateMatrix();
      crowns.setMatrixAt(index,dummy.matrix);
      crowns.setColorAt(index,new THREE.Color(foliagePalette[index%foliagePalette.length]));
      for(const tangentOffset of [-.67,.67]){
        dummy.position.set(x+Math.cos(yaw)*tangentOffset+side*.12,.72,z-Math.sin(yaw)*tangentOffset);
        dummy.scale.set(.58,.42,.55);dummy.rotation.set(.08,yaw+index*.31,.06);dummy.updateMatrix();
        shrubs.setMatrixAt(shrubIndex,dummy.matrix);
        shrubs.setColorAt(shrubIndex,new THREE.Color(foliagePalette[(index+shrubIndex)%foliagePalette.length]));
        shrubIndex++;
      }
      dummy.position.set(x+Math.sin(yaw)*side*.78,.32,z+Math.cos(yaw)*side*.78);
      dummy.rotation.set(0,yaw,0);dummy.scale.set(1,1,1);dummy.updateMatrix();
      planterLeds.setMatrixAt(index,dummy.matrix);
      this.trackColliders.push({minX:x-.3,maxX:x+.3,minZ:z-.3,maxZ:z+.3,type:'urban-trackside-tree'});
    });
    shrubs.count=shrubIndex;
    for(const mesh of [planters,trunks,crowns,shrubs,planterLeds]){
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      group.add(mesh);
    }

    if(benches.length){
      const seats=new THREE.InstancedMesh(this.geos.trackBenchSeat,this.materials.wood,benches.length);
      const legs=new THREE.InstancedMesh(this.geos.trackBenchLeg,this.materials.metal,benches.length*2);
      seats.name='urban-circuit-street-benches';
      legs.name='urban-circuit-bench-supports';
      benches.forEach((bench,index)=>{
        const {x,z,yaw}=bench;
        dummy.position.set(x,.58,z);dummy.rotation.set(0,yaw,0);dummy.scale.set(1,1,1);dummy.updateMatrix();
        seats.setMatrixAt(index,dummy.matrix);
        for(const side of [-1,1]){
          dummy.position.set(x+Math.cos(yaw)*side*.62,.28,z-Math.sin(yaw)*side*.62);
          dummy.updateMatrix();legs.setMatrixAt(index*2+(side===1?1:0),dummy.matrix);
        }
        this.trackColliders.push({minX:x-.92,maxX:x+.92,minZ:z-.3,maxZ:z+.3,type:'urban-trackside-bench'});
      });
      seats.instanceMatrix.needsUpdate=true;legs.instanceMatrix.needsUpdate=true;
      group.add(seats,legs);
    }
  }

  addLeMansTracksideDressing(curve,track,halfWidth){
    const group=this.trackGroup,length=curve.getLength();
    const roadHalfWidthAt=(t,side)=>{
      const profile=track.widthProfile;
      if(!Array.isArray(profile)||profile.length<2)return halfWidth;
      const position=THREE.MathUtils.clamp(t,0,1)*(profile.length-1);
      const index=Math.min(profile.length-2,Math.floor(position)),alpha=position-index;
      const a=profile[index],b=profile[index+1];
      return side===1?a[0]+(b[0]-a[0])*alpha:a[1]+(b[1]-a[1])*alpha;
    };
    const positionAtProfile=(t,side,clearance,along=0)=>{
      const p=pointAt(t),offset=roadHalfWidthAt(t,side)+clearance;
      return new THREE.Vector3(p.point.x+p.normal.x*side*offset+p.tangent.x*along,0,
        p.point.z+p.normal.z*side*offset+p.tangent.z*along);
    };
    const pointAt=t=>{
      const p=curve.getPointAt(THREE.MathUtils.clamp(t,0,1));
      const tangent=curve.getTangentAt(THREE.MathUtils.clamp(t,0,1)).normalize();
      const normal=new THREE.Vector3(-tangent.z,0,tangent.x);
      return {point:p,tangent,normal,yaw:Math.atan2(-tangent.z,tangent.x)};
    };
    const positionAt=(t,side,offset,along=0)=>{
      const p=pointAt(t);
      return new THREE.Vector3(p.point.x+p.normal.x*side*offset+p.tangent.x*along,0,
        p.point.z+p.normal.z*side*offset+p.tangent.z*along);
    };
    const makeBoardTexture=(title,subtitle)=>{
      const canvas=document.createElement('canvas');canvas.width=768;canvas.height=192;
      const ctx=canvas.getContext('2d'),gradient=ctx.createLinearGradient(0,0,768,0);
      gradient.addColorStop(0,'#101a21');gradient.addColorStop(.52,'#263b47');gradient.addColorStop(1,'#101a21');
      ctx.fillStyle=gradient;ctx.fillRect(0,0,768,192);ctx.fillStyle='#e7bb46';ctx.fillRect(0,0,15,192);ctx.fillRect(753,0,15,192);
      ctx.fillStyle='#f6f7f4';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 48px Arial';
      ctx.fillText(title.toUpperCase(),384,74);ctx.fillStyle='#b8c5cb';ctx.font='700 21px Arial';ctx.fillText(subtitle.toUpperCase(),384,139);
      const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
    };
    const boardMaterial=(title,subtitle)=>new THREE.MeshBasicMaterial({map:makeBoardTexture(title,subtitle),toneMapped:false,side:THREE.DoubleSide});
    const addSign=(t,title,subtitle,side=1,clearance=23)=>{
      const at=positionAtProfile(t,side,clearance),p=pointAt(t),sign=new THREE.Group();
      sign.name='le-mans-landmark-sign';sign.position.copy(at);sign.rotation.y=p.yaw;
      for(const x of [-3.1,3.1]){
        const post=new THREE.Mesh(new THREE.BoxGeometry(.16,3.8,.16),this.materials.circuitFence);
        post.position.set(x,1.9,0);post.castShadow=true;sign.add(post);
        const foot=new THREE.Mesh(new THREE.BoxGeometry(.62,.16,.62),this.materials.circuitConcrete);foot.position.set(x,.08,0);sign.add(foot);
      }
      const board=new THREE.Mesh(new THREE.BoxGeometry(7.2,1.72,.22),boardMaterial(title,subtitle));
      board.position.set(0,3.18,-.12);sign.add(board);group.add(sign);
      this.trackColliders.push({minX:at.x-4,maxX:at.x+4,minZ:at.z-1.2,maxZ:at.z+1.2,type:'le-mans-landmark-sign'});
    };
    const createProfileRibbon=(startT,endT,side,clearance,width,material,name,steps=110,y=.072)=>{
      const vertices=[],uvs=[],indices=[],span=endT>=startT?endT-startT:endT+1-startT;
      for(let i=0;i<=steps;i++){
        const rawT=startT+span*i/steps,t=((rawT%1)+1)%1,p=pointAt(t);
        const center=p.point.clone().addScaledVector(p.normal,side*(roadHalfWidthAt(t,side)+clearance));
        const left=center.clone().addScaledVector(p.normal,side*width*.5);
        const right=center.clone().addScaledVector(p.normal,-side*width*.5);
        left.y=y;right.y=y;vertices.push(left.x,left.y,left.z,right.x,right.y,right.z);
        const textureDistance=span*length*i/steps/12;uvs.push(0,textureDistance,1,textureDistance);
        if(i<steps){const a=i*2;indices.push(a,a+2,a+1,a+1,a+2,a+3);}
      }
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setIndex(indices);geometry.computeVertexNormals();
      const mesh=new THREE.Mesh(geometry,material);mesh.name=name;mesh.receiveShadow=true;group.add(mesh);return mesh;
    };
    const createRibbon=(startT,endT,side,offset,width,material,name,steps=110,y=.072)=>{
      const vertices=[],uvs=[],indices=[];
      const span=endT>=startT?endT-startT:endT+1-startT;
      for(let i=0;i<=steps;i++){
        const rawT=startT+span*i/steps;
        const t=((rawT%1)+1)%1,p=pointAt(t);
        const center=p.point.clone().addScaledVector(p.normal,side*offset);
        const left=center.clone().addScaledVector(p.normal,side*width*.5);
        const right=center.clone().addScaledVector(p.normal,-side*width*.5);
        left.y=y;right.y=y;vertices.push(left.x,left.y,left.z,right.x,right.y,right.z);
        const textureDistance=span*length*i/steps/12;
        uvs.push(0,textureDistance,1,textureDistance);
        if(i<steps){const a=i*2;indices.push(a,a+2,a+1,a+1,a+2,a+3);}
      }
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setIndex(indices);geometry.computeVertexNormals();
      const mesh=new THREE.Mesh(geometry,material);mesh.name=name;mesh.receiveShadow=true;group.add(mesh);return mesh;
    };

    // Rural shoulders and a tree line make the Sarthe landscape read as a
    // continuous countryside rather than a bare green plane.
    for(const side of [-1,1]){
      createProfileRibbon(0,1,side,8,12,this.materials.circuitRunoff,
        'le-mans-grass-verge-'+side,260,.045);
    }

    // Pit lane and wall.
    const pitRange=track.pitLaneRange??[.012,.105],pitSide=track.pitSide??1;
    createProfileRibbon(pitRange[0],pitRange[1],pitSide,12,8.5,this.materials.asphalt,'le-mans-pit-lane',190,.061);
    createProfileRibbon(pitRange[0],pitRange[1],pitSide,19,2.4,this.materials.circuitConcrete,'le-mans-pit-apron',100,.052);
    const wallGeo=new THREE.BoxGeometry(1.7,1.1,1.35);
    const wall=new THREE.InstancedMesh(wallGeo,this.materials.circuitConcrete,180);
    const dummy=new THREE.Object3D();
    for(let i=0;i<180;i++){
      const span=pitRange[1]>=pitRange[0]?pitRange[1]-pitRange[0]:pitRange[1]+1-pitRange[0];
      const t=((pitRange[0]+span*i/179)%1+1)%1,p=pointAt(t),at=positionAtProfile(t,pitSide,7);
      dummy.position.set(at.x,.58,at.z);dummy.rotation.y=p.yaw;dummy.updateMatrix();wall.setMatrixAt(i,dummy.matrix);
    }
    wall.instanceMatrix.needsUpdate=true;wall.name='le-mans-pit-wall';group.add(wall);

    // Large multi-storey pit complex with 28 garage bays, glazing and rooftop plant.
    const pitCenterT=.01007;
    const pitSample=pointAt(pitCenterT),pitCenter=positionAtProfile(pitCenterT,pitSide,42),pitYaw=pitSample.yaw;
    const pit=new THREE.Group();pit.name='le-mans-pit-complex';pit.position.set(pitCenter.x,0,pitCenter.z);pit.rotation.y=pitYaw;
    // Keep the platform matched to the actual garage volume instead of a
    // 460 m concrete slab extending far beyond the building.
    const pitLength=330,pitDepth=38,bayCount=24,bayPitch=13.0;
    const foundation=new THREE.Mesh(new THREE.BoxGeometry(pitLength+8,.72,pitDepth+4),this.materials.circuitConcrete);
    foundation.position.y=.36;foundation.receiveShadow=true;pit.add(foundation);
    // Build the pit building as a real open-front garage block. The old single
    // 452 x 13 m concrete box hid every garage shutter because the detailed
    // doors were attached to its far side; the player only saw a blank wall.
    const backWall=new THREE.Mesh(new THREE.BoxGeometry(pitLength,13,1.15),this.materials.circuitConcrete);
    backWall.position.set(0,6.5,-pitDepth/2+.58);backWall.castShadow=true;pit.add(backWall);
    const sideWalls=new THREE.InstancedMesh(new THREE.BoxGeometry(1.15,13,pitDepth),this.materials.circuitConcrete,2);
    for(const side of [-1,1]){
      dummy.position.set(side*(pitLength/2-.58),6.5,0);dummy.updateMatrix();sideWalls.setMatrixAt(side===-1?0:1,dummy.matrix);
    }
    sideWalls.instanceMatrix.needsUpdate=true;sideWalls.name='le-mans-pit-side-walls';pit.add(sideWalls);
    const frontHeader=new THREE.Mesh(new THREE.BoxGeometry(pitLength,3.6,1.15),this.materials.circuitConcrete);
    frontHeader.position.set(0,11.15,pitDepth/2-.58);frontHeader.castShadow=true;pit.add(frontHeader);
    const upperGlass=new THREE.InstancedMesh(new THREE.BoxGeometry(10.7,2.85,.16),this.materials.circuitGlass,bayCount);
    const upperFrames=new THREE.InstancedMesh(new THREE.BoxGeometry(.20,3.05,.26),this.materials.circuitFence,bayCount+1);
    const shutters=new THREE.InstancedMesh(new THREE.BoxGeometry(10.55,4.25,.18),this.materials.black,bayCount);
    const frames=new THREE.InstancedMesh(new THREE.BoxGeometry(11.25,4.55,.22),this.materials.circuitFence,bayCount);
    const garageColumns=new THREE.InstancedMesh(new THREE.BoxGeometry(.72,5.45,1.05),this.materials.circuitConcrete,bayCount+1);
    for(let i=0;i<bayCount;i++){
      const x=-(bayCount-1)*bayPitch*.5+i*bayPitch;
      dummy.position.set(x,8.0,pitDepth/2-.92);dummy.updateMatrix();upperGlass.setMatrixAt(i,dummy.matrix);
      dummy.position.set(x,2.55,pitDepth/2-.72);dummy.updateMatrix();shutters.setMatrixAt(i,dummy.matrix);
      dummy.position.set(x,2.55,pitDepth/2-.57);dummy.updateMatrix();frames.setMatrixAt(i,dummy.matrix);
      // The roll-up garage door is composed of thin horizontal slats, not a flat wall.
      for(let rib=0;rib<7;rib++){
        const slat=new THREE.Mesh(new THREE.BoxGeometry(10.12,.035,.05),this.materials.metal);
        slat.position.set(x,.72+rib*.56,pitDepth/2-.45);pit.add(slat);
      }
      const header=new THREE.Mesh(new THREE.BoxGeometry(10.5,.15,.24),this.materials.circuitYellowPaint);
      header.position.set(x,4.88,pitDepth/2-.44);pit.add(header);
      const lamp=new THREE.Mesh(new THREE.BoxGeometry(1.1,.12,.16),new THREE.MeshBasicMaterial({color:0xffe6a4}));
      lamp.position.set(x,5.22,pitDepth/2-.50);pit.add(lamp);
    }
    for(let i=0;i<=bayCount;i++){
      const x=-(bayCount*.5)*bayPitch+i*bayPitch;
      dummy.position.set(x,2.72,pitDepth/2-.55);dummy.updateMatrix();garageColumns.setMatrixAt(i,dummy.matrix);
      if(i<bayCount){
        dummy.position.set(x,8.0,pitDepth/2-.78);dummy.updateMatrix();upperFrames.setMatrixAt(i,dummy.matrix);
      }
    }
    dummy.position.set(pitLength*.5-bayPitch*.5,8.0,pitDepth/2-.78);dummy.updateMatrix();upperFrames.setMatrixAt(bayCount,dummy.matrix);
    upperGlass.instanceMatrix.needsUpdate=true;upperFrames.instanceMatrix.needsUpdate=true;
    shutters.instanceMatrix.needsUpdate=true;frames.instanceMatrix.needsUpdate=true;garageColumns.instanceMatrix.needsUpdate=true;
    upperGlass.name='le-mans-pit-upper-glazing';upperFrames.name='le-mans-pit-window-mullions';
    shutters.name='le-mans-open-front-garage-shutters';frames.name='le-mans-garage-bay-frames';garageColumns.name='le-mans-garage-columns';
    pit.add(upperGlass,upperFrames,shutters,frames,garageColumns);
    const roof=new THREE.Mesh(new THREE.BoxGeometry(pitLength+8,.68,pitDepth+4),this.materials.circuitRoof);
    roof.position.set(0,13.8,0);roof.castShadow=true;pit.add(roof);
    const hvacCount=12;
    for(let i=0;i<hvacCount;i++){
      const x=-(hvacCount-1)*13.2+i*26.4,hvac=new THREE.Group();
      const body=new THREE.Mesh(new THREE.BoxGeometry(8,1.7,5),this.materials.metal);body.position.y=.85;hvac.add(body);
      for(let fan=0;fan<2;fan++){
        const disc=new THREE.Mesh(new THREE.CylinderGeometry(.85,.85,.12,16),this.materials.black);disc.position.set(-2+fan*4,1.8,0);hvac.add(disc);
      }
      hvac.position.set(x,14.18,0);pit.add(hvac);
    }
    const fascia=new THREE.Mesh(new THREE.PlaneGeometry(250,3.8),boardMaterial('CIRCUIT DES 24 HEURES','PIT BUILDING'));
    fascia.position.set(0,11.9,pitDepth/2-.30);pit.add(fascia);group.add(pit);
    const pitExtentX=Math.abs(pitSample.tangent.x)*(pitLength*.5+4)+Math.abs(pitSample.normal.x)*(pitDepth*.5+2);
    const pitExtentZ=Math.abs(pitSample.tangent.z)*(pitLength*.5+4)+Math.abs(pitSample.normal.z)*(pitDepth*.5+2);
    this.trackColliders.push({minX:pitCenter.x-pitExtentX,maxX:pitCenter.x+pitExtentX,minZ:pitCenter.z-pitExtentZ,maxZ:pitCenter.z+pitExtentZ,type:'le-mans-pit-complex'});

    // Start grid and grandstand with seating, roof trusses and crowd.
    const gridBoxes=new THREE.InstancedMesh(new THREE.BoxGeometry(2.6,.018,8),this.materials.circuitWhitePaint,48);
    for(let i=0;i<48;i++){
      const row=Math.floor(i/2),side=i%2===0?-1:1,t=.002+row*.00084,p=pointAt(t),at=positionAt(t,side,2.35);
      dummy.position.set(at.x,.105,at.z);dummy.rotation.y=p.yaw;dummy.updateMatrix();gridBoxes.setMatrixAt(i,dummy.matrix);
    }
    gridBoxes.instanceMatrix.needsUpdate=true;gridBoxes.name='le-mans-start-grid-boxes';group.add(gridBoxes);
    // The main grandstand sits opposite the pit garages, as on a real circuit;
    // putting both oversized structures on one side formed a continuous blank wall.
    const standCenter=positionAtProfile(.022,1,39),stand=new THREE.Group();
    stand.name='le-mans-grandstand';stand.position.set(standCenter.x,0,standCenter.z);stand.rotation.y=pointAt(.022).yaw;
    const standBase=new THREE.Mesh(new THREE.BoxGeometry(245,1.4,36),this.materials.circuitConcrete);standBase.position.y=.7;stand.add(standBase);
    const rows=12,columns=48,capacity=rows*columns,dummyCrowd=new THREE.Object3D();
    const risers=new THREE.InstancedMesh(new THREE.BoxGeometry(4,.55,2.25),this.materials.circuitConcrete,capacity);
    const seats=new THREE.InstancedMesh(new THREE.BoxGeometry(3.65,.42,1.05),this.materials.circuitSeat,capacity);
    const crowdColors=[0xefe7d4,0xc74e3d,0x296287,0x202c36,0x9c9b8a,0xd0b04c];
    const crowdMeshes=crowdColors.map(color=>new THREE.InstancedMesh(new THREE.SphereGeometry(.24,7,6),new THREE.MeshStandardMaterial({color,roughness:.9}),capacity));
    const crowdCounts=crowdMeshes.map(()=>0);
    for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
      const x=-116+col*4.9,z=-14+row*2.5,y=1.6+row*.78;
      dummyCrowd.position.set(x,y,z);dummyCrowd.scale.set(1,1,1);dummyCrowd.updateMatrix();risers.setMatrixAt(row*columns+col,dummyCrowd.matrix);
      dummyCrowd.position.set(x,y+.38,z-.34);dummyCrowd.updateMatrix();seats.setMatrixAt(row*columns+col,dummyCrowd.matrix);
      const colourIndex=(col*7+row*11)%crowdMeshes.length;
      dummyCrowd.position.set(x,y+1.1,z+.18);dummyCrowd.scale.set(.72,.72,.72);dummyCrowd.updateMatrix();
      crowdMeshes[colourIndex].setMatrixAt(crowdCounts[colourIndex]++,dummyCrowd.matrix);
    }
    risers.instanceMatrix.needsUpdate=true;seats.instanceMatrix.needsUpdate=true;stand.add(risers,seats);
    crowdMeshes.forEach((mesh,index)=>{mesh.count=crowdCounts[index];mesh.instanceMatrix.needsUpdate=true;if(mesh.count)stand.add(mesh);});
    const canopy=new THREE.Mesh(new THREE.BoxGeometry(252,.75,40),this.materials.circuitRoof);canopy.position.set(0,14.5,2);canopy.castShadow=true;stand.add(canopy);
    const trusses=new THREE.InstancedMesh(new THREE.BoxGeometry(.5,11,.5),this.materials.circuitFence,18);
    for(let i=0;i<18;i++){dummy.position.set(-120+i*14,8.7,16);dummy.updateMatrix();trusses.setMatrixAt(i,dummy.matrix);}
    trusses.instanceMatrix.needsUpdate=true;stand.add(trusses);
    const standSign=new THREE.Mesh(new THREE.PlaneGeometry(86,2.1),boardMaterial('TRIBUNES','CIRCUIT DES 24 HEURES'));
    standSign.position.set(0,12.8,-18.22);stand.add(standSign);group.add(stand);
    const standSample=pointAt(.022);
    const standExtentX=Math.abs(standSample.tangent.x)*130+Math.abs(standSample.normal.x)*20;
    const standExtentZ=Math.abs(standSample.tangent.z)*130+Math.abs(standSample.normal.z)*20;
    this.trackColliders.push({minX:standCenter.x-standExtentX,maxX:standCenter.x+standExtentX,minZ:standCenter.z-standExtentZ,maxZ:standCenter.z+standExtentZ,type:'le-mans-grandstand'});

    // Dunlop pedestrian bridge with spans and supporting pylons.
    const bridgePoint=pointAt(.055),bridge=new THREE.Group();bridge.name='le-mans-dunlop-footbridge';
    bridge.position.set(bridgePoint.point.x,0,bridgePoint.point.z);bridge.rotation.y=bridgePoint.yaw;
    const deck=new THREE.Mesh(new THREE.BoxGeometry(6.6,.48,34),this.materials.circuitConcrete);deck.position.y=8;deck.castShadow=true;bridge.add(deck);
    const top=new THREE.Mesh(new THREE.BoxGeometry(.32,.34,34),this.materials.circuitYellowPaint);top.position.y=9.15;bridge.add(top);
    for(const side of [-1,1]){
      const pillar=new THREE.Mesh(new THREE.BoxGeometry(1.1,8.2,1.1),this.materials.circuitConcrete);pillar.position.set(0,4.1,side*17);bridge.add(pillar);
      const brace=new THREE.Mesh(new THREE.BoxGeometry(.55,5.5,.4),this.materials.metal);brace.position.set(0,3.15,side*12.6);brace.rotation.x=side*.28;bridge.add(brace);
    }
    const bridgeSign=new THREE.Mesh(new THREE.PlaneGeometry(25,1.2),boardMaterial('DUNLOP CHICANE','CIRCUIT DES 24 HEURES'));
    bridgeSign.rotation.y=Math.PI/2;bridgeSign.position.set(0,8.95,-.62);bridge.add(bridgeSign);group.add(bridge);

    // Kerbs.
    const kerbZones=track.kerbZones??[];let curbCapacity=0;
    for(const [a,b] of kerbZones)curbCapacity+=Math.ceil((b-a)*length/2.35);
    const whiteKerbs=new THREE.InstancedMesh(new THREE.BoxGeometry(2.25,.17,1),this.materials.circuitWhitePaint,Math.max(1,curbCapacity));
    const redKerbs=new THREE.InstancedMesh(new THREE.BoxGeometry(2.25,.17,1),this.materials.circuitRedPaint,Math.max(1,curbCapacity));
    whiteKerbs.name='le-mans-white-kerb-slabs';redKerbs.name='le-mans-red-kerb-slabs';
    let wi=0,ri=0;
    for(const [a,b,side] of kerbZones){
      const count=Math.ceil((b-a)*length/2.35);
      for(let j=0;j<count;j++){
        const t=a+(j+.5)/count*(b-a),p=pointAt(t),at=positionAt(t,side,roadHalfWidthAt(t,side)-.12);
        dummy.position.set(at.x,.15,at.z);dummy.rotation.y=p.yaw;dummy.updateMatrix();
        if(j%2===0)whiteKerbs.setMatrixAt(wi++,dummy.matrix);else redKerbs.setMatrixAt(ri++,dummy.matrix);
      }
    }
    whiteKerbs.count=wi;redKerbs.count=ri;whiteKerbs.instanceMatrix.needsUpdate=true;redKerbs.instanceMatrix.needsUpdate=true;
    group.add(whiteKerbs,redKerbs);

    // Gravel/grass run-off and high safety fencing around selected zones.
    for(const [a,b] of track.runoffZones??[])for(const side of [-1,1]){
      const steps=36,width=side===1?10:7,vertices=[],indices=[];
      for(let i=0;i<=steps;i++){
        const t=a+(b-a)*i/steps,p=pointAt(t),inner=roadHalfWidthAt(t,side)+1.2,origin=p.point.clone().addScaledVector(p.normal,side*inner);
        const outer=origin.clone().addScaledVector(p.normal,side*width);
        vertices.push(origin.x,.05,origin.z,outer.x,.05,outer.z);
        if(i<steps){const k=i*2;indices.push(k,k+2,k+1,k+1,k+2,k+3);}
      }
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      geometry.setIndex(indices);geometry.computeVertexNormals();
      const material=(a>.29&&a<.52)||(a>.68&&a<.83)?this.materials.circuitGravel:this.materials.circuitRunoff;
      const mesh=new THREE.Mesh(geometry,material);mesh.name='le-mans-gravel-runoff';mesh.receiveShadow=true;group.add(mesh);
    }
    const fenceRecords=[];
    for(const [a,b] of track.fenceZones??[]){
      const steps=Math.max(2,Math.floor((b-a)*length/16));
      for(const side of [-1,1])for(let i=0;i<=steps;i++){const t=a+(b-a)*i/steps,p=pointAt(t);fenceRecords.push({p:positionAtProfile(t,side,16),yaw:p.yaw});}
    }
    const fencePosts=new THREE.InstancedMesh(new THREE.BoxGeometry(.12,3,.12),this.materials.circuitFence,fenceRecords.length);
    fencePosts.name='le-mans-safety-fence-posts';
    fenceRecords.forEach((record,index)=>{dummy.position.set(record.p.x,1.45,record.p.z);dummy.rotation.y=record.yaw;dummy.updateMatrix();fencePosts.setMatrixAt(index,dummy.matrix);});
    fencePosts.instanceMatrix.needsUpdate=true;group.add(fencePosts);
    const wirePositions=[];
    for(const [a,b] of track.fenceZones??[]){
      const steps=Math.max(2,Math.floor((b-a)*length/16));
      for(const side of [-1,1])for(const y of [.55,1.25,2,2.75]){
        let previous=null;
        for(let i=0;i<=steps;i++){
          const t=a+(b-a)*i/steps,f=positionAtProfile(t,side,16),vertex=new THREE.Vector3(f.x,f.y+y,f.z);
          if(previous)wirePositions.push(previous.x,previous.y,previous.z,vertex.x,vertex.y,vertex.z);previous=vertex;
        }
      }
    }
    const wireGeometry=new THREE.BufferGeometry();wireGeometry.setAttribute('position',new THREE.Float32BufferAttribute(wirePositions,3));
    const wires=new THREE.LineSegments(wireGeometry,new THREE.LineBasicMaterial({color:0x87969a,transparent:true,opacity:.62}));
    wires.name='le-mans-high-safety-fence-mesh';group.add(wires);

    // Floodlights, brake-distance markers and marshal stations.
    for(const [a,b] of track.floodlightZones??[]){
      const steps=Math.max(2,Math.floor((b-a)*length/180));
      for(let i=0;i<=steps;i++){
        const t=a+(b-a)*i/steps,side=i%2===0?1:-1,p=positionAtProfile(t,side,30),yaw=pointAt(t).yaw;
        const mast=new THREE.Group();mast.name='le-mans-floodlight-mast';mast.position.set(p.x,0,p.z);mast.rotation.y=yaw;
        const pole=new THREE.Mesh(new THREE.CylinderGeometry(.22,.38,16,10),this.materials.circuitFence);pole.position.y=8;mast.add(pole);
        const cross=new THREE.Mesh(new THREE.BoxGeometry(7,.45,.5),this.materials.metal);cross.position.y=15.7;mast.add(cross);
        for(let lamp=0;lamp<5;lamp++){
          const housing=new THREE.Mesh(new THREE.BoxGeometry(.82,.36,.56),this.materials.circuitWhitePaint);housing.position.set(-2.8+lamp*1.4,15.35,-.3);mast.add(housing);
          const emitter=new THREE.Mesh(new THREE.BoxGeometry(.62,.12,.35),new THREE.MeshBasicMaterial({color:0xffe2b4}));emitter.position.set(-2.8+lamp*1.4,15.12,-.55);mast.add(emitter);
        }
        group.add(mast);
        this.trackColliders.push({minX:p.x-.45,maxX:p.x+.45,minZ:p.z-.45,maxZ:p.z+.45,type:'le-mans-floodlight-mast'});
      }
    }
    const brakeBoards=[[.295,'300 M','DAYTONA CHICANE'],[.315,'200 M','DAYTONA CHICANE'],[.335,'100 M','DAYTONA CHICANE'],
      [.435,'300 M','MICHELIN CHICANE'],[.455,'200 M','MICHELIN CHICANE'],[.475,'100 M','MICHELIN CHICANE'],
      [.595,'200 M','MULSANNE CORNER'],[.615,'100 M','MULSANNE CORNER']];
    for(const [t,distance,section] of brakeBoards)addSign(t,distance,section,1,20);
    for(const landmark of track.landmarks??[])addSign(landmark.t,landmark.label,landmark.detail,-1,24);
    const marshalTs=[.07,.145,.22,.34,.47,.62,.72,.79,.875,.965];
    marshalTs.forEach(t=>{
      const p=positionAtProfile(t,-1,20),post=new THREE.Group();post.name='le-mans-marshal-post';
      post.position.set(p.x,0,p.z);post.rotation.y=pointAt(t).yaw;
      const cabin=new THREE.Mesh(new THREE.BoxGeometry(3.1,2.65,2.4),this.materials.circuitYellowPaint);cabin.position.y=1.32;post.add(cabin);
      const window=new THREE.Mesh(new THREE.BoxGeometry(2.2,1.05,.08),this.materials.circuitGlass);window.position.set(0,1.82,1.24);post.add(window);
      const roof=new THREE.Mesh(new THREE.BoxGeometry(3.45,.2,2.75),this.materials.circuitRoof);roof.position.y=2.7;post.add(roof);
      const extinguisher=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.82,10),this.materials.red);extinguisher.position.set(1.25,.55,1.18);post.add(extinguisher);group.add(post);
    });
    const tireGeo=new THREE.TorusGeometry(.43,.13,9,20),tires=new THREE.InstancedMesh(tireGeo,this.materials.circuitTire,120);
    tires.name='le-mans-stacked-tyre-barriers';let tireIndex=0;
    for(const t of [.335,.475,.625,.785,.925]){
      const p=pointAt(t);
      for(const side of [-1,1]){
        const center=positionAtProfile(t,side,10.5);
        for(let stack=0;stack<3;stack++)for(let layer=0;layer<4;layer++){
          dummy.position.set(center.x+(stack-1)*.62,layer*.27+.18,center.z);dummy.rotation.set(Math.PI/2,p.yaw,0);dummy.updateMatrix();tires.setMatrixAt(tireIndex++,dummy.matrix);
        }
      }
    }
    tires.count=tireIndex;tires.instanceMatrix.needsUpdate=true;group.add(tires);

    // Layered Sarthe woodland beyond the safety fence. Three staggered rows
    // replace the sparse single tree line, while all trunks remain collision-aware.
    const scenicTrees=[];
    for(let sample=0,t=.085;t<.96;t+=.0055,sample++){
      if((t>.285&&t<.305)||(t>.425&&t<.445)||(t>.69&&t<.735))continue;
      for(const side of [-1,1])for(let row=0;row<3;row++){
        const clearance=22+row*16+(sample%3)*2.5;
        const along=((sample*3+row*5)%7-3)*2.1;
        const at=positionAtProfile(t,side,clearance,along);
        const variation=(sample*5+row*3)%8;
        scenicTrees.push({
          x:at.x,z:at.z,scale:.76+variation*.09,side,sample,row
        });
      }
    }
    const treeTrunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.18,.31,5.2,8),this.materials.trunk,scenicTrees.length);
    const treeCrowns=new THREE.InstancedMesh(new THREE.ConeGeometry(2.45,5.9,8),this.materials.foliage,scenicTrees.length*2);
    treeTrunks.name='le-mans-sarthe-pine-tree-trunks';
    treeCrowns.name='le-mans-sarthe-pine-tree-canopies';
    let crownIndex=0;
    scenicTrees.forEach((tree,index)=>{
      const yaw=((tree.sample+tree.row*2)%7)*.29;
      dummy.position.set(tree.x,2.6,tree.z);dummy.rotation.set(0,yaw,0);
      dummy.scale.set(tree.scale,tree.scale,tree.scale);dummy.updateMatrix();treeTrunks.setMatrixAt(index,dummy.matrix);
      dummy.position.set(tree.x,4.7*tree.scale,tree.z);dummy.scale.set(tree.scale,tree.scale,tree.scale);
      dummy.updateMatrix();treeCrowns.setMatrixAt(crownIndex,dummy.matrix);
      treeCrowns.setColorAt(crownIndex,new THREE.Color([0x294734,0x365b3c,0x496a43,0x2d5237][(tree.sample+tree.row)%4]));crownIndex++;
      dummy.position.set(tree.x,6.1*tree.scale,tree.z);dummy.scale.set(tree.scale*.72,tree.scale*.72,tree.scale*.72);
      dummy.updateMatrix();treeCrowns.setMatrixAt(crownIndex,dummy.matrix);
      treeCrowns.setColorAt(crownIndex,new THREE.Color([0x31543a,0x3e6444,0x58734a,0x345c3c][(tree.sample+tree.row*2)%4]));crownIndex++;
      const extent=.7*tree.scale;
      this.trackColliders.push({minX:tree.x-extent,maxX:tree.x+extent,minZ:tree.z-extent,maxZ:tree.z+extent,type:'le-mans-sarthe-tree'});
    });
    treeCrowns.count=crownIndex;treeTrunks.instanceMatrix.needsUpdate=true;treeCrowns.instanceMatrix.needsUpdate=true;
    if(treeCrowns.instanceColor)treeCrowns.instanceColor.needsUpdate=true;
    treeTrunks.castShadow=true;treeCrowns.castShadow=false;treeCrowns.receiveShadow=true;
    group.add(treeTrunks,treeCrowns);

    for(const t of [.012,.062,.105]){
      const p=positionAtProfile(t,-1,31),tower=new THREE.Group();tower.name='le-mans-timing-and-service-tower';
      tower.position.set(p.x,0,p.z);tower.rotation.y=pointAt(t).yaw;
      const base=new THREE.Mesh(new THREE.BoxGeometry(9,8,8),this.materials.circuitConcrete);base.position.y=4;tower.add(base);
      const upper=new THREE.Mesh(new THREE.BoxGeometry(8.4,5.6,7.4),this.materials.circuitGlass);upper.position.y=10.8;tower.add(upper);
      const roof=new THREE.Mesh(new THREE.BoxGeometry(9.4,.45,8.2),this.materials.circuitRoof);roof.position.y=13.8;tower.add(roof);
      group.add(tower);
    }
  }

  addCircuitNightDetails(points,halfWidth){
    const group=this.trackGroup;
    if(!group)return;
    if(['alps','forest','desert'].includes(this.city)){
      const count=points.length*2;
      const posts=new THREE.InstancedMesh(new THREE.CylinderGeometry(.075,.105,1.18,7),this.materials.metal,count);
      const reflectors=new THREE.InstancedMesh(new THREE.BoxGeometry(.20,.30,.055),this.materials.trackGrid,count);
      posts.name='mountain-road-reflector-posts';
      reflectors.name='mountain-road-red-white-reflectors';
      const dummy=new THREE.Object3D();
      let index=0;
      points.forEach((entry,i)=>{
        for(const side of [-1,1]){
          const offset=halfWidth+7.0+(i%3)*1.0;
          const x=entry.point.x+entry.normal.x*side*offset;
          const z=entry.point.z+entry.normal.z*side*offset;
          dummy.position.set(x,.59,z);dummy.rotation.set(0,Math.atan2(-entry.tangent.z,entry.tangent.x),0);dummy.scale.set(1,1,1);dummy.updateMatrix();posts.setMatrixAt(index,dummy.matrix);
          dummy.position.set(x,.88,z);dummy.updateMatrix();reflectors.setMatrixAt(index,dummy.matrix);
          reflectors.setColorAt(index,index%2===0?new THREE.Color(0xe9e5df):new THREE.Color(0xd94a3f));
          index++;
          if(i%4===0){
            const extent=.18;
            this.trackColliders.push({minX:x-extent,maxX:x+extent,minZ:z-extent,maxZ:z+extent,type:'mountain-reflector'});
          }
        }
      });
      posts.count=index;reflectors.count=index;
      posts.instanceMatrix.needsUpdate=true;reflectors.instanceMatrix.needsUpdate=true;
      if(reflectors.instanceColor)reflectors.instanceColor.needsUpdate=true;
      group.add(posts,reflectors);
      return;
    }

    const warm=['paris','la','london','dubai','port','barcelona','rome'].includes(this.city);
    const accent=this.city==='neo'?0xff4de1:this.city==='seoul'?0x83cfff:warm?0xffd49a:0xc2ecff;
    const poleCount=points.length*2;
    const poleMaterial=new THREE.MeshStandardMaterial({color:0x26343b,metalness:.78,roughness:.36});
    const lampMaterial=new THREE.MeshBasicMaterial({color:accent});
    const poles=new THREE.InstancedMesh(new THREE.CylinderGeometry(.10,.15,8.6,8),poleMaterial,poleCount);
    const arms=new THREE.InstancedMesh(new THREE.BoxGeometry(2.65,.13,.16),poleMaterial,poleCount);
    const heads=new THREE.InstancedMesh(new THREE.BoxGeometry(1.45,.20,.78),poleMaterial,poleCount);
    const emitters=new THREE.InstancedMesh(new THREE.BoxGeometry(1.1,.055,.55),lampMaterial,poleCount);
    poles.name='trackside-streetlight-poles';
    arms.name='trackside-streetlight-overhangs';
    heads.name='trackside-led-lamp-heads';
    emitters.name='trackside-emissive-led-panels';
    const dummy=new THREE.Object3D();
    let index=0;
    points.forEach((entry,i)=>{
      for(const side of [-1,1]){
        const offset=halfWidth+14+(i%3)*1.6;
        const x=entry.point.x+entry.normal.x*side*offset;
        const z=entry.point.z+entry.normal.z*side*offset;
        const yaw=Math.atan2(-entry.tangent.z,entry.tangent.x)+Math.PI/2;
        dummy.position.set(x,4.3,z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();poles.setMatrixAt(index,dummy.matrix);
        dummy.position.set(x-entry.normal.x*side*1.08,8.24,z-entry.normal.z*side*1.08);dummy.rotation.set(0,yaw,0);dummy.updateMatrix();arms.setMatrixAt(index,dummy.matrix);
        dummy.position.set(x-entry.normal.x*side*2.15,8.16,z-entry.normal.z*side*2.15);dummy.updateMatrix();heads.setMatrixAt(index,dummy.matrix);
        dummy.position.set(x-entry.normal.x*side*2.15,8.045,z-entry.normal.z*side*2.15);dummy.scale.set(1,1,1);dummy.updateMatrix();emitters.setMatrixAt(index++,dummy.matrix);
        const extent=.24;
        this.trackColliders.push({minX:x-extent,maxX:x+extent,minZ:z-extent,maxZ:z+extent,type:'trackside-light-pole'});
      }
    });
    for(const mesh of [poles,arms,heads,emitters]){mesh.instanceMatrix.needsUpdate=true;group.add(mesh);}
  }

  addCircuitPitBuilding(curve,halfWidth){
    const group=this.trackGroup;
    if(!group)return;
    const pitTracks=new Set(['tsukuba-circuit','fuji-speedway','monaco-street-circuit','spa-francorchamps','tokyo-expressway','paris-ring','la-grand-prix','miami-bayside-gp','harbor-grand-prix','ebisu-east','newyork-midtown-day','barcelona-seafront-day','rome-historic-day','sydney-harbour-day','london-west-end-day','seoul-gangnam-day','dubai-marina-day']);
    if(!pitTracks.has(this.track))return;
    const point=curve.getPointAt(.035);
    const tangent=curve.getTangentAt(.035).normalize();
    const normal=new THREE.Vector3(-tangent.z,0,tangent.x);
    const center=point.clone().addScaledVector(normal,halfWidth+19).addScaledVector(tangent,-12);
    const building=new THREE.Group();
    building.name='night-race-pit-garage-building';
    building.position.set(center.x,0,center.z);
    building.rotation.y=Math.atan2(-tangent.z,tangent.x);
    const apron=new THREE.Mesh(new THREE.BoxGeometry(42,.10,17),this.materials.concrete);
    apron.position.set(0,.05,0);apron.receiveShadow=true;building.add(apron);
    const shell=new THREE.Mesh(new THREE.BoxGeometry(38,5.8,8.6),this.materials.concrete);
    shell.position.set(0,3.0,0);shell.castShadow=true;building.add(shell);
    const roof=new THREE.Mesh(new THREE.BoxGeometry(39,.42,9.3),this.materials.metal);
    roof.position.set(0,5.98,0);roof.castShadow=true;building.add(roof);
    const glazing=new THREE.Mesh(new THREE.BoxGeometry(36,1.0,.16),this.materials.shopGlass);
    glazing.position.set(0,5.05,4.38);building.add(glazing);
    const shutterGeo=new THREE.BoxGeometry(5.9,3.25,.18);
    for(let bay=0;bay<5;bay++){
      const x=-15.2+bay*7.6;
      const shutter=new THREE.Mesh(shutterGeo,this.materials.black);
      shutter.position.set(x,1.82,4.4);building.add(shutter);
      const frame=new THREE.Mesh(new THREE.BoxGeometry(6.12,3.42,.12),this.materials.portSafetyYellow);
      frame.position.set(x,1.82,4.31);building.add(frame);
      const light=new THREE.Mesh(new THREE.BoxGeometry(1.1,.10,.15),this.materials.cityNeon);
      light.position.set(x,3.65,4.48);building.add(light);
    }
    const boardCanvas=document.createElement('canvas');boardCanvas.width=768;boardCanvas.height=128;
    const ctx=boardCanvas.getContext('2d');
    const gradient=ctx.createLinearGradient(0,0,768,0);
    gradient.addColorStop(0,'#08151e');gradient.addColorStop(.5,'#183b4a');gradient.addColorStop(1,'#08151e');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,768,128);
    ctx.fillStyle='#56dce7';ctx.fillRect(0,0,12,128);ctx.fillRect(756,0,12,128);
    ctx.fillStyle='#f2f8fb';ctx.font='900 48px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText('PIT LANE  /  TECHNICAL SERVICE',384,65);
    const boardTexture=new THREE.CanvasTexture(boardCanvas);boardTexture.colorSpace=THREE.SRGBColorSpace;
    const board=new THREE.Mesh(new THREE.PlaneGeometry(13,.95),new THREE.MeshBasicMaterial({map:boardTexture,toneMapped:false,side:THREE.DoubleSide}));
    board.position.set(0,6.65,4.62);building.add(board);
    for(const sideSign of [-1,1]){
      const lamp=new THREE.Mesh(new THREE.BoxGeometry(.18,1.1,.18),this.materials.metal);
      lamp.position.set(sideSign*18.6,6.1,-3.2);building.add(lamp);
      const glow=new THREE.Mesh(new THREE.BoxGeometry(.65,.12,.52),this.materials.cityNeon);
      glow.position.set(sideSign*18.6,6.62,-3.2);building.add(glow);
    }
    group.add(building);
    const tangentExtent=21,normalExtent=5;
    const extentX=Math.abs(tangent.x)*tangentExtent+Math.abs(normal.x)*normalExtent;
    const extentZ=Math.abs(tangent.z)*tangentExtent+Math.abs(normal.z)*normalExtent;
    this.trackColliders.push({minX:center.x-extentX,maxX:center.x+extentX,minZ:center.z-extentZ,maxZ:center.z+extentZ,type:'pit-building'});
  }

  addTrackDetails(chunk) {
    const hasTrack=this.mode==='circuit'||this.mode==='drift';
    if(!hasTrack)return;
    const {group}=chunk;
    const dummy=new THREE.Object3D();

    if(this.mode==='circuit'){
      if(!this.trackLayoutBuilt)this.addCircuitLayout(chunk);
      return;
    }

    // Freestyle drift sectors retain local apex markers as the city streams around the player.
    const kerbCount=24;
    const kerbs=new THREE.InstancedMesh(this.geos.trackKerb,this.materials.trackKerb,kerbCount);
    kerbs.name='drift-zone-apex-markers';
    let index=0;
    for(const sx of [-1,1])for(const sz of [-1,1]){
      for(let segment=0;segment<6;segment++){
        const t=segment/5;
        const x=sx*(5.6+t*3.8);
        const z=sz*(10.4-t*3.8);
        dummy.position.set(x,.105,z);
        dummy.rotation.y=sx===sz?Math.PI*.25:-Math.PI*.25;
        dummy.scale.set(1,1,1);
        dummy.updateMatrix();
        kerbs.setMatrixAt(index,dummy.matrix);
        kerbs.setColorAt(index,segment%2===0?new THREE.Color(0xe9e5df):new THREE.Color(0xd94a3f));
        index++;
      }
    }
    kerbs.instanceMatrix.needsUpdate=true;
    if(kerbs.instanceColor)kerbs.instanceColor.needsUpdate=true;
    group.add(kerbs);
  }

  addStreetFurniture(chunk, rnd) {
    if (this.city === 'alps') { if(this.mode!=='circuit')this.addAlpineRoadside(chunk,rnd); return; }
    if (this.mode === 'circuit' && ['forest', 'desert'].includes(this.city)) return;
    const { group, gx, gz, colliders } = chunk;
    if(this.city==='port'){
      const dummy=new THREE.Object3D();
      const positions=[[-48,-44],[-48,44],[48,-44],[48,44],[-8,-52],[8,52]];
      const poles=new THREE.InstancedMesh(new THREE.CylinderGeometry(.13,.22,12,8),this.materials.metal,positions.length);
      const heads=new THREE.InstancedMesh(new THREE.BoxGeometry(1.05,.22,.54),this.materials.portSafetyYellow,positions.length);
      positions.forEach(([x,z],i)=>{
        dummy.position.set(x,6,z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();poles.setMatrixAt(i,dummy.matrix);
        dummy.position.set(x+.38,12.12,z);dummy.updateMatrix();heads.setMatrixAt(i,dummy.matrix);
        colliders.push({minX:gx*CHUNK+x-.24,maxX:gx*CHUNK+x+.24,minZ:gz*CHUNK+z-.24,maxZ:gz*CHUNK+z+.24,type:'port-floodlight'});
      });
      poles.instanceMatrix.needsUpdate=true;heads.instanceMatrix.needsUpdate=true;group.add(poles,heads);
      const bollards=new THREE.InstancedMesh(this.geos.bollard,this.materials.portSafetyYellow,16);
      let bollardIndex=0;
      for(const side of [-1,1])for(let along=-3;along<=3;along++){
        dummy.position.set(side*14.5,.58,along*6);dummy.updateMatrix();bollards.setMatrixAt(bollardIndex++,dummy.matrix);
      }
      bollards.count=bollardIndex;bollards.instanceMatrix.needsUpdate=true;group.add(bollards);
      return;
    }
    const dummy = new THREE.Object3D();
    // Street lamps with visible LED heads. Instanced poles/head keep draw calls low.
    const lampPositions = [];
    for (const s of [-1, 1]) for (const t of [-1, 1]) lampPositions.push([s * 17.8, 0, t * 17.8]);
    for (let p = -45; p <= 45; p += 30) { lampPositions.push([p, 0, -17.8], [p, 0, 17.8], [-17.8, 0, p], [17.8, 0, p]); }
    const poles = new THREE.InstancedMesh(this.geos.lampPole, this.materials.metal, lampPositions.length);
    const heads = new THREE.InstancedMesh(this.geos.lampHead, this.materials.metal, lampPositions.length);
    const emissive = new THREE.MeshBasicMaterial({ color: 0xffdb9c });
    const glows = new THREE.InstancedMesh(this.geos.lampGlow, emissive, lampPositions.length);
    const beams = new THREE.InstancedMesh(this.geos.lampBeam, this.materials.volumetric, lampPositions.length);
    const softBeams = new THREE.InstancedMesh(this.geos.lampBeam, this.materials.volumetricSoft, lampPositions.length);
    beams.name = 'volumetric-street-light-beams';
    softBeams.name = 'volumetric-street-light-soft-scatter';
    softBeams.visible = this.profile.name !== 'ÉCONOMIE';
    lampPositions.forEach((v, i) => {
      dummy.position.set(v[0], 3.65, v[2]); dummy.updateMatrix(); poles.setMatrixAt(i, dummy.matrix);
      dummy.position.set(v[0] + 0.28, 7.25, v[2]); dummy.rotation.z = -0.08; dummy.updateMatrix(); heads.setMatrixAt(i, dummy.matrix);
      dummy.position.set(v[0] + .28, 7.12, v[2]); dummy.scale.set(1, .6, 1); dummy.updateMatrix(); glows.setMatrixAt(i, dummy.matrix); dummy.scale.set(1,1,1);
      dummy.position.set(v[0] + .28, 3.45, v[2]); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); beams.setMatrixAt(i, dummy.matrix);
      dummy.position.set(v[0] + .28, 3.65, v[2]); dummy.scale.set(1.58, 1.08, 1.58); dummy.updateMatrix(); softBeams.setMatrixAt(i, dummy.matrix); dummy.scale.set(1, 1, 1);
    });
    beams.instanceMatrix.needsUpdate = true;
    softBeams.instanceMatrix.needsUpdate = true;
    group.add(poles, heads, glows, beams, softBeams);
    chunk.streetLightBeams = beams;
    chunk.streetLightSoftBeams = softBeams;
    // Thin steel poles are collision solids; the glow cone itself is not.
    lampPositions.forEach(([x, , z]) => colliders.push({
      minX: gx * CHUNK + x - 0.14, maxX: gx * CHUNK + x + 0.14,
      minZ: gz * CHUNK + z - 0.14, maxZ: gz * CHUNK + z + 0.14,
      type: 'street-lamp',
    }));
    // Real-world-inspired tree silhouettes: palms for Los Angeles, broadleaf street trees elsewhere.
    const treePositions = [];
    for (const side of [-1, 1]) {
      for (let p = -48; p <= 48; p += 24) {
        treePositions.push([side * 20.5, 0, p + (rnd() - .5) * 4]);
        treePositions.push([p + (rnd() - .5) * 4, 0, side * 20.5]);
      }
    }
    if (this.city === 'la' || this.city === 'dubai') {
      const trunks = new THREE.InstancedMesh(this.geos.palmTrunk, this.materials.trunk, treePositions.length);
      const leaves = new THREE.InstancedMesh(this.geos.palmLeaf, this.materials.foliage, treePositions.length * 7);
      let leafIndex = 0;
      treePositions.forEach((position, palmIndex) => {
        dummy.position.set(position[0], 3.7, position[2]);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        trunks.setMatrixAt(palmIndex, dummy.matrix);
        for (let frond = 0; frond < 7; frond++) {
          const angle = frond / 7 * Math.PI * 2;
          dummy.position.set(position[0] + Math.cos(angle) * 1.45, 7.0 - (frond % 2) * .12, position[2] + Math.sin(angle) * 1.45);
          dummy.rotation.set(-.18, -angle, .22);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          leaves.setMatrixAt(leafIndex++, dummy.matrix);
        }
      });
      trunks.instanceMatrix.needsUpdate = true;
      leaves.instanceMatrix.needsUpdate = true;
      group.add(trunks, leaves);
    } else {
      const trunks = new THREE.InstancedMesh(this.geos.treeTrunk, this.materials.trunk, treePositions.length);
      const crowns = new THREE.InstancedMesh(this.geos.treeCrown, this.materials.foliage, treePositions.length);
      treePositions.forEach((v, i) => {
        dummy.position.set(v[0], 1.65, v[2]); dummy.scale.set(1, .9 + rnd() * .5, 1); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
        dummy.position.set(v[0], 4.0 + rnd() * .6, v[2]); dummy.scale.set(.85 + rnd() * .45, .8 + rnd() * .5, .85 + rnd() * .4); dummy.updateMatrix(); crowns.setMatrixAt(i, dummy.matrix);
      });
      trunks.instanceMatrix.needsUpdate = true;
      crowns.instanceMatrix.needsUpdate = true;
      group.add(trunks, crowns);
    }
    // Short bollards near crossings.
    const bollards = new THREE.InstancedMesh(this.geos.bollard, this.materials.black, 32);
    let bi = 0;
    for (const s of [-1, 1]) for (let p = -8; p <= 8; p += 4) {
      dummy.position.set(s * 11.6, .58, p); dummy.updateMatrix(); bollards.setMatrixAt(bi++, dummy.matrix);
      dummy.position.set(p, .58, s * 11.6); dummy.updateMatrix(); bollards.setMatrixAt(bi++, dummy.matrix);
    }
    group.add(bollards);
    for (const side of [-1, 1]) for (let p = -8; p <= 8; p += 4) {
      colliders.push({ minX: gx * CHUNK + side * 11.6 - .16, maxX: gx * CHUNK + side * 11.6 + .16, minZ: gz * CHUNK + p - .16, maxZ: gz * CHUNK + p + .16, type: 'bollard' });
      colliders.push({ minX: gx * CHUNK + p - .16, maxX: gx * CHUNK + p + .16, minZ: gz * CHUNK + side * 11.6 - .16, maxZ: gz * CHUNK + side * 11.6 + .16, type: 'bollard' });
    }
    // Park seating and bins at the street corners; imported CC0 props can replace these lightweight fallbacks.
    chunk.benchSlots = [];
    chunk.binSlots = [];
    for (let i = 0; i < 4; i++) {
      const sx = (i % 2 ? 1 : -1) * (22 + rnd() * 4), sz = (i < 2 ? 1 : -1) * (22 + rnd() * 4);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.1, .15, .55), this.materials.trunk); bench.position.set(sx, .62, sz); bench.rotation.y = rnd() * Math.PI; group.add(bench);
      const bin = new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,.8,10), this.materials.metal); bin.position.set(sx + 1.7, .55, sz); group.add(bin);
      const benchCollider = { minX: gx * CHUNK + sx - 1.05, maxX: gx * CHUNK + sx + 1.05, minZ: gz * CHUNK + sz - .32, maxZ: gz * CHUNK + sz + .32, type: 'bench' };
      const binCollider = { minX: gx * CHUNK + sx + 1.42, maxX: gx * CHUNK + sx + 1.98, minZ: gz * CHUNK + sz - .28, maxZ: gz * CHUNK + sz + .28, type: 'street-bin' };
      colliders.push(benchCollider, binCollider);
      chunk.benchSlots.push({ fallback: bench, collider: benchCollider, detailed: false });
      chunk.binSlots.push({ fallback: bin, collider: binCollider, detailed: false });
    }
    // Add colliders to tree trunks and street bollards, not to foliage.
    treePositions.forEach((p) => colliders.push({ minX: gx * CHUNK + p[0] - .35, maxX: gx * CHUNK + p[0] + .35, minZ: gz * CHUNK + p[2] - .35, maxZ: gz * CHUNK + p[2] + .35, type: 'tree' }));
  }

  addConstruction(chunk, rnd) {
    if (rnd() > 0.34) return;
    const { group, gx, gz, colliders } = chunk;
    const bx = (rnd() > .5 ? 1 : -1) * (38 + rnd() * 5), bz = (rnd() > .5 ? 1 : -1) * (38 + rnd() * 5);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(24, .12, 26), this.materials.constructionGround); floor.position.set(bx, .08, bz); group.add(floor);
    const fallbackProps = new THREE.Group(); fallbackProps.name = 'construction-props-fallback'; group.add(fallbackProps);
    chunk.constructionSite = { bx, bz, fallbackGroup: fallbackProps, fallbackBarriers: [], assetGroup: null, assetApplied: false };
    // Ramp: sloped triangular support with a grippy top surface and edge rails.
    const rampGeo = new THREE.BoxGeometry(7.5, .42, 10.5);
    const ramp = new THREE.Mesh(rampGeo, this.materials.construction); ramp.position.set(bx, 1.15, bz - 1.5); ramp.rotation.x = -0.20; ramp.castShadow = true; group.add(ramp);
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(.18, .45, 10.5), this.materials.metal); rail.position.set(bx + side * 3.7, 1.6, bz - 1.5); rail.rotation.x = -.20; group.add(rail);
    }
    for (let i = 0; i < 6; i++) {
      const barrier = new THREE.Mesh(this.geos.barrier, i % 2 ? this.materials.construction : this.materials.red);
      barrier.position.set(bx - 11.5 + i * 4.6, .58, bz + 12); fallbackProps.add(barrier);
      chunk.constructionSite.fallbackBarriers.push(barrier);
      colliders.push({ minX: gx * CHUNK + barrier.position.x - 1.25, maxX: gx * CHUNK + barrier.position.x + 1.25, minZ: gz * CHUNK + barrier.position.z - .5, maxZ: gz * CHUNK + barrier.position.z + .5, type: 'barrier' });
    }
    const coneCount = 8; const cones = new THREE.InstancedMesh(this.geos.cone, this.materials.construction, coneCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < coneCount; i++) { dummy.position.set(bx - 9 + i * 2.6, .37, bz + 8); dummy.updateMatrix(); cones.setMatrixAt(i, dummy.matrix); }
    fallbackProps.add(cones);
    colliders.push({ minX: gx * CHUNK + bx - 4.2, maxX: gx * CHUNK + bx + 4.2, minZ: gz * CHUNK + bz - 7, maxZ: gz * CHUNK + bz + 6, type: 'ramp' });
    this.applyConstructionAsset(chunk);
  }

  addParkedCars(chunk, rnd) {
    const { group, gx, gz, colliders } = chunk;
    chunk.parkedCarSlots = [];
    for (let i = 0; i < 3; i++) {
      const axis = rnd() > .5;
      const pos = axis ? [((rnd() > .5 ? 1 : -1) * 18.2), 0, -43 + rnd() * 86] : [-43 + rnd() * 86, 0, ((rnd() > .5 ? 1 : -1) * 18.2)];
      const yaw = axis ? Math.PI / 2 : 0;
      const color = [0x293f50, 0x687078, 0x8d2826, 0xc3c8c9, 0x172b32][Math.floor(rnd() * 5)];
      const paint = new THREE.MeshStandardMaterial({ color, metalness: .68, roughness: .28 });
      const car = new THREE.Group();
      const body = new THREE.Mesh(this.geos.carBody, paint); body.position.y = .82; car.add(body);
      const cab = new THREE.Mesh(this.geos.carCabin, this.materials.glass); cab.position.set(0, 1.43, -.15); car.add(cab);
      for (const sx of [-1,1]) for (const sz of [-1,1]) { const tire = new THREE.Mesh(this.geos.tire, this.materials.black); tire.rotation.z = Math.PI/2; tire.position.set(sx*.9,.4,sz*1.25); car.add(tire); }
      car.position.set(pos[0],0,pos[2]); car.rotation.y = yaw; group.add(car);
      chunk.parkedCarSlots.push({ fallback: car, index: i, detailed: false });
      colliders.push({ minX: gx * CHUNK + pos[0] - 1.05, maxX: gx * CHUNK + pos[0] + 1.05, minZ: gz * CHUNK + pos[2] - 2.25, maxZ: gz * CHUNK + pos[2] + 2.25, type: 'parked-car' });
    }
  }

  addTrafficSignals(chunk) {
    const { group } = chunk;
    const positions = [[-10.8, -10.8], [10.8, -10.8], [-10.8, 10.8], [10.8, 10.8]];
    positions.forEach(([x,z], i) => {
      const pole = new THREE.Mesh(this.geos.trafficPole, this.materials.metal); pole.position.set(x,2.35,z); group.add(pole);
      const box = new THREE.Mesh(this.geos.trafficBox, this.materials.black); box.position.set(x + (x > 0 ? -.25 : .25), 4.3, z); group.add(box);
      for (let j = 0; j < 3; j++) {
        const mat = new THREE.MeshBasicMaterial({ color: [0x30e078, 0xf4ca45, 0xef403b][j] });
        const light = new THREE.Mesh(new THREE.SphereGeometry(.115, 10, 8), mat); light.position.set(box.position.x, 4.65 - j*.34, z + .22); group.add(light);
      }
    });
  }

  createRain() {
    const count = this.profile.name === 'ULTRA' ? 1800 : this.profile.name === 'ÉLEVÉ' ? 1300 : this.profile.name === 'ÉQUILIBRÉ' ? 650 : 260;
    const positions = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const offset = i * 6;
      const x = (Math.random() - .5) * 95;
      const y = Math.random() * 35;
      const z = (Math.random() - .5) * 95;
      positions[offset] = x; positions[offset + 1] = y; positions[offset + 2] = z;
      positions[offset + 3] = x + .12; positions[offset + 4] = y - .78; positions[offset + 5] = z + .035;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xb9d8ee, transparent: true, opacity: .36, depthWrite: false });
    const streaks = new THREE.LineSegments(geo, mat);
    streaks.name = 'cinematic-rain-streaks';
    streaks.frustumCulled = false;
    this.scene.add(streaks);
    return streaks;
  }

  update(dt, state, time, weather) {
    // Do not expand the streaming ring while the initial playable sector is
    // still being built. After ready, neighbouring sectors arrive gradually.
    if (this.ready) this.updateAround(state.x, state.z);
    // Runtime sectors are expensive to build. Spread them across time instead of
    // building one on every rendered frame, while prepareInitialArea keeps its
    // progress-yielded initial loading path unchanged.
    this.chunkProcessClock += dt;
    const chunkInterval = this.profile.name === 'ÉCONOMIE' ? 0.105 : this.profile.name === 'ULTRA' ? 0.045 : 0.065;
    if (this.chunkProcessClock >= chunkInterval) {
      this.chunkProcessClock %= chunkInterval;
      this.processChunkQueue(1);
    }
    this.pedestrians?.update(dt, state.x, state.z);
    if(this.lastWeatherApplied!==weather){
      const wetRoadFactor=weather==='rain'?1:0;this.rain.visible=wetRoadFactor>0;
      for(const [material,dryRoughness,wetRoughness,dryClearcoat] of [
        [this.materials.asphalt,0.88,0.22,0.12],
        [this.materials.asphaltAlt,0.84,0.20,0.16],
      ]){
        material.roughness=THREE.MathUtils.lerp(dryRoughness,wetRoughness,wetRoadFactor);
        material.clearcoat=THREE.MathUtils.lerp(dryClearcoat,0.98,wetRoadFactor);
        material.clearcoatRoughness=THREE.MathUtils.lerp(0.52,0.06,wetRoadFactor);
      }
      this.materials.puddle.opacity=wetRoadFactor?0.68:0;
      this.rain.material.opacity=wetRoadFactor?0.36:0;
      this.lastWeatherApplied=weather;
    }
    this.environmentClock+=dt;
    if(this.environmentClock>=.12){
      this.environmentClock%=.12;
      const nightFactor=Math.pow(1-Math.max(0,Math.sin((time-6)/24*Math.PI*2)),0.82);
      if(Math.abs(nightFactor-this.lastNightFactor)>.012){
        this.materials.volumetric.opacity=this.profile.name==='ÉCONOMIE'?0:0.018+nightFactor*0.048;
        this.materials.volumetricSoft.opacity=this.profile.name==='ÉCONOMIE'?0:0.006+nightFactor*0.018;
        this.materials.windowLit.emissiveIntensity=0.045+nightFactor*0.92;
        this.materials.roadReflector.emissiveIntensity=0.10+nightFactor*0.48;
        this.materials.cityNeon.emissiveIntensity=(this.profile.name==='ÉCONOMIE'?1.05:2.15)*nightFactor;
        this.lastNightFactor=nightFactor;
      }
    }
    if (this.rain.visible) {
      const positions = this.rain.geometry.attributes.position.array;
      const count = positions.length / 6;
      for (let i = 0; i < count; i++) {
        const offset = i * 6;
        let x = positions[offset];
        let y = positions[offset + 1] - 27 * dt;
        let z = positions[offset + 2];
        if (y < 0) {
          x = (Math.random() - .5) * 90;
          y = 25 + Math.random() * 10;
          z = (Math.random() - .5) * 90;
        }
        positions[offset] = x; positions[offset + 1] = y; positions[offset + 2] = z;
        positions[offset + 3] = x + .12; positions[offset + 4] = y - .78; positions[offset + 5] = z + .035;
      }
      this.rain.geometry.attributes.position.needsUpdate = true;
      this.rain.position.set(state.x, 0, state.z);
    }
  }

  rebuildColliders() { this.colliders = [...(this.trackColliders ?? [])]; for (const chunk of this.chunks.values()) this.colliders.push(...chunk.colliders); }

  resolveCollision(state, radius = 1.15) {
    return resolveAABBCollision(state, this.colliders, radius);
  }

  drawMap(ctx, state, large = false) {
    const w=ctx.canvas.width,h=ctx.canvas.height;
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle='#0b1821';ctx.fillRect(0,0,w,h);
    const scale=large?1.15:0.36, cx=w/2,cy=h/2;

    if (this.mode === 'circuit') {
      const track=TRACKS[this.track]??TRACKS['tokyo-expressway'];
      const layoutScale=getTrackWorldScale(track);
      const route=track.points.map(([x,z])=>[x*layoutScale,z*layoutScale]);
      ctx.strokeStyle='#65747a';ctx.lineWidth=large?15:6;ctx.lineCap='round';
      ctx.beginPath();
      route.forEach(([x,z],i)=>{const px=cx+(x-state.x)*scale,py=cy+(z-state.z)*scale;if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);});
      if(track.closed)ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle='#e65d50';ctx.lineWidth=large?3:1.6;
      ctx.beginPath();
      route.forEach(([x,z],i)=>{const px=cx+(x-state.x)*scale,py=cy+(z-state.z)*scale;if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);});
      if(track.closed)ctx.closePath();
      ctx.stroke();
    } else if (this.city === 'alps') {
      // The mountain map follows the actual winding road instead of drawing an urban grid.
      const range = h / scale * 0.52;
      ctx.strokeStyle='#65747a';ctx.lineWidth=large?17:7;ctx.lineCap='round';
      ctx.beginPath();
      for(let z=state.z-range;z<=state.z+range;z+=4){
        const x=alpineRoadCenter(z);
        const px=cx+(x-state.x)*scale;
        const py=cy+(z-state.z)*scale;
        if(z===state.z-range)ctx.moveTo(px,py);else ctx.lineTo(px,py);
      }
      ctx.stroke();
      ctx.strokeStyle='#e7e2cf';ctx.lineWidth=large?2.5:1.2;
      ctx.beginPath();
      for(let z=state.z-range;z<=state.z+range;z+=4){
        const px=cx+(alpineRoadCenter(z)-state.x)*scale;
        const py=cy+(z-state.z)*scale;
        if(z===state.z-range)ctx.moveTo(px,py);else ctx.lineTo(px,py);
      }
      ctx.stroke();
    } else {
      ctx.strokeStyle='#405361';ctx.lineWidth=large?12:5;
      for(let i=-6;i<=6;i++){
        ctx.beginPath();ctx.moveTo(cx+i*CHUNK*scale,0);ctx.lineTo(cx+i*CHUNK*scale,h);ctx.stroke();
        ctx.beginPath();ctx.moveTo(0,cy+i*CHUNK*scale);ctx.lineTo(w,cy+i*CHUNK*scale);ctx.stroke();
      }
      ctx.strokeStyle='#a1b3bc';ctx.lineWidth=1;
      for(let i=-6;i<=6;i++){
        ctx.beginPath();ctx.moveTo(cx+i*CHUNK*scale,0);ctx.lineTo(cx+i*CHUNK*scale,h);ctx.stroke();
        ctx.beginPath();ctx.moveTo(0,cy+i*CHUNK*scale);ctx.lineTo(w,cy+i*CHUNK*scale);ctx.stroke();
      }
    }

    ctx.fillStyle='#ffb35a';
    for(const obstacle of this.colliders){
      const x=obstacle.minX-state.x,y=obstacle.minZ-state.z;
      ctx.fillRect(cx+x*scale,cy+y*scale,Math.max(3,(obstacle.maxX-obstacle.minX)*scale),Math.max(3,(obstacle.maxZ-obstacle.minZ)*scale));
    }
    ctx.save();ctx.translate(cx,cy);ctx.rotate(state.yaw);ctx.fillStyle='#2bd9e8';ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(7,8);ctx.lineTo(0,5);ctx.lineTo(-7,8);ctx.closePath();ctx.fill();ctx.restore();
  }

  disposeChunk(chunk) {
    this.scene.remove(chunk.group);
    chunk.group.traverse((o)=>{ const renderable=o.isMesh||o.isLine||o.isLineSegments; if(renderable && o.geometry && !o.userData.assetShared && !Object.values(this.geos).includes(o.geometry)) o.geometry.dispose(); if(renderable && o.material && !o.userData.assetShared && !Object.values(this.materials).includes(o.material)){ if(Array.isArray(o.material))o.material.forEach(m=>{m.map?.dispose();m.dispose();}); else {o.material.map?.dispose();o.material.dispose();} } });
  }

  dispose() {
    this.disposed = true;
    this.ready = false;
    if (this.trackGroup) {
      const sharedGeometries = new Set(Object.values(this.geos));
      const sharedMaterials = new Set(Object.values(this.materials));
      const geometries = new Set(), materials = new Set(), textures = new Set();
      this.trackGroup.traverse(object => {
        if (object.geometry && !sharedGeometries.has(object.geometry)) geometries.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          if (!material || sharedMaterials.has(material)) continue;
          materials.add(material);
          for (const key of ['map','normalMap','roughnessMap','metalnessMap','emissiveMap']) if (material[key]) textures.add(material[key]);
        }
      });
      this.scene.remove(this.trackGroup);
      geometries.forEach(geometry => geometry.dispose());
      materials.forEach(material => material.dispose());
      textures.forEach(texture => texture.dispose());
      this.trackGroup = null;
      this.trackColliders = [];
    }
    for (const chunk of this.chunks.values()) this.disposeChunk(chunk);
    this.chunks.clear();
    this.pedestrians?.dispose();
    this.scene.remove(this.rain);
    this.rain.geometry?.dispose();
    this.rain.material?.dispose();
    this.softTexture.dispose();
    Object.values(this.materials).forEach(m=>m.dispose());
    this.pbrMaps?.forEach(m=>m.dispose());
    this.facadeTextures?.forEach(texture => texture.dispose());
    this.externalPbrTextures?.forEach(texture => texture.dispose());
    if (this.constructionTemplate) this.disposeAssetScene(this.constructionTemplate);
    for (const template of this.detailTemplates.values()) this.disposeAssetScene(template);
    this.detailTemplates.clear();
    Object.values(this.geos).forEach(g=>g.dispose());
  }
}

