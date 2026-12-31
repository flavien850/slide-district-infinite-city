const G = 9.81;
export function setVehicleWheelLayout(state, layout) {
  if (!state || !Array.isArray(layout) || layout.length !== 4) return false;
  const wheelLayout = layout.map((point, index) => ({
    x: Number(point?.x),
    z: Number(point?.z),
    axle: index < 2 ? 0 : 1,
    side: index % 2 === 0 ? -1 : 1,
  }));
  if (wheelLayout.some((point) => !Number.isFinite(point.x) || !Number.isFinite(point.z))) return false;
  const frontZ = (wheelLayout[0].z + wheelLayout[1].z) * 0.5;
  const rearZ = (wheelLayout[2].z + wheelLayout[3].z) * 0.5;
  const leftX = (wheelLayout[0].x + wheelLayout[2].x) * 0.5;
  const rightX = (wheelLayout[1].x + wheelLayout[3].x) * 0.5;
  const wheelbase = Math.abs(frontZ - rearZ);
  const track = Math.abs(rightX - leftX);
  if (wheelbase < 1.5 || wheelbase > 4.0 || track < 1.0 || track > 2.2) return false;
  state.wheelLayout = wheelLayout;
  state.wheelbase = wheelbase;
  state.track = track;
  return true;
}

export function getWheelContactLayout({ wheelbase = 2.55, track = 1.58, wheelLayout } = {}) {
  if (Array.isArray(wheelLayout) && wheelLayout.length === 4
    && wheelLayout.every((point) => Number.isFinite(point?.x) && Number.isFinite(point?.z))) {
    return wheelLayout;
  }
  const halfWheelbase = Math.max(0.5, Math.abs(wheelbase)) * 0.5;
  const halfTrack = Math.max(0.5, Math.abs(track)) * 0.5;
  return [
    { x: -halfTrack, z: halfWheelbase, axle: 0, side: -1 },
    { x:  halfTrack, z: halfWheelbase, axle: 0, side:  1 },
    { x: -halfTrack, z: -halfWheelbase, axle: 1, side: -1 },
    { x:  halfTrack, z: -halfWheelbase, axle: 1, side:  1 },
  ];
}
const GEAR_RATIOS = [3.18, 2.12, 1.52, 1.18, 0.94, 0.78];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// Normal convention: left is negative and right is positive. Keep this as the
// default; inverted steering is an explicit accessibility preference, not the baseline.
export function mapSteeringInput({ left = false, right = false, axis = 0, inverted = false } = {}) {
  const standard = (right ? 1 : 0) - (left ? 1 : 0) + clamp(axis, -1, 1);
  const mapped = clamp(inverted ? -standard : standard, -1, 1);
  return Math.abs(mapped) < 1e-8 ? 0 : mapped;
}

// The shared brake pedal must slow the car in either direction. Reverse is
// engaged only after the vehicle has nearly stopped, preventing S from
// accelerating a car that is already rolling backwards.
export function resolveBrakeAndReverse({ brake = 0, speed = 0, reverseActive = false, reverseThreshold = 0.95 } = {}) {
  const pedal = clamp(brake, 0, 1);
  const velocity = Number.isFinite(speed) ? Math.max(0, speed) : 0;
  // Keep reverse selected while S is held, even after crossing the low-speed threshold.
  if (pedal > 0 && (reverseActive || velocity < reverseThreshold)) return { brake: 0, reverse: pedal };
  return { brake: pedal, reverse: 0 };
}

// Smooth, saturating tyre curve inspired by the Magic Formula (not an OEM tyre fit).
function tyreCurve(slip, B, C, E) {
  const bs = B * slip;
  return Math.sin(C * Math.atan(bs - E * (bs - Math.atan(bs))));
}

function torqueCurve(rpm, maxTorque) {
  const x = clamp(rpm / 7200, 0, 1.2);
  const rise = 0.70 + 0.38 * Math.sin(clamp(x, 0, 1) * Math.PI * 0.78);
  const highRpmFall = x > 0.88 ? 1 - (x - 0.88) * 1.15 : 1;
  return maxTorque * rise * clamp(highRpmFall, 0.65, 1.08);
}

export function getAvailableEngineTorque(rpm, maxTorque, maxPower) {
  const curveTorque = torqueCurve(rpm, maxTorque);
  if (!Number.isFinite(maxPower) || maxPower <= 0) return curveTorque;
  const engineRpm = Math.max(900, Math.abs(Number.isFinite(rpm) ? rpm : 900));
  const angularSpeed = engineRpm * (Math.PI * 2 / 60);
  const powerLimitedTorque = maxPower / angularSpeed;
  return Math.max(0, Math.min(curveTorque, powerLimitedTorque));
}

