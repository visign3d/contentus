import * as THREE from 'three';

/**
 * Procedural 3D Robotics Library — 10 Parametric & Live-Animated Robots
 * Real-world meter scale (Y-up, resting on Y = 0).
 */

function addMesh(parent, name, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addBox(parent, name, size, pos, mat, rot = [0, 0, 0]) {
  return addMesh(parent, name, new THREE.BoxGeometry(size[0], size[1], size[2]), mat, pos, rot);
}

function addCyl(parent, name, rTop, rBot, h, pos, mat, rot = [0, 0, 0], segs = 16) {
  return addMesh(parent, name, new THREE.CylinderGeometry(rTop, rBot, h, segs), mat, pos, rot);
}

function addSphere(parent, name, r, pos, mat, segs = 16) {
  return addMesh(parent, name, new THREE.SphereGeometry(r, segs, Math.max(8, Math.floor(segs * 0.75))), mat, pos);
}

function makeMat(color, roughness = 0.42, metalness = 0.25, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

function makeGlowMat(color, intensity = 1.4, opacity = 1.0) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: new THREE.Color(color),
    emissiveIntensity: intensity,
    roughness: 0.2,
    metalness: 0.1,
    transparent: opacity < 1,
    opacity,
  });
}

function makeJointMaterials(armorHex, accentHex = 0x0ea5e9, glowIntensity = 1.2) {
  return {
    armor: makeMat(armorHex, 0.34, 0.32),
    armorDark: makeMat(0x272a30, 0.52, 0.45),
    carbon: makeMat(0x1b1e23, 0.46, 0.35),
    steel: makeMat(0x94a3b8, 0.28, 0.78),
    rubber: makeMat(0x141619, 0.85, 0.05),
    glass: makeMat(0x0b1220, 0.08, 0.88),
    accent: makeGlowMat(accentHex, glowIntensity),
    amber: makeGlowMat(0xf59e0b, 1.3),
    red: makeGlowMat(0xef4444, 1.4),
    green: makeGlowMat(0x22c55e, 1.4),
  };
}

function buildRotorAssembly(radius, matHub, matBlade, matBlur, blades = 2) {
  const rotor = new THREE.Group();
  addCyl(rotor, 'MotorBell', radius * 0.16, radius * 0.18, radius * 0.14, [0, 0, 0], matHub, [0, 0, 0], 14);
  addCyl(rotor, 'SpinnerCap', radius * 0.05, radius * 0.08, radius * 0.06, [0, radius * 0.1, 0], matHub, [0, 0, 0], 10);
  const spinGroup = new THREE.Group();
  spinGroup.position.y = radius * 0.08;
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2;
    const bPivot = new THREE.Group();
    bPivot.rotation.y = a;
    addBox(bPivot, `Blade_${i}`, [radius * 0.92, radius * 0.015, radius * 0.12], [radius * 0.48, 0, 0], matBlade, [0.12, 0, 0]);
    spinGroup.add(bPivot);
  }
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.98, radius * 0.98, 0.003, 24),
    matBlur
  );
  disc.castShadow = false;
  disc.receiveShadow = false;
  spinGroup.add(disc);
  rotor.add(spinGroup);
  return { rotor, spinGroup };
}

// ===========================================================================
// 1. HUMANOID ROBOT (robot_human)
// ===========================================================================
function buildRobotHuman(p) {
  const g = new THREE.Group();
  g.name = 'Robot_Human';

  const finishes = [0xe8ecf0, 0x64748b, 0xea580c, 0x262930];
  const mat = makeJointMaterials(finishes[Math.round(p.finish ?? 0)] ?? finishes[0], 0x38bdf8, p.visor_glow ?? 1.2);
  const scale = (p.height ?? 1.75) / 1.75;
  const pose = Math.round(p.pose ?? 0);

  const rig = new THREE.Group();
  rig.scale.setScalar(scale);
  g.add(rig);

  // Pelvis
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.92;
  rig.add(pelvis);
  addBox(pelvis, 'PelvisCore', [0.30, 0.14, 0.19], [0, 0, 0], mat.armorDark);
  addBox(pelvis, 'PelvisFrontPlate', [0.24, 0.12, 0.06], [0, -0.01, 0.09], mat.armor);

  // Torso / Chest
  const torso = new THREE.Group();
  torso.position.y = 0.09;
  pelvis.add(torso);
  addCyl(torso, 'WaistColumn', 0.085, 0.095, 0.18, [0, 0.09, 0], mat.carbon, [0, 0, 0], 14);
  for (const s of [-1, 1]) {
    addCyl(torso, `AbPiston_${s}`, 0.018, 0.018, 0.16, [s * 0.08, 0.09, 0.05], mat.steel, [0, 0, s * 0.1], 10);
  }
  addBox(torso, 'ChestCore', [0.38, 0.34, 0.23], [0, 0.34, 0], mat.armor);
  addBox(torso, 'ChestUpperTrim', [0.42, 0.12, 0.25], [0, 0.44, 0.01], mat.armor);
  addBox(torso, 'SternumLight', [0.06, 0.14, 0.02], [0, 0.36, 0.125], mat.accent);
  addBox(torso, 'BackPack', [0.28, 0.30, 0.11], [0, 0.35, -0.15], mat.armorDark);
  addBox(torso, 'BackVent', [0.20, 0.04, 0.02], [0, 0.43, -0.21], mat.accent);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.56, 0.01);
  torso.add(head);
  addCyl(head, 'Neck', 0.045, 0.055, 0.08, [0, 0.02, 0], mat.carbon, [0, 0, 0], 12);
  addBox(head, 'Cranium', [0.18, 0.21, 0.21], [0, 0.15, 0], mat.armor);
  addBox(head, 'VisorFrame', [0.16, 0.085, 0.04], [0, 0.16, 0.098], mat.glass);
  addBox(head, 'VisorStrip', [0.135, 0.022, 0.015], [0, 0.162, 0.116], mat.accent);
  for (const s of [-1, 1]) {
    addCyl(head, `EarSensor_${s}`, 0.032, 0.032, 0.025, [s * 0.098, 0.16, 0], mat.steel, [0, 0, Math.PI * 0.5], 12);
  }

  // Arms
  const arms = {};
  for (const [side, s] of [['L', -1], ['R', 1]]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(s * 0.26, 0.45, 0);
    torso.add(shoulder);
    addSphere(shoulder, `ShoulderPod_${side}`, 0.068, [0, 0, 0], mat.armorDark, 14);
    addBox(shoulder, `Pauldron_${side}`, [0.09, 0.09, 0.13], [s * 0.02, 0.03, 0], mat.armor);
    addCyl(shoulder, `UpperArm_${side}`, 0.045, 0.038, 0.26, [s * 0.02, -0.15, 0], mat.armor, [0, 0, 0], 12);

    const elbow = new THREE.Group();
    elbow.position.set(s * 0.02, -0.29, 0);
    shoulder.add(elbow);
    addCyl(elbow, `ElbowJoint_${side}`, 0.038, 0.038, 0.07, [0, 0, 0], mat.steel, [0, 0, Math.PI * 0.5], 12);
    addBox(elbow, `Forearm_${side}`, [0.072, 0.24, 0.08], [0, -0.14, 0.01], mat.armor);
    addBox(elbow, `Wrist_${side}`, [0.055, 0.04, 0.06], [0, -0.27, 0.01], mat.carbon);
    addBox(elbow, `Palm_${side}`, [0.035, 0.08, 0.075], [0, -0.32, 0.015], mat.armorDark);
    for (let f = -1; f <= 1; f++) {
      addBox(elbow, `Finger_${side}_${f}`, [0.014, 0.055, 0.016], [0, -0.38, 0.015 + f * 0.022], mat.steel);
    }
    arms[side] = { shoulder, elbow };
  }

  // Legs
  const legs = {};
  for (const [side, s] of [['L', -1], ['R', 1]]) {
    const hip = new THREE.Group();
    hip.position.set(s * 0.115, -0.04, 0);
    pelvis.add(hip);
    addSphere(hip, `HipJoint_${side}`, 0.058, [0, 0, 0], mat.steel, 12);
    addBox(hip, `Thigh_${side}`, [0.125, 0.38, 0.145], [0, -0.22, 0], mat.armor);

    const knee = new THREE.Group();
    knee.position.set(0, -0.43, 0);
    hip.add(knee);
    addCyl(knee, `KneeDrum_${side}`, 0.052, 0.052, 0.11, [0, 0, 0], mat.armorDark, [0, 0, Math.PI * 0.5], 12);
    addBox(knee, `Shin_${side}`, [0.10, 0.38, 0.12], [0, -0.21, -0.01], mat.armor);
    addCyl(knee, `CalfPiston_${side}`, 0.018, 0.018, 0.30, [0, -0.20, -0.07], mat.steel, [0.08, 0, 0], 10);
    addBox(knee, `Ankle_${side}`, [0.075, 0.06, 0.09], [0, -0.41, 0], mat.carbon);
    addBox(knee, `Foot_${side}`, [0.115, 0.05, 0.24], [0, -0.425, 0.045], mat.armorDark);
    addBox(knee, `ToePad_${side}`, [0.115, 0.02, 0.09], [0, -0.44, 0.12], mat.rubber);
    legs[side] = { hip, knee };
  }

  // Apply base pose
  const applyPose = (t) => {
    if (pose === 1) {
      // Walking stride
      const ph = t * 2.6;
      const sw = Math.sin(ph) * 0.38;
      legs.L.hip.rotation.x = sw;
      legs.R.hip.rotation.x = -sw;
      legs.L.knee.rotation.x = Math.max(0, -Math.sin(ph)) * 0.45;
      legs.R.knee.rotation.x = Math.max(0, Math.sin(ph)) * 0.45;
      arms.L.shoulder.rotation.x = -sw * 0.7;
      arms.R.shoulder.rotation.x = sw * 0.7;
      arms.L.elbow.rotation.x = -0.35;
      arms.R.elbow.rotation.x = -0.35;
      pelvis.position.y = 0.91 + Math.abs(Math.cos(ph)) * 0.025;
      head.rotation.y = Math.sin(t * 0.8) * 0.15;
    } else if (pose === 2) {
      // Inspecting
      arms.R.shoulder.rotation.x = -0.95 + Math.sin(t * 1.4) * 0.08;
      arms.R.elbow.rotation.x = -0.85;
      arms.L.shoulder.rotation.x = -0.15;
      arms.L.elbow.rotation.x = -0.3;
      head.rotation.y = -0.25 + Math.sin(t * 1.1) * 0.2;
      head.rotation.x = 0.12;
      torso.rotation.y = -0.12;
      pelvis.position.y = 0.92 + Math.sin(t * 1.8) * 0.008;
    } else {
      // Ready stance
      arms.L.shoulder.rotation.z = 0.08;
      arms.R.shoulder.rotation.z = -0.08;
      arms.L.elbow.rotation.x = -0.22 + Math.sin(t * 1.5) * 0.04;
      arms.R.elbow.rotation.x = -0.22 - Math.sin(t * 1.5) * 0.04;
      head.rotation.y = Math.sin(t * 0.9) * 0.26;
      pelvis.position.y = 0.92 + Math.sin(t * 2.0) * 0.008;
    }
  };
  applyPose(0);

  if (Math.round(p.animate ?? 1) === 1) {
    g.userData.updateAnimation = (t) => applyPose(t);
  }
  return g;
}

