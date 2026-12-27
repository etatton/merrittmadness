import {curvature} from "./course.js"
// Route 7 Racer powertrain and lateral solver, with heavy truck chassis
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const limits = [0.23, 0.39, 0.55, 0.72, 0.88, 1.01];
const G=9.81,chassis={workvan:[3.66,.52,1.01,.226,.28,3340],semi:[5,.48,1.44,.31,.34,17000]},rearDrive={workvan:.85,semi:1}
const damp = (from, to, tau, dt) => from + (to - from) * -Math.expm1(-dt / tau);

function engineRpm(p, ratio) {
  if (p.kind === 'kick') return p.redline * ratio;
  // The scooter's continuously variable transmission holds the power band.
  if (p.kind === 'scooter') return 1200 + Math.min(1, ratio * 2.35) * (2800 + 3400 * p.throttle);
  return Math.max(950 + 1200 * p.throttle, p.redline * Math.min(1, ratio / limits[p.gear - 1]));
}

// Use the same engine, shift timing and coast-down model for the garage and race.
// Power and drag coefficients are expressed per kilogram.
function powertrain(p, t, gas, brake, dt) {
  p.brake = damp(p.brake, brake, 0.088, dt);
  p.throttle = damp(p.throttle, gas * (1 - brake), gas > p.throttle ? 0.09 : 0.033, dt);
  p.braking = p.brake > 0.05;
  p.shifting = Math.max(0, p.shifting - dt);
  const ratio = p.v / t.gearSpeed;
  const shiftTime = chassis[p.kind][4];
  let torque = 1;
  if (shiftTime) {
    const old = p.gear;
    if (!p.shifting) {
      // Downshift under load, with enough hysteresis to avoid hunting.
      const up = 0.72 + 0.28 * p.throttle;
      const down = 0.54 + 0.25 * p.throttle;
      if (p.gear < 6 && ratio > limits[p.gear - 1] * up) p.gear++;
      else if (p.gear > 1 && ratio < limits[p.gear - 2] * down) p.gear--;
      if (p.gear !== old) p.shifting = shiftTime;
    }
    const revFraction = Math.min(1, ratio / limits[p.gear - 1]);
    torque = 1 - 0.23 * (revFraction - 0.72) ** 2;
    if (p.shifting > 0) torque *= 0.16;
  }
  p.rpm = damp(p.rpm, engineRpm(p, ratio), p.shifting ? 0.06 : 0.045, dt);
  const drive = Math.min(t.launch, t.power / Math.max(1, p.v)) * torque;
  const drag = 0.135 + t.drag * p.v * p.v;
  const engineBrake = (1 - p.throttle) * Math.min(1, p.v / 4) * (0.025 + (0.17 * p.rpm) / p.redline);
  return p.throttle * drive - drag - engineBrake - p.brake * t.braking;
}
function corner(p, tune, steer, dt, manual) {
  const [base, front, height, response] = chassis[p.kind];
  const v = p.v;
  const speed = Math.max(6, v);
  const a = base * (1 - front),
    b = base * front;
  const bend = curvature(p.s);
  const curveLoad = bend * v * v;
  const rate = bend * v;
  // The longer a key is held, the more steering lock it applies. Releasing
  // recentres the wheel faster than winding it up, especially in a heavy van.
  p.steer = damp(p.steer, steer, response * (p.steer * steer <= 0 ? 0.43 : 1), dt);
  const steerShape = p.steer * (0.66 + 0.34 * Math.abs(p.steer));
  const grip = tune.grip * G * (1 - 0.32 * p.rumble);
  const frontStiff = grip * (13.6 - 1.4 * height);
  const rearStiff = grip * 18.8;
  const understeer = 1 / frontStiff - 1 / rearStiff;
  // Assist the base road curvature while leaving the driver in control of
  // their line. No lane snapping or correction toward a lane centre.
  const heading = steerShape * Math.atan2(5.25 * tune.grip, Math.max(19, speed));
  const bias = curveLoad / rearStiff - b * bend;
  const correction = (heading + bias - p.yaw) * speed * 5.75 - (p.turn - rate) * speed * 0.19;
  // Manual mode removes automatic curve tracking and countersteer. Drivers can hold a
  // heading with the wheel straight, then unwind a corner with opposite lock.
  const demand = manual ? steerShape * grip * 1.12 : curveLoad + clamp(correction, -grip, grip);
  const transfer = clamp((-p.ax * height) / (G * base), -0.2, 0.2);
  // Under combined braking and turning, reserve a little steering authority
  // for ABS. Steering at the grip limit costs speed rather than teleporting.
  const usage = clamp(p.ax / (p.ax < 0 ? tune.braking : grip), -1, 1);
  const load = front + transfer * 0.4;
  const drive = rearDrive[p.kind];
  const fourWheels = drive !== undefined;
  const atSpeed = clamp((v - 8) / 14, 0, 1);
  const powered = fourWheels && usage > 0;
  const frontUsage = powered ? clamp((usage * (1 - drive)) / (front + transfer), usage, 1) : usage;
  const rearUsage = powered ? clamp((usage * drive) / (1 - front - transfer), usage, 1) : usage;
  const frontLimit = grip * Math.sqrt(1 - 0.79 * frontUsage * frontUsage) * load;
  // As the sprung mass rolls back across the suspension in a quick reversal,
  // the rear tires briefly shed load. A gradual lane change keeps its grip.
  p.rollLoad = damp(p.rollLoad, p.ay / grip, 0.23, dt);
  const reversal = clamp(-p.rollLoad * steerShape * 1.75, 0, 1);
  p.unload = Math.max(reversal, p.unload * Math.exp(-dt / 0.4));
  const shock = 0.28 + 0.16 * clamp((v - 30) / 28, 0, 1);
  const repeated = 0.18 * clamp((p.steerStress - 1) / 1.3, 0, 1);
  const rearLoss = fourWheels ? atSpeed * (shock * p.unload + repeated + 0.24 * p.damageZones.rear) : 0;
  const reserve = Math.sqrt(1 - 0.79 * rearUsage * rearUsage);
  const rearLimit = grip * reserve * (1 - load) * (1 - rearLoss);
  const rearSlip = p.yaw - Math.atan2(p.vx - b * p.turn, speed);
  const rearDemand = (Math.abs(rearStiff * rearSlip) * (1 - front)) / rearLimit;
  const sliding = atSpeed * clamp((rearDemand - 1) * 0.56, 0, 1);
  p.oversteer = damp(p.oversteer, sliding, sliding > p.oversteer ? 0.06 : 0.18, dt);
  // Allow more opposite lock to catch a sliding rear axle. Match the wheel
  // direction to actual travel in assisted mode, never to the lane centre.
  const beta = p.yaw - Math.atan2(p.vx, speed);
  const align = beta + 0.16 * (p.turn - rate);
  const opposite = manual ? clamp(-Math.sign(align) * steerShape * 2, 0, 1) : 1;
  const catchAngle = opposite * p.oversteer * align;
  const lock = clamp(demand * (base / (speed * speed) + understeer) - catchAngle, -0.39, 0.39);
  p.wheelAngle = p.yaw + lock;
  const frontSlip = lock + p.yaw - Math.atan2(p.vx + a * p.turn, speed);
  const f = frontStiff * frontSlip,
    r = rearStiff * rearSlip;
  const ff = tireForce(f * front, frontLimit);
  const rearGrip = rearLimit * (1 - 0.19 * p.oversteer);
  const fr = tireForce(r * (1 - front), rearGrip);
  const ay = ff + fr;
  const yawAcc = (a * ff - b * fr) / (base * base * 0.27);
  p.turn = clamp(p.turn + yawAcc * dt, -0.88, 0.88);
  p.yaw = clamp(p.yaw + (p.turn - rate) * dt, -0.34, 0.34);
  p.vx += (ay - curveLoad) * dt;
  // Blend to rolling geometry at parking speeds where slip angles are ill-defined.
  if (v < 6) {
    const k = Math.min(1, (6 - v) * dt * 7);
    p.turn += ((v * Math.tan(lock)) / base - p.turn) * k;
    p.vx += (v * Math.sin(p.yaw) + b * p.turn - p.vx) * k;
    p.yaw *= Math.exp(-dt * 6 * (1 - v / 6));
  }
  p.ay = damp(p.ay, ay * Math.min(1, v / 6), 0.048, dt);
  const saturation = Math.max((Math.abs(f) * front) / frontLimit, rearDemand);
  p.slip = damp(p.slip, clamp((saturation - 0.85) * 0.8, 0, 1) * Math.min(v / 12, 1), 0.08, dt);
}
function tireForce(linear, max) {
  const usage = Math.abs(linear) / max;
  if (usage <= 0.89) return linear;
  const peak = 0.89 + 0.11 * Math.tanh((usage - 0.89) / 0.11);
  return Math.sign(linear) * max * (peak - 0.055 * clamp((usage - 1.38) / 1.4, 0, 1));
}
export function start(big){
 return {kind:big?'semi':'workvan',x:1.8,s:0,v:26.8224,gear:5,redline:big?2400:5050,rpm:1800,throttle:.26,brake:0,shifting:0,ax:0,ay:0,turn:0,yaw:0,vx:0,rollLoad:0,steer:0,steerStress:0,unload:0,oversteer:0,slip:0,damageZones:{rear:0}}
}
export function move(p,steer,gas,brake,dt){
 const t=p.kind==='semi'?{grip:.56,launch:2,power:78,drag:.0006,gearSpeed:37,braking:5}:{grip:.67,launch:3.11,power:94,drag:.00068,gearSpeed:40.68,braking:7.1}
 p.rumble=clamp((Math.abs(p.x)-2.45)*2,0,1)
 let old=p.v, drive=powertrain(p,t,gas?1:clamp(.29+(26.8224-old)*.42,0,1),brake,dt)
 p.v=Math.max(old+(drive-p.slip*.72-p.rumble*(.3+old*.024))*dt,6)
 p.ax=damp(p.ax,(p.v-old)/dt,.06,dt)
 corner(p,t,steer,dt,false)
 p.vx=clamp(p.vx,-p.v*.36,p.v*.36)
 p.s+=Math.sqrt(p.v*p.v-p.vx*p.vx)*dt
 p.x+=p.vx*dt

}
