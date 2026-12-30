const STORAGE_KEY = 'slide-district-career-v1';
export const STARTING_CREDITS = 25000;

export function createDefaultCareerProfile() {
  return {version:4,credits:STARTING_CREDITS,sessions:0,totalScore:0,bestScore:0,bestCombo:1,totalDistance:0,lastReward:0,lastScore:0,lastCombo:1,lastDriftSeconds:0,lastRewardBreakdown:{score:0,combo:0,sectors:0,drift:0,time:0,mode:0,completion:0,total:0},selectedCar:'sports',ownedCars:['sports'],selectedMode:'freestyle',selectedTrack:'shinjuku-real',performanceTier:'stock',ownedUpgrades:['stock'],stance:{rideHeight:0,camber:0,offset:0},wheelStyle:'multi-spoke',rimColor:'#aeb8c2',spoilerStyle:'factory',exhaustStyle:'factory'};
}

export function normalizeCareerProfile(value) {
  const base=createDefaultCareerProfile();
  if(!value||typeof value!=='object'||Array.isArray(value))return base;
  const number=(input,fallback,min=0,max=1e12)=>{const n=Number(input);return Number.isFinite(n)?Math.min(max,Math.max(min,n)):fallback;};
  const owned=Array.isArray(value.ownedCars)?[...new Set(value.ownedCars.filter(id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,32}$/.test(id)))]:base.ownedCars;
  if(!owned.includes('sports'))owned.unshift('sports');
  return {
    ...base,
    version:4,
    credits:number(value.credits,base.credits,0,999999999),
    sessions:Math.floor(number(value.sessions,0,0,1e7)),
    totalScore:number(value.totalScore,0),
    bestScore:number(value.bestScore,0),
    bestCombo:number(value.bestCombo,1,1,99),
    totalDistance:number(value.totalDistance,0),
    lastReward:number(value.lastReward,0,0,999999),
    lastScore:number(value.lastScore,0,0,1e15),
    lastCombo:number(value.lastCombo,1,1,99),
    lastDriftSeconds:number(value.lastDriftSeconds,0,0,1e9),
    lastRewardBreakdown:(()=>{const v=value.lastRewardBreakdown&&typeof value.lastRewardBreakdown==='object'?value.lastRewardBreakdown:{};return {score:number(v.score,0,0,999999),combo:number(v.combo,0,0,999999),sectors:number(v.sectors,0,0,999999),drift:number(v.drift,0,0,999999),time:number(v.time,0,0,999999),mode:number(v.mode,0,0,999999),completion:number(v.completion,0,0,999999),total:number(v.total,0,0,999999)};})(),
    ownedCars:owned,
    selectedCar:typeof value.selectedCar==='string'&&owned.includes(value.selectedCar)?value.selectedCar:'sports',
    selectedMode:['freestyle','campaign','race','drift','openworld','highway'].includes(value.selectedMode)?value.selectedMode:'freestyle',
    selectedTrack:typeof value.selectedTrack==='string'?value.selectedTrack:'shinjuku-real',
    performanceTier:['stock','street','sport','racing','ultra'].includes(value.performanceTier)&&Array.isArray(value.ownedUpgrades)&&value.ownedUpgrades.includes(value.performanceTier)?value.performanceTier:'stock',
    ownedUpgrades:Array.isArray(value.ownedUpgrades)?[...new Set(value.ownedUpgrades.filter(id=>['stock','street','sport','racing','ultra'].includes(id)))].concat(value.ownedUpgrades.includes('stock')?[]:['stock']):['stock'],
    stance:(()=>{const v=value.stance&&typeof value.stance==='object'?value.stance:{};return {rideHeight:number(v.rideHeight,0,-40,40),camber:number(v.camber,0,-5,5),offset:number(v.offset,0,-35,35)};})(),
    wheelStyle:['multi-spoke','turbofan','deep-dish'].includes(value.wheelStyle)?value.wheelStyle:'multi-spoke',
    rimColor:typeof value.rimColor==='string'&&/^#[0-9a-f]{6}$/i.test(value.rimColor)?value.rimColor:'#aeb8c2',
    spoilerStyle:['factory','ducktail','gt-wing','time-attack'].includes(value.spoilerStyle)?value.spoilerStyle:'factory',
    exhaustStyle:['factory','dual','quad','titanium'].includes(value.exhaustStyle)?value.exhaustStyle:'factory',
  };
}

export function loadCareerProfile(storage=globalThis.localStorage) {
  try {
    const raw=storage?.getItem(STORAGE_KEY);
    return raw?normalizeCareerProfile(JSON.parse(raw)):createDefaultCareerProfile();
  } catch { return createDefaultCareerProfile(); }
}

export function saveCareerProfile(profile,storage=globalThis.localStorage) {
  try {
    storage?.setItem(STORAGE_KEY,JSON.stringify(normalizeCareerProfile(profile)));
    return Boolean(storage);
  } catch { return false; }
}

export function calculateSessionRewardBreakdown({score=0,combo=1,checkpoints=0,mode='freestyle',elapsedSeconds=0,driftSeconds=0,completed=false}={}) {
  const safe=(value,fallback=0)=>Number.isFinite(Number(value))?Math.max(0,Number(value)):fallback;
  const safeScore=safe(score);
  const safeCombo=Math.min(8,Math.max(1,Number.isFinite(Number(combo))?Number(combo):1));
  const safeCheckpoints=Math.min(1000,Math.floor(safe(checkpoints)));
  const safeElapsed=Math.min(3600,safe(elapsedSeconds));
  const safeDrift=Math.min(3600,safe(driftSeconds));
  const scoreBonus=Math.floor(safeScore/45);
  const comboBonus=Math.floor((safeCombo-1)*95);
  const sectorBonus=safeCheckpoints*420;
  const driftBonus=Math.min(650,Math.floor(safeDrift*4));
  const timeBonus=Math.min(300,Math.floor(safeElapsed/60)*35);
  const modeBonus=mode==='race'?320:mode==='campaign'?275:mode==='drift'?300:mode==='highway'?225:mode==='openworld'?160:100;
  const completionBonus=completed?900:0;
  const total=Math.min(99999,Math.max(100,scoreBonus+comboBonus+sectorBonus+driftBonus+timeBonus+modeBonus+completionBonus));
  return {score:scoreBonus,combo:comboBonus,sectors:sectorBonus,drift:driftBonus,time:timeBonus,mode:modeBonus,completion:completionBonus,total};
}

export function calculateSessionReward(input={}) {
  return calculateSessionRewardBreakdown(input).total;
}