// ===========================================================================
// 2. QUADRUPED ROBOT DOG (robot_dog)
// ===========================================================================
function buildRobotDog(p) {
  const g = new THREE.Group();
  g.name = 'Robot_Dog';

  const finishes = [0xf5b700, 0xe5e7eb, 0x334155, 0xdc2626];
  const mat = makeJointMaterials(finishes[Math.round(p.finish ?? 0)] ?? finishes[0], 0x22d3ee, 1.3);
  const stanceH = p.stance_height ?? 0.56;
  const payload = Math.round(p.payload ?? 1);
  const gaitSpeed = p.gait_speed ?? 1.2;

  const body = new THREE.Group();
  body.position.y = stanceH;
  g.add(body);

  // Chassis
  addBox(body, 'ChassisMain', [0.28, 0.14, 0.72], [0, 0, 0], mat.armor);
  addBox(body, 'ChassisBelly', [0.24, 0.06, 0.62], [0, -0.08, 0], mat.carbon);
  addBox(body, 'FrontFace', [0.24, 0.11, 0.06], [0, 0, 0.37], mat.armorDark);
  // Stereo cameras + light bar
  for (const s of [-1, 1]) {
    addCyl(body, `FrontLens_${s}`, 0.022, 0.022, 0.03, [s * 0.065, 0.015, 0.395], mat.glass, [Math.PI * 0.5, 0, 0], 12);
  }
  addBox(body, 'FrontStatusLED', [0.10, 0.016, 0.015], [0, -0.03, 0.402], mat.accent);
  addBox(body, 'TopRailL', [0.025, 0.025, 0.52], [-0.10, 0.082, 0], mat.steel);
  addBox(body, 'TopRailR', [0.025, 0.025, 0.52], [0.10, 0.082, 0], mat.steel);

  // Optional payload
  let lidarSpinner = null;
  if (payload === 1) {
    addBox(body, 'LidarBase', [0.16, 0.05, 0.22], [0, 0.10, 0.04], mat.armorDark);
    addCyl(body, 'LidarMast', 0.035, 0.042, 0.10, [0, 0.16, 0.04], mat.carbon, [0, 0, 0], 14);
    lidarSpinner = new THREE.Group();
    lidarSpinner.position.set(0, 0.23, 0.04);
    addCyl(lidarSpinner, 'LidarPuck', 0.055, 0.055, 0.065, [0, 0, 0], mat.glass, [0, 0, 0], 18);
    addBox(lidarSpinner, 'LidarWindow', [0.115, 0.018, 0.02], [0, 0, 0], mat.accent);
    body.add(lidarSpinner);
  } else if (payload === 2) {
    const armBase = new THREE.Group();
    armBase.position.set(0, 0.09, 0.16);
    body.add(armBase);
    addCyl(armBase, 'ArmTurret', 0.05, 0.06, 0.06, [0, 0.03, 0], mat.armorDark, [0, 0, 0], 12);
    addBox(armBase, 'ArmLink1', [0.055, 0.26, 0.055], [0, 0.15, 0.06], mat.armor, [0.42, 0, 0]);
    addBox(armBase, 'ArmLink2', [0.045, 0.22, 0.045], [0, 0.25, 0.22], mat.carbon, [1.25, 0, 0]);
    addBox(armBase, 'Gripper', [0.08, 0.04, 0.09], [0, 0.27, 0.34], mat.steel);
  }

  // 4 Articulated Legs
  const upperLen = stanceH * 0.56;
  const lowerLen = stanceH * 0.58;
  const legs = [];
  const legDefs = [
    ['FL', -1, 1, 0],
    ['FR', 1, 1, Math.PI],
    ['RL', -1, -1, Math.PI],
    ['RR', 1, -1, 0],
  ];

  for (const [id, sx, sz, phase] of legDefs) {
    const hip = new THREE.Group();
    hip.position.set(sx * 0.175, -0.02, sz * 0.27);
    body.add(hip);
    addCyl(hip, `HipDrum_${id}`, 0.055, 0.055, 0.08, [0, 0, 0], mat.armorDark, [0, 0, Math.PI * 0.5], 14);
    const upper = new THREE.Group();
    upper.position.set(sx * 0.035, 0, 0);
    hip.add(upper);
    addBox(upper, `Femur_${id}`, [0.052, upperLen, 0.068], [0, -upperLen * 0.5, 0], mat.armor);

    const knee = new THREE.Group();
    knee.position.set(0, -upperLen, 0);
    upper.add(knee);
    addCyl(knee, `Knee_${id}`, 0.034, 0.034, 0.065, [0, 0, 0], mat.steel, [0, 0, Math.PI * 0.5], 12);
    addCyl(knee, `Tibia_${id}`, 0.024, 0.018, lowerLen, [0, -lowerLen * 0.5, 0], mat.carbon, [0, 0, 0], 10);
    addSphere(knee, `Foot_${id}`, 0.032, [0, -lowerLen, 0], mat.rubber, 12);

    upper.rotation.x = -0.35;
    knee.rotation.x = 0.72;
    legs.push({ upper, knee, phase });
  }

  const update = (t) => {
    const phBase = t * 5.2 * gaitSpeed;
    for (const lg of legs) {
      const s = Math.sin(phBase + lg.phase);
      const lift = Math.max(0, Math.cos(phBase + lg.phase));
      lg.upper.rotation.x = -0.35 + s * 0.28;
      lg.knee.rotation.x = 0.72 + lift * 0.34 - s * 0.14;
    }
    body.position.y = stanceH + Math.abs(Math.sin(phBase)) * 0.018;
    body.rotation.x = Math.sin(phBase * 2) * 0.02;
    if (lidarSpinner) lidarSpinner.rotation.y = t * 6.0;
  };

  if (Math.round(p.animate ?? 1) === 1) {
    g.userData.updateAnimation = update;
  }
  return g;
}

// ===========================================================================
// 3. FLYING SMALL DRONE (robot_small_drone)
// ===========================================================================
function buildRobotSmallDrone(p) {
  const g = new THREE.Group();
  g.name = 'Robot_Small_Drone';

  const finishes = [0xe8ecf0, 0x262930, 0xf59e0b, 0x2563eb];
  const mat = makeJointMaterials(finishes[Math.round(p.finish ?? 0)] ?? finishes[0], 0x38bdf8, 1.5);
  const blurMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b, roughness: 0.4, metalness: 0.1, transparent: true, opacity: 0.18, side: THREE.DoubleSide,
  });

  const hoverH = p.hover_height ?? 0.55;
  const spread = p.arm_spread ?? 1.0;
  const guards = Math.round(p.prop_guards ?? 1) === 1;

  // Ground reference marker ring
  const padMat = makeGlowMat(0x38bdf8, 0.4, 0.22);
  addMesh(g, 'HoverReferenceRing', new THREE.RingGeometry(0.18, 0.21, 32), padMat, [0, 0.004, 0], [-Math.PI * 0.5, 0, 0]);

  const craft = new THREE.Group();
  craft.position.y = Math.max(0.06, hoverH);
  g.add(craft);

  // Sleek micro-quad body
  addBox(craft, 'Fuselage', [0.085, 0.048, 0.175], [0, 0, 0], mat.armor);
  addBox(craft, 'BatteryPack', [0.072, 0.035, 0.11], [0, 0.032, -0.02], mat.armorDark);
  addBox(craft, 'VentralSensor', [0.05, 0.015, 0.06], [0, -0.028, 0], mat.carbon);
  // Front 2-axis gimbal camera
  addBox(craft, 'GimbalYoke', [0.048, 0.036, 0.035], [0, -0.015, 0.098], mat.carbon);
  addSphere(craft, 'CameraPod', 0.022, [0, -0.016, 0.112], mat.armorDark, 14);
  addCyl(craft, 'CameraLens', 0.013, 0.013, 0.012, [0, -0.016, 0.132], mat.glass, [Math.PI * 0.5, 0, 0], 14);

  // 4 Arms + Rotors
  const rotorSpinners = [];
  const armAngles = [
    [0.65, 1, 1, mat.green],
    [-0.65, -1, 1, mat.red],
    [2.45, 1, -1, mat.amber],
    [-2.45, -1, -1, mat.amber],
  ];
  const armLen = 0.145 * (0.45 + 0.55 * spread);
  for (let i = 0; i < armAngles.length; i++) {
    const [ang, sx, sz, ledMat] = armAngles[i];
    const ax = Math.sin(ang) * armLen;
    const az = Math.cos(ang) * armLen;
    const armPivot = new THREE.Group();
    armPivot.position.set(sx * 0.035, 0.005, sz * 0.04);
    armPivot.rotation.y = Math.atan2(ax, az);
    addBox(armPivot, `Arm_${i}`, [0.018, 0.014, armLen], [0, 0, armLen * 0.5], mat.carbon);
    craft.add(armPivot);

    const tipX = sx * 0.035 + ax;
    const tipZ = sz * 0.04 + az;
    addCyl(craft, `FootStilt_${i}`, 0.006, 0.005, 0.05, [tipX, -0.022, tipZ], mat.carbon, [0, 0, 0], 8);
    addSphere(craft, `NavLED_${i}`, 0.008, [tipX, -0.004, tipZ], ledMat, 8);

    const { rotor, spinGroup } = buildRotorAssembly(0.082, mat.steel, mat.carbon, blurMat, 2);
    rotor.position.set(tipX, 0.018, tipZ);
    craft.add(rotor);
    rotorSpinners.push({ spinGroup, dir: i % 2 === 0 ? 1 : -1 });

    if (guards) {
      const guard = new THREE.Mesh(
        new THREE.TorusGeometry(0.092, 0.005, 8, 24),
        mat.armorDark
      );
      guard.position.set(tipX, 0.022, tipZ);
      guard.rotation.x = Math.PI * 0.5;
      craft.add(guard);
    }
  }

  if (Math.round(p.animate ?? 1) === 1) {
    g.userData.updateAnimation = (t, dt) => {
      for (const r of rotorSpinners) r.spinGroup.rotation.y += r.dir * dt * 38;
      craft.position.y = Math.max(0.06, hoverH) + Math.sin(t * 2.4) * 0.045;
      craft.position.x = Math.sin(t * 0.9) * 0.08;
      craft.position.z = Math.cos(t * 0.9) * 0.05;
      craft.rotation.z = -Math.cos(t * 0.9) * 0.08;
      craft.rotation.x = Math.sin(t * 0.9) * 0.05;
    };
  }
  return g;
}

