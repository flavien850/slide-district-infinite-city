import test from 'node:test';
import assert from 'node:assert/strict';
import { createVehicleState, stepVehiclePhysics, integrateVehiclePosition, surfaceGrip, getWheelContactLayout, setVehicleWheelLayout, resolveBrakeAndReverse, mapSteeringInput, getAvailableEngineTorque } from '../src/vehicle/VehiclePhysics.js';

const run = (input, seconds = 4, surface = {}) => {
  const s = createVehicleState({ mass: 1320, maxTorque: 470, drive: 'RWD' });
  const dt = 1 / 120;
  for (let t = 0; t < seconds; t += dt) { stepVehiclePhysics(s, input, dt, surface); integrateVehiclePosition(s, dt); }
  return s;
};

test('la voiture accélère sans produire de valeurs non finies', () => {
  const s = run({ throttle: 1, steer: 0, brake: 0, handbrake: 0 }, 3);
  assert.ok(s.speed > 5, `vitesse attendue > 5 m/s, obtenue ${s.speed}`);
  assert.ok(Number.isFinite(s.rpm));
  assert.ok(s.wheelOmega.every(Number.isFinite));
});

test('le burn-out fait patiner les roues arrière', () => {
  const s = run({ throttle: 1, steer: 0, brake: 0, handbrake: .15 }, 1.25);
  assert.ok(Math.max(Math.abs(s.wheelSlipRatio[2]), Math.abs(s.wheelSlipRatio[3])) > .08);
});

test('le frein réduit la vitesse par rapport à une accélération constante', () => {
  const a = run({ throttle: 1, brake: 0, steer: 0, handbrake: 0 }, 3);
  const b = createVehicleState({ mass: 1320, maxTorque: 470, drive: 'RWD' });
  const dt = 1/120;
  for(let i=0;i<360;i++){stepVehiclePhysics(b,{throttle:1,brake:0,steer:0,handbrake:0},dt,{});integrateVehiclePosition(b,dt);}
  for(let i=0;i<180;i++){stepVehiclePhysics(b,{throttle:0,brake:1,steer:0,handbrake:0},dt,{});integrateVehiclePosition(b,dt);}
  assert.ok(b.speed < a.speed);
});

test('le frein à main relâche principalement l’essieu arrière', () => {
  const s = createVehicleState({ mass: 1320, maxTorque: 470, drive: 'RWD' });
  const dt=1/120;
  for(let i=0;i<240;i++){stepVehiclePhysics(s,{throttle:1,brake:0,steer:.25,handbrake:0},dt,{});integrateVehiclePosition(s,dt);}
  for(let i=0;i<60;i++){stepVehiclePhysics(s,{throttle:.65,brake:0,steer:.55,handbrake:1},dt,{});integrateVehiclePosition(s,dt);}
  assert.ok(s.wheelSlipAngle[2] !== 0 || s.wheelSlipRatio[2] !== 0);
});

test('les commandes gauche et droite produisent des rotations physiques dans le bon sens', () => {
  const leftSteer = mapSteeringInput({ left: true });
  const rightSteer = mapSteeringInput({ right: true });
  const left = run({ throttle: .8, steer: leftSteer, brake: 0, handbrake: 0 }, 3);
  const right = run({ throttle: .8, steer: rightSteer, brake: 0, handbrake: 0 }, 3);
  assert.ok(left.yaw < -.02, 'gauche doit produire une rotation négative');
  assert.ok(right.yaw > .02, 'droite doit produire une rotation positive');
  assert.ok(left.x < 0, 'gauche doit déplacer le véhicule vers la gauche');
  assert.ok(right.x > 0, 'droite doit déplacer le véhicule vers la droite');
});

test('une surface mouillée réduit le coefficient d’adhérence', () => {
  assert.ok(surfaceGrip('rain', 'sport') < surfaceGrip('dry', 'sport'));
});

test('température et usure des pneus restent dans leurs bornes', () => {
  const s = run({ throttle: 1, steer: .75, brake: 0, handbrake: .2 }, 8, { wetness: .25 });
  assert.ok(s.tyreTemperature.every(v => v >= 18 && v <= 155));
  assert.ok(s.tyreWear.every(v => v >= 0 && v <= 1));
});


test('la marche arrière utilise un couple signé et déplace réellement la voiture en arrière', () => {
  const s = run({ throttle: 0, reverse: 1, brake: 0, steer: 0, handbrake: 0 }, 3);
  assert.ok(s.reverseActive);
  assert.ok(s.forwardSpeed < -2, `vitesse arrière attendue, obtenue ${s.forwardSpeed}`);
  assert.ok(s.wheelOmega.some((omega) => omega < 0));
});


test('les positions des roues suivent l’empattement et la voie propres à chaque voiture', () => {
  const sports = getWheelContactLayout({ wheelbase: 2.64, track: 1.68 });
  const suv = getWheelContactLayout({ wheelbase: 2.91, track: 1.76 });
  assert.equal(sports.length, 4);
  assert.equal(suv.length, 4);
  assert.equal(sports[0].x, -0.84);
  assert.equal(sports[1].x, 0.84);
  assert.equal(sports[0].z, 1.32);
  assert.equal(sports[2].z, -1.32);
  assert.equal(suv[0].x, -0.88);
  assert.equal(suv[0].z, 1.455);
  assert.notEqual(sports[0].x, suv[0].x);
  assert.notEqual(sports[0].z, suv[0].z);
});


