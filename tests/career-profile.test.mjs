import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultCareerProfile, normalizeCareerProfile, loadCareerProfile, saveCareerProfile,
  calculateSessionReward, calculateSessionRewardBreakdown, STARTING_CREDITS,
} from '../src/career/CareerProfile.js';

test('le profil de carrière démarre avec un portefeuille et une première voiture',()=>{
  const profile=createDefaultCareerProfile();
  assert.equal(profile.credits,STARTING_CREDITS);
  assert.ok(profile.ownedCars.includes('sports'));
  assert.equal(profile.sessions,0);
});

test('la sauvegarde locale restaure les crédits, les voitures et la sélection',()=>{
  const data=new Map();
  const storage={getItem:(key)=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
  const profile=createDefaultCareerProfile();
  profile.credits=41250;profile.sessions=8;profile.ownedCars.push('gt');profile.selectedCar='gt';
  assert.equal(saveCareerProfile(profile,storage),true);
  const loaded=loadCareerProfile(storage);
  assert.equal(loaded.credits,41250);
  assert.equal(loaded.sessions,8);
  assert.ok(loaded.ownedCars.includes('gt'));
  assert.equal(loaded.selectedCar,'gt');
});

test('les profils corrompus et les crédits négatifs sont normalisés',()=>{
  assert.equal(normalizeCareerProfile(null).credits,STARTING_CREDITS);
  const normalized=normalizeCareerProfile({credits:-500,ownedCars:['gt'],selectedCar:'not-owned'});
  assert.equal(normalized.credits,0);
  assert.ok(normalized.ownedCars.includes('sports'));
  assert.equal(normalized.selectedCar,'sports');
});

test('les récompenses augmentent avec le score, les combos et les secteurs',()=>{
  const base=calculateSessionReward({score:1000,combo:1,checkpoints:0});
  const advanced=calculateSessionReward({score:10000,combo:4,checkpoints:6,mode:'campaign',elapsedSeconds:180});
  assert.ok(base>=100);
  assert.ok(advanced>base);
});

test('le barème récompense séparément le drift, le combo, les secteurs et la durée',()=>{
  const base=calculateSessionReward({score:4500,combo:1,checkpoints:0,mode:'freestyle',elapsedSeconds:30,driftSeconds:15});
  const advanced=calculateSessionReward({score:45000,combo:8,checkpoints:6,mode:'campaign',elapsedSeconds:180,driftSeconds:70,completed:true});
  assert.ok(base>=100);
  assert.ok(advanced>base*5);
});

test('la décomposition des crédits est déterministe et plafonnée',()=>{
  const result=calculateSessionRewardBreakdown({score:45000,combo:8,checkpoints:6,mode:'campaign',elapsedSeconds:180,driftSeconds:70,completed:true});
  assert.equal(result.score,1000);
  assert.equal(result.sectors,2520);
  assert.equal(result.completion,900);
  assert.equal(result.total,result.score+result.combo+result.sectors+result.drift+result.time+result.mode+result.completion);
});

test('Drift Arena reste enregistré dans le profil et dispose d’une récompense dédiée',()=>{
  const profile=normalizeCareerProfile({selectedMode:'drift'});
  assert.equal(profile.selectedMode,'drift');
  const drift=calculateSessionRewardBreakdown({score:12000,combo:5,mode:'drift',driftSeconds:50});
  const practice=calculateSessionRewardBreakdown({score:12000,combo:5,mode:'freestyle',driftSeconds:50});
  assert.equal(drift.mode,300);
  assert.ok(drift.total>practice.total);
});

test('le profil conserve les packs de pièces, la stance et la finition des jantes',()=>{
  const data=new Map();
  const storage={getItem:(key)=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
  const profile=createDefaultCareerProfile();
  profile.credits=31500;
  profile.performanceTier='racing';
  profile.ownedUpgrades.push('racing');
  profile.stance={rideHeight:22,camber:-2.4,offset:13};
  profile.wheelStyle='turbofan';
  profile.rimColor='#d6d6d6';
  profile.spoilerStyle='time-attack';
  profile.exhaustStyle='titanium';
  assert.equal(saveCareerProfile(profile,storage),true);
  const loaded=loadCareerProfile(storage);
  assert.equal(loaded.performanceTier,'racing');
  assert.ok(loaded.ownedUpgrades.includes('racing'));
  assert.deepEqual(loaded.stance,{rideHeight:22,camber:-2.4,offset:13});
  assert.equal(loaded.wheelStyle,'turbofan');
  assert.equal(loaded.rimColor,'#d6d6d6');
  assert.equal(loaded.spoilerStyle,'time-attack');
  assert.equal(loaded.exhaustStyle,'titanium');
});