// ===========================================================================
// 4. FLYING BIG DRONE (robot_big_drone) — Heavy-Lift Industrial Multirotor
// ===========================================================================
function buildRobotBigDrone(p) {
  const g = new THREE.Group();
  g.name = 'Robot_Big_Drone';

  const finishes = [0x262930, 0xea580c, 0xe2e8f0, 0x4d5d43];
  const mat = makeJointMaterials(finishes[Math.round(p.finish ?? 0)] ?? finishes[0], 0x38bdf8, 1.4);
  const blurMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a, roughness: 0.4, metalness: 0.2, transparent: true, opacity: 0.16, side: THREE.DoubleSide,
  });

  const rotorCount = Math.round(p.rotor_count ?? 6) >= 8 ? 8 : 6;
  const payloadType = Math.round(p.payload_type ?? 0);
  const hoverH = p.hover_height ?? 0.65;

  const craft = new THREE.Group();
  craft.position.y = hoverH;
  g.add(craft);

  const hubY = 0.62;
  // Central octagonal avionics hub
  addCyl(craft, 'AvionicsHub', 0.34, 0.38, 0.18, [0, hubY, 0], mat.armor, [0, 0, 0], 8);
  addCyl(craft, 'HubTopPlate', 0.28, 0.32, 0.06, [0, hubY + 0.11, 0], mat.armorDark, [0, 0, 0], 8);
  // Dual hot-swap battery packs
  for (const s of [-1, 1]) {
    addBox(craft, `Battery_${s}`, [0.14, 0.12, 0.32], [s * 0.20, hubY + 0.14, -0.02], mat.carbon);
    addBox(craft, `BatteryBar_${s}`, [0.08, 0.018, 0.02], [s * 0.20, hubY + 0.15, 0.145], mat.green);
  }
  // Twin RTK GPS antennas
  for (const s of [-1, 1]) {
    addCyl(craft, `GpsMast_${s}`, 0.01, 0.012, 0.24, [s * 0.18, hubY + 0.24, -0.14], mat.steel, [0, 0, 0], 8);
    addCyl(craft, `GpsDome_${s}`, 0.048, 0.052, 0.025, [s * 0.18, hubY + 0.37, -0.14], mat.armor, [0, 0, 0], 14);
  }
  // Anti-collision beacon
  const beacon = addSphere(craft, 'Beacon', 0.026, [0, hubY + 0.17, 0.16], mat.red, 10);

  // Heavy landing skids (rest at y = 0 in craft local space)
  for (const s of [-1, 1]) {
    addCyl(craft, `SkidTube_${s}`, 0.024, 0.024, 1.12, [s * 0.44, 0.024, 0], mat.carbon, [Math.PI * 0.5, 0, 0], 10);
    for (const sz of [-0.32, 0.32]) {
      addCyl(craft, `SkidStrut_${s}_${sz}`, 0.018, 0.018, 0.64, [s * 0.34, hubY * 0.5, sz], mat.carbon, [0, 0, -s * 0.28], 10);
    }
  }

  // Under-slung heavy payload
  if (payloadType === 0) {
    addBox(craft, 'CargoCrate', [0.56, 0.34, 0.64], [0, 0.32, 0], mat.armorDark);
    addBox(craft, 'CargoBandL', [0.58, 0.04, 0.06], [0, 0.32, 0.18], mat.amber);
    addBox(craft, 'CargoBandR', [0.58, 0.04, 0.06], [0, 0.32, -0.18], mat.amber);
  } else if (payloadType === 1) {
    addCyl(craft, 'LidarGimbalMount', 0.08, 0.08, 0.12, [0, 0.47, 0.04], mat.steel, [0, 0, 0], 14);
    addSphere(craft, 'CinemaSurveyPod', 0.16, [0, 0.33, 0.04], mat.armorDark, 18);
    addCyl(craft, 'SurveyLens', 0.075, 0.075, 0.06, [0, 0.33, 0.19], mat.glass, [Math.PI * 0.5, 0, 0], 16);
    addBox(craft, 'LidarStripe', [0.24, 0.03, 0.04], [0, 0.33, 0.15], mat.accent);
  } else {
    addCyl(craft, 'UtilityTank', 0.22, 0.22, 0.62, [0, 0.34, 0], mat.armor, [Math.PI * 0.5, 0, 0], 18);
    addCyl(craft, 'SprayBar', 0.015, 0.015, 1.35, [0, 0.18, -0.22], mat.steel, [0, 0, Math.PI * 0.5], 10);
  }

  // 6 or 8 Heavy Carbon Booms + Rotors
  const rotorSpinners = [];
  const boomLen = 0.92;
  for (let i = 0; i < rotorCount; i++) {
    const a = (i / rotorCount) * Math.PI * 2 + Math.PI / rotorCount;
    const armGroup = new THREE.Group();
    armGroup.position.y = hubY + 0.02;
    armGroup.rotation.y = a;
    addCyl(armGroup, `Boom_${i}`, 0.022, 0.026, boomLen, [0, 0, boomLen * 0.5], mat.carbon, [Math.PI * 0.5, 0, 0], 10);
    addCyl(armGroup, `BoomBrace_${i}`, 0.012, 0.012, boomLen * 0.62, [0, -0.09, boomLen * 0.35], mat.steel, [Math.PI * 0.5 - 0.28, 0, 0], 8);
    craft.add(armGroup);

    const rx = Math.sin(a) * boomLen;
    const rz = Math.cos(a) * boomLen;
    const { rotor, spinGroup } = buildRotorAssembly(0.36, mat.steel, mat.carbon, blurMat, 2);
    rotor.position.set(rx, hubY + 0.06, rz);
    craft.add(rotor);
    rotorSpinners.push({ spinGroup, dir: i % 2 === 0 ? 1 : -1 });
  }

  if (Math.round(p.animate ?? 1) === 1) {
    g.userData.updateAnimation = (t, dt) => {
      for (const r of rotorSpinners) r.spinGroup.rotation.y += r.dir * dt * 24;
      if (hoverH > 0.05) {
        craft.position.y = hoverH + Math.sin(t * 1.6) * 0.06;
        craft.rotation.z = Math.sin(t * 0.8) * 0.03;
        craft.rotation.x = Math.cos(t * 0.7) * 0.025;
      }
      beacon.material.emissiveIntensity = Math.sin(t * 6.5) > 0.3 ? 2.2 : 0.2;
    };
  }
  return g;
}

// ===========================================================================
// 5. HEAVY QUADRUPED BIG-DOG (robot_big_dog)
// ===========================================================================
function buildRobotBigDog(p) {
  const g = new THREE.Group();
  g.name = 'Robot_Big_Dog';

  const finishes = [0xc2a878, 0x4b5842, 0xd99b00, 0x475569];
  const mat = makeJointMaterials(finishes[Math.round(p.finish ?? 0)] ?? finishes[0], 0xf59e0b, 1.3);
  const stanceH = p.stance_height ?? 0.92;
  const cargoLoad = Math.round(p.cargo_load ?? 1);

  const hull = new THREE.Group();
  hull.position.y = stanceH;
  g.add(hull);

  // Heavy armored powerpack hull
  addBox(hull, 'ArmoredHull', [0.52, 0.32, 1.18], [0, 0, 0], mat.armor);
  addBox(hull, 'UnderBellySkid', [0.46, 0.08, 1.04], [0, -0.18, 0], mat.armorDark);
  // Side radiator louvers
  for (const s of [-1, 1]) {
    addBox(hull, `Radiator_${s}`, [0.04, 0.18, 0.62], [s * 0.27, 0.01, 0], mat.carbon);
    addCyl(hull, `RollBar_${s}`, 0.02, 0.02, 1.12, [s * 0.26, 0.22, 0], mat.steel, [Math.PI * 0.5, 0, 0], 10);
  }
  // Front sensor head turret
  const turret = new THREE.Group();
  turret.position.set(0, 0.10, 0.62);
  hull.add(turret);
  addBox(turret, 'SensorHead', [0.24, 0.16, 0.14], [0, 0, 0], mat.armorDark);
  addCyl(turret, 'ThermalOptic', 0.042, 0.042, 0.04, [-0.055, 0.01, 0.07], mat.glass, [Math.PI * 0.5, 0, 0], 14);
  addCyl(turret, 'WideOptic', 0.032, 0.032, 0.04, [0.055, 0.01, 0.07], mat.glass, [Math.PI * 0.5, 0, 0], 14);
  addBox(turret, 'HeadLamp', [0.16, 0.02, 0.02], [0, -0.05, 0.072], mat.amber);

  // Cargo rack & load
  addBox(hull, 'CargoDeck', [0.54, 0.04, 0.88], [0, 0.18, -0.06], mat.armorDark);
  if (cargoLoad === 1) {
    addBox(hull, 'PelicanCrateA', [0.46, 0.24, 0.38], [0, 0.32, 0.12], mat.carbon);
    addBox(hull, 'PelicanCrateB', [0.46, 0.20, 0.36], [0, 0.30, -0.28], mat.armor);
    addBox(hull, 'TieStrap', [0.50, 0.26, 0.04], [0, 0.32, 0.12], mat.amber);
  } else if (cargoLoad === 2) {
    addBox(hull, 'SensorShelter', [0.46, 0.32, 0.68], [0, 0.36, -0.06], mat.armorDark);
    addCyl(hull, 'CommsMast', 0.016, 0.02, 0.55, [0.16, 0.72, -0.32], mat.steel, [0, 0, 0], 10);
    addSphere(hull, 'CommsBeacon', 0.03, [0.16, 1.0, -0.32], mat.red, 10);
  }

  // 4 Heavy Hydraulic Legs
  const upperLen = stanceH * 0.54;
  const lowerLen = stanceH * 0.56;
  const legs = [];
  const defs = [
    ['FL', -1, 1, 0],
    ['FR', 1, 1, Math.PI],
    ['RL', -1, -1, Math.PI * 0.5],
    ['RR', 1, -1, Math.PI * 1.5],
  ];
  for (const [id, sx, sz, phase] of defs) {
    const hip = new THREE.Group();
    hip.position.set(sx * 0.31, -0.05, sz * 0.42);
    hull.add(hip);
    addCyl(hip, `HeavyHip_${id}`, 0.085, 0.085, 0.12, [0, 0, 0], mat.armorDark, [0, 0, Math.PI * 0.5], 14);
    const upper = new THREE.Group();
    upper.position.set(sx * 0.05, 0, 0);
    hip.add(upper);
    addBox(upper, `UpperStrut_${id}`, [0.095, upperLen, 0.12], [0, -upperLen * 0.5, 0], mat.armor);
    addCyl(upper, `HydraulicPiston_${id}`, 0.024, 0.024, upperLen * 0.85, [0, -upperLen * 0.45, -0.075], mat.steel, [0.08, 0, 0], 10);

    const knee = new THREE.Group();
    knee.position.set(0, -upperLen, 0);
    upper.add(knee);
    addCyl(knee, `KneeDrum_${id}`, 0.06, 0.06, 0.11, [0, 0, 0], mat.steel, [0, 0, Math.PI * 0.5], 12);
    addBox(knee, `LowerLeg_${id}`, [0.075, lowerLen, 0.085], [0, -lowerLen * 0.5, 0], mat.carbon);
    addBox(knee, `Hoof_${id}`, [0.11, 0.06, 0.16], [0, -lowerLen, 0.02], mat.rubber);

    upper.rotation.x = -0.32;
    knee.rotation.x = 0.66;
    legs.push({ upper, knee, phase });
  }

  if (Math.round(p.animate ?? 1) === 1) {
    g.userData.updateAnimation = (t) => {
      const ph = t * 3.2;
      for (const lg of legs) {
        const s = Math.sin(ph + lg.phase);
        const lift = Math.max(0, Math.cos(ph + lg.phase));
        lg.upper.rotation.x = -0.32 + s * 0.24;
        lg.knee.rotation.x = 0.66 + lift * 0.30 - s * 0.12;
      }
      hull.position.y = stanceH + Math.abs(Math.sin(ph)) * 0.022;
      turret.rotation.y = Math.sin(t * 0.85) * 0.35;
    };
  }
  return g;
}

