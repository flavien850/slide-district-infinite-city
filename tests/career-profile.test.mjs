import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultCareerProfile, normalizeCareerProfile, loadCareerProfile, saveCareerProfile,
  calculateSessionReward, STARTING_CREDITS,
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
