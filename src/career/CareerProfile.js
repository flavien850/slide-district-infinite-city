const STORAGE_KEY = 'slide-district-career-v1';
export const STARTING_CREDITS = 25000;

export function createDefaultCareerProfile() {
  return {version:1,credits:STARTING_CREDITS,sessions:0,totalScore:0,bestScore:0,bestCombo:1,totalDistance:0,lastReward:0,selectedCar:'sports',ownedCars:['sports'],selectedMode:'freestyle',selectedTrack:'shinjuku-real'};
}

export function normalizeCareerProfile(value) {
  const base=createDefaultCareerProfile();
  if(!value||typeof value!=='object'||Array.isArray(value))return base;
  const number=(input,fallback,min=0,max=1e12)=>{const n=Number(input);return Number.isFinite(n)?Math.min(max,Math.max(min,n)):fallback;};
  const owned=Array.isArray(value.ownedCars)?[...new Set(value.ownedCars.filter(id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,32}$/.test(id)))]:base.ownedCars;
  if(!owned.includes('sports'))owned.unshift('sports');
  return {
    ...base,
    credits:number(value.credits,base.credits,0,999999999),
    sessions:Math.floor(number(value.sessions,0,0,1e7)),
    totalScore:number(value.totalScore,0),
    bestScore:number(value.bestScore,0),
    bestCombo:number(value.bestCombo,1,1,99),
    totalDistance:number(value.totalDistance,0),
    lastReward:number(value.lastReward,0,0,999999),
    ownedCars:owned,
    selectedCar:typeof value.selectedCar==='string'&&owned.includes(value.selectedCar)?value.selectedCar:'sports',
    selectedMode:['freestyle','campaign','openworld','highway'].includes(value.selectedMode)?value.selectedMode:'freestyle',
    selectedTrack:typeof value.selectedTrack==='string'?value.selectedTrack:'shinjuku-real',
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

export function calculateSessionReward({score=0,combo=1,checkpoints=0,mode='freestyle',elapsedSeconds=0}={}) {
  const safeScore=Math.max(0,Number.isFinite(Number(score))?Number(score):0);
  const safeCombo=Math.min(10,Math.max(1,Number.isFinite(Number(combo))?Number(combo):1));
  const safeCheckpoints=Math.max(0,Math.floor(Number(checkpoints)||0));
  const timeBonus=Math.min(250,Math.floor(Math.max(0,Number(elapsedSeconds)||0)/30)*10);
  const modeBonus=mode==='campaign'?350:mode==='highway'?180:mode==='openworld'?120:100;
  return Math.max(100,Math.floor(safeScore/110)+Math.floor((safeCombo-1)*110)+safeCheckpoints*220+timeBonus+modeBonus);
}