// ===========================================================================
// 6. SUPER-HUMAN EXOSKELETON MECH (robot_super_human)
// ===========================================================================
function buildRobotSuperHuman(p) {
  const g = new THREE.Group();
  g.name = 'Robot_Super_Human';

  const palettes = [
    { armor: 0x334155, core: 0x06b6d4 },
    { armor: 0x292524, core: 0xf59e0b },
    { armor: 0x1f242c, core: 0xef4444 },
    { armor: 0x1e293b, core: 0x10b981 },
  ];
  const pal = palettes[Math.round(p.core_palette ?? 0)] ?? palettes[0];
  const mat = makeJointMaterials(pal.armor, pal.core, p.thruster_glow ?? 1.5);
  const scale = (p.height ?? 2.35) / 2.35;
  const heavy = Math.round(p.armor_tier ?? 1) === 1;

  const rig = new THREE.Group();
  rig.scale.setScalar(scale);
  g.add(rig);

  // Pelvis
  const pelvis = new THREE.Group();
  pelvis.position.y = 1.18;
  rig.add(pelvis);
  addBox(pelvis, 'PelvisArmor', [0.44, 0.20, 0.30], [0, 0, 0], mat.armorDark);
  addBox(pelvis, 'Codplate', [0.22, 0.24, 0.14], [0, -0.04, 0.14], mat.armor);

  // Heavy Torso
  const torso = new THREE.Group();
  torso.position.y = 0.14;
  pelvis.add(torso);
  addBox(torso, 'AbdomenCore', [0.34, 0.26, 0.24], [0, 0.14, 0], mat.carbon);
  addBox(torso, 'ChestBlock', [0.62, 0.46, 0.38], [0, 0.46, 0.02], mat.armor);
  addBox(torso, 'ChestBevelL', [0.24, 0.32, 0.12], [-0.17, 0.48, 0.21], mat.armor, [0, 0.18, 0]);
  addBox(torso, 'ChestBevelR', [0.24, 0.32, 0.12], [0.17, 0.48, 0.21], mat.armor, [0, -0.18, 0]);
  // Glowing Arc Core
  const coreMesh = addCyl(torso, 'FusionCore', 0.085, 0.085, 0.04, [0, 0.48, 0.23], mat.accent, [Math.PI * 0.5, 0, 0], 16);
  // Dorsal Jetpack & Cooling Fins
  addBox(torso, 'DorsalReactor', [0.44, 0.44, 0.22], [0, 0.48, -0.25], mat.armorDark);
  for (const s of [-1, 1]) {
    addBox(torso, `DorsalFin_${s}`, [0.06, 0.36, 0.22], [s * 0.20, 0.64, -0.30], mat.armor, [-0.25, 0, s * 0.15]);
    addCyl(torso, `ThrusterNozzle_${s}`, 0.06, 0.085, 0.14, [s * 0.14, 0.24, -0.26], mat.steel, [0.22, 0, 0], 12);
    addCyl(torso, `ThrusterGlow_${s}`, 0.045, 0.045, 0.03, [s * 0.14, 0.18, -0.27], mat.accent, [0.22, 0, 0], 12);
  }

  // Angular Tactical Helmet
  const head = new THREE.Group();
  head.position.set(0, 0.74, 0.04);
  torso.add(head);
  addBox(head, 'CollarGuard', [0.36, 0.10, 0.30], [0, 0.01, -0.02], mat.armorDark);
  addBox(head, 'Helmet', [0.22, 0.24, 0.26], [0, 0.16, 0], mat.armor);
  addBox(head, 'HelmetCrest', [0.05, 0.08, 0.28], [0, 0.29, -0.01], mat.armorDark);
  addBox(head, 'VisorV', [0.19, 0.055, 0.04], [0, 0.16, 0.125], mat.accent);
  addCyl(head, 'CommsAntenna', 0.008, 0.012, 0.24, [0.12, 0.28, -0.04], mat.steel, [0, 0, -0.15], 8);

  // Heavy Arms & Pauldrons
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(s * 0.42, 0.58, 0);
    torso.add(sh);
    addBox(sh, `HeavyPauldron_${s}`, [heavy ? 0.26 : 0.18, heavy ? 0.24 : 0.16, heavy ? 0.32 : 0.24], [s * 0.06, 0.06, 0], mat.armor, [0, 0, -s * 0.18]);
    addBox(sh, `PauldronTrim_${s}`, [0.04, 0.18, 0.24], [s * (heavy ? 0.18 : 0.14), 0.05, 0], mat.accent);
    addBox(sh, `UpperArm_${s}`, [0.15, 0.36, 0.16], [s * 0.04, -0.22, 0], mat.armorDark);

    const elbow = new THREE.Group();
    elbow.position.set(s * 0.04, -0.42, 0);
    sh.add(elbow);
    addCyl(elbow, `ElbowActuator_${s}`, 0.065, 0.065, 0.14, [0, 0, 0], mat.steel, [0, 0, Math.PI * 0.5], 12);
    addBox(elbow, `Gauntlet_${s}`, [0.16, 0.36, 0.19], [0, -0.20, 0.02], mat.armor);
    addBox(elbow, `WristRail_${s}`, [0.03, 0.22, 0.035], [s * 0.09, -0.20, 0.04], mat.accent);
    addBox(elbow, `MechFist_${s}`, [0.12, 0.13, 0.13], [0, -0.43, 0.02], mat.armorDark);
    elbow.rotation.x = -0.28;
    arms.push({ sh, elbow, s });
  }

  // Heavy Hydraulic Legs
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.18, -0.05, 0);
    pelvis.add(leg);
    addBox(leg, `ThighArmor_${s}`, [0.22, 0.50, 0.26], [0, -0.28, 0.01], mat.armor);
    addBox(leg, `KneeShield_${s}`, [0.18, 0.18, 0.10], [0, -0.54, 0.14], mat.armorDark);
    addBox(leg, `Greave_${s}`, [0.20, 0.50, 0.24], [0, -0.82, -0.01], mat.armor);
    addCyl(leg, `RearShock_${s}`, 0.032, 0.032, 0.44, [0, -0.80, -0.15], mat.steel, [0.1, 0, 0], 10);
    addBox(leg, `MechBoot_${s}`, [0.24, 0.12, 0.40], [0, -1.07, 0.07], mat.armorDark);
    addBox(leg, `BootSole_${s}`, [0.25, 0.04, 0.42], [0, -1.11, 0.07], mat.rubber);
  }

  if (Math.round(p.animate ?? 1) === 1) {
    g.userData.updateAnimation = (t) => {
      torso.position.y = 0.14 + Math.sin(t * 1.9) * 0.014;
      head.rotation.y = Math.sin(t * 0.7) * 0.24;
      for (const a of arms) {
        a.sh.rotation.z = -a.s * (0.08 + Math.sin(t * 1.9) * 0.025);
      }
      coreMesh.material.emissiveIntensity = (p.thruster_glow ?? 1.5) * (0.85 + 0.25 * Math.sin(t * 3.5));
    };
  }
  return g;
}