export function createVehicleState(spec = {}) {
  const s = {
    mass: spec.mass ?? 1280,
    maxPower: spec.maxPower ?? 245000,
    maxTorque: spec.maxTorque ?? 410,
    wheelRadius: spec.wheelRadius ?? 0.335,
    wheelInertia: spec.wheelInertia ?? 1.55,
    wheelbase: spec.wheelbase ?? 2.55,
    track: spec.track ?? 1.58,
    cgHeight: spec.cgHeight ?? 0.53,
    finalDrive: spec.finalDrive ?? 3.9,
    differentialLock: spec.differentialLock ?? 0.65,
    drive: spec.drive ?? 'RWD',
    steeringMax: spec.steeringMax ?? 0.54,
    suspensionRate: spec.suspensionRate ?? 34000,
    suspensionDamping: spec.suspensionDamping ?? 3900,
    tyreGrip: spec.tyreGrip ?? 1.08,
    brakeTorque: spec.brakeTorque ?? 3600,
    aeroDrag: spec.aeroDrag ?? 0.44,
    rollingResistance: spec.rollingResistance ?? 0.014,
    gears: spec.gears ?? GEAR_RATIOS,
    gear: 1,
    reverseActive: false,
    gearboxMode: spec.gearboxMode ?? 'auto',
    rpm: 950,
    clutchSlip: 0,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    yaw: 0,
    yawRate: 0,
    speed: 0,
    forwardSpeed: 0,
    lateralSpeed: 0,
    slipAngle: 0,
    engineLoad: 0,
    wheelOmega: [0, 0, 0, 0],
    wheelAngle: [0, 0, 0, 0],
    wheelSteer: [0, 0, 0, 0],
    wheelSlipRatio: [0, 0, 0, 0],
    wheelSlipAngle: [0, 0, 0, 0],
    wheelLoad: [0, 0, 0, 0],
    wheelDriveTorque: [0, 0, 0, 0],
    wheelAbsFactor: [1, 1, 1, 1],
    steeringCommand: 0,
    wheelFx: [0, 0, 0, 0],
    wheelFy: [0, 0, 0, 0],
    wheelCompression: [0.11, 0.11, 0.11, 0.11],
    wheelCompressionVelocity: [0, 0, 0, 0],
    tyreTemperature: [24, 24, 24, 24],
    tyreWear: [0, 0, 0, 0],
    pitch: 0,
    roll: 0,
    heave: 0,
    lastLongAccel: 0,
    lastLatAccel: 0,
    totalDistance: 0,
    impact: 0,
    engineHealth: 1,
    brakeHealth: 1,
    suspensionHealth: [1, 1, 1, 1],
    alignmentOffset: 0,
  };
  return s;
}