test('la physique prend les positions de roues exactes du modèle GLB mis à l’échelle', () => {
  const state = createVehicleState({ wheelbase: 2.64, track: 1.68 });
  const importedLayout = [
    { x: -0.75, z: 1.205 },
    { x:  0.75, z: 1.205 },
    { x: -0.75, z:-1.205 },
    { x:  0.75, z:-1.205 },
  ];
  assert.equal(setVehicleWheelLayout(state, importedLayout), true);
  assert.ok(Math.abs(state.wheelbase - 2.41) < 1e-8);
  assert.ok(Math.abs(state.track - 1.5) < 1e-8);
  const layout = getWheelContactLayout(state);
  assert.equal(layout[0].x, -0.75);
  assert.equal(layout[1].x, 0.75);
  assert.equal(layout[0].z, 1.205);
  assert.equal(layout[2].z, -1.205);
  assert.equal(setVehicleWheelLayout(state, [{ x: 0, z: 0 }]), false);
});


test('la marche arrière reste engagée à vitesse supérieure au seuil tant que S est maintenu', () => {
  const s = createVehicleState({ mass: 1320, maxTorque: 470, drive: 'RWD' });
  const dt = 1 / 120;
  for (let i = 0; i < 240; i++) {
    const mode = resolveBrakeAndReverse({ brake: 1, speed: s.speed, reverseActive: s.reverseActive });
    stepVehiclePhysics(s, { throttle: 0, brake: mode.brake, reverse: mode.reverse, steer: 0, handbrake: 0 }, dt, {});
    integrateVehiclePosition(s, dt);
  }
  assert.ok(s.reverseActive);
  assert.ok(s.forwardSpeed < -0.95, 'la voiture doit réellement accélérer en marche arrière');
});


test('la géométrie Ackermann braque davantage la roue intérieure', () => {
  const s = createVehicleState({ wheelbase: 2.64, track: 1.68 });
  const dt = 1 / 120;
  for (let i = 0; i < 48; i++) stepVehiclePhysics(s, { steer: 0.75 }, dt, {});
  assert.ok(s.wheelSteer[1] > s.wheelSteer[0], 'la roue avant droite est intérieure sur un braquage positif');
  assert.ok(s.wheelSteer[0] > 0 && s.wheelSteer[1] > 0);
});

test('le transfert latéral charge les pneus extérieurs au virage', () => {
  const s = createVehicleState();
  s.lastLatAccel = 3.2;
  stepVehiclePhysics(s, { steer: 0 }, 1 / 120, {});
  const leftLoad = s.wheelLoad[0] + s.wheelLoad[2];
  const rightLoad = s.wheelLoad[1] + s.wheelLoad[3];
  assert.ok(leftLoad > rightLoad, 'accélération latérale positive : transfert vers le côté gauche extérieur');
});

test('le différentiel autobloquant envoie davantage de couple à la roue qui tourne moins vite', () => {
  const s = createVehicleState({ drive: 'RWD', differentialLock: 0.9 });
  s.wheelOmega[2] = 8;
  s.wheelOmega[3] = 30;
  stepVehiclePhysics(s, { throttle: 0.8 }, 1 / 120, {});
  assert.ok(s.wheelDriveTorque[2] > s.wheelDriveTorque[3]);
});

test('un différentiel ouvert conserve un partage de couple symétrique', () => {
  const s = createVehicleState({ drive: 'RWD', differentialLock: 0 });
  s.wheelOmega[2] = 8;
  s.wheelOmega[3] = 30;
  stepVehiclePhysics(s, { throttle: 0.8 }, 1 / 120, {});
  assert.ok(Math.abs(s.wheelDriveTorque[2] - s.wheelDriveTorque[3]) < 1e-8);
});

test('l’ABS module le freinage quand une roue est proche du blocage', () => {
  const s = createVehicleState();
  s.vz = 18;
  s.wheelOmega = [0, 0, 0, 0];
  stepVehiclePhysics(s, { brake: 1 }, 1 / 120, {});
  assert.ok(s.wheelAbsFactor[0] < 0.6);
  assert.ok(s.wheelAbsFactor.every((value) => value >= 0.16 && value <= 1));
});

test('la puissance moteur limite le couple disponible au régime selon P = T × ω', () => {
  const rpm = 7200;
  const omega = rpm * Math.PI * 2 / 60;
  const modestPowerTorque = getAvailableEngineTorque(rpm, 620, 180000);
  const highPowerTorque = getAvailableEngineTorque(rpm, 620, 420000);
  const curveTorque = getAvailableEngineTorque(rpm, 620, Number.POSITIVE_INFINITY);
  assert.ok(modestPowerTorque < highPowerTorque, 'un moteur moins puissant doit plafonner plus tôt');
  assert.ok(modestPowerTorque * omega <= 180000 + .01, 'le moteur 180 kW ne dépasse pas sa puissance nominale');
  assert.ok(highPowerTorque * omega <= 420000 + .01, 'le moteur 420 kW ne dépasse pas sa puissance nominale');
  assert.ok(highPowerTorque <= curveTorque + .01, 'le plafond de puissance ne doit pas dépasser la courbe de couple');
  assert.ok(Number.isFinite(getAvailableEngineTorque(900, 410, 245000)));
});