// ===========================================================================
// 7. BIOMIMETIC FISH-ROBOT (robot_fish)
// ===========================================================================
function buildRobotFish(p) {
  const g = new THREE.Group();
  g.name = 'Robot_Fish';

  const finishes = [0x38bdf8, 0xf97316, 0x1e293b, 0x14b8a6];
  const mat = makeJointMaterials(finishes[Math.round(p.finish ?? 0)] ?? finishes[0], 0x22d3ee, 1.5);
  const scale = (p.body_length ?? 1.15) / 1.15;
  const swimSpeed = p.swim_speed ?? 1.4;
  const showGrid = Math.round(p.show_water_ring ?? 1) === 1;

  if (showGrid) {
    const ringMat = makeGlowMat(0x0ea5e9, 0.5, 0.22);
    addMesh(g, 'SonarWaterRing', new THREE.RingGeometry(0.55, 0.59, 40), ringMat, [0, 0.01, 0], [-Math.PI * 0.5, 0, 0]);
    addMesh(g, 'SonarInnerRing', new THREE.RingGeometry(0.28, 0.30, 32), ringMat, [0, 0.01, 0], [-Math.PI * 0.5, 0, 0]);
  }

  const fishRoot = new THREE.Group();
  fishRoot.position.y = 0.52;
  fishRoot.scale.setScalar(scale);
  g.add(fishRoot);

  // Head / Forebody (faces +Z)
  const head = new THREE.Group();
  fishRoot.add(head);
  const noseGeo = new THREE.SphereGeometry(0.16, 18, 14);
  noseGeo.scale(0.68, 0.92, 1.45);
  addMesh(head, 'HeadHull', noseGeo, mat.armor, [0, 0, 0.22]);
  // Glass optical/sonar nose dome
  addSphere(head, 'SonarNoseDome', 0.075, [0, 0, 0.41], mat.glass, 14);
  // Lateral eyes + glowing sensor line
  for (const s of [-1, 1]) {
    addSphere(head, `FishEye_${s}`, 0.024, [s * 0.088, 0.035, 0.30], mat.accent, 10);
    addBox(head, `LateralLine_${s}`, [0.008, 0.012, 0.24], [s * 0.11, 0.01, 0.14], mat.accent);
  }

  // Pectoral hydrofoil fins
  const pecFins = [];
  for (const s of [-1, 1]) {
    const fin = new THREE.Group();
    fin.position.set(s * 0.105, -0.04, 0.14);
    head.add(fin);
    addBox(fin, `PectoralFin_${s}`, [0.22, 0.012, 0.10], [s * 0.10, -0.02, -0.03], mat.armorDark, [0.15, -s * 0.35, -s * 0.25]);
    pecFins.push({ fin, s });
  }
  // Dorsal fin
  addBox(head, 'DorsalFin', [0.016, 0.16, 0.22], [0, 0.17, 0.02], mat.armorDark, [-0.45, 0, 0]);

  // 5 Articulated Spine Segments + Crescent Tail Fin
  const segSpecs = [
    { len: 0.15, rx: 0.105, ry: 0.145 },
    { len: 0.14, rx: 0.088, ry: 0.125 },
    { len: 0.13, rx: 0.068, ry: 0.098 },
    { len: 0.12, rx: 0.048, ry: 0.072 },
    { len: 0.11, rx: 0.030, ry: 0.048 },
  ];
  const segments = [];
  let parent = head;
  let offsetZ = 0.04;
  for (let i = 0; i < segSpecs.length; i++) {
    const sp = segSpecs[i];
    const pivot = new THREE.Group();
    pivot.position.set(0, 0, offsetZ);
    parent.add(pivot);
    const geo = new THREE.CylinderGeometry(sp.rx * 0.85, sp.rx, sp.len, 14);
    geo.scale(1, 1, sp.ry / sp.rx);
    geo.rotateX(Math.PI * 0.5);
    addMesh(pivot, `SpineSeg_${i}`, geo, i % 2 === 0 ? mat.armor : mat.armorDark, [0, 0, -sp.len * 0.5]);
    segments.push(pivot);
    parent = pivot;
    offsetZ = -sp.len * 0.92;
  }

  // Crescent Caudal Tail Fin on last segment
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, offsetZ);
  parent.add(tailPivot);
  addBox(tailPivot, 'TailUpperLobe', [0.014, 0.24, 0.09], [0, 0.10, -0.08], mat.accent, [0.52, 0, 0]);
  addBox(tailPivot, 'TailLowerLobe', [0.014, 0.24, 0.09], [0, -0.10, -0.08], mat.accent, [-0.52, 0, 0]);
  segments.push(tailPivot);

  if (Math.round(p.animate ?? 1) === 1) {
    g.userData.updateAnimation = (t) => {
      const w = t * 4.2 * swimSpeed;
      for (let i = 0; i < segments.length; i++) {
        const amp = 0.10 + i * 0.055;
        segments[i].rotation.y = Math.sin(w - i * 0.65) * amp;
      }
      head.rotation.y = Math.sin(w + 0.5) * 0.06;
      fishRoot.position.y = 0.52 + Math.sin(t * 1.4) * 0.04;
      for (const pf of pecFins) {
        pf.fin.rotation.z = pf.s * Math.sin(w * 0.7) * 0.16;
      }
    };
  }
  return g;
}

// ===========================================================================
// 8. TABLE-TOP SMALL ROBOT (robot_tabletop)
// ===========================================================================
function buildRobotTabletop(p) {
  const g = new THREE.Group();
  g.name = 'Robot_Tabletop';

  const finishes = [0xf8fafc, 0xe7dfd3, 0xa7f3d0, 0x334155];
  const moodColors = [0x38bdf8, 0x22c55e, 0xf59e0b, 0xef4444];
  const mood = Math.round(p.mood ?? 0);
  const mat = makeJointMaterials(finishes[Math.round(p.finish ?? 0)] ?? finishes[0], moodColors[mood] ?? 0x38bdf8, 1.6);
  const useWheels = Math.round(p.locomotion ?? 0) === 1;

  // Circular inductive desk dock pad
  addCyl(g, 'DockBase', 0.16, 0.175, 0.018, [0, 0.009, 0], mat.armorDark, [0, 0, 0], 28);
  const dockRing = addMesh(
    g,
    'DockChargeRing',
    new THREE.RingGeometry(0.125, 0.145, 32),
    makeGlowMat(moodColors[mood] ?? 0x38bdf8, 0.9, 0.7),
    [0, 0.020, 0],
    [-Math.PI * 0.5, 0, 0]
  );

  const bot = new THREE.Group();
  bot.position.y = 0.02;
  g.add(bot);

  // Locomotion base (Mini Treads or Omni Wheels)
  if (useWheels) {
    for (const s of [-1, 1]) {
      addCyl(bot, `OmniWheel_${s}`, 0.042, 0.042, 0.026, [s * 0.088, 0.042, 0], mat.rubber, [0, 0, Math.PI * 0.5], 16);
      addCyl(bot, `WheelHub_${s}`, 0.022, 0.022, 0.028, [s * 0.088, 0.042, 0], mat.steel, [0, 0, Math.PI * 0.5], 12);
    }
  } else {
    for (const s of [-1, 1]) {
      addBox(bot, `TreadPod_${s}`, [0.036, 0.052, 0.14], [s * 0.085, 0.032, 0], mat.rubber);
      addCyl(bot, `TreadFront_${s}`, 0.026, 0.026, 0.038, [s * 0.085, 0.032, 0.068], mat.steel, [0, 0, Math.PI * 0.5], 12);
      addCyl(bot, `TreadRear_${s}`, 0.026, 0.026, 0.038, [s * 0.085, 0.032, -0.068], mat.steel, [0, 0, Math.PI * 0.5], 12);
    }
  }

  // Compact body
  addBox(bot, 'BodyChassis', [0.135, 0.085, 0.125], [0, 0.082, 0], mat.armor);
  addBox(bot, 'ChestBadge', [0.05, 0.015, 0.01], [0, 0.085, 0.065], mat.accent);

  // Cute articulated micro-arms
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.082, 0.095, 0.01);
    bot.add(arm);
    addSphere(arm, `MicroShoulder_${s}`, 0.016, [0, 0, 0], mat.steel, 10);
    addBox(arm, `MicroArm_${s}`, [0.022, 0.065, 0.024], [s * 0.006, -0.032, 0.02], mat.armor, [-0.55, 0, 0]);
    arms.push({ arm, s });
  }

  // Expressive Head + Curved Visor + Glowing Eyes
  const head = new THREE.Group();
  head.position.set(0, 0.135, 0);
  bot.add(head);
  addBox(head, 'HeadShell', [0.165, 0.125, 0.135], [0, 0.065, 0], mat.armor);
  addBox(head, 'FaceScreen', [0.145, 0.092, 0.015], [0, 0.065, 0.066], mat.glass);
  // Eyes
  const eyeL = addBox(head, 'EyeL', [0.032, mood === 2 ? 0.016 : 0.036, 0.01], [-0.034, 0.068, 0.075], mat.accent);
  const eyeR = addBox(head, 'EyeR', [0.032, mood === 2 ? 0.016 : 0.036, 0.01], [0.034, 0.068, 0.075], mat.accent);
  // Ear dials + top antenna
  for (const s of [-1, 1]) {
    addCyl(head, `EarDial_${s}`, 0.028, 0.028, 0.018, [s * 0.088, 0.065, 0], mat.armorDark, [0, 0, Math.PI * 0.5], 14);
  }
  addCyl(head, 'AntennaStem', 0.004, 0.006, 0.045, [0, 0.148, -0.01], mat.steel, [0, 0, 0], 8);
  addSphere(head, 'AntennaTip', 0.011, [0, 0.172, -0.01], mat.accent, 10);

  if (Math.round(p.animate ?? 1) === 1) {
    g.userData.updateAnimation = (t) => {
      head.rotation.y = Math.sin(t * 1.1) * 0.32;
      head.rotation.z = Math.sin(t * 0.75) * 0.10;
      head.rotation.x = Math.sin(t * 1.5) * 0.06;
      const blink = Math.sin(t * 2.2) > 0.94 ? 0.15 : 1.0;
      eyeL.scale.y = blink;
      eyeR.scale.y = blink;
      arms[1].arm.rotation.x = -0.35 + Math.sin(t * 3.2) * 0.42;
      arms[0].arm.rotation.x = -0.15 + Math.cos(t * 2.0) * 0.12;
      dockRing.material.emissiveIntensity = 0.7 + 0.4 * Math.sin(t * 2.6);
    };
  }
  return g;
}