export function stepVehiclePhysics(s, input, dt, surface = {}) {
  const h = clamp(dt, 1 / 1000, 1 / 30);
  const throttle = clamp(input.throttle ?? 0, 0, 1);
  const brake = clamp(input.brake ?? 0, 0, 1);
  const reverse = clamp(input.reverse ?? 0, 0, 1);
  const handbrake = clamp(input.handbrake ?? 0, 0, 1);
  const steering = clamp(input.steer ?? 0, -1, 1);
  const wetness = clamp(surface.wetness ?? 0, 0, 1);
  const ambientTemp = surface.ambientTemp ?? 18;
  const roadMu = surface.mu ?? (1.10 - wetness * 0.28);
  const tyreCompound = surface.tyreGrip ?? s.tyreGrip;
  const suspensionAverage = (s.suspensionHealth ?? [1,1,1,1]).reduce((sum, value) => sum + value, 0) / 4;
  const muBase = roadMu * tyreCompound * (0.90 + suspensionAverage * 0.10);

  const cosYaw = Math.cos(s.yaw), sinYaw = Math.sin(s.yaw);
  const forwardX = sinYaw, forwardZ = cosYaw;
  const rightX = cosYaw, rightZ = -sinYaw;
  let forward = s.vx * forwardX + s.vz * forwardZ;
  let lateral = s.vx * rightX + s.vz * rightZ;
  const speed = Math.hypot(forward, lateral);
  const maxSteer = s.steeringMax * (1 - 0.48 * clamp(speed / 75, 0, 1));
  // Keyboard steering is rate-limited too: a real steering rack cannot jump to full lock in one frame.
  s.steeringCommand = lerp(s.steeringCommand ?? 0, steering, 1 - Math.exp(-h * 10));
  const steerAngle = maxSteer * s.steeringCommand + (s.alignmentOffset ?? 0);
  const wheelbase = Math.max(1.5, Math.abs(s.wheelbase));
  const halfTrack = Math.max(0.5, Math.abs(s.track)) * 0.5;
  const steerTangent = Math.tan(steerAngle);
  // Ackermann geometry: the inside front wheel follows a tighter radius than the outside wheel.
  s.wheelSteer[0] = Math.atan2(wheelbase * steerTangent, wheelbase + halfTrack * steerTangent);
  s.wheelSteer[1] = Math.atan2(wheelbase * steerTangent, wheelbase - halfTrack * steerTangent);
  s.wheelSteer[2] = 0;
  s.wheelSteer[3] = 0;

  // Weight transfer, based on the previous frame acceleration estimate.
  const staticLoad = s.mass * G / 4;
  const longTransfer = clamp(s.lastLongAccel * s.mass * s.cgHeight / s.wheelbase, -s.mass * G * 0.20, s.mass * G * 0.20);
  const latTransfer = clamp(s.lastLatAccel * s.mass * s.cgHeight / s.track, -s.mass * G * 0.18, s.mass * G * 0.18);
  // Positive lateral acceleration loads the outside (left) tyres in this coordinate system.
  const normalLoads = [
    staticLoad - longTransfer * 0.5 + latTransfer * 0.5,
    staticLoad - longTransfer * 0.5 - latTransfer * 0.5,
    staticLoad + longTransfer * 0.5 + latTransfer * 0.5,
    staticLoad + longTransfer * 0.5 - latTransfer * 0.5,
  ];
  for (let i = 0; i < 4; i++) s.wheelLoad[i] = Math.max(180, normalLoads[i] * (0.88 + 0.12 * (s.suspensionHealth?.[i] ?? 1)));

  const drivenWheels = s.drive === 'RWD' ? [2, 3] : s.drive === 'FWD' ? [0, 1] : [0, 1, 2, 3];
  const drivenWheelOmega = drivenWheels.reduce((n, i) => n + Math.abs(s.wheelOmega[i]), 0) / drivenWheels.length;
  const reverseEngaged = reverse > 0.05 && throttle < 0.05;
  s.reverseActive = reverseEngaged;
  const forwardGearRatio = s.gears[clamp(s.gear - 1, 0, s.gears.length - 1)];
  const wheelRpm = drivenWheelOmega * 60 / (Math.PI * 2);
  const coupledRpm = wheelRpm * (reverseEngaged ? 2.85 : forwardGearRatio) * s.finalDrive;
  const engineLoad = reverseEngaged ? reverse : throttle;
  s.rpm = clamp(lerp(s.rpm, Math.max(900, coupledRpm), 1 - Math.exp(-h * (engineLoad > 0.1 ? 7.5 : 4.0))), 900, 7600);
  s.engineLoad = engineLoad;

  // Reverse is a real signed drivetrain ratio, not a brake-only animation.
  const kmh = Math.abs(forward) * 3.6;
  if (reverseEngaged) {
    s.gear = 1;
  } else if (s.gearboxMode !== 'manual') {
    // Automatic gearbox: a vehicle-speed window prevents a burnout from causing instant upshifts.
    if (s.rpm > 7050 && kmh > 28 && s.gear < s.gears.length) s.gear++;
    else if (s.rpm < 2450 && s.gear > 1 && kmh < [0, 28, 48, 72, 96, 122, 150][s.gear]) s.gear--;
  }
  s.clutchSlip=Math.max(0,(s.clutchSlip??0)-h*2.2);
  const clutchEfficiency=s.clutchSlip>0?.42:1;
  const ratio = (reverseEngaged ? 2.85 : s.gears[s.gear - 1]) * s.finalDrive;
  const engineTorque = getAvailableEngineTorque(s.rpm, s.maxTorque, s.maxPower) * engineLoad * (s.engineHealth ?? 1) * clutchEfficiency;
  const driveDirection = reverseEngaged ? -1 : 1;
  const driveTorqueTotal = driveDirection * engineTorque * ratio * 0.86 * clamp(1 - kmh / 285, 0.48, 1);
  // A rear-biased AWD split plus a speed-sensitive limited-slip differential rewards the wheel with grip.
  const drivenAxles = s.drive === 'RWD'
    ? [{ wheels: [2, 3], share: 1 }]
    : s.drive === 'FWD'
      ? [{ wheels: [0, 1], share: 1 }]
      : [{ wheels: [0, 1], share: 0.45 }, { wheels: [2, 3], share: 0.55 }];
  const driveTorqueByWheel = [0, 0, 0, 0];
  const diffLock = clamp(s.differentialLock ?? 0.65, 0, 1);
  for (const axle of drivenAxles) {
    const [left, right] = axle.wheels;
    const axleTorque = driveTorqueTotal * axle.share;
    const wheelSpeedDifference = Math.abs(s.wheelOmega[right]) - Math.abs(s.wheelOmega[left]);
    const torqueBias = clamp(wheelSpeedDifference * 0.012, -0.22, 0.22) * diffLock;
    driveTorqueByWheel[left] = axleTorque * clamp(0.5 + torqueBias, 0.28, 0.72);
    driveTorqueByWheel[right] = axleTorque - driveTorqueByWheel[left];
  }

  let sumFx = 0, sumFy = 0, yawMoment = 0;
  const wheelForces = [];
  const wheelPositions = getWheelContactLayout(s);
  for (let i = 0; i < 4; i++) {
    const p = wheelPositions[i];
    const vRight0 = lateral + s.yawRate * p.z;
    const vForward0 = forward - s.yawRate * p.x;
    const steer = s.wheelSteer[i];
    const c = Math.cos(steer), sn = Math.sin(steer);
    const vLong = vForward0 * c + vRight0 * sn;
    const vSide = vRight0 * c - vForward0 * sn;
    const omega = s.wheelOmega[i];
    const circumferential = omega * s.wheelRadius;
    const slipRatio = clamp((circumferential - vLong) / Math.max(Math.abs(vLong), 3.5), -2.2, 2.2);
    const slipAngle = Math.atan2(vSide, Math.abs(vLong) + 1.6);
    s.wheelSlipRatio[i] = slipRatio;
    s.wheelSlipAngle[i] = slipAngle;

    const load = s.wheelLoad[i];
    const tempGrip = 0.84 + 0.16 * Math.exp(-Math.pow((s.tyreTemperature[i] - 82) / 58, 2));
    const wearGrip = 1 - s.tyreWear[i] * 0.18;
    const handbrakeFactor = i >= 2 ? 1 - handbrake * 0.84 : 1;
    // Tyres are load-sensitive: adding vertical load gives diminishing returns in peak grip.
    const nominalLoad = Math.max(1, s.mass * G * 0.25);
    const loadSensitivity = Math.pow(clamp(load / nominalLoad, 0.35, 1.85), -0.075);
    const mu = Math.max(0.35, muBase * tempGrip * wearGrip * handbrakeFactor * loadSensitivity);
    let fx = tyreCurve(slipRatio, 10.8, 1.58, 0.68) * mu * load;
    let fy = -tyreCurve(slipAngle, 7.6, 1.34, 0.86) * mu * load;

    // ABS reduces service-brake torque as a wheel approaches lock; the handbrake stays mechanical.
    const brakingSlip = clamp((Math.abs(vLong) - Math.abs(circumferential)) / Math.max(Math.abs(vLong), 3.5), 0, 1);
    const absFactor = brake > 0.05 ? clamp(1 - Math.max(0, brakingSlip - 0.13) * 3.0, 0.16, 1) : 1;
    s.wheelAbsFactor[i] = absFactor;
    const brakeBias = i < 2 ? 0.62 : 0.38;
    const serviceBrakeTorque = brake * s.brakeTorque * (s.brakeHealth ?? 1) * brakeBias * absFactor;
    const handbrakeTorque = i >= 2 ? handbrake * s.brakeTorque * 1.65 : 0;
    const brakeT = serviceBrakeTorque + handbrakeTorque;
    const brakeSign = Math.abs(omega) < 0.7 && Math.abs(vLong) < 0.9 ? 0 : Math.sign(omega || vLong);
    const brakeTorque = brakeT * brakeSign;
    const driveTorque = driveTorqueByWheel[i];
    s.wheelDriveTorque[i] = driveTorque;
    const rollingTorque = Math.sign(omega || vLong) * s.rollingResistance * load * s.wheelRadius;
    const omegaAccel = (driveTorque - fx * s.wheelRadius - brakeTorque - rollingTorque) / s.wheelInertia;
    s.wheelOmega[i] = clamp(omega + omegaAccel * h, -160, 310);

    // Combined-slip friction ellipse: longitudinal and lateral demand share one contact patch.
    const cap = mu * load;
    const utilization = Math.hypot(fx / cap, fy / cap);
    if (utilization > 1) { fx /= utilization; fy /= utilization; }
    const fxVehicle = fx * c - fy * sn;
    const fyVehicle = fx * sn + fy * c;
    sumFx += fxVehicle;
    sumFy += fyVehicle;
    yawMoment += p.z * fyVehicle - p.x * fxVehicle;
    s.wheelFx[i] = fxVehicle;
    s.wheelFy[i] = fyVehicle;
    wheelForces.push({ fx: fxVehicle, fy: fyVehicle, fz: load, slip: slipRatio, alpha: slipAngle });

    const slipHeat = Math.abs(slipRatio) * 0.95 + Math.abs(slipAngle) * 1.35 + brake * 0.12;
    s.tyreTemperature[i] = clamp(s.tyreTemperature[i] + (slipHeat * 8 - (s.tyreTemperature[i] - ambientTemp) * 0.028) * h, ambientTemp, 155);
    s.tyreWear[i] = clamp(s.tyreWear[i] + Math.max(0, slipHeat - 0.12) * 0.000018 * h, 0, 1);
  }

  const drag = 0.5 * 1.225 * s.aeroDrag * 2.15 * speed * speed;
  const rolling = s.rollingResistance * s.mass * G;
  const dragForce = (drag + rolling) * (Math.abs(forward) > 0.1 ? Math.sign(forward) : 0);
  const accelForward = (sumFx - dragForce) / s.mass;
  const accelLateral = sumFy / s.mass;
  const yawInertia = s.mass * (s.wheelbase * s.wheelbase + s.track * s.track) * 0.22;
  const yawAccel = yawMoment / Math.max(800, yawInertia) - s.yawRate * (0.32 + speed * 0.008);
  s.yawRate += yawAccel * h;
  s.yawRate = clamp(s.yawRate, -3.1, 3.1);

  // Rotate tyre forces into world space and integrate the vehicle body.
  forward += (accelForward + lateral * s.yawRate) * h;
  lateral += (accelLateral - forward * s.yawRate) * h;
  const maxSpeed = 78;
  const newSpeed = Math.hypot(forward, lateral);
  if (newSpeed > maxSpeed) { forward *= maxSpeed / newSpeed; lateral *= maxSpeed / newSpeed; }
  s.vx = forward * forwardX + lateral * rightX;
  s.vz = forward * forwardZ + lateral * rightZ;
  s.forwardSpeed = forward;
  s.lateralSpeed = lateral;
  s.speed = Math.hypot(forward, lateral);
  s.slipAngle = Math.atan2(lateral, Math.max(Math.abs(forward), 0.01));
  s.lastLongAccel = accelForward;
  s.lastLatAccel = accelLateral;
  s.yaw += s.yawRate * h;
  s.totalDistance += Math.abs(forward) * h;

  const targetPitch = clamp(-accelForward * 0.018, -0.09, 0.12);
  const targetRoll = clamp(accelLateral * 0.014, -0.10, 0.10);
  s.pitch = lerp(s.pitch, targetPitch, 1 - Math.exp(-h * 7));
  s.roll = lerp(s.roll, targetRoll, 1 - Math.exp(-h * 8));
  for (let i = 0; i < 4; i++) {
    const load = s.wheelLoad[i];
    const target = clamp(0.11 + (load - s.mass * G / 4) / s.suspensionRate, 0.035, 0.23);
    const velocity = (target - s.wheelCompression[i]) / h;
    const springForce = (target - s.wheelCompression[i]) * s.suspensionRate;
    const damper = velocity * s.suspensionDamping;
    s.wheelCompressionVelocity[i] = velocity;
    s.wheelCompression[i] = lerp(s.wheelCompression[i], target, 1 - Math.exp(-h * 14));
    s.heave += (springForce - damper) / (s.mass * 4) * h * 0.0008;
  }
  s.heave = clamp(s.heave, -0.03, 0.03);
  return { accelForward, accelLateral, yawAccel, wheelForces };
}

export function integrateVehiclePosition(s, dt) {
  s.x += s.vx * dt;
  s.z += s.vz * dt;
}

export function surfaceGrip(weather, tyre = 'sport') {
  const dry = tyre === 'semi-slick' ? 1.23 : tyre === 'street' ? 0.94 : 1.08;
  return weather === 'rain' ? dry * 0.72 : weather === 'damp' ? dry * 0.88 : dry;
}