// ===========================================================================
// 9. ART-PAINTING ROBOT (robot_art_painter)
// ===========================================================================
function createProceduralPaintingTexture(styleIdx) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = styleIdx === 3 ? '#f4f1ea' : '#f8f5ef';
  ctx.fillRect(0, 0, 512, 384);

  const palettes = [
    ['#e63946', '#1d3557', '#f4a261', '#2a9d8f', '#111827'],
    ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'],
    ['#0ea5e9', '#b45309', '#1e293b', '#e94e24', '#f8fafc'],
    ['#111827', '#374151', '#6b7280', '#9ca3af', '#000000'],
  ];
  const pal = palettes[styleIdx] || palettes[0];

  if (styleIdx === 0 || styleIdx === 2) {
    // Bauhaus / Samaversum geometric composition
    ctx.fillStyle = pal[1];
    ctx.fillRect(36, 36, 170, 210);
    ctx.fillStyle = pal[0];
    ctx.beginPath();
    ctx.arc(310, 155, 96, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal[2];
    ctx.fillRect(140, 210, 280, 72);
    ctx.strokeStyle = pal[4];
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, 464, 336);
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(40 + i * 80, 24);
      ctx.lineTo(40 + i * 80, 360);
      ctx.strokeStyle = 'rgba(17,24,39,0.22)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  } else {
    // Expressive layered strokes
    for (let i = 0; i < 34; i++) {
      ctx.strokeStyle = pal[i % pal.length];
      ctx.lineWidth = 8 + (i % 5) * 7;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      const x0 = 40 + ((i * 73) % 380);
      const y0 = 40 + ((i * 59) % 280);
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x0 + 60, y0 - 45, x0 + 110, y0 + 35);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildRobotArtPainter(p) {
  const g = new THREE.Group();
  g.name = 'Robot_Art_Painter';

  const finishes = [0xf1f5f9, 0xf97316, 0x94a3b8];
  const mat = makeJointMaterials(finishes[Math.round(p.finish ?? 0)] ?? finishes[0], 0xe94e24, 1.2);
  const woodMat = makeMat(0xb07d4f, 0.72, 0.05);
  const artStyle = Math.round(p.art_style ?? 0);
  const reachScale = p.arm_reach ?? 1.0;

  // Studio floor platform
  addCyl(g, 'StudioPlatform', 1.05, 1.10, 0.04, [0, 0.02, 0], mat.armorDark, [0, 0, 0], 32);

  // Angled Studio Easel + Procedural Painted Canvas (at Z = +0.52)
  const easel = new THREE.Group();
  easel.position.set(0, 0.04, 0.56);
  g.add(easel);
  addBox(easel, 'EaselLegL', [0.045, 1.72, 0.045], [-0.36, 0.84, -0.05], woodMat, [0.14, 0, -0.06]);
  addBox(easel, 'EaselLegR', [0.045, 1.72, 0.045], [0.36, 0.84, -0.05], woodMat, [0.14, 0, 0.06]);
  addBox(easel, 'EaselRearLeg', [0.045, 1.66, 0.045], [0, 0.80, 0.34], woodMat, [-0.26, 0, 0]);
  addBox(easel, 'EaselShelf', [1.06, 0.045, 0.12], [0, 0.78, -0.08], woodMat);

  const canvasTex = createProceduralPaintingTexture(artStyle);
  const canvasMat = canvasTex
    ? new THREE.MeshStandardMaterial({ map: canvasTex, roughness: 0.72, metalness: 0.02 })
    : makeMat(0xf8f5ef, 0.75, 0.02);
  const canvasGroup = new THREE.Group();
  canvasGroup.position.set(0, 1.18, -0.02);
  canvasGroup.rotation.x = 0.14;
  easel.add(canvasGroup);
  addBox(canvasGroup, 'CanvasFrame', [1.04, 0.78, 0.04], [0, 0, 0], woodMat);
  addMesh(canvasGroup, 'PaintedSurface', new THREE.PlaneGeometry(0.98, 0.72), canvasMat, [0, 0, -0.022], [0, Math.PI, 0]);

  // Paint Palette Carousel beside robot
  const paletteTray = new THREE.Group();
  paletteTray.position.set(-0.56, 0.62, -0.08);
  g.add(paletteTray);
  addCyl(paletteTray, 'PaletteStand', 0.025, 0.035, 0.58, [0, -0.29, 0], mat.steel, [0, 0, 0], 10);
  addCyl(paletteTray, 'PaletteDisc', 0.18, 0.18, 0.02, [0, 0, 0], mat.armor, [0, 0, 0], 20);
  const potColors = [0xe63946, 0x1d3557, 0xf4a261, 0x2a9d8f, 0xf8fafc];
  for (let i = 0; i < potColors.length; i++) {
    const a = (i / potColors.length) * Math.PI * 2;
    addCyl(paletteTray, `PaintPot_${i}`, 0.032, 0.032, 0.04, [Math.cos(a) * 0.11, 0.025, Math.sin(a) * 0.11], makeMat(potColors[i], 0.3, 0.05), [0, 0, 0], 12);
  }

  // 6-DOF Robotic Painting Arm (at Z = -0.32)
  const armBase = new THREE.Group();
  armBase.position.set(0, 0.04, -0.32);
  armBase.scale.setScalar(reachScale);
  g.add(armBase);

  addCyl(armBase, 'Pedestal', 0.20, 0.24, 0.54, [0, 0.27, 0], mat.armorDark, [0, 0, 0], 20);
  const turret = new THREE.Group();
  turret.position.y = 0.54;
  armBase.add(turret);
  addCyl(turret, 'TurretDrum', 0.14, 0.16, 0.14, [0, 0.07, 0], mat.armor, [0, 0, 0], 16);

  const shoulder = new THREE.Group();
  shoulder.position.set(0, 0.14, 0);
  turret.add(shoulder);
  addCyl(shoulder, 'ShoulderJoint', 0.075, 0.075, 0.16, [0, 0, 0], mat.steel, [0, 0, Math.PI * 0.5], 14);
  addBox(shoulder, 'UpperArm', [0.10, 0.52, 0.11], [0, 0.26, 0], mat.armor);

  const elbow = new THREE.Group();
  elbow.position.set(0, 0.52, 0);
  shoulder.add(elbow);
  addCyl(elbow, 'ElbowJoint', 0.062, 0.062, 0.14, [0, 0, 0], mat.steel, [0, 0, Math.PI * 0.5], 14);
  addBox(elbow, 'Forearm', [0.08, 0.48, 0.085], [0, 0.24, 0], mat.armor);

  const wrist = new THREE.Group();
  wrist.position.set(0, 0.48, 0);
  elbow.add(wrist);
  addSphere(wrist, 'WristBall', 0.048, [0, 0, 0], mat.armorDark, 12);
  addCyl(wrist, 'BrushHolder', 0.018, 0.024, 0.14, [0, 0.08, 0], mat.steel, [0, 0, 0], 10);
  addCyl(wrist, 'BrushHandle', 0.008, 0.010, 0.18, [0, 0.21, 0], woodMat, [0, 0, 0], 10);
  addCyl(wrist, 'BrushTip', 0.003, 0.013, 0.045, [0, 0.31, 0], mat.accent, [0, 0, 0], 10);

  const applyBrushPose = (t) => {
    turret.rotation.y = Math.sin(t * 1.1) * 0.34;
    shoulder.rotation.x = 0.28 + Math.sin(t * 1.7) * 0.14;
    elbow.rotation.x = 1.05 + Math.cos(t * 1.7) * 0.18;
    wrist.rotation.x = 0.22 + Math.sin(t * 2.8) * 0.12;
  };
  applyBrushPose(0);

  if (Math.round(p.animate ?? 1) === 1) {
    g.userData.updateAnimation = applyBrushPose;
  }
  return g;
}

// ===========================================================================
// 10. DRONE WITH 1m³ DRONE STATION BOX — AUTONOMOUS OVERSEER & FLIGHT VOLUME
// ===========================================================================
function buildRobotDroneStation(p) {
  const g = new THREE.Group();
  g.name = 'Robot_Drone_Station_1m3';

  const finishes = [0xe2e8f0, 0x334155, 0xf5b700];
  const mat = makeJointMaterials(finishes[Math.round(p.finish ?? 0)] ?? finishes[0], 0x0ea5e9, 1.4);
  const blurMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a, roughness: 0.4, metalness: 0.2, transparent: true, opacity: 0.18, side: THREE.DoubleSide,
  });

  const areaSize = p.area_size ?? 8.0;
  const ceiling = p.flight_ceiling ?? 5.0;
  const showVol = Math.round(p.show_volume ?? 0);
  const missionMode = Math.round(p.mission_mode ?? 0); // 0=Auto Cycle, 1=Continuous Patrol, 2=Docked

  // --- A. EXACT 1.0m x 1.0m x 1.0m WEATHERPROOF DRONE STATION BOX ---
  const station = new THREE.Group();
  station.name = 'Drone_Station_1m3';
  g.add(station);

  // Heavy base plinth & outer shell (1.0m W x 1.0m H x 1.0m D)
  addBox(station, 'StationBasePlinth', [1.04, 0.08, 1.04], [0, 0.04, 0], mat.armorDark);
  // 4 Hollow outer walls forming 1m³ chamber so interior landing pad is visible when roof opens
  const wallT = 0.06;
  const wallH = 0.86;
  addBox(station, 'WallFront', [1.0, wallH, wallT], [0, 0.08 + wallH * 0.5, 0.5 - wallT * 0.5], mat.armor);
  addBox(station, 'WallBack', [1.0, wallH, wallT], [0, 0.08 + wallH * 0.5, -0.5 + wallT * 0.5], mat.armor);
  addBox(station, 'WallLeft', [wallT, wallH, 1.0 - 2 * wallT], [-0.5 + wallT * 0.5, 0.08 + wallH * 0.5, 0], mat.armor);
  addBox(station, 'WallRight', [wallT, wallH, 1.0 - 2 * wallT], [0.5 - wallT * 0.5, 0.08 + wallH * 0.5, 0], mat.armor);
  // Corner rugged bumpers
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(station, `CornerBumper_${sx}_${sz}`, [0.09, 0.94, 0.09], [sx * 0.48, 0.51, sz * 0.48], mat.carbon);
    }
  }
  // Front telemetry display & status bar + HVAC louvers
  addBox(station, 'FrontDisplay', [0.34, 0.16, 0.02], [0, 0.68, 0.505], mat.glass);
  addBox(station, 'FrontStatusStrip', [0.68, 0.03, 0.02], [0, 0.84, 0.505], mat.accent);
  addBox(station, 'FrontVent', [0.56, 0.24, 0.02], [0, 0.32, 0.505], mat.armorDark);
  // Side weather & RTK comms mast
  addCyl(station, 'WeatherMast', 0.016, 0.02, 0.72, [0.53, 1.05, -0.38], mat.steel, [0, 0, 0], 10);
  addSphere(station, 'WeatherSensorHead', 0.042, [0.53, 1.42, -0.38], mat.armor, 12);
  addSphere(station, 'StationBeacon', 0.026, [0.53, 1.48, -0.38], mat.green, 10);

  // Internal elevated inductive charging & centering landing pad (Y = 0.72)
  const padY = 0.72;
  addBox(station, 'InternalLandingPad', [0.84, 0.05, 0.84], [0, padY, 0], mat.armorDark);
  addMesh(
    station,
    'ChargingRing',
    new THREE.RingGeometry(0.24, 0.29, 32),
    makeGlowMat(0x22c55e, 1.1, 0.85),
    [0, padY + 0.028, 0],
    [-Math.PI * 0.5, 0, 0]
  );
  // H-pad crossbars
  addBox(station, 'PadH_L', [0.03, 0.005, 0.22], [-0.07, padY + 0.028, 0], mat.accent);
  addBox(station, 'PadH_R', [0.03, 0.005, 0.22], [0.07, padY + 0.028, 0], mat.accent);
  addBox(station, 'PadH_C', [0.14, 0.005, 0.03], [0, padY + 0.028, 0], mat.accent);

  // Motorized dual clamshell roof hatches (completing Y = 1.0m cube when closed)
  const hatchL = new THREE.Group();
  hatchL.position.set(-0.5, 0.94, 0);
  addBox(hatchL, 'HatchDoorL', [0.50, 0.06, 1.0], [0.25, 0.03, 0], mat.armor);
  addBox(hatchL, 'HatchStripeL', [0.44, 0.008, 0.06], [0.25, 0.064, 0.42], mat.amber);
  station.add(hatchL);

  const hatchR = new THREE.Group();
  hatchR.position.set(0.5, 0.94, 0);
  addBox(hatchR, 'HatchDoorR', [0.50, 0.06, 1.0], [-0.25, 0.03, 0], mat.armor);
  addBox(hatchR, 'HatchStripeR', [0.44, 0.008, 0.06], [-0.25, 0.064, 0.42], mat.amber);
  station.add(hatchR);

  // --- B. OVERSEEN AREA FOOTPRINT & 3D FLIGHT VOLUME ---
  if (showVol <= 1) {
    const halfA = areaSize * 0.5;
    // Translucent overseen ground area
    const areaMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.25,
      transparent: true, opacity: 0.10, roughness: 0.8, side: THREE.DoubleSide,
    });
    const areaMesh = new THREE.Mesh(new THREE.PlaneGeometry(areaSize, areaSize), areaMat);
    areaMesh.rotation.x = -Math.PI * 0.5;
    areaMesh.position.y = 0.008;
    g.add(areaMesh);

    // Ground perimeter border + 4 corner beacon pylons
    const perimPts = [
      new THREE.Vector3(-halfA, 0.02, -halfA),
      new THREE.Vector3(halfA, 0.02, -halfA),
      new THREE.Vector3(halfA, 0.02, halfA),
      new THREE.Vector3(-halfA, 0.02, halfA),
      new THREE.Vector3(-halfA, 0.02, -halfA),
    ];
    g.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(perimPts),
      new THREE.LineBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.85 })
    ));

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addCyl(g, `ZonePylon_${sx}_${sz}`, 0.04, 0.055, 0.28, [sx * halfA, 0.14, sz * halfA], mat.armorDark, [0, 0, 0], 10);
        addSphere(g, `ZoneBeacon_${sx}_${sz}`, 0.032, [sx * halfA, 0.30, sz * halfA], mat.accent, 10);
      }
    }
  }

  if (showVol === 0) {
    // Translucent 3D Flight Volume Box + Wireframe Edges
    const volGeo = new THREE.BoxGeometry(areaSize, ceiling, areaSize);
    const volMesh = new THREE.Mesh(
      volGeo,
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8, transparent: true, opacity: 0.055, roughness: 0.5, side: THREE.DoubleSide, depthWrite: false,
      })
    );
    volMesh.position.y = ceiling * 0.5;
    g.add(volMesh);

    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(volGeo),
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
    );
    edges.position.y = ceiling * 0.5;
    g.add(edges);

    // Visible 3D Autonomous Patrol Trajectory Loop inside the Flight Volume
    const rx = areaSize * 0.36;
    const rz = areaSize * 0.34;
    const cruiseY = Math.max(1.8, ceiling * 0.68);
    const pathPts = [];
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const u = (i / steps) * Math.PI * 2;
      const px = Math.sin(u) * rx;
      const pz = Math.sin(u * 2) * rz * 0.85;
      const py = cruiseY + Math.cos(u * 2) * Math.min(0.65, ceiling * 0.14);
      pathPts.push(new THREE.Vector3(px, py, pz));
    }
    g.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pathPts),
      new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.72 })
    ));
  }

  // --- C. AUTONOMOUS OVERSEER DRONE + DOWNWARD SCANNING CONE ---
  const drone = new THREE.Group();
  drone.name = 'Autonomous_Overseer_Drone';
  g.add(drone);

  addBox(drone, 'DroneBody', [0.18, 0.075, 0.24], [0, 0.075, 0], mat.armor);
  addCyl(drone, 'DroneLidar', 0.042, 0.042, 0.042, [0, 0.135, 0], mat.glass, [0, 0, 0], 14);
  addBox(drone, 'DroneLidarRing', [0.09, 0.012, 0.018], [0, 0.135, 0], mat.accent);
  addSphere(drone, 'DownwardGimbal', 0.036, [0, 0.028, 0.06], mat.armorDark, 12);
  addCyl(drone, 'GimbalLens', 0.018, 0.018, 0.02, [0, 0.008, 0.075], mat.glass, [0.45, 0, 0], 12);
  // Landing gear legs
  for (const s of [-1, 1]) {
    addCyl(drone, `DroneSkid_${s}`, 0.008, 0.008, 0.22, [s * 0.10, 0.008, 0], mat.carbon, [Math.PI * 0.5, 0, 0], 8);
  }

  const rotorSpinners = [];
  const dArms = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
  for (let i = 0; i < dArms.length; i++) {
    const [sx, sz] = dArms[i];
    const ax = sx * 0.20;
    const az = sz * 0.20;
    addBox(drone, `DroneArm_${i}`, [0.024, 0.018, 0.28], [ax * 0.5, 0.08, az * 0.5], mat.carbon, [0, Math.atan2(ax, az), 0]);
    const { rotor, spinGroup } = buildRotorAssembly(0.115, mat.steel, mat.carbon, blurMat, 2);
    rotor.position.set(ax, 0.098, az);
    drone.add(rotor);
    rotorSpinners.push({ spinGroup, dir: i % 2 === 0 ? 1 : -1 });
  }

  // Translucent downward sensor scanning cone (dynamically scaled to ground height)
  const coneGeo = new THREE.ConeGeometry(0.65, 1.0, 24, 1, true);
  coneGeo.translate(0, -0.5, 0);
  const scanCone = new THREE.Mesh(
    coneGeo,
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.75,
      transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false,
    })
  );
  scanCone.position.set(0, 0.02, 0.05);
  drone.add(scanCone);

  const rx = areaSize * 0.36;
  const rz = areaSize * 0.34;
  const cruiseY = Math.max(1.8, ceiling * 0.68);
  const dockY = padY + 0.032;

  const setMissionState = (t, dt = 0.016) => {
    let hatchOpen = 1.0; // 0 = closed, 1 = open
    let dx = 0;
    let dy = dockY;
    let dz = 0;
    let yaw = 0;
    let rotorsActive = true;
    let scanning = false;

    if (missionMode === 2) {
      // Docked inside 1m³ box with roof hatch closed
      hatchOpen = 0.0;
      rotorsActive = false;
      scanning = false;
    } else if (missionMode === 1) {
      // Continuous patrol inside flight volume
      hatchOpen = 1.0;
      const u = t * 0.42;
      dx = Math.sin(u) * rx;
      dz = Math.sin(u * 2) * rz * 0.85;
      dy = cruiseY + Math.cos(u * 2) * Math.min(0.65, ceiling * 0.14);
      const vx = Math.cos(u) * rx;
      const vz = 2 * Math.cos(u * 2) * rz * 0.85;
      yaw = Math.atan2(vx, vz);
      scanning = true;
    } else {
      // Automated full mission cycle (24s loop):
      // 0-2s: hatch opens | 2-5s: vertical launch | 5-19s: autonomous figure-8 patrol
      // 19-22s: return & descend to 1m³ pad | 22-24s: hatch closes & recharge
      const cyc = ((t % 24) + 24) % 24;
      if (cyc < 2.0) {
        hatchOpen = cyc / 2.0;
        rotorsActive = cyc > 0.8;
      } else if (cyc < 5.0) {
        hatchOpen = 1.0;
        const k = (cyc - 2.0) / 3.0;
        const ease = k * k * (3 - 2 * k);
        dy = dockY + (cruiseY - dockY) * ease;
        scanning = k > 0.4;
      } else if (cyc < 19.0) {
        hatchOpen = 1.0;
        const u = ((cyc - 5.0) / 14.0) * Math.PI * 2;
        dx = Math.sin(u) * rx;
        dz = Math.sin(u * 2) * rz * 0.85;
        dy = cruiseY + Math.cos(u * 2) * Math.min(0.65, ceiling * 0.14);
        const vx = Math.cos(u) * rx;
        const vz = 2 * Math.cos(u * 2) * rz * 0.85;
        yaw = Math.atan2(vx, vz);
        scanning = true;
      } else if (cyc < 22.0) {
        hatchOpen = 1.0;
        const k = (cyc - 19.0) / 3.0;
        const ease = k * k * (3 - 2 * k);
        dy = cruiseY + (dockY - cruiseY) * ease;
        scanning = k < 0.5;
      } else {
        hatchOpen = Math.max(0, 1.0 - (cyc - 22.0) / 1.5);
        rotorsActive = false;
      }
    }

    hatchL.rotation.z = hatchOpen * 1.48;
    hatchR.rotation.z = -hatchOpen * 1.48;
    drone.position.set(dx, dy, dz);
    drone.rotation.y = yaw;

    scanCone.visible = scanning;
    if (scanning) {
      const h = Math.max(0.4, dy);
      scanCone.scale.set(h * 0.42, h, h * 0.42);
    }

    if (rotorsActive) {
      for (const r of rotorSpinners) r.spinGroup.rotation.y += r.dir * dt * 34;
    }
  };

  // Start mid-patrol so initial static thumbnail & first frame immediately show the station open + drone overseeing flight volume
  setMissionState(missionMode === 2 ? 0 : 7.5, 0.016);

  if (Math.round(p.animate ?? 1) === 1) {
    g.userData.updateAnimation = (t, dt) => setMissionState(t + 7.5, dt);
  }
  return g;
}

// ===========================================================================
// EXPORTED ROBOTICS ELEMENT CATALOG ENTRIES
// ===========================================================================
export const ROBOT_ELEMENTS = {
  robot_human: {
    id: 'robot_human',
    name: 'Humanoid Robot',
    era: 'Robotics / Bipedal Humanoid',
    description: 'Articulated bipedal humanoid robot with sculpted chest armor, hydraulic waist pistons, wraparound optic visor, multi-joint limbs, and live walking/inspection animation.',
    build: buildRobotHuman,
    schema: [
      { key: 'height', label: 'Height', min: 1.4, max: 2.0, step: 0.05, default: 1.75, unit: 'm' },
      { key: 'pose', label: 'Stance / Mode', min: 0, max: 2, step: 1, default: 1, options: ['Ready Stance', 'Walking Stride', 'Inspecting'] },
      { key: 'finish', label: 'Chassis Finish', min: 0, max: 3, step: 1, default: 0, options: ['Ceramic White', 'Titanium Slate', 'Rescue Orange', 'Obsidian Matte'] },
      { key: 'visor_glow', label: 'Visor Glow', min: 0.2, max: 2.0, step: 0.1, default: 1.2, unit: '' },
      { key: 'animate', label: 'Animation', min: 0, max: 1, step: 1, default: 1, options: ['Paused', 'Live'] },
    ],
  },
  robot_dog: {
    id: 'robot_dog',
    name: 'Quadruped Robot Dog',
    era: 'Robotics / Agile Quadruped',
    description: 'Agile 4-legged quadruped robot dog with stereo depth cameras, top payload rail (360° LiDAR mast or mini manipulator arm), articulated legs, and live diagonal trot animation.',
    build: buildRobotDog,
    schema: [
      { key: 'stance_height', label: 'Stance Height', min: 0.42, max: 0.72, step: 0.02, default: 0.56, unit: 'm' },
      { key: 'payload', label: 'Top Payload', min: 0, max: 2, step: 1, default: 1, options: ['Clean Back', '360° LiDAR Mast', 'Mini Arm'] },
      { key: 'finish', label: 'Shell Finish', min: 0, max: 3, step: 1, default: 0, options: ['Industrial Yellow', 'Arctic White', 'Stealth Graphite', 'Rescue Red'] },
      { key: 'gait_speed', label: 'Trot Speed', min: 0.5, max: 2.0, step: 0.1, default: 1.2, unit: '×' },
      { key: 'animate', label: 'Animation', min: 0, max: 1, step: 1, default: 1, options: ['Paused', 'Live Trot'] },
    ],
  },
  robot_small_drone: {
    id: 'robot_small_drone',
    name: 'Flying Small Drone',
    era: 'Robotics / Micro Aerial Vehicle',
    description: 'Compact micro-quadcopter with folding carbon arms, 2-axis optical gimbal camera, optional ducted propeller guards, navigation LEDs, and live hover flight animation.',
    build: buildRobotSmallDrone,
    schema: [
      { key: 'hover_height', label: 'Hover Altitude', min: 0.06, max: 1.5, step: 0.05, default: 0.55, unit: 'm' },
      { key: 'arm_spread', label: 'Arm Spread', min: 0.3, max: 1.0, step: 0.05, default: 1.0, unit: '' },
      { key: 'prop_guards', label: 'Prop Guards', min: 0, max: 1, step: 1, default: 1, options: ['Off', 'Ducted Guards'] },
      { key: 'finish', label: 'Airframe Finish', min: 0, max: 3, step: 1, default: 0, options: ['Pearl White', 'Matte Carbon', 'Hi-Vis Amber', 'Cobalt Blue'] },
      { key: 'animate', label: 'Animation', min: 0, max: 1, step: 1, default: 1, options: ['Paused', 'Live Hover'] },
    ],
  },
  robot_big_drone: {
    id: 'robot_big_drone',
    name: 'Flying Big Drone',
    era: 'Robotics / Heavy-Lift Multirotor',
    description: 'Heavy-lift 6- or 8-rotor industrial multirotor with carbon truss booms, dual hot-swap batteries, twin RTK GPS domes, landing skids, and modular cargo/LiDAR/utility payload.',
    build: buildRobotBigDrone,
    schema: [
      { key: 'rotor_count', label: 'Rotor Configuration', min: 6, max: 8, step: 2, default: 6, unit: '' },
      { key: 'payload_type', label: 'Under-Slung Payload', min: 0, max: 2, step: 1, default: 0, options: ['Cargo Crate', 'Survey LiDAR Pod', 'Utility Tank'] },
      { key: 'hover_height', label: 'Hover Altitude', min: 0.0, max: 2.2, step: 0.1, default: 0.65, unit: 'm' },
      { key: 'finish', label: 'Airframe Finish', min: 0, max: 3, step: 1, default: 0, options: ['Industrial Carbon', 'Rescue Orange', 'Maritime White', 'Olive Tactical'] },
      { key: 'animate', label: 'Animation', min: 0, max: 1, step: 1, default: 1, options: ['Paused', 'Live Flight'] },
    ],
  },
  robot_big_dog: {
    id: 'robot_big_dog',
    name: 'Heavy Quadruped Big-Dog',
    era: 'Robotics / Heavy Carrier Quadruped',
    description: 'Ruggedized all-terrain quadruped carrier robot with armored powerpack hull, hydraulic-piston legs, thermal/optical sensor turret, and modular cargo rack.',
    build: buildRobotBigDog,
    schema: [
      { key: 'cargo_load', label: 'Cargo Deck', min: 0, max: 2, step: 1, default: 1, options: ['Empty Rack', 'Supply Crates', 'Sensor Shelter'] },
      { key: 'stance_height', label: 'Stance Height', min: 0.75, max: 1.15, step: 0.05, default: 0.92, unit: 'm' },
      { key: 'finish', label: 'Hull Finish', min: 0, max: 3, step: 1, default: 0, options: ['Desert Tan', 'Heavy Olive', 'Industrial Yellow', 'Gunmetal Steel'] },
      { key: 'animate', label: 'Animation', min: 0, max: 1, step: 1, default: 1, options: ['Paused', 'Live March'] },
    ],
  },
  robot_super_human: {
    id: 'robot_super_human',
    name: 'Super-Human Exoskeleton Mech',
    era: 'Robotics / Enhanced Humanoid Exosuit',
    description: 'Heavy-armored super-humanoid exoskeleton frame with broad actuator pauldrons, glowing chest fusion core, dorsal thruster fins, hydraulic greaves, and tactical visor.',
    build: buildRobotSuperHuman,
    schema: [
      { key: 'height', label: 'Frame Height', min: 2.1, max: 2.8, step: 0.05, default: 2.35, unit: 'm' },
      { key: 'armor_tier', label: 'Armor Tier', min: 0, max: 1, step: 1, default: 1, options: ['Agile Exo', 'Heavy Vanguard'] },
      { key: 'core_palette', label: 'Core Palette', min: 0, max: 3, step: 1, default: 0, options: ['Arc Cyan', 'Solar Amber', 'Crimson Overdrive', 'Emerald Bio'] },
      { key: 'thruster_glow', label: 'Core Intensity', min: 0.3, max: 2.0, step: 0.1, default: 1.5, unit: '' },
      { key: 'animate', label: 'Animation', min: 0, max: 1, step: 1, default: 1, options: ['Paused', 'Live Idle'] },
    ],
  },
  robot_fish: {
    id: 'robot_fish',
    name: 'Biomimetic Fish-Robot',
    era: 'Robotics / Autonomous Underwater Vehicle',
    description: 'Hydrodynamic robotic fish with glass sonar nose dome, 5 articulated undulating spine segments, pectoral hydrofoils, crescent caudal fin, and live carangiform swimming motion.',
    build: buildRobotFish,
    schema: [
      { key: 'body_length', label: 'Body Length', min: 0.8, max: 1.8, step: 0.05, default: 1.15, unit: 'm' },
      { key: 'swim_speed', label: 'Swim Cadence', min: 0.5, max: 2.5, step: 0.1, default: 1.4, unit: '×' },
      { key: 'finish', label: 'Hull Finish', min: 0, max: 3, step: 1, default: 0, options: ['Ocean Titanium', 'Coral Survey', 'Abyssal Carbon', 'Bioluminescent Cyan'] },
      { key: 'show_water_ring', label: 'Sonar Ring', min: 0, max: 1, step: 1, default: 1, options: ['Off', 'Sonar Grid'] },
      { key: 'animate', label: 'Animation', min: 0, max: 1, step: 1, default: 1, options: ['Paused', 'Live Swim'] },
    ],
  },
  robot_tabletop: {
    id: 'robot_tabletop',
    name: 'Table-Top Small Robot',
    era: 'Robotics / Desktop Companion',
    description: 'Compact desk-scale companion robot on an inductive charging dock with expressive blinking OLED eyes, articulated micro-arms, and selectable mini treads or omni-wheels.',
    build: buildRobotTabletop,
    schema: [
      { key: 'mood', label: 'Expression', min: 0, max: 3, step: 1, default: 0, options: ['Curious', 'Happy', 'Focused', 'Alert'] },
      { key: 'locomotion', label: 'Drive Base', min: 0, max: 1, step: 1, default: 0, options: ['Mini Treads', 'Omni Wheels'] },
      { key: 'finish', label: 'Shell Finish', min: 0, max: 3, step: 1, default: 0, options: ['Porcelain White', 'Warm Sand', 'Mint Pastel', 'Charcoal Desk'] },
      { key: 'animate', label: 'Animation', min: 0, max: 1, step: 1, default: 1, options: ['Paused', 'Live Idle'] },
    ],
  },
  robot_art_painter: {
    id: 'robot_art_painter',
    name: 'Art-Painting Robot',
    era: 'Robotics / Creative Studio Automation',
    description: '6-DOF collaborative robotic painting arm with brush end-effector, paint-pot carousel, and angled studio easel with live procedural canvas artwork and brushstroke motion.',
    build: buildRobotArtPainter,
    schema: [
      { key: 'art_style', label: 'Canvas Artwork', min: 0, max: 3, step: 1, default: 0, options: ['Geometric Bauhaus', 'Abstract Expressive', 'Samaversum Grid', 'Monochrome Ink'] },
      { key: 'arm_reach', label: 'Arm Scale', min: 0.75, max: 1.2, step: 0.05, default: 1.0, unit: '×' },
      { key: 'finish', label: 'Arm Finish', min: 0, max: 2, step: 1, default: 0, options: ['Studio White', 'Anodized Coral', 'Brushed Aluminum'] },
      { key: 'animate', label: 'Animation', min: 0, max: 1, step: 1, default: 1, options: ['Paused', 'Live Painting'] },
    ],
  },
  robot_drone_station: {
    id: 'robot_drone_station',
    name: 'Autonomous Overseer Drone + 1m³ Station Box',
    era: 'Robotics / Automated Aerial Oversight',
    description: '1m × 1m × 1m weatherproof drone-in-a-box station with motorized clamshell roof hatch, internal charging pad, weather mast, autonomous overseer drone, ground patrol area, 3D flight volume envelope, and automated launch-patrol-dock mission cycle.',
    build: buildRobotDroneStation,
    schema: [
      { key: 'area_size', label: 'Overseen Area', min: 4, max: 16, step: 1, default: 8, unit: 'm' },
      { key: 'flight_ceiling', label: 'Flight Volume Height', min: 3, max: 10, step: 0.5, default: 5, unit: 'm' },
      { key: 'show_volume', label: 'Volume Overlay', min: 0, max: 2, step: 1, default: 0, options: ['Full Volume + Path', 'Footprint Only', 'Station + Drone Only'] },
      { key: 'mission_mode', label: 'Mission Mode', min: 0, max: 2, step: 1, default: 0, options: ['Auto Patrol Cycle', 'Continuous Patrol', 'Docked / Closed'] },
      { key: 'finish', label: 'Station Finish', min: 0, max: 2, step: 1, default: 0, options: ['Industrial White', 'Tactical Slate', 'Safety Yellow'] },
      { key: 'animate', label: 'Autonomy', min: 0, max: 1, step: 1, default: 1, options: ['Paused', 'Live Autonomy'] },
    ],
  },
};
