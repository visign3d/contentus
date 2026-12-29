import * as THREE from 'three';
import { ROBOT_ELEMENTS } from './robots.js';

/**
 * Shared mesh helpers (Y-up real-world meter scale, resting on Y = 0).
 */
function addMesh(group, name, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function addBox(group, name, size, pos, mat, rot = [0, 0, 0]) {
  const geo = new THREE.BoxGeometry(size[0], size[1], size[2]);
  return addMesh(group, name, geo, mat, pos, rot);
}

/**
 * Create a tapered rectangular post (frustum) resting at y = 0 up to y = height.
 */
function createTaperedPostGeo(wBot, dBot, wTop, dTop, height) {
  const geo = new THREE.BoxGeometry(1, height, 1, 1, 1, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const isTop = y > 0;
    const sx = isTop ? wTop : wBot;
    const sz = isTop ? dTop : dBot;
    pos.setX(i, pos.getX(i) * sx);
    pos.setZ(i, pos.getZ(i) * sz);
    pos.setY(i, y + height * 0.5);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Create a rectangular beam connecting two points in the XY plane (Z = depth).
 */
function addBeamXY(group, name, p0, p1, depthZ, perpHeight, mat) {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const len = Math.hypot(dx, dy);
  const mx = (p0[0] + p1[0]) * 0.5;
  const my = (p0[1] + p1[1]) * 0.5;
  const mz = (p0[2] + p1[2]) * 0.5;
  const angleZ = Math.atan2(dy, dx);
  return addBox(group, name, [len, perpHeight, depthZ], [mx, my, mz], mat, [0, 0, angleZ]);
}

// ===========================================================================
// 1. POST-AND-LINTEL (Trabeated Stone Beam Frame)
// ===========================================================================
function buildPostAndLintel(p, m) {
  const g = new THREE.Group();
  g.name = 'Post_and_Lintel';

  const wBot = p.post_width_bottom;
  const dBot = p.post_depth_bottom;
  const wTop = Math.max(0.12, wBot - 2 * p.post_taper);
  const dTop = Math.max(0.12, dBot - 2 * p.post_taper);
  const postCx = (p.clear_span + wBot) * 0.5;

  const yPlinth = p.plinth_height;
  const yPostTop = yPlinth + p.post_height;
  const yCushionTop = yPostTop + p.cushion_height;
  const yLintelTop = yCushionTop + p.lintel_height;

  for (const [label, sign] of [['Left', -1], ['Right', 1]]) {
    const cx = sign * postCx;
    addBox(
      g,
      `Plinth_${label}`,
      [wBot + 2 * p.plinth_margin, p.plinth_height, dBot + 2 * p.plinth_margin],
      [cx, p.plinth_height * 0.5, 0],
      m.limestonePlinth
    );
    const postGeo = createTaperedPostGeo(wBot, dBot, wTop, dTop, p.post_height);
    addMesh(g, `Post_${label}`, postGeo, m.limestoneDressed, [cx, yPlinth, 0]);
    addBox(
      g,
      `Cushion_${label}`,
      [wTop + 2 * p.cushion_margin, p.cushion_height, dTop + 2 * p.cushion_margin],
      [cx, yPostTop + p.cushion_height * 0.5, 0],
      m.limestoneCarved
    );
  }

  const lintelLen = p.clear_span + 2 * wBot + 2 * p.lintel_overhang;
  addBox(
    g,
    'Lintel_Beam',
    [lintelLen, p.lintel_height, p.lintel_depth],
    [0, yCushionTop + p.lintel_height * 0.5, 0],
    m.limestoneCarved
  );
  addBox(
    g,
    'Lintel_Cornice',
    [lintelLen + 2 * p.cornice_overhang, p.cornice_height, p.lintel_depth + 2 * p.cornice_overhang],
    [0, yLintelTop + p.cornice_height * 0.5, 0],
    m.limestonePlinth
  );

  return g;
}

// ===========================================================================


// ===========================================================================
// 2. CLASSICAL GREEK DORIC COLUMN
// ===========================================================================
function createFlutedShaftGeo(p) {
  const h = p.shaft_height;
  const rBot = p.shaft_radius_bottom;
  const rTop = p.shaft_radius_top;
  const bulge = p.entasis_bulge;
  const nFlutes = Math.max(8, Math.round(p.num_flutes));
  const fDepth = p.flute_depth;
  const nRings = 28;
  const fSub = 4;
  const nPts = nFlutes * fSub;

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iz = 0; iz <= nRings; iz++) {
    const t = iz / nRings;
    const y = t * h;
    const rBase = rBot + (rTop - rBot) * t + bulge * Math.sin(Math.PI * Math.pow(t, 0.85));
    const curDepth = fDepth * (rBase / rBot);

    for (let ip = 0; ip <= nPts; ip++) {
      const idx = ip % nPts;
      const angle = (2 * Math.PI * idx) / nPts;
      const localU = (idx % fSub) / fSub;
      const indent = curDepth * Math.sin(Math.PI * localU);
      const r = rBase - indent;
      positions.push(r * Math.cos(angle), y, r * Math.sin(angle));
      uvs.push((ip / nPts) * 2.5, t * (h / 1.5));
    }
  }

  const stride = nPts + 1;
  for (let iz = 0; iz < nRings; iz++) {
    for (let ip = 0; ip < nPts; ip++) {
      const a = iz * stride + ip;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildDoricColumn(p, m) {
  const g = new THREE.Group();
  g.name = 'Doric_Column';

  const h1 = p.stylobate_step1_height;
  const h2 = p.stylobate_step2_height;
  const yShaft = h1 + h2;

  addBox(g, 'Stylobate_Step1', [p.stylobate_step1_width, h1, p.stylobate_step1_width], [0, h1 * 0.5, 0], m.stylobate);
  addBox(g, 'Stylobate_Step2', [p.stylobate_step2_width, h2, p.stylobate_step2_width], [0, h1 + h2 * 0.5, 0], m.stylobate);

  addMesh(g, 'Doric_Shaft', createFlutedShaftGeo(p), m.pentelicMarble, [0, yShaft, 0]);
  const yNeck = yShaft + p.shaft_height;

  // Necking + Echinus lathe
  const rTop = p.shaft_radius_top;
  const rEch = p.echinus_top_radius;
  const nh = p.necking_height;
  const eh = p.echinus_height;
  const pts = [
    new THREE.Vector2(rTop * 0.96, 0),
    new THREE.Vector2(rTop * 0.94, nh * 0.25),
    new THREE.Vector2(rTop * 0.98, nh * 0.5),
    new THREE.Vector2(rTop * 0.95, nh * 0.75),
    new THREE.Vector2(rTop * 1.02, nh),
  ];
  const echSteps = 10;
  for (let i = 1; i <= echSteps; i++) {
    const u = i / echSteps;
    const r = rTop * 1.02 + (rEch - rTop * 1.02) * Math.pow(Math.sin(u * Math.PI * 0.5), 0.75);
    pts.push(new THREE.Vector2(r, nh + u * eh));
  }
  pts.push(new THREE.Vector2(rEch * 0.98, nh + eh));

  const latheGeo = new THREE.LatheGeometry(pts, 48);
  addMesh(g, 'Doric_Capital_Echinus', latheGeo, m.pentelicMarble, [0, yNeck, 0]);

  const yAbacus = yNeck + nh + eh;
  addBox(g, 'Doric_Abacus', [p.abacus_width, p.abacus_height, p.abacus_width], [0, yAbacus + p.abacus_height * 0.5, 0], m.pentelicMarble);

  return g;
}

// ===========================================================================


// ===========================================================================
// 3. ROMAN SEMICIRCULAR MASONRY ARCH
// ===========================================================================
function createExtrudedShapeGeo(pts2d, depthZ) {
  const shape = new THREE.Shape();
  shape.moveTo(pts2d[0][0], pts2d[0][1]);
  for (let i = 1; i < pts2d.length; i++) shape.lineTo(pts2d[i][0], pts2d[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: depthZ, bevelEnabled: false });
  geo.translate(0, 0, -depthZ * 0.5);
  return geo;
}

function buildRomanRoundArch(p, m) {
  const g = new THREE.Group();
  g.name = 'Roman_Round_Arch';

  const rIn = p.clear_span * 0.5;
  const rOut = rIn + p.ring_depth;
  const ySpring = p.springing_height;
  const pierW = p.pier_width;
  const wallT = p.wall_thickness;
  const xOuter = rIn + pierW;
  const ySpandrelTop = ySpring + rOut + p.spandrel_top_margin;

  const plinthH = p.plinth_height;
  const impostH = p.impost_height;
  const pierBodyH = Math.max(0.2, ySpring - plinthH - impostH);
  const pierCx = rIn + pierW * 0.5;

  for (const [side, sign] of [['Left', -1], ['Right', 1]]) {
    const cx = sign * pierCx;
    addBox(
      g,
      `Pier_Plinth_${side}`,
      [pierW + 2 * p.plinth_projection, plinthH, wallT + 2 * p.plinth_projection],
      [cx, plinthH * 0.5, 0],
      m.limestonePlinth
    );
    const nCourses = 5;
    const courseH = pierBodyH / nCourses;
    for (let ic = 0; ic < nCourses; ic++) {
      addBox(
        g,
        `Pier_${side}_Course_${ic + 1}`,
        [pierW, courseH - 0.005, wallT],
        [cx, plinthH + (ic + 0.5) * courseH, 0],
        m.ashlarWarm
      );
    }
    addBox(
      g,
      `Impost_${side}`,
      [pierW + 2 * p.impost_projection, impostH, wallT + 2 * p.impost_projection],
      [cx, ySpring - impostH * 0.5, 0],
      m.travertine
    );
  }

  let nV = Math.max(5, Math.round(p.num_voussoirs));
  if (nV % 2 === 0) nV += 1;
  const keyIdx = Math.floor(nV / 2);
  const dAng = Math.PI / nV;
  const gap = 0.005;

  for (let i = 0; i < nV; i++) {
    const a0 = i * dAng + gap * 0.5;
    const a1 = (i + 1) * dAng - gap * 0.5;
    const isKey = i === keyIdx;
    const vrOut = rOut + (isKey ? p.keystone_extra_top : 0);
    const vThick = wallT + 2 * p.voussoir_projection + (isKey ? 2 * p.keystone_extra_proj : 0);
    const pts = [
      [rIn * Math.cos(a0), ySpring + rIn * Math.sin(a0)],
      [vrOut * Math.cos(a0), ySpring + vrOut * Math.sin(a0)],
      [vrOut * Math.cos(a1), ySpring + vrOut * Math.sin(a1)],
      [rIn * Math.cos(a1), ySpring + rIn * Math.sin(a1)],
    ];
    addMesh(g, isKey ? 'Arch_Keystone' : `Arch_Voussoir_${i + 1}`, createExtrudedShapeGeo(pts, vThick), m.travertine);
  }

  // Spandrel masonry left & right
  const arcSteps = 16;
  for (const [side, sign] of [['Left', -1], ['Right', 1]]) {
    const pts = [];
    for (let i = 0; i <= arcSteps; i++) {
      const ang = (i / arcSteps) * (Math.PI * 0.5);
      pts.push([sign * (rOut - 0.005) * Math.cos(ang), ySpring + (rOut - 0.005) * Math.sin(ang)]);
    }
    pts.push([0, ySpandrelTop]);
    pts.push([sign * xOuter, ySpandrelTop]);
    pts.push([sign * xOuter, ySpring]);
    addMesh(g, `Spandrel_${side}`, createExtrudedShapeGeo(pts, wallT), m.ashlarWarm);
  }

  addBox(
    g,
    'Arch_Cornice',
    [2 * xOuter + 2 * p.cornice_projection, p.cornice_height, wallT + 2 * p.cornice_projection],
    [0, ySpandrelTop + p.cornice_height * 0.5, 0],
    m.limestonePlinth
  );

  return g;
}

// ===========================================================================


// ===========================================================================
// 4. CLASSICAL ASHLAR MASONRY WALL
// ===========================================================================
function buildAshlarWall(p, m) {
  const g = new THREE.Group();
  g.name = 'Ashlar_Masonry_Wall';

  const L = p.wall_length;
  const T = p.wall_thickness;
  const plinthH = p.plinth_height;
  const copingH = p.coping_height;
  const bodyH = Math.max(0.4, p.wall_height - plinthH - copingH);
  const gap = p.mortar_gap;

  addBox(
    g,
    'Wall_Plinth',
    [L + 2 * p.plinth_projection, plinthH, T + 2 * p.plinth_projection],
    [0, plinthH * 0.5, 0],
    m.limestonePlinth
  );
  addBox(
    g,
    'Wall_Mortar_Core',
    [L - 0.01, bodyH, Math.max(0.08, T - 2 * p.mortar_recess)],
    [0, plinthH + bodyH * 0.5, 0],
    m.limeMortar
  );

  const nCourses = Math.max(2, Math.round(p.num_courses));
  const nBlocks = Math.max(2, Math.round(p.blocks_per_course));
  const courseH = bodyH / nCourses;
  const blockL = L / nBlocks;

  for (let ic = 0; ic < nCourses; ic++) {
    const yc = plinthH + (ic + 0.5) * courseH;
    const staggered = ic % 2 === 1;
    const spans = [];
    if (!staggered) {
      for (let ib = 0; ib < nBlocks; ib++) {
        spans.push([-L * 0.5 + ib * blockL, -L * 0.5 + (ib + 1) * blockL]);
      }
    } else {
      let cur = -L * 0.5;
      spans.push([cur, cur + blockL * 0.5]);
      cur += blockL * 0.5;
      for (let ib = 0; ib < nBlocks - 1; ib++) {
        spans.push([cur, cur + blockL]);
        cur += blockL;
      }
      spans.push([cur, L * 0.5]);
    }

    spans.forEach(([x0, x1], ib) => {
      const lp = x0 > -L * 0.5 + 1e-4 ? gap * 0.5 : 0;
      const rp = x1 < L * 0.5 - 1e-4 ? gap * 0.5 : 0;
      const sx = Math.max(0.05, x1 - x0 - lp - rp);
      const cx = (x0 + lp + x1 - rp) * 0.5;
      const sy = Math.max(0.04, courseH - gap);
      const mat = (ic * 3 + ib) % 2 === 0 ? m.ashlarWarm : m.ashlarLight;
      addBox(g, `Ashlar_C${ic + 1}_B${ib + 1}`, [sx, sy, T], [cx, yc, 0], mat);
    });
  }

  addBox(
    g,
    'Wall_Coping_Cap',
    [L + 2 * p.coping_projection, copingH, T + 2 * p.coping_projection],
    [0, plinthH + bodyH + copingH * 0.5, 0],
    m.limestonePlinth
  );

  return g;
}

// ===========================================================================


// ===========================================================================
// 5. KING-POST GABLE TIMBER ROOF BAY
// ===========================================================================
function buildGableTimberRoof(p, m) {
  const g = new THREE.Group();
  g.name = 'Gable_Timber_Roof';

  const span = p.span;
  const halfSpan = span * 0.5;
  const bayLen = p.bay_length;
  const halfBay = bayLen * 0.5;
  const pitch = THREE.MathUtils.degToRad(p.pitch_deg);
  const tanP = Math.tan(pitch);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  const wpH = p.wall_plate_h;
  const tbH = p.tie_beam_h;
  const yTieMid = wpH + tbH * 0.5;
  const yTieTop = wpH + tbH;
  const rise = halfSpan * tanP;
  const yApex = yTieTop + rise;

  // 1. Wall plates along Z
  for (const [side, sign] of [['Left', -1], ['Right', 1]]) {
    addBox(g, `Wall_Plate_${side}`, [p.wall_plate_w, wpH, bayLen + 0.2], [sign * halfSpan, wpH * 0.5, 0], m.agedOak);
  }

  // 2. Front & Back King-Post Trusses
  const trussZs = [-halfBay + p.tie_beam_w * 0.5, halfBay - p.tie_beam_w * 0.5];
  trussZs.forEach((tz, ti) => {
    const lbl = ti === 0 ? 'Back' : 'Front';
    addBox(g, `Truss_${lbl}_TieBeam`, [span + p.wall_plate_w, tbH, p.tie_beam_w], [0, yTieMid, tz], m.agedOak);

    const kpH = Math.max(0.25, rise - p.ridge_h * 0.35);
    addBox(g, `Truss_${lbl}_KingPost`, [p.king_post_w, kpH, p.king_post_w], [0, yTieTop + kpH * 0.5, tz], m.agedOak);
    addBox(g, `Truss_${lbl}_IronStrap`, [p.king_post_w + 0.03, 0.36, p.tie_beam_w + 0.025], [0, yTieTop + 0.04, tz], m.wroughtIron);

    for (const [side, sign] of [['Left', -1], ['Right', 1]]) {
      const xEave = sign * (halfSpan + p.eave_overhang);
      const yEave = yTieTop - p.eave_overhang * tanP;
      addBeamXY(g, `Truss_${lbl}_PrincipalRafter_${side}`, [xEave, yEave, tz], [0, yApex, tz], p.rafter_w * 1.35, p.rafter_h, m.agedOak);

      const s0 = [sign * p.king_post_w * 0.4, yTieTop + 0.16, tz];
      const s1 = [sign * halfSpan * 0.48, yTieTop + halfSpan * 0.48 * tanP - 0.05, tz];
      addBeamXY(g, `Truss_${lbl}_Strut_${side}`, s0, s1, p.rafter_w * 1.1, p.rafter_h * 0.78, m.agedOak);
    }
  });

  // 3. Ridge beam & purlins
  const deckLen = bayLen + 2 * p.gable_overhang;
  addBox(g, 'Ridge_Beam', [p.ridge_w, p.ridge_h, deckLen], [0, yApex - p.ridge_h * 0.25, 0], m.agedOak);
  for (const [side, sign] of [['Left', -1], ['Right', 1]]) {
    const px = sign * halfSpan * 0.5;
    const py = yTieTop + halfSpan * 0.5 * tanP - p.rafter_h * 0.35;
    addBox(g, `Purlin_${side}`, [p.purlin_w, p.purlin_h, deckLen], [px, py, 0], m.agedOak, [0, 0, -sign * pitch]);
  }

  // 4. Intermediate common rafters
  const nCommon = Math.max(0, Math.round(p.num_common_rafters));
  for (let ir = 1; ir <= nCommon; ir++) {
    const rz = -halfBay + bayLen * (ir / (nCommon + 1));
    for (const [side, sign] of [['Left', -1], ['Right', 1]]) {
      const xEave = sign * (halfSpan + p.eave_overhang);
      const yEave = yTieTop - p.eave_overhang * tanP;
      addBeamXY(g, `CommonRafter_${ir}_${side}`, [xEave, yEave, rz], [0, yApex, rz], p.rafter_w, p.rafter_h * 0.85, m.agedOak);
    }
  }

  // 5. Roof sheathing & layered terracotta courses
  const slopeRun = halfSpan + p.eave_overhang;
  const slopeLen = slopeRun / cosP;
  const sheathOff = p.rafter_h * 0.5 + p.sheathing_t * 0.5;

  for (const [side, sign] of [['Left', -1], ['Right', 1]]) {
    const nx = sign * sinP;
    const ny = cosP;
    const mx = sign * slopeRun * 0.5;
    const my = yApex - slopeRun * 0.5 * tanP;
    addBox(
      g,
      `Roof_Sheathing_${side}`,
      [slopeLen, p.sheathing_t, deckLen],
      [mx + nx * sheathOff, my + ny * sheathOff, 0],
      m.pineSheathing,
      [0, 0, -sign * pitch]
    );

    const nRows = Math.max(3, Math.round(p.tile_rows));
    const rowStep = slopeLen / nRows;
    const tileOff = sheathOff + p.sheathing_t * 0.5 + p.tile_t * 0.5;
    for (let it = 0; it < nRows; it++) {
      const sDist = (it + 0.5) * rowStep;
      const tx = sign * sDist * cosP;
      const ty = yApex - sDist * sinP;
      addBox(
        g,
        `Terracotta_Course_${side}_${it + 1}`,
        [rowStep * 1.08, p.tile_t, deckLen + 0.02],
        [tx + nx * tileOff, ty + ny * tileOff, 0],
        m.terracotta,
        [0, 0, -sign * (pitch - THREE.MathUtils.degToRad(2.2))]
      );
    }
  }

  // 6. Terracotta ridge cap
  const ridgeCapY = yApex + (sheathOff + p.sheathing_t * 0.5 + p.tile_t) / cosP + 0.03;
  addBox(g, 'Terracotta_Ridge_Cap', [0.24, 0.1, deckLen + 0.04], [0, ridgeCapY, 0], m.terracotta);

  return g;
}

// ===========================================================================


// ===========================================================================
// 6. PROCEDURAL GREEK TEMPLE GENERATOR (Doric | Ionic | Corinthian)
// ===========================================================================
function seededRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addCyl(group, name, rBot, rTop, h, pos, mat, segs = 16, rot = [0, 0, 0]) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, segs);
  return addMesh(group, name, geo, mat, pos, rot);
}

function createEntasisCylGeo(rBot, rTop, h, segs = 18, rings = 6) {
  const bulge = rBot * 0.06;
  const pts = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const r = rBot + (rTop - rBot) * t + bulge * Math.sin(Math.PI * Math.pow(t, 0.85));
    pts.push(new THREE.Vector2(r, t * h));
  }
  return new THREE.LatheGeometry(pts, segs);
}

function buildGreekTemple(p, m) {
  const g = new THREE.Group();
  g.name = 'Greek_Temple';

  const colsX = Math.max(4, Math.round(p.cols_x));
  const colsY = Math.max(6, Math.round(p.cols_y));
  const order = Math.max(0, Math.min(2, Math.round(p.order))); // 0=Doric, 1=Ionic, 2=Corinthian
  const spacing = Number(p.col_spacing);
  const colH = Number(p.col_height);
  const pitch = THREE.MathUtils.degToRad(Number(p.roof_pitch_deg));
  const ruin = Math.max(0, Math.min(1, Number(p.ruin_state)));
  const wear = Math.max(0, Math.min(1, Number(p.polychrome_wear)));
  const hasAltars = Math.round(p.flanking_altars) > 0;
  const numStatues = Math.max(0, Math.min(6, Math.round(p.votive_statues)));
  const interiorView = Math.max(0, Math.min(2, Math.round(p.interior_view ?? 0))); // 0=Exterior, 1=Cutaway Roof, 2=Cutaway Roof & Side
  const rng = seededRng(4207);

  // Polychrome & weathered materials (blended dynamically with wear & ruin)
  const marbleCol = new THREE.Color('#e6dfd0').lerp(new THREE.Color('#c2b8a5'), ruin * 0.55);
  const blueCol = new THREE.Color('#24427a').lerp(marbleCol, wear);
  const redCol = new THREE.Color('#9e2b21').lerp(marbleCol, wear);
  const goldCol = new THREE.Color('#c79638').lerp(new THREE.Color('#857357'), wear);

  const matMarble = m.pentelicMarble;
  const matStylo = m.stylobate;
  const matCella = m.ashlarLight;
  const matBronze = new THREE.MeshStandardMaterial({ name: 'Sanctuary_Bronze', color: '#4a3821', roughness: 0.42, metalness: 0.82 });
  const matBlue = new THREE.MeshStandardMaterial({ name: 'Polychrome_Blue', color: blueCol, roughness: 0.76 });
  const matRed = new THREE.MeshStandardMaterial({ name: 'Polychrome_Red', color: redCol, roughness: 0.78 });
  const matAcro = new THREE.MeshStandardMaterial({ name: 'Gilded_Acroteria', color: goldCol, roughness: 0.52, metalness: 0.45 * (1 - wear) });

  const spanX = (colsX - 1) * spacing;
  const spanZ = (colsY - 1) * spacing;
  const styloW = spanX + spacing * 0.95;
  const styloL = spanZ + spacing * 0.95;

  // 1. 3-Stepped Stylobate Base (Y = 0 upwards)
  const stepH = 0.34;
  const stepMargin = 0.48;
  for (let s = 0; s < 3; s++) {
    const extra = (2 - s) * 2 * stepMargin;
    addBox(g, `Stylobate_Step_${s + 1}`, [styloW + extra, stepH, styloL + extra], [0, (s + 0.5) * stepH, 0], s < 2 ? matStylo : matMarble);
  }
  const yStylo = 3 * stepH;

  // Helper builders for authentic Corinthian order details (order === 2)
  function createFlutedEntasisGeo(rBot, rTop, height, flutes = 24, heightSegs = 8) {
    const radialSegs = flutes * 3;
    const geo = new THREE.CylinderGeometry(1, 1, height, radialSegs, heightSegs, false);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = Math.max(0, Math.min(1, (y + height * 0.5) / height));
      const entasis = Math.sin(t * Math.PI) * rBot * 0.045;
      const baseR = rBot + (rTop - rBot) * t + entasis;
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const rad = Math.hypot(x, z);
      if (rad > 0.0001) {
        const ang = Math.atan2(z, x);
        // Smooth flute fade near bottom & top apophyge
        const fluteFade = Math.min(1, t * 14) * Math.min(1, (1 - t) * 14);
        const wave = Math.cos(ang * flutes);
        // Concave channels with narrow flat fillets between flutes
        const fluteDepth = wave < 0 ? -wave * rBot * 0.075 * fluteFade : 0;
        const r = baseR - fluteDepth;
        pos.setX(i, (x / rad) * r);
        pos.setZ(i, (z / rad) * r);
      }
      pos.setY(i, y + height * 0.5);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function createKalathosGeo(rBot, rTopLip, height) {
    const pts = [];
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      // Graceful outward bell curve flaring sharply at the top lip
      const flare = Math.pow(t, 2.2) * (rTopLip - rBot);
      const lip = t > 0.88 ? Math.sin(((t - 0.88) / 0.12) * Math.PI) * rBot * 0.14 : 0;
      pts.push(new THREE.Vector2(rBot + flare + lip, t * height));
    }
    return new THREE.LatheGeometry(pts, 24);
  }

  function createAcanthusLeafGeo(leafW, leafH, leafT, curlOut) {
    // Tapered, outward-curling acanthus leaf with central midrib
    const geo = new THREE.BoxGeometry(leafW, leafH, leafT, 3, 6, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const t = Math.max(0, Math.min(1, (y + leafH * 0.5) / leafH)); // 0 at base, 1 at tip
      // Lobed taper toward tip
      const widthScale = (1 - 0.52 * Math.pow(t, 1.5)) * (1 + 0.14 * Math.sin(t * Math.PI * 3));
      // Outward curve + drooping tip curl at top
      const bendZ = Math.pow(t, 1.8) * curlOut + (t > 0.78 ? Math.pow((t - 0.78) / 0.22, 2) * curlOut * 0.55 : 0);
      const droopY = t > 0.82 ? -Math.pow((t - 0.82) / 0.18, 2) * leafH * 0.12 : 0;
      // Central spine ridge
      const midrib = (1 - Math.min(1, Math.abs(x) / (leafW * 0.5))) * leafT * 0.45 * (1 - t * 0.5);
      pos.setX(i, x * widthScale);
      pos.setY(i, y + leafH * 0.5 + droopY);
      pos.setZ(i, z + bendZ + (z > 0 ? midrib : 0));
    }
    geo.computeVertexNormals();
    return geo;
  }

  function createConcaveAbacusGeo(halfSpan, height) {
    const shape = new THREE.Shape();
    const s = halfSpan;
    const c = s * 0.16; // clipped corner chamfer
    const inward = s * 0.76; // concave midpoint pull-in
    shape.moveTo(-s + c, -s);
    shape.quadraticCurveTo(0, -inward, s - c, -s);
    shape.lineTo(s, -s + c);
    shape.quadraticCurveTo(inward, 0, s, s - c);
    shape.lineTo(s - c, s);
    shape.quadraticCurveTo(0, inward, -s + c, s);
    shape.lineTo(-s, s - c);
    shape.quadraticCurveTo(-inward, 0, -s, -s + c);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: height,
      bevelEnabled: true,
      bevelThickness: height * 0.14,
      bevelSize: height * 0.1,
      bevelSegments: 2,
      curveSegments: 10,
    });
    geo.rotateX(-Math.PI * 0.5);
    return geo;
  }

  // 2. Peripteral Colonnade (X x Y perimeter)
  let cIdx = 0;
  // Shared reusable geometries for Corinthian capitals & fluted shafts (fast instancing across all columns)
  const corRBot = colH * 0.062;
  const corRTop = corRBot * 0.84;
  const corCapH = corRBot * 2.15;
  const corKalathosGeo = order === 2 ? createKalathosGeo(corRTop * 0.98, corRBot * 1.48, corCapH * 0.82) : null;
  const corLeafLowGeo = order === 2 ? createAcanthusLeafGeo(corRBot * 0.56, corCapH * 0.42, corRBot * 0.12, corRBot * 0.34) : null;
  const corLeafHighGeo = order === 2 ? createAcanthusLeafGeo(corRBot * 0.52, corCapH * 0.64, corRBot * 0.12, corRBot * 0.44) : null;
  const corAbacusGeo = order === 2 ? createConcaveAbacusGeo(corRBot * 1.56, corCapH * 0.17) : null;
  const corTorusLowGeo = order === 2 ? new THREE.TorusGeometry(corRBot * 1.24, corRBot * 0.16, 10, 24) : null;
  const corTorusHighGeo = order === 2 ? new THREE.TorusGeometry(corRBot * 1.12, corRBot * 0.13, 10, 24) : null;
  const corAstragalGeo = order === 2 ? new THREE.TorusGeometry(corRTop * 1.03, corRTop * 0.085, 8, 22) : null;
  const corVoluteGeo = order === 2 ? new THREE.TorusGeometry(corRBot * 0.19, corRBot * 0.075, 8, 16) : null;
  const corFlowerGeo = order === 2 ? new THREE.CylinderGeometry(corRBot * 0.2, corRBot * 0.16, corRBot * 0.12, 10) : null;
  if (corTorusLowGeo) corTorusLowGeo.rotateX(Math.PI * 0.5);
  if (corTorusHighGeo) corTorusHighGeo.rotateX(Math.PI * 0.5);
  if (corAstragalGeo) corAstragalGeo.rotateX(Math.PI * 0.5);

  for (let ix = 0; ix < colsX; ix++) {
    for (let iz = 0; iz < colsY; iz++) {
      if (ix > 0 && ix < colsX - 1 && iz > 0 && iz < colsY - 1) continue;
      if (interiorView === 2 && ix === colsX - 1 && iz > 0 && iz < colsY - 1) continue;
      cIdx++;
      const cx = -spanX * 0.5 + ix * spacing;
      const cz = -spanZ * 0.5 + iz * spacing;
      const rBot = colH * (order === 0 ? 0.095 : order === 1 ? 0.078 : 0.062);
      const rTop = rBot * (order === 2 ? 0.84 : 0.78);

      let frac = 1.0;
      if (ruin > 0.08 && rng() < ruin * 0.75) {
        frac = Math.max(0.18, 1.0 - ruin * (0.35 + rng() * 0.65));
      }
      let actualH = colH * frac;
      let yCur = yStylo;

      if (order === 1) {
        const baseH = rBot * 0.95;
        addBox(g, `Col_${cIdx}_Plinth`, [rBot * 2.5, baseH * 0.45, rBot * 2.5], [cx, yCur + baseH * 0.225, cz], matMarble);
        addCyl(g, `Col_${cIdx}_Torus`, rBot * 1.22, rBot * 1.12, baseH * 0.55, [cx, yCur + baseH * 0.725, cz], matMarble, 16);
        yCur += baseH;
        actualH = Math.max(0.4, actualH - baseH);
      } else if (order === 2) {
        // Authentic Attic-Corinthian base: square plinth -> lower torus -> concave scotia -> upper torus
        const baseH = rBot * 1.18;
        const plinthH = baseH * 0.36;
        addBox(g, `Col_${cIdx}_Plinth`, [rBot * 2.75, plinthH, rBot * 2.75], [cx, yCur + plinthH * 0.5, cz], matMarble);
        addMesh(g, `Col_${cIdx}_TorusLow`, corTorusLowGeo, matMarble, [cx, yCur + plinthH + rBot * 0.14, cz]);
        addCyl(g, `Col_${cIdx}_Scotia`, rBot * 1.08, rBot * 1.16, baseH * 0.26, [cx, yCur + plinthH + rBot * 0.28 + baseH * 0.13, cz], matMarble, 20);
        addMesh(g, `Col_${cIdx}_TorusHigh`, corTorusHighGeo, matMarble, [cx, yCur + baseH - rBot * 0.13, cz]);
        yCur += baseH;
        actualH = Math.max(0.4, actualH - baseH);
      }

      const capH = rBot * (order === 0 ? 0.95 : order === 1 ? 1.15 : 2.15);
      const intact = frac > 0.96;
      const shaftH = Math.max(0.35, actualH - (intact ? capH : 0));
      const rTopCur = rBot + (rTop - rBot) * (shaftH / colH);
      const shaftGeo = order === 2
        ? createFlutedEntasisGeo(rBot, rTopCur, shaftH, 24, 7)
        : createEntasisCylGeo(rBot, rTopCur, shaftH, order === 0 ? 16 : 20, 6);
      addMesh(g, `Col_${cIdx}_Shaft`, shaftGeo, matMarble, [cx, yCur, cz]);
      const yTop = yCur + shaftH;

      if (intact) {
        if (order === 0) {
          addCyl(g, `Col_${cIdx}_Echinus`, rTop * 0.98, rBot * 1.32, capH * 0.55, [cx, yTop + capH * 0.275, cz], matMarble, 18);
          addBox(g, `Col_${cIdx}_Abacus`, [rBot * 2.55, capH * 0.45, rBot * 2.55], [cx, yTop + capH * 0.775, cz], matMarble);
        } else if (order === 1) {
          addCyl(g, `Col_${cIdx}_Neck`, rTop, rBot * 1.15, capH * 0.45, [cx, yTop + capH * 0.225, cz], matMarble, 16);
          for (const sx of [-1, 1]) {
            addCyl(g, `Col_${cIdx}_Volute_${sx}`, rBot * 0.48, rBot * 0.48, rBot * 2.1, [cx + sx * rBot * 1.08, yTop + capH * 0.52, cz], matMarble, 12, [Math.PI * 0.5, 0, 0]);
          }
          addBox(g, `Col_${cIdx}_Abacus`, [rBot * 2.4, capH * 0.25, rBot * 2.1], [cx, yTop + capH * 0.88, cz], matMarble);
        } else {
          // Authentic Corinthian Capital: Astragal -> Kalathos bell -> 2 staggered tiers of curved acanthus leaves -> 8 diagonal corner volutes -> Concave molded abacus with 4 abacus flowers
          addMesh(g, `Col_${cIdx}_Astragal`, corAstragalGeo, matMarble, [cx, yTop + rTop * 0.05, cz]);
          addMesh(g, `Col_${cIdx}_Kalathos`, corKalathosGeo, matMarble, [cx, yTop + rTop * 0.04, cz]);

          // Tier 1 (ima folia): 8 lower curved acanthus leaves
          for (let k = 0; k < 8; k++) {
            const ang = (2 * Math.PI * k) / 8;
            addMesh(
              g,
              `Col_${cIdx}_LeafLow_${k}`,
              corLeafLowGeo,
              matMarble,
              [cx + Math.sin(ang) * rTop * 1.02, yTop + capH * 0.05, cz + Math.cos(ang) * rTop * 1.02],
              [0, ang, 0]
            );
          }
          // Tier 2 (secunda folia): 8 taller staggered acanthus leaves
          for (let k = 0; k < 8; k++) {
            const ang = (2 * Math.PI * (k + 0.5)) / 8;
            addMesh(
              g,
              `Col_${cIdx}_LeafHigh_${k}`,
              corLeafHighGeo,
              matMarble,
              [cx + Math.sin(ang) * rTop * 1.12, yTop + capH * 0.14, cz + Math.cos(ang) * rTop * 1.12],
              [0, ang, 0]
            );
          }
          // 4 diagonal corner volutes (helices) spiraling out beneath the 4 abacus horns
          for (let k = 0; k < 4; k++) {
            const ang = Math.PI * 0.25 + (k * Math.PI) * 0.5;
            const vr = rBot * 1.38;
            addMesh(
              g,
              `Col_${cIdx}_Volute_${k}`,
              corVoluteGeo,
              matMarble,
              [cx + Math.cos(ang) * vr, yTop + capH * 0.72, cz + Math.sin(ang) * vr],
              [0, -ang + Math.PI * 0.5, 0]
            );
          }
          // Concave-sided molded abacus
          addMesh(g, `Col_${cIdx}_Abacus`, corAbacusGeo, matMarble, [cx, yTop + capH * 0.82, cz]);
          // 4 abacus rosette flowers (flos abaci) centered on each concave face
          for (let k = 0; k < 4; k++) {
            const ang = (k * Math.PI) * 0.5;
            const fr = rBot * 1.24;
            addMesh(
              g,
              `Col_${cIdx}_Flos_${k}`,
              corFlowerGeo,
              matAcro,
              [cx + Math.sin(ang) * fr, yTop + capH * 0.9, cz + Math.cos(ang) * fr],
              [Math.PI * 0.5, 0, -ang]
            );
          }
        }
      } else {
        const dr = rBot * 0.92;
        addCyl(g, `Col_${cIdx}_Drum`, dr, dr * 0.97, rBot * 1.45, [cx + (rng() - 0.5) * 1.4, yStylo + dr, cz + (rng() - 0.5) * 1.4], m.limestonePlinth, 14, [Math.PI * 0.5, 0, rng() * Math.PI]);
      }
    }
  }

  // 3. Inner Cella Sanctuary, Interior Colonnade, Mosaic Floor & Cult Statue
  const cellaW = Math.max(2.6, spanX - spacing * 1.75);
  const cellaL = Math.max(4.0, spanZ - spacing * 2.1);
  const cellaH = colH * (ruin < 0.45 ? 1.0 : Math.max(0.42, 1.0 - (ruin - 0.35) * 0.7));
  const wallT = 0.55;

  const matIvory = new THREE.MeshStandardMaterial({ name: 'Chryselephantine_Ivory', color: '#f3ebd8', roughness: 0.38, metalness: 0.04 });
  const matDarkMarble = new THREE.MeshStandardMaterial({ name: 'Dark_Floor_Marble', color: '#56524b', roughness: 0.55, metalness: 0.06 });
  const matEmber = new THREE.MeshStandardMaterial({ name: 'Brazier_Embers', color: '#ff6b24', emissive: '#ff4800', emissiveIntensity: 1.35, roughness: 0.5 });

  // Cella exterior walls (omit Right wall when interiorView === 2 for side cutaway)
  for (const [side, sx] of [['Left', -1], ['Right', 1]]) {
    if (interiorView === 2 && sx === 1) continue;
    addBox(g, `Cella_Wall_${side}`, [wallT, cellaH, cellaL], [sx * (cellaW * 0.5 - wallT * 0.5), yStylo + cellaH * 0.5, 0], matCella);
  }
  addBox(g, 'Cella_Wall_Back', [cellaW, cellaH, wallT], [0, yStylo + cellaH * 0.5, -cellaL * 0.5 + wallT * 0.5], matCella);

  const doorW = Math.min(2.4, cellaW * 0.44);
  const doorH = Math.min(3.9, cellaH * 0.76);
  const pierW = Math.max(0.4, (cellaW - doorW) * 0.5);
  const zFront = cellaL * 0.5 - wallT * 0.5;
  for (const [side, sx] of [['Left', -1], ['Right', 1]]) {
    addBox(g, `Cella_Pier_${side}`, [pierW, cellaH, wallT], [sx * (doorW * 0.5 + pierW * 0.5), yStylo + cellaH * 0.5, zFront], matCella);
  }
  if (cellaH > doorH + 0.2) {
    const lh = cellaH - doorH;
    addBox(g, 'Cella_DoorLintel', [doorW + 0.36, lh, wallT * 1.08], [0, yStylo + doorH + lh * 0.5, zFront], matMarble);
  }
  // Bronze double doors swung inward so the illuminated sanctuary interior is visible
  const leafW = doorW * 0.48;
  for (const [side, sx] of [['Left', -1], ['Right', 1]]) {
    const hingeX = sx * (doorW * 0.5 - 0.04);
    const openAngle = sx * 0.92;
    const midX = hingeX - sx * Math.cos(Math.abs(openAngle)) * leafW * 0.5;
    const midZ = zFront - 0.14 - Math.sin(Math.abs(openAngle)) * leafW * 0.5;
    addBox(g, `Bronze_Door_${side}`, [leafW, doorH - 0.06, 0.12], [midX, yStylo + (doorH - 0.06) * 0.5, midZ], matBronze, [0, openAngle, 0]);
  }

  // Pronaos (front porch) & Opisthodomos (rear porch) columns in antis
  const porchColR = colH * 0.052;
  const porchColH = Math.max(1.2, cellaH - 0.35);
  for (const [porch, zOff] of [['Pronaos', cellaL * 0.5 + spacing * 0.42], ['Opisthodomos', -cellaL * 0.5 - spacing * 0.42]]) {
    if (Math.abs(zOff) > spanZ * 0.46) continue;
    for (const sx of [-1, 1]) {
      const px = sx * Math.min(cellaW * 0.26, doorW * 0.52);
      addMesh(g, `${porch}_Col_${sx}`, createEntasisCylGeo(porchColR, porchColR * 0.82, porchColH, 14, 4), matMarble, [px, yStylo, zOff]);
      addBox(g, `${porch}_Cap_${sx}`, [porchColR * 2.5, porchColR * 0.85, porchColR * 2.5], [px, yStylo + porchColH + porchColR * 0.4, zOff], matMarble);
    }
  }

  // Cella interior inlaid marble mosaic floor & entrance threshold
  const innerW = Math.max(1.6, cellaW - wallT * 2);
  const innerL = Math.max(2.6, cellaL - wallT * 2);
  const yFloor = yStylo + 0.07;
  addBox(g, 'Cella_Floor_Base', [innerW, 0.07, innerL], [0, yStylo + 0.035, 0], matMarble);
  addBox(g, 'Cella_Threshold', [doorW + 0.3, 0.1, wallT * 1.25], [0, yStylo + 0.05, zFront], matDarkMarble);
  const tileCols = Math.max(3, Math.min(8, Math.floor(innerW / 0.85)));
  const tileRows = Math.max(4, Math.min(14, Math.floor(innerL / 0.85)));
  const tw = (innerW * 0.9) / tileCols;
  const tl = (innerL * 0.9) / tileRows;
  for (let tx = 0; tx < tileCols; tx++) {
    for (let tz = 0; tz < tileRows; tz++) {
      if ((tx + tz) % 2 !== 0) continue;
      const fx = -innerW * 0.45 + (tx + 0.5) * tw;
      const fz = -innerL * 0.45 + (tz + 0.5) * tl;
      addBox(g, `Cella_Tile_${tx}_${tz}`, [tw * 0.94, 0.018, tl * 0.94], [fx, yFloor + 0.009, fz], matDarkMarble);
    }
  }

  // Interior double-row nave colonnade + longitudinal architrave beams
  const innerColR = Math.max(0.14, colH * 0.044);
  const innerColH = Math.max(1.6, cellaH - 0.58);
  const naveX = Math.max(0.75, innerW * 0.31);
  const nInnerCols = Math.max(3, Math.min(7, Math.floor(innerL / 2.2)));
  const innerSpanZ = innerL * 0.74;
  for (const [side, sx] of [['Left', -1], ['Right', 1]]) {
    const ixPos = sx * naveX;
    for (let ic = 0; ic < nInnerCols; ic++) {
      const izPos = -innerSpanZ * 0.5 + (innerSpanZ * ic) / Math.max(1, nInnerCols - 1);
      addBox(g, `InnerCol_${side}_${ic}_Base`, [innerColR * 2.5, innerColR * 0.7, innerColR * 2.5], [ixPos, yFloor + innerColR * 0.35, izPos], matMarble);
      addMesh(g, `InnerCol_${side}_${ic}_Shaft`, createEntasisCylGeo(innerColR, innerColR * 0.84, innerColH - innerColR * 1.4, 14, 4), matMarble, [ixPos, yFloor + innerColR * 0.7, izPos]);
      addBox(g, `InnerCol_${side}_${ic}_Cap`, [innerColR * 2.5, innerColR * 0.7, innerColR * 2.5], [ixPos, yFloor + innerColH - innerColR * 0.35, izPos], order === 2 ? matAcro : matMarble);
    }
    // Longitudinal gallery architrave beam
    addBox(g, `InnerArchitrave_${side}`, [innerColR * 2.1, 0.34, innerSpanZ + innerColR * 2.8], [ixPos, yFloor + innerColH + 0.17, 0], matMarble);
  }

  // Chryselephantine Cult Statue & Stepped Marble Pedestal (rear of nave)
  const zStatue = -innerL * 0.27;
  const pedW = Math.min(innerW * 0.44, 2.2);
  const pedD = Math.min(innerL * 0.2, 1.55);
  const pedH = Math.min(1.25, cellaH * 0.23);
  addBox(g, 'Cult_Pedestal_Step', [pedW * 1.18, pedH * 0.22, pedD * 1.18], [0, yFloor + pedH * 0.11, zStatue], matDarkMarble);
  addBox(g, 'Cult_Pedestal_Body', [pedW, pedH * 0.64, pedD], [0, yFloor + pedH * 0.22 + pedH * 0.32, zStatue], matMarble);
  addBox(g, 'Cult_Pedestal_Cap', [pedW * 1.08, pedH * 0.14, pedD * 1.08], [0, yFloor + pedH * 0.93, zStatue], matAcro);

  const statBaseY = yFloor + pedH;
  const statH = Math.min(cellaH * 0.62, Math.max(2.0, colH * 0.56));
  const statR = statH * 0.14;
  // Draped lower robe, gilded cuirass/aegis, ivory shoulders/head, crested helmet, spear & shield
  addCyl(g, 'Cult_Statue_Robe', statR * 0.74, statR * 1.08, statH * 0.54, [0, statBaseY + statH * 0.27, zStatue], matIvory, 16);
  addCyl(g, 'Cult_Statue_Torso', statR * 0.78, statR * 0.68, statH * 0.24, [0, statBaseY + statH * 0.66, zStatue], matAcro, 14);
  addMesh(g, 'Cult_Statue_Head', new THREE.SphereGeometry(statR * 0.48, 14, 12), matIvory, [0, statBaseY + statH * 0.85, zStatue]);
  addBox(g, 'Cult_Statue_Crest', [statR * 0.26, statR * 0.62, statR * 1.15], [0, statBaseY + statH * 0.95, zStatue], matAcro);
  // Gilded spear (right hand) & bronze-gold shield (left side)
  addCyl(g, 'Cult_Statue_Spear', statR * 0.08, statR * 0.08, statH * 1.06, [statR * 1.15, statBaseY + statH * 0.53, zStatue + statR * 0.15], matAcro, 10);
  addCyl(g, 'Cult_Statue_Shield', statR * 0.92, statR * 0.92, statR * 0.16, [-statR * 1.15, statBaseY + statH * 0.34, zStatue + statR * 0.18], matAcro, 18, [0, 0, Math.PI * 0.5]);

  // Offering Table (Trapeza) + Gilded Libation Bowls in front of cult statue
  const zTable = zStatue + pedD * 0.5 + 1.15;
  if (zTable < innerL * 0.36) {
    const tblW = Math.min(1.35, innerW * 0.32);
    const tblH = 0.82;
    addBox(g, 'Trapeza_Top', [tblW, 0.1, 0.68], [0, yFloor + tblH, zTable], matMarble);
    for (const sx of [-1, 1]) {
      addBox(g, `Trapeza_Leg_${sx}`, [0.12, tblH, 0.54], [sx * (tblW * 0.38), yFloor + tblH * 0.5, zTable], matMarble);
      addCyl(g, `Trapeza_Phiale_${sx}`, 0.14, 0.09, 0.07, [sx * tblW * 0.22, yFloor + tblH + 0.085, zTable], matAcro, 12);
    }
  }

  // Bronze Tripod Braziers with glowing embers flanking the central nave
  const brazierZList = innerL > 7 ? [-innerL * 0.05, innerL * 0.22] : [innerL * 0.12];
  const brazierX = Math.max(0.55, naveX * 0.66);
  for (let bi = 0; bi < brazierZList.length; bi++) {
    const bz = brazierZList[bi];
    for (const sx of [-1, 1]) {
      const bx = sx * brazierX;
      for (let leg = 0; leg < 3; leg++) {
        const la = (leg * Math.PI * 2) / 3;
        addCyl(g, `Brazier_Leg_${bi}_${sx}_${leg}`, 0.03, 0.035, 0.92, [bx + Math.cos(la) * 0.16, yFloor + 0.45, bz + Math.sin(la) * 0.16], matBronze, 8, [Math.sin(la) * 0.15, 0, -Math.cos(la) * 0.15]);
      }
      addCyl(g, `Brazier_Bowl_${bi}_${sx}`, 0.28, 0.14, 0.16, [bx, yFloor + 0.94, bz], matBronze, 14);
      addCyl(g, `Brazier_Ember_${bi}_${sx}`, 0.21, 0.18, 0.06, [bx, yFloor + 1.02, bz], matEmber, 12);
    }
  }

  // Coffered Interior Ceiling Beams (hidden in roof cutaway modes)
  if (interiorView === 0 && ruin < 0.55) {
    const nBeams = Math.max(3, Math.floor(innerL / 1.8));
    for (let b = 0; b < nBeams; b++) {
      const bz = -innerL * 0.42 + (innerL * 0.84 * b) / Math.max(1, nBeams - 1);
      addBox(g, `Cella_Ceiling_Beam_${b}`, [innerW + 0.1, 0.24, 0.26], [0, yStylo + cellaH - 0.16, bz], m.oakTimber);
    }
  }

  // 4. Entablature (Architrave + Triglyph/Metope Frieze + Cornice)
  const yEntab = yStylo + colH;
  const archH = 0.52;
  const friezeH = 0.58;
  const corniceH = 0.28;
  const entabW = spanX + 0.92;
  const entabL = spanZ + 0.92;

  if (ruin < 0.72 && interiorView === 0) {
    if (order === 2) {
      // Authentic Corinthian 3-fascia stepped architrave
      for (let f = 0; f < 3; f++) {
        const fh = archH / 3;
        const proj = f * 0.055;
        const fy = yEntab + (f + 0.5) * fh;
        addBox(g, `Entab_Fascia_${f}_F`, [entabW + proj * 2, fh, 0.74 + proj * 2], [0, fy, spanZ * 0.5], matMarble);
        addBox(g, `Entab_Fascia_${f}_B`, [entabW + proj * 2, fh, 0.74 + proj * 2], [0, fy, -spanZ * 0.5], matMarble);
        addBox(g, `Entab_Fascia_${f}_L`, [0.74 + proj * 2, fh, entabL + proj * 2], [-spanX * 0.5, fy, 0], matMarble);
        addBox(g, `Entab_Fascia_${f}_R`, [0.74 + proj * 2, fh, entabL + proj * 2], [spanX * 0.5, fy, 0], matMarble);
      }
      // Continuous sculpted Corinthian frieze (no Doric triglyphs) + gilded relief medallions
      const yFrieze = yEntab + archH;
      addBox(g, 'Entab_Frieze_Core', [entabW + 0.08, friezeH, entabL + 0.08], [0, yFrieze + friezeH * 0.5, 0], matMarble);
      addBox(g, 'Entab_Frieze_Band', [entabW + 0.14, friezeH * 0.56, entabL + 0.14], [0, yFrieze + friezeH * 0.5, 0], matRed);
      const nMedX = Math.max(4, (colsX - 1) * 2);
      for (let i = 0; i < nMedX; i++) {
        const mx = -spanX * 0.45 + (spanX * 0.9 * i) / Math.max(1, nMedX - 1);
        for (const sz of [-1, 1]) {
          addCyl(g, `Frieze_Rosette_FB_${i}_${sz}`, 0.14, 0.14, 0.08, [mx, yFrieze + friezeH * 0.5, sz * (entabL * 0.5 + 0.09)], matAcro, 10, [Math.PI * 0.5, 0, 0]);
        }
      }
      // Dentil course + Modillion cornice
      const yCornice = yFrieze + friezeH;
      const dentilStep = 0.34;
      const nDentX = Math.floor(entabW / dentilStep);
      for (let i = 0; i <= nDentX; i++) {
        const dx = -entabW * 0.5 + (entabW * i) / Math.max(1, nDentX);
        for (const sz of [-1, 1]) {
          addBox(g, `Dentil_FB_${i}_${sz}`, [0.14, 0.12, 0.16], [dx, yCornice - 0.04, sz * (entabL * 0.5 + 0.14)], matMarble);
        }
      }
      const nDentZ = Math.floor(entabL / dentilStep);
      for (let j = 1; j < nDentZ; j++) {
        const dz = -entabL * 0.5 + (entabL * j) / Math.max(1, nDentZ);
        for (const sx of [-1, 1]) {
          addBox(g, `Dentil_LR_${j}_${sx}`, [0.16, 0.12, 0.14], [sx * (entabW * 0.5 + 0.14), yCornice - 0.04, dz], matMarble);
        }
      }
      // Modillion brackets under projecting corona
      const modStep = 0.95;
      const nModX = Math.max(4, Math.floor(entabW / modStep));
      for (let i = 0; i <= nModX; i++) {
        const mx = -entabW * 0.5 + (entabW * i) / Math.max(1, nModX);
        for (const sz of [-1, 1]) {
          addBox(g, `Modillion_FB_${i}_${sz}`, [0.18, 0.12, 0.34], [mx, yCornice + 0.06, sz * (entabL * 0.5 + 0.24)], matMarble);
        }
      }
      addBox(g, 'Entab_Cornice', [entabW + 0.78, corniceH, entabL + 0.78], [0, yCornice + corniceH * 0.5 + 0.04, 0], matMarble);
    } else {
      addBox(g, 'Entab_Arch_Front', [entabW, archH, 0.74], [0, yEntab + archH * 0.5, spanZ * 0.5], matMarble);
      addBox(g, 'Entab_Arch_Back', [entabW, archH, 0.74], [0, yEntab + archH * 0.5, -spanZ * 0.5], matMarble);
      addBox(g, 'Entab_Arch_Left', [0.74, archH, entabL], [-spanX * 0.5, yEntab + archH * 0.5, 0], matMarble);
      addBox(g, 'Entab_Arch_Right', [0.74, archH, entabL], [spanX * 0.5, yEntab + archH * 0.5, 0], matMarble);

      const yFrieze = yEntab + archH;
      addBox(g, 'Entab_Frieze_Core', [entabW - 0.06, friezeH, entabL - 0.06], [0, yFrieze + friezeH * 0.5, 0], matRed);

      const nTriX = (colsX - 1) * 2 + 1;
      for (let i = 0; i < nTriX; i++) {
        const tx = -spanX * 0.5 + (spanX * i) / Math.max(1, nTriX - 1);
        for (const sz of [-1, 1]) {
          addBox(g, `Triglyph_FB_${i}_${sz}`, [0.34, friezeH * 0.94, 0.14], [tx, yFrieze + friezeH * 0.5, sz * entabL * 0.5], matBlue);
        }
      }
      const nTriZ = (colsY - 1) * 2 + 1;
      for (let j = 1; j < nTriZ - 1; j++) {
        const tz = -spanZ * 0.5 + (spanZ * j) / Math.max(1, nTriZ - 1);
        for (const sx of [-1, 1]) {
          addBox(g, `Triglyph_LR_${j}_${sx}`, [0.14, friezeH * 0.94, 0.34], [sx * entabW * 0.5, yFrieze + friezeH * 0.5, tz], matBlue);
        }
      }

      const yCornice = yFrieze + friezeH;
      addBox(g, 'Entab_Cornice', [entabW + 0.56, corniceH, entabL + 0.56], [0, yCornice + corniceH * 0.5, 0], matMarble);
    }

    const yCornice = yEntab + archH + friezeH;

    // 5. Pitched Terracotta Roof, Pediments & Acroteria
    const yRoof = yCornice + corniceH;
    const pedHW = entabW * 0.5 + 0.28;
    const pedRise = pedHW * Math.tan(pitch);

    if (ruin < 0.55) {
      for (const [lbl, sz] of [['Front', 1], ['Back', -1]]) {
        const pz = sz * (entabL * 0.5 + 0.05);
        const triPts = [
          [-pedHW + 0.25, yRoof],
          [pedHW - 0.25, yRoof],
          [0, yRoof + pedRise - 0.12],
        ];
        addMesh(g, `Pediment_${lbl}`, createExtrudedShapeGeo(triPts, 0.36), matRed, [0, 0, pz]);
        addCyl(g, `Pediment_Sculp_C_${lbl}`, 0.26, 0.22, pedRise * 0.62, [0, yRoof + pedRise * 0.31, pz + sz * 0.18], matMarble, 10);
        for (const ss of [-1, 1]) {
          addCyl(g, `Pediment_Sculp_S_${lbl}_${ss}`, 0.2, 0.16, pedRise * 0.42, [ss * pedHW * 0.32, yRoof + pedRise * 0.21, pz + sz * 0.16], matMarble, 10);
        }
      }

      const slopeLen = (pedHW + 0.22) / Math.cos(pitch);
      const roofLen = entabL + 0.85;
      const bays = 6;
      const bayL = roofLen / bays;
      for (let ib = 0; ib < bays; ib++) {
        if (ruin > 0.2 && rng() < ruin * 0.9) continue;
        const bz = -roofLen * 0.5 + (ib + 0.5) * bayL;
        for (const [side, sx] of [['Left', -1], ['Right', 1]]) {
          const mx = sx * (pedHW + 0.1) * 0.5;
          const my = yRoof + pedRise - (pedHW + 0.1) * 0.5 * Math.tan(pitch) + 0.16;
          addBox(g, `Roof_Tile_${side}_${ib + 1}`, [slopeLen, 0.22, bayL - 0.02], [mx, my, bz], m.terracotta, [0, 0, -sx * pitch]);
        }
      }
      addBox(g, 'Roof_Ridge_Cap', [0.42, 0.24, roofLen + 0.06], [0, yRoof + pedRise + 0.22, 0], m.terracotta);

      for (const sz of [-1, 1]) {
        const az = sz * (entabL * 0.5 + 0.22);
        addBox(g, `Acroterion_Apex_${sz}`, [0.55, 0.72, 0.32], [0, yRoof + pedRise + 0.55, az], matAcro);
        for (const sx of [-1, 1]) {
          addBox(g, `Acroterion_Corner_${sx}_${sz}`, [0.42, 0.52, 0.42], [sx * (pedHW + 0.05), yRoof + 0.34, az], matAcro);
        }
      }
    }
  }

  // 6. Flanking Offering Altars (front forecourt +Z)
  if (hasAltars) {
    const az = styloL * 0.5 + 2.6;
    const ax = Math.max(2.2, styloW * 0.34);
    for (const [lbl, sx] of [['Left', -1], ['Right', 1]]) {
      const cx = sx * ax;
      addBox(g, `Altar_${lbl}_Step`, [1.65, 0.2, 1.15], [cx, 0.1, az], matStylo);
      addBox(g, `Altar_${lbl}_Body`, [1.25, 0.82, 0.82], [cx, 0.61, az], matMarble);
      addBox(g, `Altar_${lbl}_Table`, [1.48, 0.16, 1.02], [cx, 1.1, az], matMarble);
      addCyl(g, `Altar_${lbl}_Basin`, 0.32, 0.42, 0.14, [cx, 1.25, az], matBronze, 14);
    }
  }

  // 7. Surrounding Votive Statues
  if (numStatues > 0) {
    const spots = [
      [-styloW * 0.5 - 2.1, styloL * 0.32],
      [styloW * 0.5 + 2.1, styloL * 0.32],
      [-styloW * 0.5 - 2.1, 0],
      [styloW * 0.5 + 2.1, 0],
      [-styloW * 0.5 - 2.1, -styloL * 0.32],
      [styloW * 0.5 + 2.1, -styloL * 0.32],
    ];
    for (let i = 0; i < numStatues; i++) {
      const [sx, sz] = spots[i];
      addBox(g, `Statue_${i + 1}_Plinth`, [0.95, 0.22, 0.95], [sx, 0.11, sz], matStylo);
      addBox(g, `Statue_${i + 1}_Pedestal`, [0.68, 1.1, 0.68], [sx, 0.77, sz], matMarble);
      addBox(g, `Statue_${i + 1}_Cap`, [0.82, 0.14, 0.82], [sx, 1.39, sz], matMarble);
      const y0 = 1.46;
      addCyl(g, `Statue_${i + 1}_Drape`, 0.22, 0.18, 0.88, [sx, y0 + 0.44, sz], matMarble, 10);
      addBox(g, `Statue_${i + 1}_Torso`, [0.42, 0.56, 0.24], [sx, y0 + 1.14, sz], matMarble);
      addCyl(g, `Statue_${i + 1}_Head`, 0.13, 0.12, 0.26, [sx, y0 + 1.56, sz], matMarble, 10);
      addCyl(g, `Statue_${i + 1}_Staff`, 0.025, 0.025, 1.95, [sx + 0.28, y0 + 0.98, sz], matBronze, 8);
    }
  }

  return g;
}

// ===========================================================================
// 7. PROCEDURAL GREEK GYMNASIUM & GARDEN GENERATOR
// ===========================================================================
function buildGreekGymnasium(p, m) {
  const g = new THREE.Group();
  g.name = 'Greek_Gymnasium_Garden';

  const plotW = Math.max(18, Number(p.plot_w));
  const plotL = Math.max(24, Number(p.plot_l));
  const order = Math.max(0, Math.min(1, Math.round(p.order)));
  const mode = Math.max(0, Math.min(1, Math.round(p.layout_mode))); // 0=Urban, 1=Suburban Grove
  const foliage = Math.max(0, Math.min(1, Number(p.foliage_density)));
  const ruin = Math.max(0, Math.min(1, Number(p.ruin_state)));
  const water = Math.max(0, Math.min(1, Number(p.water_fullness)));
  const props = Math.max(0, Math.min(1, Number(p.prop_density)));
  const rng = seededRng(7123);

  const matMarble = m.pentelicMarble;
  const matLime = m.stylobate;
  const matWall = m.ashlarLight;
  const matSand = new THREE.MeshStandardMaterial({ name: 'Palaestra_Sand', color: '#d4bc8f', roughness: 0.95 });
  const matGravel = new THREE.MeshStandardMaterial({ name: 'Garden_Gravel', color: '#c2baa8', roughness: 0.92 });
  const matGrass = new THREE.MeshStandardMaterial({ name: 'Grove_Meadow', color: '#668047', roughness: 0.9 });
  const matWater = new THREE.MeshStandardMaterial({ name: 'Spring_Water', color: '#2e8f9e', roughness: 0.14 });
  const matBronze = new THREE.MeshStandardMaterial({ name: 'Gym_Bronze', color: '#4d3b24', roughness: 0.4, metalness: 0.82 });
  const matBark = new THREE.MeshStandardMaterial({ name: 'Tree_Bark', color: '#4d3826', roughness: 0.9 });
  const matPlane = new THREE.MeshStandardMaterial({ name: 'Plane_Foliage', color: '#477033', roughness: 0.84 });
  const matOlive = new THREE.MeshStandardMaterial({ name: 'Olive_Foliage', color: '#6b7d54', roughness: 0.86 });
  const matCypress = new THREE.MeshStandardMaterial({ name: 'Cypress_Foliage', color: '#294a26', roughness: 0.84 });
  const matScroll = new THREE.MeshStandardMaterial({ name: 'Papyrus_Scroll', color: '#e0d1a8', roughness: 0.85 });

  const addCol = (name, cx, cz, y0, h) => {
    const rBot = order === 0 ? 0.24 : 0.2;
    const rTop = rBot * 0.8;
    let frac = 1.0;
    if (ruin > 0.12 && rng() < ruin * 0.65) frac = Math.max(0.22, 1 - ruin * (0.35 + rng() * 0.55));
    let actualH = h * frac;
    let yCur = y0;
    if (order === 1) {
      addBox(g, `${name}_Base`, [rBot * 2.5, 0.14, rBot * 2.5], [cx, yCur + 0.07, cz], matMarble);
      yCur += 0.14;
      actualH = Math.max(0.3, actualH - 0.14);
    }
    const intact = frac > 0.95;
    const capH = order === 0 ? 0.24 : 0.28;
    const shaftH = Math.max(0.25, actualH - (intact ? capH : 0));
    addCyl(g, `${name}_Shaft`, rBot, rBot + (rTop - rBot) * (shaftH / h), shaftH, [cx, yCur + shaftH * 0.5, cz], matMarble, 12);
    if (intact) {
      const yt = yCur + shaftH;
      if (order === 0) {
        addCyl(g, `${name}_Ech`, rTop, rBot * 1.32, capH * 0.55, [cx, yt + capH * 0.275, cz], matMarble, 12);
        addBox(g, `${name}_Abac`, [rBot * 2.5, capH * 0.45, rBot * 2.5], [cx, yt + capH * 0.775, cz], matMarble);
      } else {
        addBox(g, `${name}_Vol`, [rBot * 2.6, capH * 0.6, rBot * 1.8], [cx, yt + capH * 0.35, cz], matMarble);
        addBox(g, `${name}_Abac`, [rBot * 2.3, capH * 0.35, rBot * 2.0], [cx, yt + capH * 0.82, cz], matMarble);
      }
    }
  };

  const addTree = (name, kind, cx, cz, y0, sc) => {
    if (kind === 'cypress') {
      addCyl(g, `${name}_T`, 0.14 * sc, 0.09 * sc, 0.7 * sc, [cx, y0 + 0.35 * sc, cz], matBark, 8);
      addCyl(g, `${name}_C`, 0.62 * sc, 0.08 * sc, 4.6 * sc, [cx, y0 + 0.7 * sc + 2.1 * sc, cz], matCypress, 10);
    } else if (kind === 'olive') {
      addCyl(g, `${name}_T`, 0.22 * sc, 0.14 * sc, 1.25 * sc, [cx, y0 + 0.625 * sc, cz], matBark, 8);
      const c1 = new THREE.IcosahedronGeometry(1.15 * sc, 1);
      c1.scale(1.15, 0.72, 1.05);
      addMesh(g, `${name}_C1`, c1, matOlive, [cx, y0 + 2.0 * sc, cz]);
    } else {
      addCyl(g, `${name}_T`, 0.28 * sc, 0.18 * sc, 2.1 * sc, [cx, y0 + 1.05 * sc, cz], matBark, 8);
      const c1 = new THREE.IcosahedronGeometry(1.75 * sc, 1);
      c1.scale(1.25, 0.68, 1.15);
      addMesh(g, `${name}_C1`, c1, matPlane, [cx, y0 + 3.15 * sc, cz]);
    }
  };

  const addExedra = (name, cx, cz, y0, r, faceAng) => {
    const segs = 7;
    for (let i = 0; i < segs; i++) {
      const a = faceAng - Math.PI * 0.45 + (Math.PI * 0.9 * (i + 0.5)) / segs;
      const segW = ((Math.PI * r) / segs) * 0.96;
      addBox(g, `${name}_S_${i}`, [0.58, 0.48, segW], [cx + Math.cos(a) * r, y0 + 0.24, cz + Math.sin(a) * r], matMarble, [0, -a, 0]);
      addBox(g, `${name}_B_${i}`, [0.16, 0.92, segW], [cx + Math.cos(a) * (r + 0.26), y0 + 0.46, cz + Math.sin(a) * (r + 0.26)], matLime, [0, -a, 0]);
    }
  };

  const gardenFrac = mode === 0 ? 0.28 : 0.46;
  const xystosW = Math.max(3.6, plotW * 0.18);
  const palZoneW = plotW - xystosW - 0.8;
  const palZoneL = plotL * (1 - gardenFrac);
  const gardenL = plotL * gardenFrac;

  const y0 = 0.28;
  addBox(g, 'Complex_Terrace', [plotW, y0, plotL], [0, y0 * 0.5, 0], matLime);

  const palCx = -xystosW * 0.5 - 0.2;
  const palCz = -gardenL * 0.5; // North = -Z
  const xysCx = plotW * 0.5 - xystosW * 0.5 - 0.2;
  const garCz = palZoneL * 0.5; // South = +Z

  // 1. Central Sand Palaestra Courtyard
  const roomD = 3.2;
  const porticoD = 2.4;
  const courtW = Math.max(6, palZoneW - 2 * (roomD + porticoD));
  const courtL = Math.max(6, palZoneL - 2 * (roomD + porticoD));
  addBox(g, 'Palaestra_Sand', [courtW, 0.08, courtL], [palCx, y0 + 0.04, palCz], matSand);

  const curbW = 0.32;
  addBox(g, 'Curb_N', [courtW + 2 * curbW, 0.16, curbW], [palCx, y0 + 0.08, palCz - courtL * 0.5 - curbW * 0.5], matMarble);
  addBox(g, 'Curb_S', [courtW + 2 * curbW, 0.16, curbW], [palCx, y0 + 0.08, palCz + courtL * 0.5 + curbW * 0.5], matMarble);
  addBox(g, 'Curb_W', [curbW, 0.16, courtL], [palCx - courtW * 0.5 - curbW * 0.5, y0 + 0.08, palCz], matMarble);
  addBox(g, 'Curb_E', [curbW, 0.16, courtL], [palCx + courtW * 0.5 + curbW * 0.5, y0 + 0.08, palCz], matMarble);

  // 2. 4-Sided Peristyle Colonnade + Portico Roofs
  const colH = 3.6;
  const periW = courtW + 0.8;
  const periL = courtL + 0.8;
  const nx = Math.max(4, Math.round(periW / 2.2) + 1);
  const nz = Math.max(4, Math.round(periL / 2.2) + 1);
  let cn = 0;
  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      if (ix > 0 && ix < nx - 1 && iz > 0 && iz < nz - 1) continue;
      cn++;
      addCol(`PeriCol_${cn}`, palCx - periW * 0.5 + (periW * ix) / (nx - 1), palCz - periL * 0.5 + (periL * iz) / (nz - 1), y0, colH);
    }
  }

  const yRoof = y0 + colH;
  if (ruin < 0.65) {
    const rp = THREE.MathUtils.degToRad(14);
    for (const [lbl, sz] of [['N', -1], ['S', 1]]) {
      if (ruin > 0.25 && rng() < ruin * 0.6) continue;
      addBox(g, `Beam_${lbl}`, [periW + 0.4, 0.36, 0.38], [palCx, yRoof + 0.18, palCz + sz * periL * 0.5], matMarble);
      addBox(g, `Roof_${lbl}`, [palZoneW - 0.2, 0.2, porticoD + roomD + 0.4], [palCx, yRoof + 0.65, palCz + sz * (periL * 0.5 + (porticoD + roomD) * 0.5)], m.terracotta, [-sz * rp, 0, 0]);
    }
    for (const [lbl, sx] of [['W', -1], ['E', 1]]) {
      if (ruin > 0.25 && rng() < ruin * 0.6) continue;
      addBox(g, `Beam_${lbl}`, [0.38, 0.36, periL + 0.4], [palCx + sx * periW * 0.5, yRoof + 0.18, palCz], matMarble);
      addBox(g, `Roof_${lbl}`, [porticoD + roomD + 0.4, 0.2, periL + 0.2], [palCx + sx * (periW * 0.5 + (porticoD + roomD) * 0.5), yRoof + 0.65, palCz], m.terracotta, [0, 0, sx * rp]);
    }
  }

  // 3. Enclosure Walls + Ephebeion, Oil Room & Loutron Basins
  const wallH = colH * (ruin < 0.45 ? 1 : Math.max(0.45, 1 - (ruin - 0.35) * 0.65));
  const wt = 0.42;
  const oxW = palCx - palZoneW * 0.5 + wt * 0.5;
  const oxE = palCx + palZoneW * 0.5 - wt * 0.5;
  const ozN = palCz - palZoneL * 0.5 + wt * 0.5;
  const ozS = palCz + palZoneL * 0.5 - wt * 0.5;

  addBox(g, 'Wall_N', [palZoneW, wallH, wt], [palCx, y0 + wallH * 0.5, ozN], matWall);
  addBox(g, 'Wall_W', [wt, wallH, palZoneL], [oxW, y0 + wallH * 0.5, palCz], matWall);
  addBox(g, 'Wall_E', [wt, wallH, palZoneL], [oxE, y0 + wallH * 0.5, palCz], matWall);
  const portalW = Math.min(4.6, courtW * 0.55);
  const wingW = Math.max(1, (palZoneW - portalW) * 0.5);
  for (const [lbl, sx] of [['L', -1], ['R', 1]]) {
    addBox(g, `Wall_S_${lbl}`, [wingW, wallH, wt], [palCx + sx * (portalW * 0.5 + wingW * 0.5), y0 + wallH * 0.5, ozS], matWall);
  }

  // Ephebeion (North) + Oil Room (West) + Loutron Washbasins (East)
  addBox(g, 'Ephebeion_Bench', [courtW * 0.78, 0.48, 0.55], [palCx, y0 + 0.24, ozN + 0.65], matMarble);
  addBox(g, 'OilRoom_Bench', [0.55, 0.46, courtL * 0.55], [oxW + 0.65, y0 + 0.23, palCz], matMarble);
  for (let bi = 0; bi < 3; bi++) {
    const bz = palCz - courtL * 0.28 + bi * (courtL * 0.28);
    addBox(g, `Loutron_Basin_${bi + 1}`, [0.92, 0.86, 1.45], [oxE - 0.85, y0 + 0.43, bz], matMarble);
    if (water > 0.05) {
      const wh = 0.06 + 0.16 * water;
      addBox(g, `Loutron_Water_${bi + 1}`, [0.72, wh, 1.24], [oxE - 0.85, y0 + 0.68 + wh * 0.5, bz], matWater);
    }
  }

  // 4. Covered Running Track (Xystos)
  addBox(g, 'Xystos_Floor', [xystosW - 0.3, 0.08, plotL - 1.2], [xysCx, y0 + 0.04, 0], matSand);
  addBox(g, 'Xystos_Balbis', [xystosW - 0.5, 0.12, 0.42], [xysCx, y0 + 0.06, plotL * 0.44], matMarble);
  addBox(g, 'Xystos_BackWall', [wt, wallH, plotL - 0.8], [xysCx + xystosW * 0.5 - wt * 0.5, y0 + wallH * 0.5, 0], matWall);
  const nXys = Math.max(6, Math.round((plotL - 2) / 2.8) + 1);
  for (let i = 0; i < nXys; i++) {
    addCol(`XysCol_${i + 1}`, xysCx - xystosW * 0.5 + 0.35, -plotL * 0.46 + (plotL * 0.92 * i) / (nXys - 1), y0, colH);
  }
  if (ruin < 0.6) {
    addBox(g, 'Xystos_Roof', [xystosW + 0.4, 0.24, plotL - 0.6], [xysCx, yRoof + 0.55, 0], m.terracotta, [0, 0, THREE.MathUtils.degToRad(10)]);
  }

  // 5. Sacred Philosophical Garden (+Z)
  addBox(g, 'Garden_Meadow', [palZoneW - 0.4, 0.06, gardenL - 0.4], [palCx, y0 + 0.03, garCz], matGrass);
  addBox(g, 'Walkway_NS', [2.4, 0.09, gardenL - 0.4], [palCx, y0 + 0.045, garCz], matGravel);
  addBox(g, 'Walkway_EW', [palZoneW - 0.6, 0.09, 1.8], [palCx, y0 + 0.045, garCz], matGravel);

  for (const [lbl, sx] of [['W', -1], ['E', 1]]) {
    const chX = palCx + sx * 1.65;
    addBox(g, `Channel_${lbl}`, [0.58, 0.18, gardenL - 1.2], [chX, y0 + 0.09, garCz], matLime);
    if (water > 0.05) {
      addBox(g, `Channel_Water_${lbl}`, [0.36, 0.06 + 0.08 * water, gardenL - 1.4], [chX, y0 + 0.14 + 0.04 * water, garCz], matWater);
    }
  }

  const exOff = Math.max(3.6, palZoneW * 0.3);
  addExedra('Exedra_W', palCx - exOff, garCz, y0, 1.85, Math.PI);
  addExedra('Exedra_E', palCx + exOff, garCz, y0, 1.85, 0);

  if (foliage > 0.04) {
    const trees = [
      ['plane', palCx - palZoneW * 0.38, garCz + gardenL * 0.3, 1.05],
      ['plane', palCx + palZoneW * 0.38, garCz + gardenL * 0.3, 1.0],
      ['olive', palCx - palZoneW * 0.36, garCz - gardenL * 0.28, 0.95],
      ['olive', palCx + palZoneW * 0.36, garCz - gardenL * 0.28, 1.02],
      ['cypress', palCx - 2.6, garCz + gardenL * 0.36, 1.05],
      ['cypress', palCx + 2.6, garCz + gardenL * 0.36, 1.0],
      ['cypress', palCx - 2.6, garCz - gardenL * 0.34, 0.96],
      ['cypress', palCx + 2.6, garCz - gardenL * 0.34, 1.02],
      ['olive', palCx - palZoneW * 0.22, garCz + gardenL * 0.18, 0.88],
      ['olive', palCx + palZoneW * 0.22, garCz + gardenL * 0.18, 0.92],
      ['plane', palCx - palZoneW * 0.42, garCz - 0.2, 0.95],
      ['plane', palCx + palZoneW * 0.42, garCz - 0.2, 0.9],
    ];
    const nt = Math.max(1, Math.round(trees.length * foliage));
    for (let i = 0; i < nt; i++) addTree(`Tree_${i + 1}`, trees[i][0], trees[i][1], trees[i][2], y0 + 0.05, trees[i][3]);
  }

  // Herms & Athlete Statues
  for (const [lbl, sx] of [['W', -1], ['E', 1]]) {
    const hx = palCx + sx * (portalW * 0.5 + 0.6);
    const hz = ozS + 0.7;
    addBox(g, `Herm_${lbl}_Shaft`, [0.3, 1.45, 0.26], [hx, y0 + 0.725, hz], matMarble);
    addCyl(g, `Herm_${lbl}_Head`, 0.12, 0.11, 0.26, [hx, y0 + 1.6, hz], matMarble, 10);
  }
  for (const [lbl, az] of [['Pal', palCz - courtL * 0.5 - 0.9], ['Gar', garCz + gardenL * 0.36]]) {
    addBox(g, `Athlete_${lbl}_Ped`, [0.65, 1.05, 0.65], [palCx, y0 + 0.525, az], matMarble);
    addCyl(g, `Athlete_${lbl}_Body`, 0.18, 0.16, 1.35, [palCx, y0 + 1.72, az], matBronze, 10);
  }

  // 6. Prop Sockets (Discus Rack, Oil Flasks & Strigils, Scrolls)
  if (props > 0.1) {
    const rx = palCx + courtW * 0.5 + 1.15;
    addBox(g, 'Prop_DiscusRack', [0.45, 0.75, 1.4], [rx, y0 + 0.375, palCz + 1.2], m.agedOak);
    for (let i = 0; i < Math.max(1, Math.round(4 * props)); i++) {
      addCyl(g, `Prop_Discus_${i + 1}`, 0.13, 0.13, 0.03, [rx, y0 + 0.84, palCz + 0.75 + i * 0.28], matBronze, 12, [0, 0, Math.PI * 0.5]);
      addCyl(g, `Prop_Flask_${i + 1}`, 0.14, 0.08, 0.52, [oxW + 1.6, y0 + 0.26, palCz - 1.5 + i * 0.95], m.terracotta, 10);
    }
    addBox(g, 'Prop_ScrollShelf', [1.6, 1.1, 0.38], [palCx + 2.4, y0 + 0.55, ozN + 0.65], m.agedOak);
    for (let i = 0; i < Math.max(1, Math.round(5 * props)); i++) {
      addCyl(g, `Prop_Scroll_${i + 1}`, 0.04, 0.04, 0.34, [palCx + 1.85 + i * 0.26, y0 + 1.14, ozN + 0.65], matScroll, 8, [Math.PI * 0.5, 0, 0]);
    }
  }

  return g;
}

// ===========================================================================
// 8. PROCEDURAL TREE GENERATOR (Oak | Olive | Cypress | Umbrella Pine)
// ===========================================================================
function addBranchSegment3D(group, name, p0, p1, r0, r1, mat, segs = 8) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  if (len < 1e-4) return;
  const geo = new THREE.CylinderGeometry(r1, r0, len, segs);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.position.copy(p0).add(p1).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
}

function buildProceduralTree(p) {
  const g = new THREE.Group();
  g.name = 'Procedural_Tree';

  const species = Math.max(0, Math.min(3, Math.round(p.species)));
  const height = Math.max(2.5, Number(p.height));
  const rTrunk = Math.max(0.08, Number(p.trunk_radius));
  const levels = Math.max(1, Math.min(4, Math.round(p.branch_levels)));
  const spreadRad = THREE.MathUtils.degToRad(Math.max(12, Math.min(65, Number(p.branch_spread))));
  const density = Math.max(0, Math.min(1, Number(p.foliage_density)));
  const season = Math.max(0, Math.min(3, Math.round(p.season)));
  const seed = Math.round(Number(p.seed));
  const rng = seededRng(1000 + seed * 37 + species * 113);

  const barkHex = ['#473321', '#615747', '#4d3829', '#663d26'][species];
  let leafA = '#38662b';
  let leafB = '#4f8038';
  if (season === 1) {
    leafA = '#dba3b8';
    leafB = '#f0ccd6';
  } else if (season === 2) {
    leafA = '#c26b24';
    leafB = '#db9e2e';
  } else if (season === 3) {
    leafA = '#73786b';
    leafB = '#8c9185';
  } else {
    const pal = [
      ['#38662b', '#4f8038'],
      ['#61754f', '#7a8c63'],
      ['#244724', '#335c2e'],
      ['#2e592e', '#427038'],
    ][species];
    [leafA, leafB] = pal;
  }

  const matBark = new THREE.MeshStandardMaterial({ name: 'Tree_Bark', color: barkHex, roughness: 0.9 });
  const matLeafA = new THREE.MeshStandardMaterial({ name: 'Tree_Foliage_Primary', color: leafA, roughness: 0.82, flatShading: true });
  const matLeafB = new THREE.MeshStandardMaterial({ name: 'Tree_Foliage_Highlight', color: leafB, roughness: 0.8, flatShading: true });

  const addCanopy = (name, center, r, scaleXYZ, mat, detail = 1) => {
    const geo = new THREE.IcosahedronGeometry(r, detail);
    geo.scale(scaleXYZ[0], scaleXYZ[1], scaleXYZ[2]);
    addMesh(g, name, geo, mat, [center.x, center.y, center.z]);
  };

  // 1. Root flare buttresses at Y = 0
  for (let ri = 0; ri < 5; ri++) {
    const ang = (2 * Math.PI * ri) / 5 + (rng() - 0.5) * 0.4;
    const pRoot = new THREE.Vector3(Math.cos(ang) * rTrunk * 1.9, 0, Math.sin(ang) * rTrunk * 1.9);
    const pJoin = new THREE.Vector3(Math.cos(ang) * rTrunk * 0.4, height * 0.1, Math.sin(ang) * rTrunk * 0.4);
    addBranchSegment3D(g, `Root_${ri + 1}`, pRoot, pJoin, rTrunk * 0.42, rTrunk * 0.26, matBark, 6);
  }

  if (species === 2) {
    // Columnar Mediterranean Cypress
    addBranchSegment3D(g, 'Trunk', new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, height * 0.88, 0), rTrunk * 0.85, rTrunk * 0.12, matBark, 10);
    if (season !== 3 && density > 0.04) {
      const nTiers = Math.max(6, Math.round(12 * density));
      for (let i = 0; i < nTiers; i++) {
        const t = i / Math.max(1, nTiers - 1);
        const y = height * (0.14 + 0.82 * t);
        const rad = height * 0.145 * Math.sin(Math.PI * (0.15 + 0.82 * t)) * (0.75 + 0.35 * density);
        const ang = rng() * Math.PI * 2;
        const pos = new THREE.Vector3(Math.cos(ang) * rad * 0.18, y, Math.sin(ang) * rad * 0.18);
        addCanopy(`Cypress_Tier_${i + 1}`, pos, Math.max(0.22, rad), [0.85, 1.55, 0.85], i % 2 === 0 ? matLeafA : matLeafB, 1);
      }
    }
  } else {
    const trunkFrac = species === 0 ? 0.34 : species === 1 ? 0.28 : 0.56;
    const trunkH = height * trunkFrac;
    const midBend = new THREE.Vector3((rng() - 0.5) * 0.36, trunkH * 0.52, (rng() - 0.5) * 0.36);
    const topTrunk = new THREE.Vector3((rng() - 0.5) * 0.28, trunkH, (rng() - 0.5) * 0.28);
    addBranchSegment3D(g, 'Trunk_Lower', new THREE.Vector3(0, 0, 0), midBend, rTrunk, rTrunk * 0.78, matBark, 10);
    addBranchSegment3D(g, 'Trunk_Upper', midBend, topTrunk, rTrunk * 0.78, rTrunk * 0.62, matBark, 10);

    const tips = [];
    let segIdx = 0;
    const grow = (p0, dir, len, rad, depth) => {
      const p1 = p0.clone().addScaledVector(dir, len);
      segIdx++;
      addBranchSegment3D(g, `Branch_${depth}_${segIdx}`, p0, p1, rad, rad * 0.62, matBark, Math.max(5, 9 - depth));
      if (depth >= levels) {
        tips.push(p1);
        return;
      }
      const nKids = depth === 1 ? (species === 1 ? 4 : 3) : 2;
      const baseAz = rng() * Math.PI * 2;
      for (let ci = 0; ci < nKids; ci++) {
        const az = baseAz + (2 * Math.PI * ci) / nKids + (rng() - 0.5) * 0.7;
        let tilt = spreadRad * (0.75 + rng() * 0.4);
        if (species === 3 && depth === 1) tilt *= 1.15;
        const up = dir.clone().normalize();
        const ref = Math.abs(up.x) < 0.85 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
        const u = new THREE.Vector3().crossVectors(up, ref).normalize();
        const v = new THREE.Vector3().crossVectors(up, u).normalize();
        const radial = u.multiplyScalar(Math.cos(az)).add(v.multiplyScalar(Math.sin(az)));
        const childDir = up.multiplyScalar(Math.cos(tilt)).addScaledVector(radial, Math.sin(tilt));
        childDir.y += species !== 3 ? 0.22 : 0.12;
        childDir.normalize();
        grow(p1, childDir, len * (0.66 + rng() * 0.14), rad * 0.64, depth + 1);
      }
    };

    const initLen = height * (species === 0 ? 0.34 : species === 1 ? 0.3 : 0.28);
    grow(topTrunk, new THREE.Vector3(0, 1, 0), initLen, rTrunk * 0.56, 1);

    if (season !== 3 && density > 0.04) {
      const flatY = species === 3 ? 0.55 : species === 1 ? 0.72 : 0.82;
      const baseR = height * (species === 0 ? 0.145 : species === 1 ? 0.135 : 0.155) * (0.65 + 0.55 * density);
      tips.forEach((tip, idx) => {
        if (rng() > 0.25 + 0.85 * density) return;
        const rc = baseR * (0.82 + rng() * 0.4);
        const m1 = idx % 2 === 0 ? matLeafA : matLeafB;
        const m2 = idx % 2 === 0 ? matLeafB : matLeafA;
        addCanopy(`Canopy_${idx}_A`, tip.clone().add(new THREE.Vector3(0, rc * 0.22, 0)), rc, [1.15, flatY, 1.05], m1, 1);
        if (density > 0.55) {
          const off = new THREE.Vector3((rng() - 0.5) * rc, rc * 0.35, (rng() - 0.5) * rc);
          addCanopy(`Canopy_${idx}_B`, tip.clone().add(off), rc * 0.72, [1.1, flatY, 1.0], m2, 1);
        }
      });
    }
  }

  return g;
}

// ===========================================================================
// 9. PROCEDURAL EVERYDAY ITEM GENERATOR (16 Parametric Product Archetypes)
// ===========================================================================
const ITEM_PALETTES = [
  // 0: Matte Tactical
  { body: 0x2a2d34, secondary: 0x454a54, metal: 0x9aa3ad, accent: 0xf26419, glass: 0x1e2c38, grip: 0x181a1f, rough: 0.62, metalness: 0.12 },
  // 1: Machined Brass & Wood
  { body: 0x8b6239, secondary: 0xc59b43, metal: 0xd4af37, accent: 0x3b2618, glass: 0xdbe9f4, grip: 0x2d1e14, rough: 0.45, metalness: 0.35 },
  // 2: Stainless Industrial
  { body: 0xb8c0c8, secondary: 0x525b66, metal: 0xd4dbe2, accent: 0xd63638, glass: 0x223344, grip: 0x25282e, rough: 0.32, metalness: 0.72 },
  // 3: Safety Hi-Vis
  { body: 0xf0651a, secondary: 0xe8b923, metal: 0xcbd2d9, accent: 0xf7f9fb, glass: 0x1d2733, grip: 0x202328, rough: 0.5, metalness: 0.1 },
  // 4: Editorial Ceramic & Canvas
  { body: 0xeae4d8, secondary: 0xc9b99f, metal: 0x8e867a, accent: 0xb85c38, glass: 0xcfe0e8, grip: 0x6b6054, rough: 0.78, metalness: 0.05 },
  // 5: Outdoor Olive & Sand
  { body: 0x556246, secondary: 0xbda883, metal: 0x7c8478, accent: 0xd97b29, glass: 0x283834, grip: 0x2c3027, rough: 0.72, metalness: 0.14 },
  // 6: Cobalt Marine
  { body: 0x224c7a, secondary: 0xe8eef5, metal: 0xc8d2dc, accent: 0xff8c24, glass: 0x6ea8d8, grip: 0x172433, rough: 0.48, metalness: 0.2 },
  // 7: Archival Paper & Ink
  { body: 0xf2eadb, secondary: 0x25354c, metal: 0xb8964c, accent: 0x8c2f39, glass: 0xd8e2ec, grip: 0x1c2533, rough: 0.82, metalness: 0.06 },
];

function makeItemSeedRng(seed) {
  let a = (Math.round(seed) * 2654435761) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildProceduralItem(p) {
  const g = new THREE.Group();
  g.name = 'Procedural_Item';

  const archetype = Math.max(0, Math.min(15, Math.round(p.archetype ?? 0)));
  const presetIdx = Math.max(0, Math.min(ITEM_PALETTES.length - 1, Math.round(p.material_preset ?? 0)));
  const pal = ITEM_PALETTES[presetIdx];
  const W = Math.max(0.2, p.width ?? 0.9);
  const H = Math.max(0.12, p.height ?? 0.7);
  const D = Math.max(0.1, p.depth ?? 0.55);
  const detail = Math.max(0, Math.min(1, p.detail_level ?? 0.75));
  const wear = Math.max(0, Math.min(1, p.wear ?? 0.15));
  const rng = makeItemSeedRng(p.seed ?? 17);

  const mkMat = (hex, rough, metal, extra = {}) =>
    new THREE.MeshStandardMaterial({
      color: hex,
      roughness: Math.max(0.08, Math.min(0.98, rough + wear * 0.22)),
      metalness: Math.max(0, Math.min(1, metal * (1 - wear * 0.25))),
      ...extra,
    });

  const bodyMat = mkMat(pal.body, pal.rough, pal.metalness);
  const secMat = mkMat(pal.secondary, Math.min(0.95, pal.rough + 0.08), pal.metalness * 0.8);
  const metalMat = mkMat(pal.metal, 0.28, 0.86);
  const accentMat = mkMat(pal.accent, 0.42, 0.15);
  const glassMat = mkMat(pal.glass, 0.12, 0.1, { emissive: pal.glass, emissiveIntensity: 0.18 });
  const gripMat = mkMat(pal.grip, 0.88, 0.04);

  const addCyl = (name, rTop, rBot, h, segs, pos, mat, rot = [0, 0, 0]) =>
    addMesh(g, name, new THREE.CylinderGeometry(rTop, rBot, h, segs), mat, pos, rot);

  const addTorus = (name, r, tube, pos, mat, rot = [0, 0, 0]) =>
    addMesh(g, name, new THREE.TorusGeometry(r, tube, 14, 32), mat, pos, rot);

  if (archetype === 0) {
    // 0: Handheld Device (Flipper Zero, Radio, Monitor, Sensor)
    const bodyH = H * 0.82;
    addBox(g, 'Chassis', [W, bodyH, D * 0.55], [0, bodyH * 0.5, 0], bodyMat);
    addBox(g, 'Bezel', [W * 0.84, bodyH * 0.44, D * 0.08], [0, bodyH * 0.68, D * 0.275], gripMat);
    addBox(g, 'Screen', [W * 0.74, bodyH * 0.36, D * 0.04], [0, bodyH * 0.68, D * 0.305], glassMat);
    if (detail > 0.2) {
      addCyl('DPad', W * 0.14, W * 0.15, D * 0.08, 16, [-W * 0.18, bodyH * 0.28, D * 0.29], accentMat, [Math.PI / 2, 0, 0]);
      addCyl('BtnA', W * 0.065, W * 0.065, D * 0.07, 14, [W * 0.18, bodyH * 0.32, D * 0.29], secMat, [Math.PI / 2, 0, 0]);
      addCyl('BtnB', W * 0.065, W * 0.065, D * 0.07, 14, [W * 0.29, bodyH * 0.22, D * 0.29], accentMat, [Math.PI / 2, 0, 0]);
      const antH = H * (0.28 + rng() * 0.22);
      addCyl('Antenna', D * 0.05, D * 0.07, antH, 12, [W * 0.32, bodyH + antH * 0.5, 0], gripMat);
      addBox(g, 'SideGripL', [W * 0.06, bodyH * 0.7, D * 0.44], [-W * 0.51, bodyH * 0.45, 0], gripMat);
      addBox(g, 'SideGripR', [W * 0.06, bodyH * 0.7, D * 0.44], [W * 0.51, bodyH * 0.45, 0], gripMat);
    }
  } else if (archetype === 1) {
    // 1: Hard Case / Safe / Dry-Box
    const baseH = H * 0.66;
    const lidH = H * 0.3;
    addBox(g, 'CaseBase', [W, baseH, D], [0, baseH * 0.5, 0], bodyMat);
    addBox(g, 'CaseLid', [W * 1.02, lidH, D * 1.02], [0, baseH + lidH * 0.5, 0], secMat);
    addBox(g, 'SealBand', [W * 1.03, H * 0.05, D * 1.03], [0, baseH, 0], gripMat);
    if (detail > 0.25) {
      for (const sx of [-1, 1]) {
        addBox(g, `Latch_${sx}`, [W * 0.12, H * 0.22, D * 0.09], [sx * W * 0.28, baseH, D * 0.52], accentMat);
        for (const sz of [-1, 1]) {
          addBox(g, `Bumper_${sx}_${sz}`, [W * 0.11, H * 0.98, D * 0.11], [sx * W * 0.47, H * 0.49, sz * D * 0.47], gripMat);
        }
      }
      addBox(g, 'Handle', [W * 0.34, H * 0.09, D * 0.1], [0, baseH * 0.55, D * 0.55], metalMat);
      const ribs = 3 + Math.floor(detail * 3);
      for (let i = 0; i < ribs; i++) {
        const rx = -W * 0.32 + (i / Math.max(1, ribs - 1)) * W * 0.64;
        addBox(g, `Rib_${i}`, [W * 0.04, H * 0.04, D * 0.84], [rx, baseH + lidH + H * 0.02, 0], bodyMat);
      }
    }
  } else if (archetype === 2) {
    // 2: Bottle / Canister / Sprayer
    const r = Math.min(W, D) * 0.44;
    const bodyH = H * 0.66;
    const shoulderH = H * 0.14;
    const neckH = H * 0.1;
    const capH = H * 0.1;
    addCyl('VesselBody', r, r * 0.96, bodyH, 24, [0, bodyH * 0.5, 0], bodyMat);
    addCyl('Shoulder', r * 0.42, r, shoulderH, 24, [0, bodyH + shoulderH * 0.5, 0], bodyMat);
    addCyl('Neck', r * 0.36, r * 0.4, neckH, 20, [0, bodyH + shoulderH + neckH * 0.5, 0], secMat);
    addCyl('Cap', r * 0.42, r * 0.42, capH, 20, [0, bodyH + shoulderH + neckH + capH * 0.5, 0], accentMat);
    if (detail > 0.25) {
      addCyl('LabelBand', r * 1.015, r * 1.015, bodyH * 0.48, 24, [0, bodyH * 0.52, 0], secMat);
      if (rng() > 0.45) {
        addBox(g, 'Nozzle', [r * 0.8, capH * 0.65, r * 0.34], [r * 0.45, bodyH + shoulderH + neckH + capH * 0.55, 0], gripMat);
      }
    }
  } else if (archetype === 3) {
    // 3: Dial / Compass / Watch / Optical Gauge
    const r = Math.min(W, H) * 0.46;
    const t = Math.min(D * 0.55, r * 0.42);
    addCyl('DialHousing', r, r * 1.04, t, 28, [0, r + 0.02, 0], metalMat, [Math.PI / 2, 0, 0]);
    addCyl('DialFace', r * 0.84, r * 0.84, t * 0.2, 28, [0, r + 0.02, t * 0.46], bodyMat, [Math.PI / 2, 0, 0]);
    addCyl('DialGlass', r * 0.86, r * 0.86, t * 0.06, 28, [0, r + 0.02, t * 0.55], glassMat, [Math.PI / 2, 0, 0]);
    addBox(g, 'BasePlate', [W * 0.92, t * 0.24, D * 0.72], [0, t * 0.12, 0], secMat);
    if (detail > 0.2) {
      const angle = (rng() - 0.5) * 2.2;
      addBox(g, 'Needle', [r * 0.09, r * 0.72, t * 0.08], [0, r + 0.02, t * 0.52], accentMat, [0, 0, angle]);
      addCyl('Crown', r * 0.14, r * 0.14, r * 0.22, 14, [0, r * 2.02, 0], metalMat);
      addTorus('LanyardRing', r * 0.18, r * 0.04, [0, r * 2.18, 0], metalMat);
    }
  } else if (archetype === 4) {
    // 4: Long Tool / Rod / Shovel / Wrench / Pump
    const shaftLen = Math.max(W, H) * 0.92;
    const shaftR = Math.min(W, D) * 0.09;
    const yMid = shaftR * 1.5;
    addCyl('Shaft', shaftR, shaftR, shaftLen * 0.64, 16, [0, yMid, 0], metalMat, [0, 0, Math.PI / 2]);
    addCyl('Handle', shaftR * 1.55, shaftR * 1.45, shaftLen * 0.34, 16, [-shaftLen * 0.36, yMid, 0], gripMat, [0, 0, Math.PI / 2]);
    addCyl('Collar', shaftR * 1.7, shaftR * 1.7, shaftLen * 0.05, 16, [-shaftLen * 0.18, yMid, 0], accentMat, [0, 0, Math.PI / 2]);
    addBox(g, 'ToolHead', [shaftLen * 0.28, shaftR * 1.1, Math.max(D * 0.65, shaftR * 5.2)], [shaftLen * 0.38, yMid, 0], bodyMat);
    if (detail > 0.3) {
      addBox(g, 'HeadEdge', [shaftLen * 0.06, shaftR * 0.65, Math.max(D * 0.66, shaftR * 5.3)], [shaftLen * 0.52, yMid, 0], metalMat);
      addTorus('EndLoop', shaftR * 1.2, shaftR * 0.32, [-shaftLen * 0.55, yMid, 0], metalMat);
    }
  } else if (archetype === 5) {
    // 5: Cable / Coil / Strap / Hose
    const outerR = Math.min(W, D) * 0.42;
    const tubeR = Math.max(0.035, Math.min(H * 0.16, outerR * 0.22));
    const turns = 2 + Math.floor(detail * 2);
    for (let i = 0; i < turns; i++) {
      const y = tubeR + i * tubeR * 1.75;
      addTorus(`Coil_${i}`, outerR - i * tubeR * 0.18, tubeR, [0, y, 0], i % 2 === 0 ? bodyMat : secMat, [Math.PI / 2, 0, 0]);
    }
    if (detail > 0.2) {
      addBox(g, 'ClampL', [outerR * 0.42, tubeR * 2.2, tubeR * 2.2], [-outerR * 0.85, tubeR * 2.2, outerR * 0.55], accentMat, [0, 0.4, 0]);
      addBox(g, 'ClampR', [outerR * 0.42, tubeR * 2.2, tubeR * 2.2], [outerR * 0.85, tubeR * 2.2, outerR * 0.55], gripMat, [0, -0.4, 0]);
      addBox(g, 'TieWrap', [tubeR * 2.8, tubeR * (turns * 1.9 + 0.6), tubeR * 2.8], [0, tubeR * turns, outerR], metalMat);
    }
  } else if (archetype === 6) {
    // 6: Notebook / Book / Clipboard / Pad
    const thick = Math.max(0.07, H * 0.26);
    addBox(g, 'CoverBot', [W, thick * 0.16, D], [0, thick * 0.08, 0], bodyMat);
    addBox(g, 'PageBlock', [W * 0.94, thick * 0.68, D * 0.94], [W * 0.02, thick * 0.5, 0], secMat);
    addBox(g, 'CoverTop', [W, thick * 0.16, D], [0, thick * 0.92, 0], bodyMat);
    addBox(g, 'Spine', [W * 0.09, thick * 1.02, D * 1.01], [-W * 0.47, thick * 0.5, 0], gripMat);
    if (detail > 0.25) {
      addBox(g, 'ElasticBand', [W * 0.07, thick * 1.08, D * 1.03], [W * 0.34, thick * 0.5, 0], accentMat);
      addBox(g, 'ClipOrPlate', [W * 0.28, thick * 0.22, D * 0.14], [0, thick * 1.06, -D * 0.38], metalMat);
    }
  } else if (archetype === 7) {
    // 7: Pen / Stylus / Marker
    const len = Math.max(W, 0.85);
    const r = Math.min(H, D) * 0.16;
    const y = r * 1.25;
    addCyl('Barrel', r, r, len * 0.68, 20, [0, y, 0], bodyMat, [0, 0, Math.PI / 2]);
    addCyl('Grip', r * 1.08, r * 1.08, len * 0.2, 20, [len * 0.18, y, 0], gripMat, [0, 0, Math.PI / 2]);
    addMesh(g, 'TipCone', new THREE.ConeGeometry(r, len * 0.18, 20), metalMat, [len * 0.43, y, 0], [0, 0, -Math.PI / 2]);
    addCyl('EndCap', r * 0.92, r, len * 0.14, 16, [-len * 0.41, y, 0], accentMat, [0, 0, Math.PI / 2]);
    if (detail > 0.2) {
      addBox(g, 'PocketClip', [len * 0.34, r * 0.35, r * 0.4], [-len * 0.22, y + r * 1.12, 0], metalMat);
    }
  } else if (archetype === 8) {
    // 8: Bag / Pack / Pouch / Dry Bag
    addBox(g, 'PackBody', [W * 0.82, H * 0.86, D * 0.72], [0, H * 0.43, 0], bodyMat);
    addBox(g, 'TopFlap', [W * 0.84, H * 0.16, D * 0.76], [0, H * 0.9, 0], secMat);
    addBox(g, 'FrontPocket', [W * 0.62, H * 0.42, D * 0.24], [0, H * 0.32, D * 0.42], secMat);
    if (detail > 0.2) {
      addBox(g, 'ZipLine', [W * 0.58, H * 0.04, D * 0.04], [0, H * 0.52, D * 0.54], accentMat);
      for (const sx of [-1, 1]) {
        addBox(g, `Strap_${sx}`, [W * 0.12, H * 0.76, D * 0.08], [sx * W * 0.24, H * 0.46, -D * 0.4], gripMat);
        addBox(g, `Buckle_${sx}`, [W * 0.11, H * 0.1, D * 0.08], [sx * W * 0.24, H * 0.62, D * 0.41], metalMat);
      }
      addTorus('TopHandle', W * 0.14, W * 0.03, [0, H * 1.0, 0], gripMat);
    }
  } else if (archetype === 9) {
    // 9: Folding Frame / Table / Stool / Stand / Trolley
    const deckY = H * 0.86;
    const legR = Math.min(W, D) * 0.045;
    addBox(g, 'TopDeck', [W, H * 0.09, D], [0, deckY, 0], bodyMat);
    const dx = W * 0.38;
    const dz = D * 0.36;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addCyl(`Leg_${sx}_${sz}`, legR, legR, deckY, 12, [sx * dx, deckY * 0.5, sz * dz], metalMat, [sz * 0.1, 0, -sx * 0.1]);
      }
      addBox(g, `CrossBar_${sx}`, [legR * 1.6, legR * 1.6, dz * 2], [sx * dx, deckY * 0.35, 0], accentMat);
    }
    if (detail > 0.3) {
      addBox(g, 'CenterBrace', [dx * 2, legR * 1.4, legR * 1.4], [0, deckY * 0.35, 0], gripMat);
    }
  } else if (archetype === 10) {
    // 10: Panel / Mat / Traction Board / Sun Shade
    const t = Math.max(0.05, H * 0.16);
    addBox(g, 'BoardBase', [W, t, D], [0, t * 0.5, 0], bodyMat);
    const ribs = 4 + Math.floor(detail * 4);
    for (let i = 0; i < ribs; i++) {
      const rx = -W * 0.42 + (i / Math.max(1, ribs - 1)) * W * 0.84;
      addBox(g, `TractionRib_${i}`, [W * 0.055, t * 0.55, D * 0.86], [rx, t + t * 0.22, 0], i % 2 === 0 ? secMat : accentMat);
    }
    if (detail > 0.25) {
      for (const sx of [-1, 1]) {
        addBox(g, `HandleCut_${sx}`, [W * 0.08, t * 1.15, D * 0.28], [sx * W * 0.45, t * 0.55, 0], gripMat);
      }
    }
  } else if (archetype === 11) {
    // 11: Warning Triangle / Doorstop Wedge / Wheel Chock
    const baseH = H * 0.14;
    addBox(g, 'WedgeBase', [W, baseH, D * 0.55], [0, baseH * 0.5, 0], gripMat);
    const legLen = Math.hypot(W * 0.44, H * 0.82);
    const tilt = Math.atan2(W * 0.44, H * 0.82);
    addBox(g, 'TriLeft', [W * 0.12, legLen, D * 0.22], [-W * 0.22, baseH + H * 0.41, 0], accentMat, [0, 0, -tilt]);
    addBox(g, 'TriRight', [W * 0.12, legLen, D * 0.22], [W * 0.22, baseH + H * 0.41, 0], accentMat, [0, 0, tilt]);
    addBox(g, 'TriBottom', [W * 0.88, W * 0.12, D * 0.22], [0, baseH + W * 0.06, 0], accentMat);
    if (detail > 0.25) {
      addBox(g, 'ReflectorCore', [W * 0.5, H * 0.08, D * 0.26], [0, baseH + H * 0.24, 0], secMat);
    }
  } else if (archetype === 12) {
    // 12: Keyboard / Compact Input Deck / Sensor Hub
    const baseH = Math.max(0.08, H * 0.24);
    addBox(g, 'DeckChassis', [W, baseH, D * 0.72], [0, baseH * 0.5, 0], bodyMat, [0.08, 0, 0]);
    const cols = 5 + Math.floor(detail * 4);
    const rows = 3 + Math.floor(detail * 2);
    const kw = (W * 0.84) / cols;
    const kd = (D * 0.56) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const kx = -W * 0.42 + (c + 0.5) * kw;
        const kz = -D * 0.28 + (r + 0.5) * kd;
        const isAccent = (r === 0 && c === 0) || (r === rows - 1 && c === cols - 1);
        addBox(g, `Key_${r}_${c}`, [kw * 0.82, baseH * 0.45, kd * 0.8], [kx, baseH * 1.05 - kz * 0.08, kz], isAccent ? accentMat : secMat);
      }
    }
  } else if (archetype === 13) {
    // 13: Lock / Hardware / Deadbolt / Strike Plate
    addBox(g, 'BackPlate', [W * 0.52, H * 0.92, D * 0.18], [0, H * 0.46, -D * 0.2], metalMat);
    addCyl('LockCylinder', Math.min(W, H) * 0.22, Math.min(W, H) * 0.24, D * 0.42, 24, [0, H * 0.52, 0], secMat, [Math.PI / 2, 0, 0]);
    addBox(g, 'BoltBar', [W * 0.48, H * 0.2, D * 0.18], [W * 0.34, H * 0.52, 0], accentMat);
    if (detail > 0.2) {
      addBox(g, 'KeySlot', [W * 0.04, H * 0.16, D * 0.08], [0, H * 0.52, D * 0.21], gripMat);
      for (const sy of [-1, 1]) {
        addCyl(`Screw_${sy}`, W * 0.045, W * 0.045, D * 0.08, 12, [0, H * 0.46 + sy * H * 0.34, -D * 0.1], gripMat, [Math.PI / 2, 0, 0]);
      }
    }
  } else if (archetype === 14) {
    // 14: Brush / Sponge / Cloth / Wearables
    const padH = H * 0.36;
    addBox(g, 'PadLower', [W, padH * 0.55, D * 0.72], [0, padH * 0.275, 0], gripMat);
    addBox(g, 'PadUpper', [W * 0.98, padH * 0.55, D * 0.7], [0, padH * 0.8, 0], bodyMat);
    if (detail > 0.2) {
      addBox(g, 'GripBack', [W * 0.76, H * 0.18, D * 0.42], [0, padH * 1.15, 0], secMat);
      addBox(g, 'AccentStripe', [W * 0.99, padH * 0.12, D * 0.71], [0, padH * 0.55, 0], accentMat);
    }
  } else {
    // 15: Tray / Bin / Basket / Cup / Rack
    const wall = Math.min(W, D) * 0.08;
    addBox(g, 'BinFloor', [W, wall, D], [0, wall * 0.5, 0], bodyMat);
    addBox(g, 'WallL', [wall, H, D], [-W * 0.5 + wall * 0.5, H * 0.5, 0], bodyMat);
    addBox(g, 'WallR', [wall, H, D], [W * 0.5 - wall * 0.5, H * 0.5, 0], bodyMat);
    addBox(g, 'WallF', [W, H, wall], [0, H * 0.5, D * 0.5 - wall * 0.5], secMat);
    addBox(g, 'WallB', [W, H, wall], [0, H * 0.5, -D * 0.5 + wall * 0.5], secMat);
    addBox(g, 'RimTop', [W * 1.04, wall * 0.9, D * 1.04], [0, H + wall * 0.35, 0], accentMat);
    if (detail > 0.3) {
      addBox(g, 'FootPedal', [W * 0.28, wall * 0.7, D * 0.18], [0, wall * 0.5, D * 0.58], metalMat);
    }
  }

  return g;
}

// ===========================================================================
// 10. HEAVY-GAUGE JUMPER CABLES (4-6 AWG, 6 m) — Realistic Twin-Lead Coils & Alligator Clamps
// ===========================================================================
function buildJumperCables(p) {
  const g = new THREE.Group();
  g.name = 'Heavy_Gauge_Jumper_Cables';

  const awg = Math.max(4, Math.min(8, Number(p.wire_gauge_awg ?? 4)));
  const lengthM = Math.max(3, Math.min(8, Number(p.cable_length_m ?? 6)));
  const coilR = Math.max(0.14, Math.min(0.32, Number(p.coil_radius ?? 0.22)));
  const jawOpen = THREE.MathUtils.degToRad(Math.max(0, Math.min(28, Number(p.clamp_open_deg ?? 8))));
  const jawMatIdx = Math.max(0, Math.min(2, Math.round(p.jaw_material ?? 0)));
  const hasStrap = Math.round(p.strap_bound ?? 1) > 0;
  const wear = Math.max(0, Math.min(1, Number(p.wear ?? 0.15)));

  // Real 4 AWG jacket OD ~ 13.5mm, 6 AWG ~ 11mm, 8 AWG ~ 9mm (scaled 2.2x for clear studio inspection)
  const scale = 2.2;
  const tubeR = (awg <= 4 ? 0.0082 : awg <= 6 ? 0.0068 : 0.0056) * scale;
  const R = coilR * scale;

  const mkMat = (hex, rough, metal) =>
    new THREE.MeshStandardMaterial({
      color: hex,
      roughness: Math.max(0.1, Math.min(0.95, rough + wear * 0.2)),
      metalness: Math.max(0, Math.min(1, metal * (1 - wear * 0.18))),
    });

  const redJacket = mkMat(0xc82323, 0.46, 0.04);
  const blackJacket = mkMat(0x1b1d22, 0.52, 0.05);
  const redGrip = mkMat(0xd92b2b, 0.68, 0.02);
  const blackGrip = mkMat(0x16181c, 0.72, 0.02);
  const jawHex = jawMatIdx === 0 ? 0xb8643a : jawMatIdx === 1 ? 0xc89a44 : 0xadb5bd;
  const copperMat = mkMat(jawHex, 0.28, 0.88);
  const springSteel = mkMat(0x7c848c, 0.34, 0.85);
  const strapMat = mkMat(0x2a2d34, 0.88, 0.02);

  // Number of coil turns derived from cable length & coil circumference
  const turns = Math.max(2.2, Math.min(6.0, lengthM / (2 * Math.PI * coilR)));

  function buildAlligatorClamp(name, gripMat, pos, yaw) {
    const cg = new THREE.Group();
    cg.name = name;
    cg.position.set(pos[0], pos[1], pos[2]);
    cg.rotation.set(0, yaw, 0);

    const handleL = 0.095 * scale;
    const jawL = 0.072 * scale;
    const w = 0.022 * scale;
    const h = 0.015 * scale;

    // Strain-relief rubber boot at cable entry
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(tubeR * 1.15, tubeR * 1.45, 0.026 * scale, 12), gripMat);
    boot.rotation.z = Math.PI * 0.5;
    boot.position.set(-handleL - 0.012 * scale, -h * 0.6, 0);
    boot.castShadow = true;
    cg.add(boot);

    // Upper & lower jaws + insulated handles pivoted around (0, 0, 0)
    for (const [label, sign] of [['Upper', 1], ['Lower', -1]]) {
      const arm = new THREE.Group();
      arm.name = `${name}_${label}`;
      arm.rotation.z = -sign * jawOpen * 0.5;

      // Insulated handle rear arm
      const handle = new THREE.Mesh(new THREE.BoxGeometry(handleL, h, w), gripMat);
      handle.position.set(-handleL * 0.5, sign * h * 0.75, 0);
      handle.rotation.z = sign * 0.12;
      handle.castShadow = true;
      arm.add(handle);

      // Molded grip ribs along handle
      for (let r = 0; r < 4; r++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(handleL * 0.08, h * 1.12, w * 1.06), gripMat);
        rib.position.set(-handleL * (0.28 + r * 0.16), sign * h * 0.75, 0);
        arm.add(rib);
      }

      // Solid copper jaw body extending forward
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(jawL, h * 0.72, w * 0.86), copperMat);
      jaw.position.set(jawL * 0.5, sign * h * 0.42, 0);
      jaw.castShadow = true;
      arm.add(jaw);

      // Serrated copper teeth gripping inner edge
      for (let t = 0; t < 5; t++) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(w * 0.16, h * 0.42, 4), copperMat);
        tooth.position.set(jawL * (0.24 + t * 0.16), sign * h * 0.06, 0);
        tooth.rotation.z = sign > 0 ? Math.PI : 0;
        arm.add(tooth);
      }

      cg.add(arm);
    }

    // Pivot pin & heavy torsion coil spring
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.34, h * 0.34, w * 1.28, 12), springSteel);
    pin.rotation.x = Math.PI * 0.5;
    cg.add(pin);

    const spring = new THREE.Mesh(new THREE.TorusGeometry(h * 0.62, h * 0.15, 8, 18), springSteel);
    spring.position.set(0, 0, 0);
    cg.add(spring);

    // Copper crimp lug connecting cable inside lower handle
    const lug = new THREE.Mesh(new THREE.CylinderGeometry(tubeR * 0.9, tubeR * 0.9, 0.022 * scale, 10), copperMat);
    lug.rotation.z = Math.PI * 0.5;
    lug.position.set(-handleL * 0.4, -h * 0.3, 0);
    cg.add(lug);

    g.add(cg);
  }

  // Build paired helical coiled leads (Red + on outer/upper track, Black - nested alongside)
  function buildCoiledLead(name, mat, gripMat, radialOffset, phaseOffset, clampSide) {
    const pts = [];
    const totalSamples = Math.round(turns * 28);
    const startAngle = phaseOffset;
    const endAngle = startAngle + turns * Math.PI * 2;

    // Lead-in tail from first clamp
    const pStartA = startAngle;
    const r0 = R + radialOffset;
    const clamp1Pos = [
      Math.cos(pStartA) * (r0 + 0.12 * scale) + clampSide * 0.05 * scale,
      tubeR * 1.4,
      Math.sin(pStartA) * (r0 + 0.12 * scale) + 0.08 * scale,
    ];
    pts.push(new THREE.Vector3(clamp1Pos[0], clamp1Pos[1], clamp1Pos[2]));
    pts.push(new THREE.Vector3(
      Math.cos(pStartA) * (r0 + 0.05 * scale),
      tubeR * 1.1,
      Math.sin(pStartA) * (r0 + 0.05 * scale)
    ));

    // Coiled loops resting cleanly on Y = tubeR upwards
    for (let i = 0; i <= totalSamples; i++) {
      const f = i / totalSamples;
      const ang = startAngle + f * (endAngle - startAngle);
      const layer = f * turns;
      const rCur = R + radialOffset + Math.sin(layer * Math.PI * 2) * tubeR * 0.45 + (f - 0.5) * tubeR * 2.1;
      const yCur = tubeR + Math.floor(layer) * tubeR * 1.45 + (layer - Math.floor(layer)) * tubeR * 0.35;
      pts.push(new THREE.Vector3(Math.cos(ang) * rCur, yCur, Math.sin(ang) * rCur));
    }

    // Lead-out tail to second clamp
    const lastPt = pts[pts.length - 1];
    const pEndA = endAngle;
    const clamp2Pos = [
      Math.cos(pEndA) * (r0 + 0.13 * scale) - clampSide * 0.05 * scale,
      tubeR * 1.6,
      Math.sin(pEndA) * (r0 + 0.13 * scale) - 0.07 * scale,
    ];
    pts.push(new THREE.Vector3(
      (lastPt.x + clamp2Pos[0]) * 0.5,
      Math.max(tubeR * 1.4, lastPt.y * 0.65),
      (lastPt.z + clamp2Pos[2]) * 0.5
    ));
    pts.push(new THREE.Vector3(clamp2Pos[0], clamp2Pos[1], clamp2Pos[2]));

    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, Math.min(320, totalSamples + 40), tubeR, 12, false);
    addMesh(g, `${name}_Cable`, tubeGeo, mat);

    // Mount alligator clamps at both ends oriented outward along the tail tangent
    const dir1 = new THREE.Vector3().subVectors(pts[0], pts[1]);
    const dir2 = new THREE.Vector3().subVectors(pts[pts.length - 1], pts[pts.length - 2]);
    buildAlligatorClamp(`${name}_Clamp_A`, gripMat, clamp1Pos, Math.atan2(-dir1.z, dir1.x));
    buildAlligatorClamp(`${name}_Clamp_B`, gripMat, clamp2Pos, Math.atan2(-dir2.z, dir2.x));
  }

  buildCoiledLead('Positive_Red', redJacket, redGrip, tubeR * 1.15, 0.35, 1);
  buildCoiledLead('Negative_Black', blackJacket, blackGrip, -tubeR * 1.15, 0.52, -1);

  // Optional heavy-duty Velcro organizer straps binding the coil at 2 opposite points
  if (hasStrap) {
    const bundleH = tubeR * (Math.ceil(turns) * 1.65 + 1.2);
    const bundleW = tubeR * 5.8;
    for (const [lbl, ang] of [['Left', Math.PI * 0.75], ['Right', -Math.PI * 0.25]]) {
      addBox(
        g,
        `Velcro_Strap_${lbl}`,
        [bundleW, bundleH, 0.028 * scale],
        [Math.cos(ang) * R, bundleH * 0.5, Math.sin(ang) * R],
        strapMat,
        [0, -ang, 0]
      );
    }
  }

  return g;
}

// ===========================================================================
// 11. COLLAPSIBLE ROADSIDE REFLECTIVE WARNING TRIANGLES (ECE R27 / DOT)
// ===========================================================================
function buildWarningTriangle(p) {
  const g = new THREE.Group();
  g.name = 'Collapsible_Warning_Triangles';

  const count = Math.max(1, Math.min(3, Math.round(p.triangle_count ?? 1)));
  const sideM = Math.max(0.34, Math.min(0.56, Number(p.side_length ?? 0.44)));
  const fold = Math.max(0, Math.min(1, Number(p.fold_progress ?? 0)));
  const tiltRad = THREE.MathUtils.degToRad(Math.max(0, Math.min(15, Number(p.tilt_deg ?? 6))));
  const hasCase = Math.round(p.include_case ?? 1) > 0;
  const wear = Math.max(0, Math.min(1, Number(p.wear ?? 0.1)));

  const scale = 2.2;
  const S = sideM * scale;
  const barW = S * 0.115;
  const barD = S * 0.032;
  const triH = S * Math.sqrt(3) * 0.5;

  const mkMat = (hex, rough, metal, extra = {}) =>
    new THREE.MeshStandardMaterial({
      color: hex,
      roughness: Math.max(0.08, Math.min(0.95, rough + wear * 0.18)),
      metalness: Math.max(0, Math.min(1, metal * (1 - wear * 0.18))),
      ...extra,
    });

  const redReflect = mkMat(0xd61f26, 0.18, 0.15, { emissive: 0x5c080a, emissiveIntensity: 0.22 });
  const orangeFluor = mkMat(0xff5a14, 0.34, 0.04, { emissive: 0x7a2400, emissiveIntensity: 0.28 });
  const darkSteel = mkMat(0x2c3038, 0.38, 0.78);
  const rivetSteel = mkMat(0xb8c0c8, 0.26, 0.88);
  const rubberMat = mkMat(0x16181c, 0.88, 0.02);
  const caseRed = mkMat(0xb81d22, 0.48, 0.04);

  function buildSingleTriangle(idx, xOff, zOff, yaw) {
    const tg = new THREE.Group();
    tg.name = `Warning_Triangle_${idx + 1}`;
    tg.position.set(xOff, 0, zOff);
    tg.rotation.y = yaw;

    // 1. Weighted Swivel X-Base Stand resting on Y = 0
    const baseH = S * 0.042;
    const footL = S * 0.96;
    const footW = S * 0.068;
    const splay = (1 - fold) * (Math.PI * 0.28);

    // Main horizontal weighted bar
    const mainBar = new THREE.Mesh(new THREE.BoxGeometry(footL, baseH, footW), darkSteel);
    mainBar.position.set(0, baseH * 0.5, 0);
    mainBar.castShadow = true;
    mainBar.receiveShadow = true;
    tg.add(mainBar);

    // Swiveling cross-stabilizer leg + rubber anti-slip pads
    const crossLeg = new THREE.Group();
    crossLeg.position.set(0, baseH * 0.5, 0);
    crossLeg.rotation.y = Math.PI * 0.5 - (fold * Math.PI * 0.48);
    const legMesh = new THREE.Mesh(new THREE.BoxGeometry(footL * 0.86, baseH * 0.88, footW * 0.86), darkSteel);
    legMesh.castShadow = true;
    crossLeg.add(legMesh);
    for (const sx of [-1, 1]) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(footW * 1.15, baseH * 1.12, footW * 1.15), rubberMat);
      pad.position.set(sx * footL * 0.43, 0, 0);
      crossLeg.add(pad);
    }
    tg.add(crossLeg);

    // Rubber end-caps on main weighted bar
    for (const sx of [-1, 1]) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(footW * 1.18, baseH * 1.18, footW * 1.18), rubberMat);
      pad.position.set(sx * footL * 0.49, baseH * 0.55, 0);
      tg.add(pad);
    }

    // Center pivot rivet
    const centerPin = new THREE.Mesh(new THREE.CylinderGeometry(footW * 0.25, footW * 0.25, baseH * 1.4, 12), rivetSteel);
    centerPin.position.set(0, baseH * 0.7, 0);
    tg.add(centerPin);

    // 2. Folding Reflective Triangle Assembly (tilted slightly back against wind)
    const triGroup = new THREE.Group();
    triGroup.position.set(0, baseH + barW * 0.55, 0);
    triGroup.rotation.x = -tiltRad * (1 - fold);

    // Bottom horizontal reflective arm
    const botRed = new THREE.Mesh(new THREE.BoxGeometry(S, barW, barD), redReflect);
    botRed.castShadow = true;
    triGroup.add(botRed);
    const botOrange = new THREE.Mesh(new THREE.BoxGeometry(S * 0.82, barW * 0.42, barD * 1.18), orangeFluor);
    botOrange.position.set(0, barW * 0.14, barD * 0.08);
    triGroup.add(botOrange);

    // Two folding side arms pivoted from the bottom left/right corners
    // Deployed angle = 60 deg (PI/3); folded angle = 0 (flat along bottom bar)
    const armAngle = (Math.PI / 3) * (1 - fold);
    for (const [lbl, sign] of [['Left', -1], ['Right', 1]]) {
      const pivot = new THREE.Group();
      pivot.name = `ArmPivot_${lbl}`;
      pivot.position.set(sign * (S * 0.5 - barW * 0.28), 0, sign * barD * 0.12);
      pivot.rotation.z = -sign * armAngle;

      // Outer crimson retro-reflective bar
      const armRed = new THREE.Mesh(new THREE.BoxGeometry(S, barW, barD), redReflect);
      armRed.position.set(-sign * S * 0.48, 0, 0);
      armRed.castShadow = true;
      pivot.add(armRed);

      // Inner fluorescent orange daylight strip
      const armOrange = new THREE.Mesh(new THREE.BoxGeometry(S * 0.78, barW * 0.42, barD * 1.18), orangeFluor);
      armOrange.position.set(-sign * S * 0.48, -barW * 0.14, barD * 0.08);
      pivot.add(armOrange);

      // Corner hinge rivet
      const rivet = new THREE.Mesh(new THREE.CylinderGeometry(barW * 0.16, barW * 0.16, barD * 1.6, 12), rivetSteel);
      rivet.rotation.x = Math.PI * 0.5;
      pivot.add(rivet);

      triGroup.add(pivot);
    }

    // Top apex snap-lock rivet when unfolded
    if (fold < 0.08) {
      const topPin = new THREE.Mesh(new THREE.CylinderGeometry(barW * 0.16, barW * 0.16, barD * 1.9, 12), rivetSteel);
      topPin.rotation.x = Math.PI * 0.5;
      topPin.position.set(0, triH * 0.96, 0);
      triGroup.add(topPin);
    }

    tg.add(triGroup);
    g.add(tg);
  }

  // Deploy 1 to 3 triangles in a neat roadside formation
  for (let i = 0; i < count; i++) {
    const xOff = count === 1 ? 0 : (i - (count - 1) * 0.5) * (S * 1.18);
    const zOff = count === 1 ? 0 : (i - (count - 1) * 0.5) * (S * 0.22);
    buildSingleTriangle(i, xOff, zOff, (i - (count - 1) * 0.5) * -0.08);
  }

  // Optional slim red hard plastic carrying case behind the triangle(s)
  if (hasCase) {
    const caseL = S * 1.08;
    const caseW = barW * 1.65;
    const caseH = barW * 0.85;
    const cz = -S * 0.58;
    addBox(g, 'Carry_Case_Body', [caseL, caseH, caseW], [0, caseH * 0.5, cz], caseRed);
    addBox(g, 'Carry_Case_LatchL', [caseL * 0.09, caseH * 0.72, caseW * 1.08], [-caseL * 0.28, caseH * 0.52, cz], rubberMat);
    addBox(g, 'Carry_Case_LatchR', [caseL * 0.09, caseH * 0.72, caseW * 1.08], [caseL * 0.28, caseH * 0.52, cz], rubberMat);
    addBox(g, 'Carry_Case_Handle', [caseL * 0.26, caseH * 0.35, caseW * 0.28], [0, caseH * 0.5, cz - caseW * 0.62], caseRed);
  }

  return g;
}

// ===========================================================================
// 12. COMPACT INFLATABLE KAYAK / PADDLE PATCH & VALVE KEY KIT
// ===========================================================================
function buildKayakPatchKit(p) {
  const g = new THREE.Group();
  g.name = 'Kayak_Patch_And_Valve_Key_Kit';

  const teeth = Math.max(6, Math.min(8, Math.round(p.valve_teeth ?? 6)));
  const packed = Math.round(p.kit_layout ?? 0) === 1;
  const patchCount = Math.max(1, Math.min(4, Math.round(p.patch_count ?? 3)));
  const canColorIdx = Math.max(0, Math.min(2, Math.round(p.canister_color ?? 0)));
  const wear = Math.max(0, Math.min(1, Number(p.wear ?? 0.12)));

  const mkMat = (hex, rough, metal) =>
    new THREE.MeshStandardMaterial({
      color: hex,
      roughness: Math.max(0.1, Math.min(0.95, rough + wear * 0.18)),
      metalness: Math.max(0, Math.min(1, metal * (1 - wear * 0.16))),
    });

  const canHex = canColorIdx === 0 ? 0xf05a1a : canColorIdx === 1 ? 0x1f5c99 : 0xe8b81c;
  const canisterMat = mkMat(canHex, 0.38, 0.08);
  const lidMat = mkMat(0x1f2329, 0.52, 0.06);
  const nylonMat = mkMat(0x3a404a, 0.56, 0.1);
  const pvcBlue = mkMat(0x215b8c, 0.62, 0.04);
  const pvcOrange = mkMat(0xe85a20, 0.6, 0.04);
  const pvcGrey = mkMat(0x9aa2ab, 0.65, 0.04);
  const glueBody = mkMat(0xf0ece2, 0.35, 0.35);
  const glueAccent = mkMat(0x1f5c99, 0.4, 0.15);
  const glueCap = mkMat(0xd62828, 0.42, 0.05);
  const brassMat = mkMat(0xc59b38, 0.3, 0.85);

  const spread = packed ? 0.62 : 1.0;

  // 1. Waterproof Cylindrical Marine Repair Canister + Open Screw Cap
  const canR = 0.22;
  const canH = 0.72;
  const canX = -0.58 * spread;
  const canZ = -0.18 * spread;
  addMesh(g, 'Canister_Body', new THREE.CylinderGeometry(canR, canR * 0.98, canH, 24), canisterMat, [canX, canH * 0.5, canZ]);
  addMesh(g, 'Canister_Threads', new THREE.CylinderGeometry(canR * 0.9, canR * 0.9, 0.09, 24), lidMat, [canX, canH + 0.045, canZ]);
  addMesh(g, 'Canister_O_Ring', new THREE.TorusGeometry(canR * 0.91, 0.018, 8, 24), pvcOrange, [canX, canH + 0.01, canZ], [Math.PI * 0.5, 0, 0]);
  // Screw cap resting beside canister
  addMesh(g, 'Canister_Cap', new THREE.CylinderGeometry(canR * 1.04, canR * 1.04, 0.14, 24), lidMat, [canX + 0.42 * spread, 0.07, canZ - 0.16 * spread]);
  addMesh(g, 'Canister_LanyardLoop', new THREE.TorusGeometry(0.065, 0.016, 8, 16), lidMat, [canX + 0.42 * spread, 0.14, canZ - 0.16 * spread + canR * 0.92]);

  // 2. Halkey-Roberts 6/8-Tooth Inflatable Valve Key Wrench (lying flat in foreground)
  const keyG = new THREE.Group();
  keyG.name = 'Valve_Key_Wrench';
  keyG.position.set(0.18 * spread, 0.11, 0.36 * spread);
  keyG.rotation.set(0, -0.32, 0);

  const socketR = 0.115;
  const socketL = 0.24;
  // Castellated socket barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(socketR, socketR, socketL, 24), nylonMat);
  barrel.rotation.z = Math.PI * 0.5;
  barrel.position.set(0.14, 0, 0);
  barrel.castShadow = true;
  keyG.add(barrel);

  // Inner bore recess
  const bore = new THREE.Mesh(new THREE.CylinderGeometry(socketR * 0.66, socketR * 0.66, socketL * 1.02, 18), lidMat);
  bore.rotation.z = Math.PI * 0.5;
  bore.position.set(0.15, 0, 0);
  keyG.add(bore);

  // 6 or 8 interlocking Halkey-Roberts valve teeth around the socket face
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.036, 0.032), nylonMat);
    tooth.position.set(0.28, Math.sin(a) * socketR * 0.84, Math.cos(a) * socketR * 0.84);
    tooth.rotation.x = -a;
    tooth.castShadow = true;
    keyG.add(tooth);
  }

  // Ergonomic flat wrench handle + lanyard eye
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.055, 0.14), nylonMat);
  handle.position.set(-0.18, 0, 0);
  handle.castShadow = true;
  keyG.add(handle);
  const handleRib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.075, 0.06), canisterMat);
  handleRib.position.set(-0.18, 0, 0);
  keyG.add(handleRib);
  const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.022, 8, 18), nylonMat);
  eyeRing.rotation.x = Math.PI * 0.5;
  eyeRing.position.set(-0.44, 0, 0);
  keyG.add(eyeRing);
  g.add(keyG);

  // 3. Layered Heavy-Duty PVC / Hypalon Boat Patch Swatches
  const patchMats = [pvcBlue, pvcOrange, pvcGrey, pvcBlue];
  for (let i = 0; i < patchCount; i++) {
    const px = 0.42 * spread + i * 0.06;
    const pz = -0.18 * spread + i * 0.04;
    const py = 0.012 + i * 0.024;
    const yaw = 0.18 - i * 0.14;
    const patchGeo = i % 2 === 0
      ? new THREE.CylinderGeometry(0.24, 0.24, 0.02, 24)
      : new THREE.BoxGeometry(0.46, 0.02, 0.3);
    addMesh(g, `PVC_Patch_${i + 1}`, patchGeo, patchMats[i % patchMats.length], [px, py, pz], [0, yaw, 0]);
  }

  // 4. Waterproof PVC Vinyl Adhesive Squeeze Tube (crimped tail + nozzle cap)
  const glueG = new THREE.Group();
  glueG.name = 'PVC_Adhesive_Tube';
  glueG.position.set(-0.12 * spread, 0.068, -0.44 * spread);
  glueG.rotation.set(0, 0.28, 0);

  const tubeLen = 0.44;
  const tubeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.066, tubeLen, 16), glueBody);
  tubeBody.rotation.z = Math.PI * 0.5;
  tubeBody.castShadow = true;
  glueG.add(tubeBody);
  const labelBand = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, tubeLen * 0.54, 16), glueAccent);
  labelBand.rotation.z = Math.PI * 0.5;
  glueG.add(labelBand);
  // Crimped flat tail end
  const crimp = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.014, 0.145), glueBody);
  crimp.position.set(-tubeLen * 0.54, 0, 0);
  glueG.add(crimp);
  // Tapered applicator nozzle & red screw cap
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.042, 0.09, 14), brassMat);
  nozzle.rotation.z = -Math.PI * 0.5;
  nozzle.position.set(tubeLen * 0.5 + 0.045, 0, 0);
  glueG.add(nozzle);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.075, 14), glueCap);
  cap.rotation.z = -Math.PI * 0.5;
  cap.position.set(tubeLen * 0.5 + 0.085, 0, 0);
  glueG.add(cap);
  g.add(glueG);

  return g;
}

// ===========================================================================
// 13. COMPACT MULTI-SENSOR RECON DRONE (DJI Mavic 3T / Enterprise Silhouette)
// ===========================================================================
function buildReconDrone(p) {
  const g = new THREE.Group();
  g.name = 'Compact_Recon_Drone_DJI';

  const armFold = Math.max(0, Math.min(1, Number(p.arm_fold ?? 0)));
  const gimbalPitch = THREE.MathUtils.degToRad(Math.max(-90, Math.min(20, Number(p.gimbal_pitch ?? -10))));
  const propGuards = Math.round(p.prop_guards ?? 0) > 0;
  const fullSensors = Math.round(p.sensor_suite ?? 1) > 0;
  const finishIdx = Math.max(0, Math.min(3, Math.round(p.finish ?? 0)));
  const rotorSpin = THREE.MathUtils.degToRad(Number(p.rotor_spin ?? 28));

  // Default finish = iconic DJI Mavic 3T Matte Titanium Grey + Orange Prop Tips
  const finishes = [
    { body: 0x6c7078, upper: 0x7b8089, belly: 0x262930, accent: 0xf26419, arm: 0x5c6068 }, // 0: DJI Titanium Grey
    { body: 0xd9dce2, upper: 0xe8eaef, belly: 0x2d3138, accent: 0x0d9488, arm: 0xc5c9d1 }, // 1: Mini Light Grey
    { body: 0x2a2e35, upper: 0x363b44, belly: 0x181a1f, accent: 0xf26419, arm: 0x23262c }, // 2: Stealth Carbon
    { body: 0xe65319, upper: 0xf26419, belly: 0x1e2126, accent: 0xf5c842, arm: 0x353942 }, // 3: Rescue Hi-Vis
  ];
  const fin = finishes[finishIdx];

  const mkMat = (hex, rough, metal, extra = {}) =>
    new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal, ...extra });

  const bodyMat = mkMat(fin.body, 0.44, 0.22);
  const upperMat = mkMat(fin.upper, 0.4, 0.2);
  const bellyMat = mkMat(fin.belly, 0.58, 0.28);
  const armMat = mkMat(fin.arm, 0.42, 0.26);
  const accentMat = mkMat(fin.accent, 0.35, 0.15);
  const metalMat = mkMat(0xaeb6bf, 0.24, 0.88);
  const bladeMat = mkMat(0x1b1d22, 0.42, 0.15);
  const fisheyeGlass = mkMat(0x0d1117, 0.06, 0.65, { emissive: 0x0b1a2a, emissiveIntensity: 0.25 });
  const lensOptical = mkMat(0x112438, 0.06, 0.45, { emissive: 0x0f2d4a, emissiveIntensity: 0.3 });
  const lensNightIR = mkMat(0x103828, 0.08, 0.55, { emissive: 0x10b981, emissiveIntensity: 0.5 });
  const irLedMat = mkMat(0x991b1b, 0.2, 0.2, { emissive: 0xef4444, emissiveIntensity: 0.9 });
  const navGreen = mkMat(0x10b981, 0.2, 0.1, { emissive: 0x10b981, emissiveIntensity: 1.1 });
  const navRed = mkMat(0xef4444, 0.2, 0.1, { emissive: 0xef4444, emissiveIntensity: 1.1 });
  const landingLed = mkMat(0xfef9c3, 0.15, 0.1, { emissive: 0xfef08a, emissiveIntensity: 0.95 });

  // Low-slung DJI stance (front legs under front motors + short rear belly feet resting on Y = 0)
  const hullY = 0.145;

  // 1. Sculpted Aerodynamic DJI Mavic-Style Tapered Fuselage (multi-segment faceted profile)
  // Wide central core
  addBox(g, 'Hull_Mid', [0.27, 0.115, 0.42], [0, hullY + 0.06, 0.02], bodyMat);
  // Sloped upper aerodynamic canopy
  addBox(g, 'Hull_Canopy', [0.23, 0.055, 0.38], [0, hullY + 0.135, 0.0], upperMat);
  // Forward brow overhanging the recessed gimbal bay (iconic Mavic nose overhang)
  addBox(g, 'Hull_NoseBrow', [0.21, 0.048, 0.17], [0, hullY + 0.128, 0.24], upperMat, [0.12, 0, 0]);
  // Tapered cheek fairings framing the gimbal cavity
  for (const sx of [-1, 1]) {
    addBox(g, `Hull_Cheek_${sx}`, [0.045, 0.085, 0.14], [sx * 0.112, hullY + 0.072, 0.23], bodyMat, [0, -sx * 0.18, 0]);
    // Side heat-sink intake vents
    addBox(g, `Hull_Vent_${sx}`, [0.012, 0.036, 0.16], [sx * 0.138, hullY + 0.068, 0.03], bellyMat);
  }
  // Tapered rear tail + flush slide-in Intelligent Flight Battery with circular power button & 4 LEDs
  addBox(g, 'Hull_RearTail', [0.21, 0.102, 0.22], [0, hullY + 0.062, -0.26], bodyMat);
  addBox(g, 'Battery_Flush', [0.175, 0.088, 0.16], [0, hullY + 0.068, -0.32], upperMat);
  addMesh(g, 'Power_Button', new THREE.CylinderGeometry(0.022, 0.024, 0.012, 16), bellyMat, [0, hullY + 0.116, -0.28]);
  for (let i = 0; i < 4; i++) {
    const a = -0.75 + i * 0.5;
    addMesh(g, `Batt_ArcLED_${i}`, new THREE.BoxGeometry(0.012, 0.008, 0.012), i < 3 ? navGreen : bellyMat, [Math.sin(a) * 0.034, hullY + 0.117, -0.28 - Math.cos(a) * 0.034]);
  }
  // Dark finned magnesium belly heatsink + low molded rear landing pads
  addBox(g, 'Belly_Heatsink', [0.21, 0.032, 0.46], [0, hullY - 0.008, -0.02], bellyMat);
  for (const sx of [-1, 1]) {
    addBox(g, `Rear_Foot_${sx}`, [0.024, hullY - 0.01, 0.045], [sx * 0.09, (hullY - 0.01) * 0.5, -0.25], bellyMat);
  }

  // 2. Recessed 3-Axis Mavic 3T Triple-Sensor Gimbal (Wide 4K + Tele + Night Vision Thermal IR)
  const gimbalMount = new THREE.Group();
  gimbalMount.name = 'DJI_Gimbal_Assembly';
  gimbalMount.position.set(0, hullY + 0.048, 0.255);
  // Vibration-damped mounting plate & curved aluminum C-arm
  addBox(gimbalMount, 'Gimbal_Plate', [0.11, 0.016, 0.07], [0, 0.056, -0.015], bellyMat);
  addBox(gimbalMount, 'Gimbal_RollArm', [0.016, 0.078, 0.028], [0.078, 0.015, -0.01], metalMat);

  const camPod = new THREE.Group();
  camPod.name = 'Mavic3T_Triple_Camera';
  camPod.rotation.x = -gimbalPitch;
  // Compact rounded-profile Hasselblad/Mavic 3T camera block
  addBox(camPod, 'Cam_Body', [0.138, 0.088, 0.094], [0, 0, 0], bellyMat);
  addBox(camPod, 'Cam_Faceplate', [0.132, 0.082, 0.014], [0, 0, 0.048], bodyMat);
  // Top-left: Wide 4K Optical Lens (large circular glass optic with brushed silver ring)
  addMesh(camPod, 'Wide4K_Ring', new THREE.CylinderGeometry(0.028, 0.03, 0.024, 20), metalMat, [-0.032, 0.016, 0.058], [Math.PI * 0.5, 0, 0]);
  addMesh(camPod, 'Wide4K_Glass', new THREE.CylinderGeometry(0.022, 0.022, 0.01, 20), lensOptical, [-0.032, 0.016, 0.068], [Math.PI * 0.5, 0, 0]);
  // Bottom-left: Telephoto Zoom Lens
  addMesh(camPod, 'Tele_Ring', new THREE.CylinderGeometry(0.016, 0.018, 0.018, 16), metalMat, [-0.032, -0.024, 0.055], [Math.PI * 0.5, 0, 0]);
  addMesh(camPod, 'Tele_Glass', new THREE.CylinderGeometry(0.012, 0.012, 0.008, 16), lensOptical, [-0.032, -0.024, 0.062], [Math.PI * 0.5, 0, 0]);
  // Right: Night Vision / Thermal IR Lens (Germanium emerald optic + twin IR illuminator LEDs)
  addMesh(camPod, 'ThermalIR_Ring', new THREE.CylinderGeometry(0.026, 0.028, 0.024, 20), accentMat, [0.034, 0.006, 0.058], [Math.PI * 0.5, 0, 0]);
  addMesh(camPod, 'ThermalIR_Glass', new THREE.CylinderGeometry(0.02, 0.02, 0.01, 20), lensNightIR, [0.034, 0.006, 0.068], [Math.PI * 0.5, 0, 0]);
  for (const sx of [-1, 1]) {
    addMesh(camPod, `IR_Illuminator_${sx}`, new THREE.CylinderGeometry(0.007, 0.007, 0.01, 10), irLedMat, [0.034 + sx * 0.016, -0.028, 0.056], [Math.PI * 0.5, 0, 0]);
  }
  gimbalMount.add(camPod);
  g.add(gimbalMount);

  // 3. Signature DJI Omnidirectional Fisheye Obstacle-Avoidance Domes (Front + Rear + Ventral)
  for (const sx of [-1, 1]) {
    // Iconic angled front wide-angle fisheye domes on upper brow corners
    addMesh(g, `Front_Fisheye_Bezel_${sx}`, new THREE.CylinderGeometry(0.026, 0.028, 0.02, 16), bellyMat, [sx * 0.092, hullY + 0.142, 0.255], [Math.PI * 0.42, 0, -sx * 0.35]);
    addMesh(g, `Front_Fisheye_Dome_${sx}`, new THREE.SphereGeometry(0.022, 14, 10), fisheyeGlass, [sx * 0.098, hullY + 0.145, 0.264]);
    // Rear-facing omnidirectional fisheye domes
    addMesh(g, `Rear_Fisheye_Dome_${sx}`, new THREE.SphereGeometry(0.018, 12, 10), fisheyeGlass, [sx * 0.088, hullY + 0.125, -0.22]);
  }
  // Ventral downward stereo vision sensors + ToF IR sensor + bottom auxiliary landing LED
  for (const sx of [-1, 1]) {
    addMesh(g, `Down_Vision_${sx}`, new THREE.CylinderGeometry(0.018, 0.018, 0.012, 14), fisheyeGlass, [sx * 0.045, hullY - 0.024, 0.06]);
  }
  addMesh(g, 'Down_AuxLED', new THREE.CylinderGeometry(0.015, 0.015, 0.01, 14), landingLed, [0, hullY - 0.024, -0.03]);
  addMesh(g, 'Down_ToF_IR', new THREE.BoxGeometry(0.034, 0.01, 0.022), lensNightIR, [0, hullY - 0.024, -0.10]);

  // 4. Optional Top DJI Enterprise Modular RTK / LiDAR + Strobe Beacon Pod (clipped onto top port)
  if (fullSensors) {
    addBox(g, 'RTK_Mount_Base', [0.12, 0.022, 0.15], [0, hullY + 0.172, -0.02], bellyMat);
    addMesh(g, 'LiDAR_Dome_Body', new THREE.CylinderGeometry(0.056, 0.062, 0.052, 24), bodyMat, [0, hullY + 0.208, -0.02]);
    addMesh(g, 'LiDAR_Optic_Band', new THREE.CylinderGeometry(0.058, 0.058, 0.024, 24), fisheyeGlass, [0, hullY + 0.208, -0.02]);
    addMesh(g, 'Top_Strobe_LED', new THREE.SphereGeometry(0.014, 12, 8), irLedMat, [0, hullY + 0.24, -0.02]);
  }

  // 5. Iconic DJI Dual-Level Folding Arms + Front Integrated Landing Legs + Orange-Tipped Propellers
  const armConfigs = [
    { name: 'FL', isFront: true, sx: -1, mountX: -0.115, mountY: hullY + 0.098, mountZ: 0.145, deployedAng: Math.PI * 0.31, foldAng: Math.PI * 0.94, navMat: navRed },
    { name: 'FR', isFront: true, sx: 1, mountX: 0.115, mountY: hullY + 0.098, mountZ: 0.145, deployedAng: -Math.PI * 0.31, foldAng: -Math.PI * 0.94, navMat: navGreen },
    { name: 'RL', isFront: false, sx: -1, mountX: -0.105, mountY: hullY + 0.042, mountZ: -0.165, deployedAng: Math.PI * 0.72, foldAng: Math.PI * 0.06, navMat: navRed },
    { name: 'RR', isFront: false, sx: 1, mountX: 0.105, mountY: hullY + 0.042, mountZ: -0.165, deployedAng: -Math.PI * 0.72, foldAng: -Math.PI * 0.06, navMat: navGreen },
  ];

  const armLen = 0.42;
  const propR = 0.265;

  for (let i = 0; i < armConfigs.length; i++) {
    const cfg = armConfigs[i];
    const pivot = new THREE.Group();
    pivot.name = `DJI_Arm_${cfg.name}`;
    pivot.position.set(cfg.mountX, cfg.mountY, cfg.mountZ);
    const curAng = cfg.deployedAng + (cfg.foldAng - cfg.deployedAng) * armFold;
    pivot.rotation.y = curAng;

    // Flush hinge joint
    addMesh(pivot, `Hinge_${cfg.name}`, new THREE.CylinderGeometry(0.024, 0.024, 0.042, 14), metalMat, [0, 0, 0]);
    // Sleek tapered aerodynamic DJI arm (wider near hinge, slim near motor)
    addBox(pivot, `Arm_Inner_${cfg.name}`, [0.036, 0.028, armLen * 0.55], [0, 0, armLen * 0.28], armMat);
    addBox(pivot, `Arm_Outer_${cfg.name}`, [0.026, 0.022, armLen * 0.48], [0, 0.002, armLen * 0.76], armMat);

    const tipZ = armLen;
    // Low-profile DJI pancake brushless motor & quick-release hub
    addMesh(pivot, `Motor_Base_${cfg.name}`, new THREE.CylinderGeometry(0.042, 0.036, 0.032, 20), armMat, [0, 0.004, tipZ]);
    addMesh(pivot, `Motor_Bell_${cfg.name}`, new THREE.CylinderGeometry(0.038, 0.038, 0.028, 20), bellyMat, [0, 0.032, tipZ]);
    addMesh(pivot, `Motor_Cap_${cfg.name}`, new THREE.CylinderGeometry(0.022, 0.026, 0.014, 16), metalMat, [0, 0.052, tipZ]);
    // Under-arm nav LED
    addMesh(pivot, `NavLED_${cfg.name}`, new THREE.BoxGeometry(0.016, 0.01, 0.028), cfg.navMat, [0, -0.014, tipZ - 0.02]);

    // Iconic integrated front landing leg under the two front motor pods (resting on Y = 0!)
    if (cfg.isFront) {
      const legH = cfg.mountY - 0.005;
      addBox(pivot, `Front_Leg_${cfg.name}`, [0.022, legH, 0.034], [0, -legH * 0.5 - 0.008, tipZ - 0.01], armMat, [0.06, 0, 0]);
      addBox(pivot, `Front_FootPad_${cfg.name}`, [0.026, 0.016, 0.044], [0, -legH - 0.004, tipZ - 0.002], bellyMat);
    }

    // Sleek folding low-noise propellers with signature DJI orange tips
    const propG = new THREE.Group();
    propG.position.set(0, 0.052, tipZ);
    propG.rotation.y = rotorSpin + i * 0.85;
    for (const s of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(propR, 0.005, 0.032), bladeMat);
      blade.position.set(s * propR * 0.5, 0, 0);
      blade.rotation.x = s * 0.12;
      blade.castShadow = true;
      propG.add(blade);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.006, 0.033), accentMat);
      tip.position.set(s * (propR - 0.017), 0, 0);
      tip.rotation.x = s * 0.12;
      propG.add(tip);
    }
    pivot.add(propG);

    // Optional DJI 360° quick-release propeller guards
    if (propGuards) {
      addMesh(pivot, `PropGuard_${cfg.name}`, new THREE.TorusGeometry(propR + 0.02, 0.01, 8, 28), armMat, [0, 0.044, tipZ], [Math.PI * 0.5, 0, 0]);
      for (const ga of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
        addBox(pivot, `GuardStrut_${cfg.name}_${ga}`, [0.008, 0.01, propR + 0.01], [Math.sin(ga) * (propR * 0.5), 0.012, tipZ + Math.cos(ga) * (propR * 0.5)], armMat, [0, ga, 0]);
      }
    }

    g.add(pivot);
  }

  return g;
}

// ===========================================================================
// 14. NIGHT CITY MEGABUILDING 01 (H1) — Architectural Blueprint Edition
//     (Octagonal Plan, Central Circular Atrium, 3 Tiered Housing Blocks with
//     X-Braced Transfer Trusses, External Elevator Spines, Solar/Crane Crown,
//     Water Reclamation Tank, Transit Skybridge & Camera-Inside Full Interior)
// ===========================================================================
function buildCyberpunkMegabuilding(p) {
  const g = new THREE.Group();
  g.name = 'Night_City_Megabuilding_01_H1';

  const floors = Math.max(6, Math.min(14, Math.round(p.floors ?? 12)));
  const interiorMode = Math.max(0, Math.min(1, Math.round(p.interior_mode ?? 0))); // 0=Auto (Camera Inside), 1=Cutaway Front
  const palIdx = Math.max(0, Math.min(3, Math.round(p.neon_palette ?? 0)));
  const glow = Math.max(0.2, Math.min(1.8, Number(p.neon_intensity ?? 1.0)));
  const hasRoofPad = Math.round(p.rooftop_av_pad ?? 1) > 0;

  // Palette 0 = Blueprint Elevation: Terracotta-Rust Upper/Lower Tiers + Oxidized Teal Mid Tier + Raw Concrete
  const palettes = [
    { tierA: 0xb8644c, tierB: 0x5c9196, concrete: 0x8b8e88, neonA: 0x38e8ff, neonB: 0xf5b800 }, // 0: Blueprint Elevation (Rust/Teal/Concrete)
    { tierA: 0xc88b1e, tierB: 0x454f5b, concrete: 0x4e5763, neonA: 0x38e8ff, neonB: 0xf5b800 }, // 1: CDPR Ochre/Slate
    { tierA: 0x3b4859, tierB: 0x2a3444, concrete: 0x333944, neonA: 0x00f0ff, neonB: 0xff2a85 }, // 2: Night City Cyan/Magenta
    { tierA: 0x2d6a4f, tierB: 0x40916c, concrete: 0x4a5250, neonA: 0x10b981, neonB: 0xf59e0b }, // 3: Bio-Corp Emerald/Gold
  ];
  const pal = palettes[palIdx];

  const mkMat = (hex, rough, metal, extra = {}) =>
    new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal, ...extra });

  const concrete = mkMat(pal.concrete, 0.86, 0.06);
  const concreteDark = mkMat(new THREE.Color(pal.concrete).multiplyScalar(0.58).getHex(), 0.88, 0.08);
  const exoSteel = mkMat(0x282d35, 0.46, 0.72);
  const pipeCopper = mkMat(0x8c5642, 0.42, 0.65);
  const tierAMat = mkMat(pal.tierA, 0.68, 0.14);
  const tierBMat = mkMat(pal.tierB, 0.65, 0.16);
  const windowGlass = mkMat(0x162838, 0.08, 0.68, { transparent: true, opacity: 0.72 });
  const solarMat = mkMat(0x13294b, 0.14, 0.75);
  const interiorFloor = mkMat(0x2a2f38, 0.66, 0.16);
  const doorMat = mkMat(0x3a4250, 0.52, 0.42);

  const neonA = mkMat(pal.neonA, 0.18, 0.1, { emissive: pal.neonA, emissiveIntensity: 1.35 * glow });
  const neonB = mkMat(pal.neonB, 0.18, 0.1, { emissive: pal.neonB, emissiveIntensity: 1.25 * glow });

  // Proportions matching the Blueprint Elevations (tall 3-tier arcology on flared base)
  const W = 13.6;
  const D = 12.6;
  const halfW = W * 0.5;
  const halfD = D * 0.5;
  const numTiers = 3;
  const floorH = 1.6;
  const baseH = 3.2; // Tier 1: Commercial Concourse & Transit Terminal
  const trussH = 1.15; // Recessed X-braced transfer truss between tiers
  const totalHousingH = floors * floorH;
  const tierH = (totalHousingH - trussH * (numTiers - 1)) / numTiers;
  const yHousing0 = baseH + 0.3;
  const yRoof = yHousing0 + totalHousingH;
  const totalH = yRoof;

  const addPart = (parent, name, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const addB = (parent, name, s, pos, mat, rot = [0, 0, 0]) =>
    addPart(parent, name, new THREE.BoxGeometry(s[0], s[1], s[2]), mat, pos, rot);

  // =========================================================================
  // A. EXTERIOR: FLARED COMMERCIAL BASE + 3 MODULAR TIERS + X-TRUSSES + CROWN
  // =========================================================================
  const ext = new THREE.Group();
  ext.name = 'Megabuilding_01_Exterior';
  g.add(ext);

  // 1. Street Plaza & Tier 1 Commercial Concourse / Transit Terminal Base
  addB(ext, 'Street_Plaza', [W + 8.5, 0.3, D + 8.5], [0, 0.15, 0], concreteDark);
  // Flared sloped concrete base skirts on left & right flanks (as in Elevation 2 & 3)
  addB(ext, 'Base_Core_Back', [W + 1.6, baseH, 0.8], [0, baseH * 0.5 + 0.3, -(halfD + 0.4)], concrete);
  for (const sx of [-1, 1]) {
    addB(ext, `Base_Flank_${sx}`, [1.2, baseH, D + 1.4], [sx * (halfW + 0.55), baseH * 0.5 + 0.3, 0], concrete, [0, 0, sx * 0.14]);
  }
  if (interiorMode === 0) {
    // Ground-level commercial concourse colonnade piers + recessed storefront glass
    const nPiers = 6;
    for (let i = 0; i < nPiers; i++) {
      const px = -halfW + (W * i) / (nPiers - 1);
      addB(ext, `Concourse_Pier_${i}`, [0.75, baseH * 0.72, 0.85], [px, baseH * 0.36 + 0.3, halfD + 0.35], concrete);
    }
    addB(ext, 'Concourse_Lintel', [W + 1.8, baseH * 0.32, 1.15], [0, baseH * 0.86 + 0.3, halfD + 0.35], concrete);
    addB(ext, 'Concourse_Neon', [W + 0.8, 0.12, 0.12], [0, baseH * 0.72 + 0.3, halfD + 0.94], neonB);
  }
  // Side Water Reclamation Facility cylindrical tank (Side Elevation bottom-right!)
  addPart(ext, 'Water_Reclamation_Tank', new THREE.CylinderGeometry(1.55, 1.55, baseH * 0.92, 20), concreteDark, [halfW + 1.85, baseH * 0.46 + 0.3, -halfD * 0.2]);
  addPart(ext, 'Water_Tank_Dome', new THREE.SphereGeometry(1.55, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), concrete, [halfW + 1.85, baseH * 0.92 + 0.3, -halfD * 0.2]);

  // 2. Massive Full-Height Vertical Concrete Corner Pylons & Central External X-Braced Elevator Spines
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      // 45-degree chamfered octagonal corner pylons (Blueprint Floor Plan!)
      addB(ext, `Corner_Pylon_${sx}_${sz}`, [2.1, totalHousingH + 1.0, 1.2], [sx * (halfW - 0.15), yHousing0 + totalHousingH * 0.5, sz * (halfD - 0.15)], concrete, [0, sx * sz * Math.PI * 0.25, 0]);
    }
  }
  // External central elevator shafts with exposed X-truss lattice (Front, Rear, Left, Right!)
  const shaftFaces = [
    { name: 'Back', pos: [0, yHousing0 + totalHousingH * 0.5, -(halfD + 0.32)], size: [2.1, totalHousingH + 1.2, 0.95], rotY: 0 },
    { name: 'Left', pos: [-(halfW + 0.32), yHousing0 + totalHousingH * 0.5, 0], size: [0.95, totalHousingH + 1.2, 2.1], rotY: Math.PI * 0.5 },
    { name: 'Right', pos: [halfW + 0.32, yHousing0 + totalHousingH * 0.5, 0], size: [0.95, totalHousingH + 1.2, 2.1], rotY: Math.PI * 0.5 },
  ];
  if (interiorMode === 0) {
    shaftFaces.push({ name: 'Front', pos: [0, yHousing0 + totalHousingH * 0.5, halfD + 0.32], size: [2.1, totalHousingH + 1.2, 0.95], rotY: 0 });
  }
  for (const sf of shaftFaces) {
    addB(ext, `ExtShaft_Core_${sf.name}`, sf.size, sf.pos, concreteDark);
    const isLR = sf.name === 'Left' || sf.name === 'Right';
    for (const s of [-1, 1]) {
      const rx = isLR ? sf.pos[0] : sf.pos[0] + s * 1.02;
      const rz = isLR ? sf.pos[2] + s * 1.02 : sf.pos[2];
      addB(ext, `ExtShaft_Rail_${sf.name}_${s}`, [0.24, totalHousingH + 1.4, 0.24], [rx, sf.pos[1], rz], concrete);
    }
    // Glowing vertical elevator telemetry strip
    const lx = sf.name === 'Left' ? sf.pos[0] - 0.5 : sf.name === 'Right' ? sf.pos[0] + 0.5 : sf.pos[0];
    const lz = sf.name === 'Front' ? sf.pos[2] + 0.5 : sf.name === 'Back' ? sf.pos[2] - 0.5 : sf.pos[2];
    addB(ext, `ExtShaft_Glow_${sf.name}`, [isLR ? 0.08 : 0.16, totalHousingH, isLR ? 0.16 : 0.08], [lx, sf.pos[1], lz], neonA);
  }

  // 3. Three Stacked Modular Residential Tiers + X-Braced Transfer Trusses Between Tiers
  const wallT = 0.45;
  for (let t = 0; t < numTiers; t++) {
    const y0 = yHousing0 + t * (tierH + trussH);
    const yMid = y0 + tierH * 0.5;
    const tierMat = t === 1 ? tierBMat : tierAMat; // Middle tier = oxidized teal, Lower/Upper = terracotta-rust!

    // Recessed X-Braced Structural Transfer Truss Collar below tiers 1 & 2
    if (t > 0) {
      const yTruss = y0 - trussH * 0.5;
      addB(ext, `Transfer_Core_${t}`, [W - 1.4, trussH, D - 1.4], [0, yTruss, 0], concreteDark);
      for (const sx of [-1, 1]) {
        // Diagonal V/X transfer struts visible on front & back
        if (interiorMode === 0) {
          addB(ext, `Truss_F_${t}_${sx}`, [0.34, trussH * 1.45, 0.34], [sx * (halfW * 0.55), yTruss, halfD - 0.15], exoSteel, [0, 0, sx * 0.65]);
        }
        addB(ext, `Truss_B_${t}_${sx}`, [0.34, trussH * 1.45, 0.34], [sx * (halfW * 0.55), yTruss, -(halfD - 0.15)], exoSteel, [0, 0, sx * 0.65]);
      }
      // Cantilevered Transit Connector Skybridge projecting off the right flank at Tier 2/3 transfer!
      if (t === 1) {
        addB(ext, 'Transit_Skybridge_Deck', [5.6, 0.95, 2.2], [halfW + 2.8, yTruss, 0], exoSteel);
        addB(ext, 'Transit_Skybridge_Glow', [5.4, 0.12, 2.28], [halfW + 2.8, yTruss + 0.15, 0], neonA);
      }
    }

    // Structural perimeter walls (Left, Right, Back)
    addB(ext, `T${t}_Wall_B`, [W - 1.4, tierH, wallT], [0, yMid, -halfD + wallT * 0.5], concreteDark);
    addB(ext, `T${t}_Wall_L`, [wallT, tierH, D - 1.4], [-halfW + wallT * 0.5, yMid, 0], concreteDark);
    addB(ext, `T${t}_Wall_R`, [wallT, tierH, D - 1.4], [halfW - wallT * 0.5, yMid, 0], concreteDark);

    // Modular Residential Pod Grids on Side Facades (colored terracotta / teal cladding + ribbed balconies)
    const bayD = (D - 4.2) * 0.5;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bz = sz * (bayD * 0.5 + 1.25);
        addB(ext, `T${t}_SidePod_${sx}_${sz}`, [0.42, tierH - 0.5, bayD], [sx * (halfW - 0.08), yMid, bz], tierMat);
        for (let lv = 0; lv < 5; lv++) {
          const ly = y0 + 0.55 + (lv / 4) * (tierH - 1.1);
          addB(ext, `T${t}_SideBalc_${sx}_${sz}_${lv}`, [0.55, 0.14, bayD * 0.94], [sx * (halfW - 0.04), ly, bz], concreteDark);
        }
      }
    }

    // Front Facade Modular Residential Pods (left & right of central external elevator spine)
    if (interiorMode === 0) {
      addB(ext, `T${t}_FrontGlass`, [W - 2.2, tierH, 0.18], [0, yMid, halfD - 0.26], windowGlass);
      const bayW = (W - 4.6) * 0.5;
      for (const sx of [-1, 1]) {
        const bx = sx * (bayW * 0.5 + 1.3);
        addB(ext, `T${t}_FrontPod_${sx}`, [bayW, tierH - 0.45, 0.36], [bx, yMid, halfD - 0.1], tierMat);
        for (let lv = 0; lv < 6; lv++) {
          const ly = y0 + 0.45 + (lv / 5) * (tierH - 0.9);
          addB(ext, `T${t}_FrontBalc_${sx}_${lv}`, [bayW * 0.96, 0.14, 0.48], [bx, ly, halfD - 0.04], concrete);
          if (lv === 2) addB(ext, `T${t}_FrontNeon_${sx}`, [bayW * 0.6, 0.08, 0.52], [bx, ly + 0.12, halfD], t === 1 ? neonA : neonB);
        }
      }
    }
  }

  // Exposed Vertical Copper HVAC Ventilation Pipes snaking down upper-right side (Elevation 3!)
  for (let pIdx = 0; pIdx < 3; pIdx++) {
    addPart(ext, `HVAC_Pipe_${pIdx}`, new THREE.CylinderGeometry(0.16, 0.16, tierH * 1.4, 10), pipeCopper, [halfW + 0.45, yRoof - tierH * 0.65, -1.6 - pIdx * 0.45]);
  }

  // 4. Rooftop Solar / Cogeneration Crown, Service Penthouses, Tower Crane & Comms Array
  addB(ext, 'Crown_Deck', [W - 0.4, 0.55, D - 0.4], [0, yRoof + 0.28, 0], concrete);
  addB(ext, 'Crown_Penthouse_L', [W * 0.34, 1.85, D * 0.52], [-W * 0.24, yRoof + 1.48, 0], concrete);
  addB(ext, 'Crown_Penthouse_R', [W * 0.34, 1.55, D * 0.46], [W * 0.24, yRoof + 1.32, 0.4], concreteDark);
  // Central open rooftop atrium ventilation oculus ring!
  addPart(ext, 'Atrium_Oculus_Ring', new THREE.TorusGeometry(2.6, 0.42, 10, 24), concrete, [0, yRoof + 0.72, 0], [Math.PI * 0.5, 0, 0]);
  addPart(ext, 'Atrium_Oculus_Neon', new THREE.TorusGeometry(2.25, 0.09, 8, 24), neonA, [0, yRoof + 0.92, 0], [Math.PI * 0.5, 0, 0]);

  if (hasRoofPad) {
    // Tilted Solar Cogeneration Array Panels on penthouse roofs
    for (const sx of [-1, 1]) {
      addB(ext, `Solar_Array_${sx}`, [2.6, 0.12, 2.2], [sx * (W * 0.24), yRoof + 2.55, -0.6], solarMat, [0.35, 0, 0]);
    }
    // Iconic Rooftop Maintenance Tower Crane (as seen on Elevation 2 & 3!)
    const crX = W * 0.26, crZ = -D * 0.22;
    addB(ext, 'Crane_Mast', [0.32, 3.6, 0.32], [crX, yRoof + 3.2, crZ], exoSteel);
    addB(ext, 'Crane_Jib', [4.4, 0.26, 0.28], [crX - 1.1, yRoof + 4.9, crZ], exoSteel);
    addB(ext, 'Crane_Counterweight', [0.85, 0.55, 0.65], [crX + 1.25, yRoof + 4.8, crZ], concreteDark);
    // Comms Array Spires & Dish
    addPart(ext, 'Comm_Spire_Main', new THREE.CylinderGeometry(0.08, 0.22, 5.4, 10), exoSteel, [-W * 0.28, yRoof + 4.9, -D * 0.18]);
    addPart(ext, 'Comm_Beacon', new THREE.SphereGeometry(0.2, 10, 8), neonB, [-W * 0.28, yRoof + 7.7, -D * 0.18]);
    addPart(ext, 'Sat_Dish', new THREE.CylinderGeometry(0.75, 0.15, 0.32, 14), concrete, [-W * 0.16, yRoof + 3.1, D * 0.16], [0.5, 0, -0.4]);
  }

  // =========================================================================
  // B. BLUEPRINT FULL INTERIOR: CENTRAL CIRCULAR ATRIUM + OCTAGONAL WALKWAYS
  //    + 4 CORNER ELEVATOR CORES + MODULAR APARTMENTS (Camera-Inside Triggered)
  // =========================================================================
  const interior = new THREE.Group();
  interior.name = 'Megabuilding_Interior';
  interior.visible = interiorMode === 1;
  g.add(interior);

  const atriumR = 2.65;
  const innerW = W - wallT * 2;
  const innerD = D - wallT * 2;
  const yLobby = 0.38;

  // 1. Ground-Floor Commercial Concourse Plaza
  addB(interior, 'Concourse_Floor', [innerW, 0.18, innerD], [0, yLobby, 0], interiorFloor);
  addPart(interior, 'Concourse_Atrium_Ring', new THREE.TorusGeometry(atriumR, 0.16, 8, 24), neonA, [0, yLobby + 0.12, 0], [Math.PI * 0.5, 0, 0]);
  for (const sx of [-1, 1]) {
    addB(interior, `Shop_Stall_${sx}`, [2.2, 1.4, 3.6], [sx * (halfW - 2.1), yLobby + 0.78, 0.6], concreteDark);
    addB(interior, `Shop_Sign_${sx}`, [0.12, 0.28, 3.2], [sx * (halfW - 3.25), yLobby + 1.55, 0.6], sx < 0 ? neonB : neonA);
  }

  // 2. Four Diagonal Inner Core Elevator Banks (from Blueprint Level-42 Plan!)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const ex = sx * (atriumR + 0.85);
      const ez = sz * (atriumR + 0.65);
      addB(interior, `InnerElev_Shaft_${sx}_${sz}`, [1.1, totalH - 1.2, 1.1], [ex, totalH * 0.5 + 0.3, ez], windowGlass);
      addB(interior, `InnerElev_Rail_${sx}_${sz}`, [0.1, totalH - 1.4, 0.1], [ex, totalH * 0.5 + 0.3, ez], neonA);
    }
  }

  // 3. Tiered Octagonal Interior Access Walkways Surrounding Central Circular Atrium
  const ringWalkW = (halfW - atriumR - wallT);
  for (let fl = 0; fl < floors; fl++) {
    const yFl = yHousing0 + fl * floorH;
    // Circular glowing atrium balcony rim on every floor
    addPart(interior, `Atrium_Rim_${fl}`, new THREE.TorusGeometry(atriumR, 0.12, 8, 24), fl % 2 === 0 ? concrete : concreteDark, [0, yFl + 0.08, 0], [Math.PI * 0.5, 0, 0]);
    addPart(interior, `Atrium_Handrail_${fl}`, new THREE.TorusGeometry(atriumR - 0.04, 0.05, 6, 24), fl % 3 === 0 ? neonA : neonB, [0, yFl + 0.58, 0], [Math.PI * 0.5, 0, 0]);

    // Left & right residential corridor slabs + modular apartment pod doors
    for (const sx of [-1, 1]) {
      const wx = sx * (atriumR + ringWalkW * 0.5);
      addB(interior, `Walkway_LR_${fl}_${sx}`, [ringWalkW, 0.15, innerD * 0.86], [wx, yFl, 0], interiorFloor);
      for (let d = 0; d < 3; d++) {
        const dz = -innerD * 0.28 + d * (innerD * 0.28);
        addB(interior, `Pod_Door_${fl}_${sx}_${d}`, [0.12, floorH * 0.72, 0.78], [sx * (halfW - wallT - 0.12), yFl + floorH * 0.42, dz], doorMat);
        addB(interior, `Pod_Num_${fl}_${sx}_${d}`, [0.08, 0.12, 0.32], [sx * (halfW - wallT - 0.18), yFl + floorH * 0.84, dz], neonB);
      }
    }
    // Back connecting corridor slab
    const backD = halfD - atriumR - wallT;
    addB(interior, `Walkway_Back_${fl}`, [atriumR * 2.1, 0.15, backD], [0, yFl, -(atriumR + backD * 0.5)], interiorFloor);

    // Cross-atrium structural skybridges every 3 floors
    if (fl > 0 && fl % 3 === 0) {
      addB(interior, `Atrium_Bridge_${fl}`, [atriumR * 2.1, 0.16, 1.15], [0, yFl, 0], exoSteel, [0, (fl % 6 === 0 ? 0 : Math.PI * 0.5), 0]);
      addB(interior, `Atrium_BridgeGlow_${fl}`, [atriumR * 2.0, 0.06, 0.08], [0, yFl - 0.06, 0.58], neonA, [0, (fl % 6 === 0 ? 0 : Math.PI * 0.5), 0]);
    }
  }

  // Camera-triggered interior visibility (interior visible only when camera enters building, or in Cutaway Front)
  const localCam = new THREE.Vector3();
  g.userData.updateCameraVisibility = (cam) => {
    if (!cam) return;
    if (interiorMode === 1) {
      interior.visible = true;
      return;
    }
    localCam.copy(cam.position);
    g.worldToLocal(localCam);
    const margin = 0.45;
    const isInside =
      Math.abs(localCam.x) <= halfW + margin &&
      localCam.y >= 0 &&
      localCam.y <= yRoof + 1.0 &&
      Math.abs(localCam.z) <= halfD + margin;
    interior.visible = isInside;
  };

  return g;
}

// ===========================================================================
// 13. CORPORATE SIMULATION MEGABUILDING (OFFICE ARCOLOGY + 4-CHAMBER CORE)
// ===========================================================================
export function buildOfficeMegabuilding(p) {
  const g = new THREE.Group();
  g.name = 'Office_Simulation_Megabuilding';

  const hScale = Math.max(0.75, Math.min(1.35, Number(p.height_scale ?? 1.0)));
  const interiorMode = Math.round(p.interior_mode ?? 0); // 0 = Auto (Camera Inside), 1 = Cutaway Front
  const paletteIdx = Math.round(p.core_palette ?? 0);
  const holoIntensity = Math.max(0.2, Math.min(2.0, Number(p.holo_intensity ?? 1.1)));
  const showPiles = Math.round(p.foundation_piles ?? 1) === 1;
  const seed = Math.round(p.seed ?? 68);
  let _s = (seed * 7919 + 41) >>> 0;
  const rand = () => {
    _s = (_s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(_s ^ (_s >>> 15), 1 | _s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const palettes = [
    { conc: 0x626a73, dark: 0x1e242c, louver: 0x8b95a0, steel: 0x323a45, glass: 0x11202d, holoA: 0x38e4ff, holoB: 0xffb02e, officeWarm: 0xffdfa8, officeCool: 0xa6e4ff },
    { conc: 0x4b5159, dark: 0x16191f, louver: 0x6c7582, steel: 0x262c34, glass: 0x151b26, holoA: 0xff3d6e, holoB: 0x3be8ff, officeWarm: 0xffc88a, officeCool: 0xd4b8ff },
    { conc: 0x767c80, dark: 0x22272c, louver: 0xa5adb3, steel: 0x3a414a, glass: 0x122624, holoA: 0x2effa8, holoB: 0xffe066, officeWarm: 0xfff0c4, officeCool: 0xa4ffd8 },
    { conc: 0x52575e, dark: 0x191d22, louver: 0x7a8088, steel: 0x2b3038, glass: 0x181c22, holoA: 0x60a5fa, holoB: 0xf59e0b, officeWarm: 0xfde68a, officeCool: 0xbae6fd },
  ];
  const pal = palettes[paletteIdx % palettes.length];

  const concMat = new THREE.MeshStandardMaterial({ color: pal.conc, roughness: 0.86, metalness: 0.14 });
  const darkConc = new THREE.MeshStandardMaterial({ color: pal.dark, roughness: 0.82, metalness: 0.25 });
  const louverMat = new THREE.MeshStandardMaterial({ color: pal.louver, roughness: 0.54, metalness: 0.48 });
  const steelMat = new THREE.MeshStandardMaterial({ color: pal.steel, roughness: 0.44, metalness: 0.78 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: pal.glass, roughness: 0.12, metalness: 0.25, transmission: 0.18, transparent: true, opacity: 0.86 });
  const obsGlassMat = new THREE.MeshPhysicalMaterial({ color: 0x8be8ff, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.34, side: THREE.DoubleSide });
  const solarMat = new THREE.MeshStandardMaterial({ color: 0x1c3148, roughness: 0.28, metalness: 0.65 });
  const holoMainMat = new THREE.MeshStandardMaterial({ color: pal.holoA, emissive: pal.holoA, emissiveIntensity: 1.5 * holoIntensity, roughness: 0.2, transparent: true, opacity: 0.34 });
  const holoWireMat = new THREE.MeshStandardMaterial({ color: pal.holoA, emissive: pal.holoA, emissiveIntensity: 2.0 * holoIntensity, wireframe: true });
  holoWireMat.userData = { alwaysWireframe: true };
  const holoAccentMat = new THREE.MeshStandardMaterial({ color: pal.holoB, emissive: pal.holoB, emissiveIntensity: 1.8 * holoIntensity, roughness: 0.25 });
  const ledWarmMat = new THREE.MeshStandardMaterial({ color: pal.officeWarm, emissive: pal.officeWarm, emissiveIntensity: 1.15 * holoIntensity, roughness: 0.3 });
  const ledCoolMat = new THREE.MeshStandardMaterial({ color: pal.officeCool, emissive: pal.officeCool, emissiveIntensity: 1.1 * holoIntensity, roughness: 0.3 });
  const copperPipeMat = new THREE.MeshStandardMaterial({ color: 0xa46b4c, roughness: 0.42, metalness: 0.72 });

  const addB = (parent, name, [sx, sy, sz], [px, py, pz], mat, rot = [0, 0, 0]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.name = name;
    m.position.set(px, py, pz);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const addC = (parent, name, rT, rB, h, segs, [px, py, pz], mat, rot = [0, 0, 0], openEnded = false, thetaStart = 0, thetaLen = Math.PI * 2) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rT, rB, h, segs, 1, openEnded, thetaStart, thetaLen), mat);
    m.name = name;
    m.position.set(px, py, pz);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // Architectural dimensions (1:25 studio scale of 680m H x 340m W x 95m Core Radius)
  const totalH = 25.2 * hScale; // 0 -> +630m roofline
  const coreR = 3.85;           // Hollow central simulation core radius
  const ringOuterR = 5.45;      // Circular ring outer radius
  const wingHalfW = 7.4;        // Full corporate wing span X (-7.4 to +7.4)
  const wingHalfD = 4.9;        // Depth Z of flanking office wings
  const subH = 2.4;             // -60m subterranean foundation depth

  const ySubTop = 3.1 * hScale;     // +80m: top of Quantum Mainframe sub-chamber
  const yTacTop = 9.4 * hScale;     // +240m: top of Tactical Urban Arena
  const yHoloTop = 20.4 * hScale;   // +520m: top of Volumetric Holo Core
  const yDomeBase = yHoloTop;       // +520m -> +630m: Geodesic Atmospheric Dome
  const domeR = coreR + 0.55;

  const exterior = new THREE.Group();
  exterior.name = 'Exterior_Shell';
  g.add(exterior);

  const interior = new THREE.Group();
  interior.name = 'Interior_Simulation_Core';
  interior.visible = interiorMode === 1;
  g.add(interior);

  const cutaway = interiorMode === 1;

  // --- GROUND PLAZA & SUBTERRANEAN GEOTHERMAL FOUNDATION PILES (-60m) ---
  addB(exterior, 'Ground_Plaza', [wingHalfW * 2 + 5.0, 0.35, ringOuterR * 2 + 5.0], [0, -0.175, 0], darkConc);
  addC(exterior, 'Base_Plinth_Ring', ringOuterR + 1.2, ringOuterR + 1.65, 1.1, 16, [0, 0.55, 0], concMat);
  if (showPiles) {
    // Deep geothermal foundation piles beneath ground slab
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const px = Math.cos(a) * (ringOuterR + 0.55);
      const pz = Math.sin(a) * (ringOuterR + 0.35);
      if (cutaway && pz > 1.2) continue;
      addC(exterior, `Geo_Pile_${i}`, 0.28, 0.24, subH, 8, [px, -subH * 0.5 - 0.15, pz], steelMat);
    }
    for (const sx of [-1, 1]) {
      for (let k = -1; k <= 1; k++) {
        if (cutaway && k > 0) continue;
        addC(exterior, `Wing_Pile_${sx}_${k}`, 0.28, 0.24, subH, 8, [sx * (wingHalfW - 0.8), -subH * 0.5 - 0.15, k * 2.4], steelMat);
      }
    }
    // Subterranean geothermal manifold ring
    const geoRing = new THREE.Mesh(new THREE.TorusGeometry(coreR + 0.6, 0.22, 8, 28, cutaway ? Math.PI : Math.PI * 2), copperPipeMat);
    geoRing.rotation.set(Math.PI * 0.5, 0, cutaway ? Math.PI : 0);
    geoRing.position.set(0, -1.1, 0);
    exterior.add(geoRing);
  }

  // --- 8 HEAVY TAPERED EXOSKELETON PYLONS ---
  const pylonAngles = [
    Math.PI * 0.14, Math.PI * 0.36, Math.PI * 0.64, Math.PI * 0.86,
    Math.PI * 1.14, Math.PI * 1.36, Math.PI * 1.64, Math.PI * 1.86,
  ];
  pylonAngles.forEach((ang, idx) => {
    const dirX = Math.cos(ang);
    const dirZ = Math.sin(ang);
    if (cutaway && dirZ > 0.2) return;
    const baseR = ringOuterR + 1.45;
    const topR = ringOuterR + 0.35;
    const midR = (baseR + topR) * 0.5;
    const dx = (baseR - topR) * dirX;
    const dz = (baseR - topR) * dirZ;
    const tiltLen = Math.hypot(totalH, baseR - topR);
    const pylon = new THREE.Group();
    pylon.position.set(dirX * midR, totalH * 0.5, dirZ * midR);
    pylon.rotation.y = -ang + Math.PI * 0.5;
    const lean = Math.atan2(baseR - topR, totalH);
    addB(pylon, `Exo_Pylon_${idx}`, [0.95, tiltLen, 1.25], [0, 0, 0], concMat, [-lean, 0, 0]);
    // Outer steel spine fin on pylon
    addB(pylon, `Exo_Fin_${idx}`, [0.28, tiltLen * 0.96, 0.32], [0, 0, 0.68], steelMat, [-lean, 0, 0]);
    // Lower fortified buttress foot
    addB(pylon, `Exo_Foot_${idx}`, [1.25, 3.6 * hScale, 1.9], [0, -totalH * 0.5 + 1.8 * hScale, 0.55], darkConc, [-lean * 1.6, 0, 0]);
    exterior.add(pylon);
  });

  // --- STEPPED CORPORATE OFFICE WINGS (LOUVERED BRUTALIST CLADDING + CURTAIN WALL) ---
  // Left (-X) and Right (+X) office/R&D tower wings from Level 68 floor plan & kitbash reference
  const tiers = [
    { y0: 0.8, y1: yTacTop, wExtra: 0.45, dExtra: 0.25 },
    { y0: yTacTop + 0.8, y1: yHoloTop - 4.2 * hScale, wExtra: 0.0, dExtra: 0.0 },
    { y0: yHoloTop - 3.4 * hScale, y1: totalH - 0.6, wExtra: -0.55, dExtra: -0.35 },
  ];
  for (const sx of [-1, 1]) {
    tiers.forEach((tier, tIdx) => {
      const th = tier.y1 - tier.y0;
      const ym = (tier.y0 + tier.y1) * 0.5;
      const wSpan = (wingHalfW - coreR + 0.45) + tier.wExtra;
      const xCenter = sx * (coreR + wSpan * 0.5 - 0.15);
      const dFull = wingHalfD * 2 + tier.dExtra * 2;
      const dUse = cutaway ? dFull * 0.5 : dFull;
      const zCenter = cutaway ? -dFull * 0.25 : 0;

      // Dark glass curtain wall backing
      addB(exterior, `Wing_Glass_${sx}_${tIdx}`, [wSpan - 0.22, th - 0.2, dUse - 0.22], [xCenter, ym, zCenter], glassMat);
      // Brutalist corner concrete piers on wing outer edge
      for (const sz of [-1, 1]) {
        if (cutaway && sz > 0) continue;
        addB(exterior, `Wing_Pier_${sx}_${tIdx}_${sz}`, [0.75, th + 0.15, 0.78], [sx * (coreR + wSpan - 0.35), ym, sz * (dFull * 0.5 - 0.35)], concMat);
      }
      // Horizontal anodized aluminum louvers & corporate window bands (kitbash silhouette detail)
      const louverCount = Math.max(5, Math.round(th * 1.45));
      for (let lv = 0; lv < louverCount; lv++) {
        const ly = tier.y0 + ((lv + 0.5) / louverCount) * th;
        addB(exterior, `Wing_Louver_${sx}_${tIdx}_${lv}`, [wSpan + 0.1, 0.16, dUse + 0.12], [xCenter, ly, zCenter], lv % 4 === 0 ? concMat : louverMat);
        if (lv % 3 === 1 && rand() > 0.25) {
          addB(exterior, `Wing_LED_${sx}_${tIdx}_${lv}`, [0.08, 0.14, dUse * 0.55], [sx * (coreR + wSpan + 0.04), ly + 0.16, zCenter], (lv + tIdx) % 2 === 0 ? ledWarmMat : ledCoolMat);
        }
      }
      // Vertical HVAC cooling fins along outer flank
      for (let f = -2; f <= 2; f++) {
        const fz = f * (dFull * 0.18);
        if (cutaway && fz > 0.1) continue;
        addB(exterior, `HVAC_Fin_${sx}_${tIdx}_${f}`, [0.28, th * 0.94, 0.14], [sx * (coreR + wSpan + 0.08), ym, fz], steelMat);
      }
    });
  }

  // --- OUTER CIRCULAR RING SHELL (FRONT & BACK ARC WALLS WRAPPING CORE) ---
  const ringThetaStart = cutaway ? Math.PI * 0.5 : 0;
  const ringThetaLen = cutaway ? Math.PI : Math.PI * 2;
  // Recessed dark glass curtain wall cylinder
  addC(exterior, 'Ring_Curtain_Glass', ringOuterR - 0.12, ringOuterR - 0.02, totalH - 1.2, 24, [0, totalH * 0.5, 0], glassMat, [0, 0, 0], true, ringThetaStart, ringThetaLen);
  // Stepped mid-tier structural truss belts & concrete spandrel collars
  const beltHeights = [ySubTop, yTacTop, (yTacTop + yHoloTop) * 0.5, yHoloTop, totalH - 0.4];
  beltHeights.forEach((by, bIdx) => {
    const beltTorus = new THREE.Mesh(
      new THREE.TorusGeometry(ringOuterR + 0.18, bIdx === 1 || bIdx === 3 ? 0.42 : 0.26, 8, 28, cutaway ? Math.PI : Math.PI * 2),
      bIdx === 1 || bIdx === 3 ? steelMat : concMat
    );
    beltTorus.rotation.set(Math.PI * 0.5, 0, cutaway ? Math.PI : 0);
    beltTorus.position.set(0, by, 0);
    exterior.add(beltTorus);
  });

  // --- FORTIFIED EXECUTIVE TERMINAL & CANTILEVERED HELIPAD (+X LOWER TIER) ---
  const heliY = ySubTop + 1.35 * hScale;
  const heliX = wingHalfW + 2.35;
  addB(exterior, 'Exec_Terminal_Neck', [3.2, 1.35, 3.4], [wingHalfW + 0.85, heliY - 0.25, 0], darkConc);
  addC(exterior, 'Exec_Helipad_Deck', 2.05, 1.85, 0.28, 12, [heliX, heliY + 0.35, 0], steelMat);
  // Diagonal cantilever support struts under helipad
  addB(exterior, 'Heli_Strut_A', [3.4, 0.26, 0.26], [wingHalfW + 1.15, heliY - 1.0, 0.85], steelMat, [0, 0, 0.55]);
  addB(exterior, 'Heli_Strut_B', [3.4, 0.26, 0.26], [wingHalfW + 1.15, heliY - 1.0, -0.85], steelMat, [0, 0, 0.55]);
  // Helipad 'H' marking & perimeter amber beacons
  addB(exterior, 'Heli_H_L', [0.16, 0.04, 1.35], [heliX - 0.42, heliY + 0.51, 0], holoAccentMat);
  addB(exterior, 'Heli_H_R', [0.16, 0.04, 1.35], [heliX + 0.42, heliY + 0.51, 0], holoAccentMat);
  addB(exterior, 'Heli_H_Bar', [0.85, 0.04, 0.16], [heliX, heliY + 0.51, 0], holoAccentMat);

  // --- ROOFTOP CROWN: GEODESIC ATMOSPHERIC DOME, SOLAR COLLECTORS & RADAR/COMMS MASTS ---
  // Outer dome shell (cutaway shows rear hemisphere + full geodesic structural ribs)
  const domeShellGeo = new THREE.SphereGeometry(domeR, 20, 12, cutaway ? Math.PI : 0, cutaway ? Math.PI : Math.PI * 2, 0, Math.PI * 0.52);
  const domeShell = new THREE.Mesh(domeShellGeo, glassMat);
  domeShell.name = 'Upper_Atmo_Dome_Glass';
  domeShell.position.set(0, yDomeBase, 0);
  exterior.add(domeShell);

  const domeWireGeo = new THREE.SphereGeometry(domeR + 0.08, 16, 8, cutaway ? Math.PI : 0, cutaway ? Math.PI : Math.PI * 2, 0, Math.PI * 0.52);
  const domeRibMat = new THREE.MeshStandardMaterial({ color: pal.steel, roughness: 0.4, metalness: 0.82, wireframe: true });
  domeRibMat.userData = { alwaysWireframe: true };
  const domeRibs = new THREE.Mesh(domeWireGeo, domeRibMat);
  domeRibs.name = 'Upper_Atmo_Dome_GeodesicRibs';
  domeRibs.position.set(0, yDomeBase, 0);
  exterior.add(domeRibs);

  // Rooftop stepped mechanical crowns, sloped solar collectors & radar/comms masts on wings
  for (const sx of [-1, 1]) {
    const rx = sx * (coreR + 1.55);
    addB(exterior, `Roof_Penthouse_${sx}`, [2.3, 1.25, cutaway ? 2.4 : 4.2], [rx, totalH + 0.4, cutaway ? -1.2 : 0], concMat);
    // Sloped solar collector arrays
    addB(exterior, `Solar_Array_${sx}`, [1.9, 0.12, 2.2], [rx, totalH + 1.35, -0.8], solarMat, [0.42, 0, sx * -0.18]);
    // Radar / comms mast array
    addC(exterior, `Comms_Mast_${sx}`, 0.06, 0.14, 4.4 * hScale, 8, [rx + sx * 0.55, totalH + 2.6 * hScale, -1.3], steelMat);
    addC(exterior, `Comms_SubMast_${sx}`, 0.04, 0.09, 2.8 * hScale, 8, [rx - sx * 0.25, totalH + 1.9 * hScale, -1.6], steelMat);
    addB(exterior, `Comms_Beacon_${sx}`, [0.22, 0.22, 0.22], [rx + sx * 0.55, totalH + 4.8 * hScale, -1.3], holoAccentMat);
  }

  // =========================================================================
  // INNER HOLLOW CORE: 4 STACKED SPECIAL SIMULATION CHAMBERS + OUTER OFFICE RING
  // =========================================================================

  // --- OUTER OFFICE RING FLOOR PLATES & CANTILEVERED OBSERVATION DECKS ---
  const obsCount = 8;
  for (let i = 0; i < obsCount; i++) {
    const fy = ySubTop + 0.6 + (i / (obsCount - 1)) * (yHoloTop - ySubTop - 1.2);
    // Radial observation ring ledge around central void
    const ringGeo = new THREE.RingGeometry(coreR - 0.35, coreR + 0.95, 24, 1, cutaway ? Math.PI : 0, cutaway ? Math.PI : Math.PI * 2);
    const ringMesh = new THREE.Mesh(ringGeo, darkConc);
    ringMesh.rotation.x = -Math.PI * 0.5;
    ringMesh.position.y = fy;
    interior.add(ringMesh);

    // Subtle LED office/R&D strip inside the ring
    const ledRing = new THREE.Mesh(
      new THREE.TorusGeometry(coreR + 0.02, 0.05, 6, 28, cutaway ? Math.PI : Math.PI * 2),
      i % 2 === 0 ? ledCoolMat : ledWarmMat
    );
    ledRing.rotation.set(Math.PI * 0.5, 0, cutaway ? Math.PI : 0);
    ledRing.position.y = fy + 0.18;
    interior.add(ledRing);

    // Cantilevered glass observation decks jutting into the simulation void every 2nd tier
    if (i >= 2 && i % 2 === 0) {
      const deckAngles = cutaway ? [Math.PI * 1.15, Math.PI * 1.5, Math.PI * 1.85] : [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
      deckAngles.forEach((da, dIdx) => {
        const dx = Math.cos(da) * (coreR - 0.55);
        const dz = Math.sin(da) * (coreR - 0.55);
        addB(interior, `Obs_Deck_${i}_${dIdx}`, [1.25, 0.14, 1.35], [dx, fy, dz], steelMat, [0, -da, 0]);
        addB(interior, `Obs_Glass_${i}_${dIdx}`, [1.18, 0.45, 1.28], [dx, fy + 0.3, dz], obsGlassMat, [0, -da, 0]);
      });
    }
  }

  // --- CHAMBER 1: SUB-LEVEL (-60m to +80m) — QUANTUM MAINFRAME & CRYO-COOLING TOWERS ---
  addC(interior, 'Mainframe_Floor', coreR + 0.2, coreR + 0.2, 0.25, 24, [0, 0.15, 0], darkConc);
  const cryoCount = 4;
  for (let c = 0; c < cryoCount; c++) {
    const ca = (c / cryoCount) * Math.PI * 2 + Math.PI * 0.25;
    const cx = Math.cos(ca) * 1.55;
    const cz = Math.sin(ca) * 1.55;
    // Vertical cryo-cooling cylinder tower
    addC(interior, `Cryo_Tower_${c}`, 0.55, 0.68, ySubTop - 0.4, 12, [cx, (ySubTop - 0.4) * 0.5 + 0.2, cz], steelMat);
    // Glowing cryo heat-exchanger collar rings
    for (let r = 0; r < 3; r++) {
      const col = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 6, 16), r === 1 ? holoMainMat : copperPipeMat);
      col.rotation.x = Math.PI * 0.5;
      col.position.set(cx, 0.75 + r * (ySubTop * 0.26), cz);
      interior.add(col);
    }
    // Sweeping power conduit up to tactical chamber underside
    addC(interior, `Power_Conduit_${c}`, 0.16, 0.16, ySubTop * 0.85, 8, [cx * 1.45, ySubTop * 0.45, cz * 1.45], copperPipeMat, [cz * 0.18, 0, -cx * 0.18]);
  }
  // Central Quantum Mainframe core plinth
  addC(interior, 'Quantum_Core_Column', 0.62, 0.75, ySubTop, 10, [0, ySubTop * 0.5, 0], darkConc);
  addC(interior, 'Quantum_Core_Glow', 0.42, 0.42, ySubTop * 0.7, 10, [0, ySubTop * 0.5, 0], holoMainMat);

  // --- CHAMBER 2: LOWER CHAMBER (+80m to +240m) — TACTICAL / URBAN SIMULATION ARENA ---
  const tacFloorY = ySubTop + 0.45;
  addC(interior, 'Tactical_Arena_Deck', coreR - 0.1, coreR - 0.25, 0.55, 24, [0, tacFloorY, 0], steelMat);
  // Heavy underside truss cross-girders
  addB(interior, 'Tac_Girder_X', [coreR * 1.95, 0.45, 0.4], [0, tacFloorY - 0.42, 0], steelMat);
  addB(interior, 'Tac_Girder_Z', [0.4, 0.45, coreR * 1.95], [0, tacFloorY - 0.42, 0], steelMat);
  // Miniature tactical urban simulation blocks on arena deck
  for (let bx = -2; bx <= 2; bx++) {
    for (let bz = -2; bz <= 2; bz++) {
      const px = bx * 1.15;
      const pz = bz * 1.15;
      if (Math.hypot(px, pz) > coreR - 0.9) continue;
      if (bx === 0 && bz === 0) continue; // central plaza clearing
      const bh = 0.75 + rand() * 2.15 * hScale;
      const bw = 0.55 + rand() * 0.35;
      const bd = 0.55 + rand() * 0.35;
      addB(interior, `Sim_CityBlock_${bx}_${bz}`, [bw, bh, bd], [px, tacFloorY + 0.28 + bh * 0.5, pz], (bx + bz) % 2 === 0 ? concMat : darkConc);
      if (rand() > 0.45) {
        addB(interior, `Sim_CityBeacon_${bx}_${bz}`, [bw * 0.4, 0.08, bd * 0.4], [px, tacFloorY + 0.32 + bh, pz], rand() > 0.5 ? holoAccentMat : holoMainMat);
      }
    }
  }
  // Overhead tactical crane girder suspended above city arena
  const craneY = yTacTop - 0.65;
  addB(interior, 'Tac_Overhead_Crane', [coreR * 1.85, 0.28, 0.42], [0, craneY, -0.4], steelMat);
  addB(interior, 'Tac_Crane_Trolley', [0.65, 0.35, 0.55], [0.9, craneY - 0.25, -0.4], holoAccentMat);

  // --- CHAMBER 3: MID CHAMBER (+240m to +520m) — MONUMENTAL VOLUMETRIC HOLO-PROJECTION CORE ---
  const holoCenterY = yTacTop + (yHoloTop - yTacTop) * 0.46;
  const holoR = coreR * 0.62;
  // Central vertical projection axis column connecting main holo sphere to upper dome sphere
  addC(interior, 'Holo_Axis_Spine', 0.16, 0.16, (yDomeBase + domeR * 0.35) - (holoCenterY - holoR), 10, [0, (holoCenterY - holoR + yDomeBase + domeR * 0.35) * 0.5, 0], holoMainMat);

  // Monumental central holographic projection sphere (plasma core + wireframe lattice + sensor rings)
  const mainHoloSphere = new THREE.Mesh(new THREE.SphereGeometry(holoR * 0.86, 20, 14), holoMainMat);
  mainHoloSphere.name = 'Volumetric_Holo_Core_Sphere';
  mainHoloSphere.position.set(0, holoCenterY, 0);
  interior.add(mainHoloSphere);

  const mainHoloWire = new THREE.Mesh(new THREE.IcosahedronGeometry(holoR, 2), holoWireMat);
  mainHoloWire.name = 'Volumetric_Holo_Core_Lattice';
  mainHoloWire.position.set(0, holoCenterY, 0);
  interior.add(mainHoloWire);

  // Equatorial & vertical emitter rings around main holo sphere
  for (let r = 0; r < 3; r++) {
    const eRing = new THREE.Mesh(new THREE.TorusGeometry(holoR * 1.18, 0.07, 8, 32), r === 0 ? holoWireMat : steelMat);
    eRing.position.set(0, holoCenterY, 0);
    if (r === 0) eRing.rotation.x = Math.PI * 0.5;
    if (r === 1) eRing.rotation.set(Math.PI * 0.28, Math.PI * 0.2, 0);
    if (r === 2) eRing.rotation.set(-Math.PI * 0.28, -Math.PI * 0.2, 0);
    interior.add(eRing);
  }
  // 16 Radial projector emitter nodes ringing the holo chamber wall
  for (let e = 0; e < 16; e++) {
    const ea = (e / 16) * Math.PI * 2;
    const ex = Math.cos(ea) * (coreR - 0.28);
    const ez = Math.sin(ea) * (coreR - 0.28);
    if (cutaway && ez > 0.5) continue;
    addB(interior, `Holo_Emitter_${e}`, [0.42, 0.26, 0.26], [ex, holoCenterY, ez], steelMat, [0, -ea, 0]);
    addB(interior, `Holo_Lens_${e}`, [0.12, 0.14, 0.14], [Math.cos(ea) * (coreR - 0.52), holoCenterY, Math.sin(ea) * (coreR - 0.52)], holoWireMat, [0, -ea, 0]);
  }

  // Two flanking secondary environmental/biome simulation spheres above main holo core (from blueprint!)
  const secY = holoCenterY + holoR * 1.48;
  const secR = holoR * 0.44;
  for (const sx of [-1, 1]) {
    const sxPos = sx * (coreR * 0.46);
    const secSphere = new THREE.Mesh(new THREE.SphereGeometry(secR, 14, 10), holoMainMat);
    secSphere.name = `Biome_Sphere_${sx > 0 ? 'R' : 'L'}`;
    secSphere.position.set(sxPos, secY, -0.3);
    interior.add(secSphere);
    const secWire = new THREE.Mesh(new THREE.IcosahedronGeometry(secR * 1.06, 1), holoWireMat);
    secWire.position.set(sxPos, secY, -0.3);
    interior.add(secWire);
    // Horizontal gantry bridge connecting secondary sphere to outer ring
    addB(interior, `Biome_Gantry_${sx > 0 ? 'R' : 'L'}`, [coreR * 0.55, 0.22, 0.45], [sx * (coreR * 0.72), secY - secR * 0.2, -0.3], steelMat);
  }

  // --- CHAMBER 4: UPPER DOME (+520m to +630m) — ATMOSPHERIC / ZERO-G SIMULATION DOME ---
  const upperSphereY = yDomeBase + domeR * 0.44;
  const upperR = domeR * 0.42;
  const atmoSphere = new THREE.Mesh(new THREE.SphereGeometry(upperR, 16, 12), holoMainMat);
  atmoSphere.name = 'Atmo_ZeroG_Sphere';
  atmoSphere.position.set(0, upperSphereY, 0);
  interior.add(atmoSphere);

  const atmoWire = new THREE.Mesh(new THREE.IcosahedronGeometry(upperR * 1.05, 1), holoWireMat);
  atmoWire.position.set(0, upperSphereY, 0);
  interior.add(atmoWire);

  // Crossed orbital projector rings (gyroscopic rings matching top of blueprint)
  for (let o = 0; o < 2; o++) {
    const orb = new THREE.Mesh(new THREE.TorusGeometry(upperR * 1.45, 0.08, 8, 32), holoWireMat);
    orb.position.set(0, upperSphereY, 0);
    orb.rotation.set(Math.PI * 0.34, 0, o === 0 ? Math.PI * 0.22 : -Math.PI * 0.22);
    interior.add(orb);
  }

  // --- CAMERA-TRIGGERED INTERIOR VISIBILITY ---
  const localCam = new THREE.Vector3();
  g.userData.updateCameraVisibility = (cam) => {
    if (!cam) return;
    if (interiorMode === 1) {
      interior.visible = true;
      return;
    }
    localCam.copy(cam.position);
    g.worldToLocal(localCam);
    const margin = 0.55;
    const isInside =
      Math.abs(localCam.x) <= wingHalfW + margin &&
      localCam.y >= -subH &&
      localCam.y <= yDomeBase + domeR + 1.0 &&
      Math.abs(localCam.z) <= ringOuterR + margin;
    interior.visible = isInside;
  };

  return g;
}

// ===========================================================================
// 16. NEW ATLANTIS (Modular Floating Hex Archipelago & Civic Agora)
// ===========================================================================
function buildNewAtlantis(p, m) {
  const g = new THREE.Group();
  g.name = 'New_Atlantis_Archipelago';

  const rings = Math.max(1, Math.min(3, Math.round(p.rings ?? 2)));
  const density = Math.max(0.45, Math.min(1.0, Number(p.density ?? 0.82)));
  const agoraStyle = Math.round(p.agora_style ?? 0);
  const paletteIdx = Math.round(p.palette ?? 0);
  const showBallast = Math.round(p.show_ballast ?? 1) === 1;
  const seed = Math.round(p.seed ?? 42);

  // Deterministic PRNG
  let rngState = (seed * 2654435761 + 1013904223) >>> 0;
  const rng = () => {
    rngState |= 0;
    rngState = (rngState + 0x6d2b79f5) | 0;
    let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const PALETTES = [
    // 0: Maritime Daylight
    {
      deck: 0xf5f2eb, hull: 0x263238, accent: 0xe94e24, secondary: 0x0891b2,
      gold: 0xf4c430, green: 0x2d8a56, leaf: 0x4ca66b, glass: 0x7dd3fc,
      water: 0x1d6fa5, deepWater: 0x0f4c75, windowGlow: 0xfff3c4, emissive: 0x1a1405,
    },
    // 1: Terracotta & Teal
    {
      deck: 0xede2d2, hull: 0x2c2a29, accent: 0xc2410c, secondary: 0x0f766e,
      gold: 0xd97706, green: 0x4d7c0f, leaf: 0x65a30d, glass: 0x99f6e4,
      water: 0x155e75, deepWater: 0x134e4a, windowGlow: 0xfef08a, emissive: 0x1c1204,
    },
    // 2: Swiss Archival
    {
      deck: 0xffffff, hull: 0x18181b, accent: 0xff4d29, secondary: 0x233dff,
      gold: 0xffca28, green: 0x0a6c30, leaf: 0x9be242, glass: 0xbae6fd,
      water: 0x0e7490, deepWater: 0x164e63, windowGlow: 0xffffff, emissive: 0x111111,
    },
    // 3: Bioluminescent Night
    {
      deck: 0x2a3548, hull: 0x0f172a, accent: 0x22d3ee, secondary: 0x6366f1,
      gold: 0xfbbf24, green: 0x059669, leaf: 0x34d399, glass: 0x38bdf8,
      water: 0x0c2d48, deepWater: 0x061a2e, windowGlow: 0xfde68a, emissive: 0x4a3b10,
    },
  ];
  const pal = PALETTES[paletteIdx] || PALETTES[0];

  const deckMat = new THREE.MeshStandardMaterial({ color: pal.deck, roughness: 0.72, metalness: 0.06 });
  const hullMat = new THREE.MeshStandardMaterial({ color: pal.hull, roughness: 0.65, metalness: 0.28 });
  const accentMat = new THREE.MeshStandardMaterial({ color: pal.accent, roughness: 0.55, metalness: 0.14 });
  const secondaryMat = new THREE.MeshStandardMaterial({ color: pal.secondary, roughness: 0.5, metalness: 0.18 });
  const goldMat = new THREE.MeshStandardMaterial({ color: pal.gold, roughness: 0.35, metalness: 0.55 });
  const greenMat = new THREE.MeshStandardMaterial({ color: pal.green, roughness: 0.85, metalness: 0.02 });
  const leafMat = new THREE.MeshStandardMaterial({ color: pal.leaf, roughness: 0.82, metalness: 0.02 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: pal.windowGlow,
    emissive: pal.emissive,
    emissiveIntensity: paletteIdx === 3 ? 1.4 : 0.35,
    roughness: 0.25,
    metalness: 0.3,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: pal.glass,
    transparent: true,
    opacity: 0.42,
    roughness: 0.12,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });
  const solarMat = new THREE.MeshStandardMaterial({ color: 0x172554, roughness: 0.22, metalness: 0.65 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: pal.water,
    transparent: true,
    opacity: showBallast ? 0.56 : 0.88,
    roughness: 0.18,
    metalness: 0.15,
    side: THREE.DoubleSide,
  });

  const hexR = 2.05;
  const hexSpacing = hexR * 1.98;
  const deckY = 0.52;
  const waterY = 0.0;

  // Axial hex coordinate to world XZ
  const axialToWorld = (q, r) => [
    hexSpacing * (Math.sqrt(3) / 2) * (q + r * 0.5) * 1.15,
    hexSpacing * (3 / 4) * r * 1.15,
  ];

  // Collect occupied hexes
  const hexes = [];
  const hexMap = new Map();
  for (let q = -rings; q <= rings; q++) {
    for (let r = -rings; r <= rings; r++) {
      const s = -q - r;
      const dist = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
      if (dist > rings) continue;
      // Inner ring always present; outer rings controlled by density
      if (dist >= 2 && rng() > density) continue;
      const [wx, wz] = axialToWorld(q, r);
      const entry = { q, r, dist, wx, wz, key: `${q},${r}` };
      hexes.push(entry);
      hexMap.set(entry.key, entry);
    }
  }

  // --- OCEAN SURFACE & FLOATING BREAKWATER RING ---
  const seaRadius = (rings + 1.55) * hexSpacing * 1.08;
  const waterMesh = new THREE.Mesh(new THREE.CylinderGeometry(seaRadius, seaRadius, 0.12, 48), waterMat);
  waterMesh.name = 'Ocean_Surface';
  waterMesh.position.set(0, waterY - 0.06, 0);
  waterMesh.receiveShadow = true;
  g.add(waterMesh);

  // Subtle concentric wave ripples on ocean surface
  for (let w = 1; w <= 2; w++) {
    const ripple = new THREE.Mesh(
      new THREE.TorusGeometry(seaRadius * (0.68 + w * 0.13), 0.035, 6, 64),
      glassMat
    );
    ripple.rotation.x = Math.PI * 0.5;
    ripple.position.y = waterY + 0.01;
    g.add(ripple);
  }

  // Outer segmented floating breakwater attenuators + navigation buoys
  const bwSegs = 12;
  const bwRadius = seaRadius * 0.91;
  for (let i = 0; i < bwSegs; i++) {
    const ang = (i / bwSegs) * Math.PI * 2;
    const bx = Math.cos(ang) * bwRadius;
    const bz = Math.sin(ang) * bwRadius;
    addBox(g, `Breakwater_${i}`, [0.42, 0.24, (2 * Math.PI * bwRadius) / bwSegs * 0.58], [bx, waterY + 0.08, bz], hullMat, [0, -ang, 0]);
    if (i % 2 === 0) {
      const buoyAng = ang + Math.PI / bwSegs;
      addMesh(
        g,
        `Nav_Buoy_${i}`,
        new THREE.CylinderGeometry(0.08, 0.14, 0.36, 8),
        i % 4 === 0 ? accentMat : goldMat,
        [Math.cos(buoyAng) * bwRadius, waterY + 0.16, Math.sin(buoyAng) * bwRadius]
      );
    }
  }

  // --- HELPER: HEXAGONAL BUOYANT PONTOON BASE ---
  function buildPontoon(wx, wz, radius, isAgora = false) {
    const pg = new THREE.Group();
    pg.position.set(wx, 0, wz);

    // Lower hull
    addMesh(pg, 'Pontoon_Hull', new THREE.CylinderGeometry(radius * 0.96, radius * 0.84, 0.36, 6), hullMat, [0, waterY + 0.12, 0]);
    // Accent waterline bumper ring
    addMesh(pg, 'Waterline_Stripe', new THREE.CylinderGeometry(radius * 0.99, radius * 0.99, 0.1, 6), isAgora ? goldMat : accentMat, [0, waterY + 0.32, 0]);
    // Upper deck slab
    addMesh(pg, 'Pontoon_Deck', new THREE.CylinderGeometry(radius * 0.95, radius * 0.97, 0.18, 6), deckMat, [0, deckY - 0.08, 0]);

    // Submerged ballast columns & cross-mooring frame
    if (showBallast) {
      const colDepth = isAgora ? 2.1 : 1.45;
      addMesh(pg, 'Central_Ballast', new THREE.CylinderGeometry(radius * 0.24, radius * 0.3, colDepth, 6), hullMat, [0, waterY - colDepth * 0.5, 0]);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + Math.PI / 6;
        const cx = Math.cos(a) * radius * 0.62;
        const cz = Math.sin(a) * radius * 0.62;
        addMesh(pg, `Ballast_Pod_${k}`, new THREE.CylinderGeometry(0.16, 0.22, colDepth * 0.85, 8), secondaryMat, [cx, waterY - colDepth * 0.44, cz]);
        // Horizontal underwater tension strut
        addBox(pg, `Ballast_Strut_${k}`, [radius * 0.62, 0.07, 0.07], [cx * 0.5, waterY - colDepth * 0.62, cz * 0.5], hullMat, [0, -a, 0]);
      }
      if (isAgora) {
        // Ocean-thermal turbine ring underneath Agora
        const turbRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.65, 0.08, 8, 24), goldMat);
        turbRing.rotation.x = Math.PI * 0.5;
        turbRing.position.y = waterY - colDepth * 0.78;
        pg.add(turbRing);
      }
    }

    g.add(pg);
    return pg;
  }

  // --- HELPER: STYLIZED TREE ---
  function addTree(parent, x, y, z, scale = 1.0) {
    addMesh(parent, 'Tree_Trunk', new THREE.CylinderGeometry(0.04 * scale, 0.06 * scale, 0.28 * scale, 6), hullMat, [x, y + 0.14 * scale, z]);
    addMesh(parent, 'Tree_Canopy', new THREE.IcosahedronGeometry(0.22 * scale, 1), rng() > 0.4 ? greenMat : leafMat, [x, y + 0.38 * scale, z]);
  }

  // --- 1. CENTRAL CIVIC AGORA (0,0) ---
  const agoraR = hexR * 1.18;
  const agoraGroup = buildPontoon(0, 0, agoraR, true);

  // Tiered Civic Amphitheater Plinth
  addMesh(agoraGroup, 'Agora_Step_1', new THREE.CylinderGeometry(agoraR * 0.78, agoraR * 0.84, 0.16, 24), deckMat, [0, deckY + 0.08, 0]);
  addMesh(agoraGroup, 'Agora_Step_2', new THREE.CylinderGeometry(agoraR * 0.66, agoraR * 0.72, 0.16, 24), secondaryMat, [0, deckY + 0.24, 0]);
  addMesh(agoraGroup, 'Agora_Step_3', new THREE.CylinderGeometry(agoraR * 0.54, agoraR * 0.58, 0.14, 24), deckMat, [0, deckY + 0.39, 0]);

  const yAgoraFloor = deckY + 0.46;

  if (agoraStyle === 0) {
    // Geodesic Glass Civic Dome + Ribbed Frame + Beacon Spire
    const domeR = agoraR * 0.56;
    const domeGeo = new THREE.SphereGeometry(domeR, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
    addMesh(agoraGroup, 'Agora_Glass_Dome', domeGeo, glassMat, [0, yAgoraFloor, 0]);
    const ribWire = new THREE.Mesh(
      new THREE.IcosahedronGeometry(domeR * 1.015, 1),
      new THREE.MeshStandardMaterial({ color: pal.gold, wireframe: true, roughness: 0.4, metalness: 0.6 })
    );
    ribWire.position.set(0, yAgoraFloor + 0.05, 0);
    ribWire.scale.set(1, 0.82, 1);
    agoraGroup.add(ribWire);
    // Crown oculus & spire
    const oculus = new THREE.Mesh(new THREE.TorusGeometry(domeR * 0.28, 0.06, 8, 24), goldMat);
    oculus.rotation.x = Math.PI * 0.5;
    oculus.position.y = yAgoraFloor + domeR * 0.92;
    agoraGroup.add(oculus);
    addMesh(agoraGroup, 'Agora_Spire', new THREE.CylinderGeometry(0.04, 0.12, 1.35, 8), accentMat, [0, yAgoraFloor + domeR + 0.52, 0]);
    addMesh(agoraGroup, 'Agora_Beacon', new THREE.OctahedronGeometry(0.18, 0), goldMat, [0, yAgoraFloor + domeR + 1.28, 0]);
  } else if (agoraStyle === 1) {
    // Classical-Modern Colonnade Rotunda
    const colR = agoraR * 0.52;
    const colH = 1.35;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      addMesh(agoraGroup, `Agora_Col_${i}`, new THREE.CylinderGeometry(0.075, 0.095, colH, 10), deckMat, [Math.cos(a) * colR, yAgoraFloor + colH * 0.5, Math.sin(a) * colR]);
    }
    const entab = new THREE.Mesh(new THREE.TorusGeometry(colR, 0.14, 10, 32), goldMat);
    entab.rotation.x = Math.PI * 0.5;
    entab.position.y = yAgoraFloor + colH + 0.08;
    agoraGroup.add(entab);
    // Central speaker dais & sculptural monument
    addMesh(agoraGroup, 'Agora_Podium', new THREE.CylinderGeometry(0.32, 0.4, 0.28, 12), accentMat, [0, yAgoraFloor + 0.14, 0]);
    addMesh(agoraGroup, 'Agora_Obelisk', new THREE.ConeGeometry(0.16, 1.6, 6), secondaryMat, [0, yAgoraFloor + 1.05, 0]);
  } else {
    // Open Solar Ring Halo + 6 Arch Pylons + Civic Telemetry Core
    const haloR = agoraR * 0.62;
    const haloY = yAgoraFloor + 1.35;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(haloR, 0.16, 10, 36), goldMat);
    halo.rotation.x = Math.PI * 0.5;
    halo.position.y = haloY;
    agoraGroup.add(halo);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addBox(agoraGroup, `Halo_Pylon_${i}`, [0.14, 1.45, 0.24], [Math.cos(a) * haloR * 0.96, yAgoraFloor + 0.68, Math.sin(a) * haloR * 0.96], accentMat, [0, -a, 0.16]);
    }
    const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.06, 8, 24), secondaryMat);
    coreRing.position.set(0, yAgoraFloor + 0.72, 0);
    coreRing.rotation.x = Math.PI * 0.25;
    agoraGroup.add(coreRing);
  }

  // Perimeter Agora trees
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    addTree(agoraGroup, Math.cos(a) * agoraR * 0.78, deckY, Math.sin(a) * agoraR * 0.78, 0.85);
  }

  // --- 2. PROCEDURAL DISTRICT MODULES ON SURROUNDING HEXES ---
  const districtTypes = ['residential', 'atelier', 'agro', 'energy', 'marina'];

  for (const h of hexes) {
    if (h.dist === 0) continue;
    const pg = buildPontoon(h.wx, h.wz, hexR, false);

    // Choose district archetype: inner ring favors residential/atelier/agro; outer ring adds energy/marina
    let kind;
    if (h.dist === 1) {
      kind = districtTypes[Math.floor(rng() * 3)];
    } else {
      kind = districtTypes[Math.floor(rng() * districtTypes.length)];
    }

    if (kind === 'residential') {
      // Stepped residential terraces with rooftop gardens
      const towerCount = 3 + Math.floor(rng() * 2);
      for (let t = 0; t < towerCount; t++) {
        const ang = (t / towerCount) * Math.PI * 2 + rng() * 0.4;
        const rad = 0.68 + rng() * 0.25;
        const tx = Math.cos(ang) * rad;
        const tz = Math.sin(ang) * rad;
        const bh = 0.65 + rng() * 1.15;
        const bw = 0.68 + rng() * 0.26;
        const bd = 0.56 + rng() * 0.22;
        const bMat = t % 2 === 0 ? deckMat : secondaryMat;
        addBox(pg, `Res_Block_${t}`, [bw, bh, bd], [tx, deckY + bh * 0.5, tz], bMat, [0, -ang, 0]);
        // Window ribbon
        addBox(pg, `Res_Win_${t}`, [bw * 1.02, bh * 0.18, bd * 1.02], [tx, deckY + bh * 0.62, tz], windowMat, [0, -ang, 0]);
        // Planted roof garden cap
        addBox(pg, `Res_Roof_${t}`, [bw * 0.86, 0.08, bd * 0.86], [tx, deckY + bh + 0.04, tz], greenMat, [0, -ang, 0]);
      }
      // Central courtyard tree
      addTree(pg, 0, deckY, 0, 0.95);
    } else if (kind === 'atelier') {
      // Civic Maker Atelier with sawtooth roof & gantry
      addBox(pg, 'Atelier_Hall', [1.9, 0.72, 1.3], [0, deckY + 0.36, 0], deckMat, [0, rng() * Math.PI, 0]);
      for (let s = -1; s <= 1; s++) {
        addBox(pg, `Sawtooth_${s}`, [0.56, 0.26, 1.24], [s * 0.6, deckY + 0.82, 0], accentMat, [0, 0, 0.28]);
      }
      addMesh(pg, 'Atelier_Silo', new THREE.CylinderGeometry(0.28, 0.32, 1.2, 12), secondaryMat, [0.95, deckY + 0.6, 0.72]);
      addTree(pg, -1.05, deckY, -0.78, 0.8);
    } else if (kind === 'agro') {
      // Floating Marine Agro-Ring & Hydroponic Bio-Domes
      addMesh(pg, 'Agro_Meadow', new THREE.CylinderGeometry(hexR * 0.82, hexR * 0.85, 0.12, 6), greenMat, [0, deckY + 0.06, 0]);
      const agroRing = new THREE.Mesh(new THREE.TorusGeometry(hexR * 0.56, 0.1, 8, 24), leafMat);
      agroRing.rotation.x = Math.PI * 0.5;
      agroRing.position.y = deckY + 0.16;
      pg.add(agroRing);
      // 2 translucent bio-domes
      addMesh(pg, 'Bio_Dome_Main', new THREE.SphereGeometry(0.58, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), glassMat, [-0.36, deckY + 0.12, 0.15]);
      addMesh(pg, 'Bio_Dome_Sub', new THREE.SphereGeometry(0.4, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), glassMat, [0.52, deckY + 0.12, -0.32]);
      for (let tr = 0; tr < 4; tr++) {
        const a = (tr / 4) * Math.PI * 2 + 0.4;
        addTree(pg, Math.cos(a) * 1.12, deckY + 0.1, Math.sin(a) * 1.12, 0.78);
      }
    } else if (kind === 'energy') {
      // Solar-Sail Array & Offshore Wind Turbine
      for (let row = -1; row <= 1; row++) {
        addBox(pg, `Solar_Panel_${row}`, [1.45, 0.06, 0.42], [-0.25, deckY + 0.34, row * 0.56], solarMat, [0.35, 0, 0]);
        addMesh(pg, `Solar_Post_${row}`, new THREE.CylinderGeometry(0.04, 0.05, 0.34, 6), hullMat, [-0.25, deckY + 0.17, row * 0.56]);
      }
      // Slender wind turbine tower
      const twX = 0.86;
      const twZ = 0.0;
      addMesh(pg, 'Turbine_Mast', new THREE.CylinderGeometry(0.06, 0.12, 2.25, 10), deckMat, [twX, deckY + 1.12, twZ]);
      addMesh(pg, 'Turbine_Hub', new THREE.SphereGeometry(0.12, 10, 8), accentMat, [twX, deckY + 2.25, twZ]);
      for (let b = 0; b < 3; b++) {
        const ba = (b / 3) * Math.PI * 2 + rng();
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.92, 0.03), deckMat);
        blade.position.set(twX + Math.sin(ba) * 0.46, deckY + 2.25 + Math.cos(ba) * 0.46, twZ + 0.12);
        blade.rotation.z = -ba;
        pg.add(blade);
      }
    } else {
      // Harbor Marina & Moored Vessels
      addMesh(pg, 'Marina_Basin', new THREE.CylinderGeometry(hexR * 0.62, hexR * 0.62, 0.06, 6), waterMat, [0, deckY + 0.04, 0]);
      // Jetty finger piers
      addBox(pg, 'Marina_Jetty_A', [1.4, 0.1, 0.24], [0, deckY + 0.12, -0.58], goldMat);
      addBox(pg, 'Marina_Jetty_B', [1.4, 0.1, 0.24], [0, deckY + 0.12, 0.58], goldMat);
      // Harbor lighthouse post
      addMesh(pg, 'Harbor_Tower', new THREE.CylinderGeometry(0.12, 0.18, 1.3, 10), deckMat, [-1.1, deckY + 0.65, 0]);
      addMesh(pg, 'Harbor_Lamp', new THREE.SphereGeometry(0.16, 10, 8), accentMat, [-1.1, deckY + 1.38, 0]);
      // Two sleek catamaran ferries
      for (let v = 0; v < 2; v++) {
        const vz = v === 0 ? -0.22 : 0.22;
        addBox(pg, `Vessel_Hull_${v}`, [0.64, 0.14, 0.24], [0.2 + v * 0.15, deckY + 0.14, vz], v === 0 ? deckMat : accentMat);
        addBox(pg, `Vessel_Cabin_${v}`, [0.28, 0.14, 0.18], [0.15 + v * 0.15, deckY + 0.26, vz], windowMat);
      }
    }
  }

  // --- 3. INTER-PONTOON SKYBRIDGES & DOCKING CONNECTORS ---
  const neighborDirs = [
    [1, 0],
    [0, 1],
    [-1, 1],
  ];
  let bridgeIdx = 0;
  for (const h of hexes) {
    for (const [dq, dr] of neighborDirs) {
      const nb = hexMap.get(`${h.q + dq},${h.r + dr}`);
      if (!nb) continue;
      const mx = (h.wx + nb.wx) * 0.5;
      const mz = (h.wz + nb.wz) * 0.5;
      const dx = nb.wx - h.wx;
      const dz = nb.wz - h.wz;
      const dist = Math.hypot(dx, dz);
      const angY = Math.atan2(dx, dz);
      const span = Math.max(0.6, dist - hexR * 1.42);
      addBox(g, `Skybridge_${bridgeIdx}`, [0.44, 0.12, span], [mx, deckY + 0.02, mz], deckMat, [0, angY, 0]);
      addBox(g, `Bridge_Rail_${bridgeIdx}`, [0.48, 0.06, span * 0.88], [mx, deckY + 0.14, mz], goldMat, [0, angY, 0]);
      bridgeIdx++;
    }
  }

  return g;
}

// ===========================================================================
// ELEMENT CATALOG & PARAMETER SCHEMAS
// ===========================================================================
export const ELEMENT_CATALOG = {
  post_and_lintel: {
    id: 'post_and_lintel',
    name: 'Post-and-Lintel',
    era: 'Neolithic / Trabeated',
    description: 'Stepped plinths, tapered vertical posts, bearing cushions, and horizontal stone lintel beam.',
    build: buildPostAndLintel,
    schema: [
      { key: 'clear_span', label: 'Clear Span', min: 1.2, max: 5.0, step: 0.05, default: 2.6, unit: 'm' },
      { key: 'post_height', label: 'Post Height', min: 1.5, max: 5.0, step: 0.05, default: 2.75, unit: 'm' },
      { key: 'post_width_bottom', label: 'Post Width', min: 0.25, max: 0.9, step: 0.02, default: 0.48, unit: 'm' },
      { key: 'post_depth_bottom', label: 'Post Depth', min: 0.25, max: 0.9, step: 0.02, default: 0.48, unit: 'm' },
      { key: 'post_taper', label: 'Post Taper', min: 0.0, max: 0.12, step: 0.005, default: 0.04, unit: 'm' },
      { key: 'plinth_height', label: 'Plinth Height', min: 0.1, max: 0.5, step: 0.02, default: 0.22, unit: 'm' },
      { key: 'plinth_margin', label: 'Plinth Margin', min: 0.04, max: 0.28, step: 0.01, default: 0.12, unit: 'm' },
      { key: 'cushion_height', label: 'Cushion Height', min: 0.05, max: 0.28, step: 0.01, default: 0.12, unit: 'm' },
      { key: 'cushion_margin', label: 'Cushion Margin', min: 0.02, max: 0.18, step: 0.01, default: 0.06, unit: 'm' },
      { key: 'lintel_height', label: 'Lintel Height', min: 0.25, max: 1.0, step: 0.02, default: 0.54, unit: 'm' },
      { key: 'lintel_depth', label: 'Lintel Depth', min: 0.3, max: 1.0, step: 0.02, default: 0.56, unit: 'm' },
      { key: 'lintel_overhang', label: 'Lintel Overhang', min: 0.1, max: 0.9, step: 0.02, default: 0.42, unit: 'm' },
      { key: 'cornice_height', label: 'Cornice Height', min: 0.04, max: 0.25, step: 0.01, default: 0.11, unit: 'm' },
      { key: 'cornice_overhang', label: 'Cornice Overhang', min: 0.02, max: 0.2, step: 0.01, default: 0.08, unit: 'm' },
    ],
  },
  doric_column: {
    id: 'doric_column',
    name: 'Classical Doric Column',
    era: 'Ancient Greek',
    description: '2-step stylobate, fluted tapered shaft with classical entasis, echinus cushion, and square abacus.',
    build: buildDoricColumn,
    schema: [
      { key: 'shaft_height', label: 'Shaft Height', min: 2.0, max: 8.0, step: 0.1, default: 4.1, unit: 'm' },
      { key: 'shaft_radius_bottom', label: 'Base Radius', min: 0.22, max: 0.75, step: 0.01, default: 0.42, unit: 'm' },
      { key: 'shaft_radius_top', label: 'Top Radius', min: 0.18, max: 0.65, step: 0.01, default: 0.33, unit: 'm' },
      { key: 'entasis_bulge', label: 'Entasis Bulge', min: 0.0, max: 0.06, step: 0.002, default: 0.022, unit: 'm' },
      { key: 'num_flutes', label: 'Flute Count', min: 8, max: 32, step: 2, default: 20, unit: '' },
      { key: 'flute_depth', label: 'Flute Depth', min: 0.005, max: 0.05, step: 0.002, default: 0.026, unit: 'm' },
      { key: 'stylobate_step1_width', label: 'Stylobate Base W', min: 0.8, max: 2.2, step: 0.04, default: 1.36, unit: 'm' },
      { key: 'stylobate_step1_height', label: 'Stylobate Step 1', min: 0.08, max: 0.35, step: 0.02, default: 0.16, unit: 'm' },
      { key: 'stylobate_step2_width', label: 'Stylobate Upper W', min: 0.7, max: 1.8, step: 0.04, default: 1.12, unit: 'm' },
      { key: 'stylobate_step2_height', label: 'Stylobate Step 2', min: 0.06, max: 0.3, step: 0.02, default: 0.14, unit: 'm' },
      { key: 'necking_height', label: 'Necking Height', min: 0.02, max: 0.15, step: 0.01, default: 0.06, unit: 'm' },
      { key: 'echinus_height', label: 'Echinus Height', min: 0.12, max: 0.45, step: 0.01, default: 0.24, unit: 'm' },
      { key: 'echinus_top_radius', label: 'Echinus Radius', min: 0.3, max: 0.8, step: 0.01, default: 0.49, unit: 'm' },
      { key: 'abacus_width', label: 'Abacus Width', min: 0.6, max: 1.6, step: 0.02, default: 1.04, unit: 'm' },
      { key: 'abacus_height', label: 'Abacus Height', min: 0.1, max: 0.4, step: 0.02, default: 0.2, unit: 'm' },
    ],
  },
  roman_round_arch: {
    id: 'roman_round_arch',
    name: 'Roman Round Arch',
    era: 'Classical Roman',
    description: 'Coursed piers, impost moldings, wedge-shaped voussoirs, proud keystone, spandrels, and crown cornice.',
    build: buildRomanRoundArch,
    schema: [
      { key: 'clear_span', label: 'Arch Span', min: 1.2, max: 5.0, step: 0.1, default: 2.4, unit: 'm' },
      { key: 'springing_height', label: 'Springing Height', min: 1.0, max: 4.0, step: 0.1, default: 1.9, unit: 'm' },
      { key: 'pier_width', label: 'Pier Width', min: 0.4, max: 1.4, step: 0.04, default: 0.72, unit: 'm' },
      { key: 'wall_thickness', label: 'Wall Thickness', min: 0.35, max: 1.2, step: 0.02, default: 0.64, unit: 'm' },
      { key: 'ring_depth', label: 'Voussoir Depth', min: 0.2, max: 0.8, step: 0.02, default: 0.42, unit: 'm' },
      { key: 'num_voussoirs', label: 'Voussoir Count', min: 7, max: 25, step: 2, default: 13, unit: '' },
      { key: 'voussoir_projection', label: 'Voussoir Relief', min: 0.0, max: 0.12, step: 0.01, default: 0.04, unit: 'm' },
      { key: 'keystone_extra_proj', label: 'Keystone Relief', min: 0.0, max: 0.14, step: 0.01, default: 0.05, unit: 'm' },
      { key: 'keystone_extra_top', label: 'Keystone Rise', min: 0.0, max: 0.2, step: 0.01, default: 0.08, unit: 'm' },
      { key: 'plinth_height', label: 'Plinth Height', min: 0.1, max: 0.45, step: 0.02, default: 0.24, unit: 'm' },
      { key: 'plinth_projection', label: 'Plinth Projection', min: 0.02, max: 0.16, step: 0.01, default: 0.08, unit: 'm' },
      { key: 'impost_height', label: 'Impost Height', min: 0.08, max: 0.3, step: 0.02, default: 0.16, unit: 'm' },
      { key: 'impost_projection', label: 'Impost Projection', min: 0.02, max: 0.15, step: 0.01, default: 0.07, unit: 'm' },
      { key: 'spandrel_top_margin', label: 'Spandrel Margin', min: 0.1, max: 0.8, step: 0.02, default: 0.28, unit: 'm' },
      { key: 'cornice_height', label: 'Cornice Height', min: 0.08, max: 0.35, step: 0.02, default: 0.18, unit: 'm' },
      { key: 'cornice_projection', label: 'Cornice Projection', min: 0.03, max: 0.22, step: 0.01, default: 0.1, unit: 'm' },
    ],
  },
  ashlar_wall: {
    id: 'ashlar_wall',
    name: 'Ashlar Masonry Wall',
    era: 'Classical Masonry',
    description: 'Stepped plinth, recessed lime-mortar core, running-bond dressed stone courses, and coping cap.',
    build: buildAshlarWall,
    schema: [
      { key: 'wall_length', label: 'Wall Length', min: 1.5, max: 8.0, step: 0.1, default: 4.0, unit: 'm' },
      { key: 'wall_height', label: 'Wall Height', min: 1.2, max: 6.0, step: 0.1, default: 3.0, unit: 'm' },
      { key: 'wall_thickness', label: 'Wall Thickness', min: 0.25, max: 1.0, step: 0.05, default: 0.45, unit: 'm' },
      { key: 'num_courses', label: 'Stone Courses', min: 3, max: 16, step: 1, default: 8, unit: '' },
      { key: 'blocks_per_course', label: 'Blocks / Course', min: 2, max: 12, step: 1, default: 5, unit: '' },
      { key: 'mortar_gap', label: 'Mortar Joint', min: 0.004, max: 0.03, step: 0.002, default: 0.012, unit: 'm' },
      { key: 'mortar_recess', label: 'Joint Recess', min: 0.005, max: 0.04, step: 0.002, default: 0.016, unit: 'm' },
      { key: 'plinth_height', label: 'Plinth Height', min: 0.12, max: 0.6, step: 0.02, default: 0.3, unit: 'm' },
      { key: 'plinth_projection', label: 'Plinth Projection', min: 0.02, max: 0.14, step: 0.01, default: 0.05, unit: 'm' },
      { key: 'coping_height', label: 'Coping Height', min: 0.08, max: 0.32, step: 0.02, default: 0.16, unit: 'm' },
      { key: 'coping_projection', label: 'Coping Projection', min: 0.02, max: 0.14, step: 0.01, default: 0.06, unit: 'm' },
    ],
  },
  gable_timber_roof: {
    id: 'gable_timber_roof',
    name: 'Gable Timber Roof',
    era: 'Medieval / Vernacular',
    description: 'King-post oak trusses with iron straps, purlins, rafters, pine sheathing, and terracotta roof tiles.',
    build: buildGableTimberRoof,
    schema: [
      { key: 'span', label: 'Roof Span', min: 2.5, max: 8.0, step: 0.1, default: 4.8, unit: 'm' },
      { key: 'bay_length', label: 'Bay Length', min: 1.5, max: 7.0, step: 0.1, default: 3.4, unit: 'm' },
      { key: 'pitch_deg', label: 'Roof Pitch', min: 15, max: 52, step: 1, default: 32, unit: '°' },
      { key: 'eave_overhang', label: 'Eave Overhang', min: 0.1, max: 1.0, step: 0.05, default: 0.45, unit: 'm' },
      { key: 'gable_overhang', label: 'Gable Overhang', min: 0.1, max: 0.8, step: 0.02, default: 0.32, unit: 'm' },
      { key: 'num_common_rafters', label: 'Common Rafters', min: 1, max: 9, step: 1, default: 3, unit: '' },
      { key: 'tile_rows', label: 'Tile Courses', min: 4, max: 14, step: 1, default: 7, unit: '' },
      { key: 'wall_plate_w', label: 'Wall Plate W', min: 0.12, max: 0.3, step: 0.02, default: 0.18, unit: 'm' },
      { key: 'wall_plate_h', label: 'Wall Plate H', min: 0.1, max: 0.24, step: 0.02, default: 0.14, unit: 'm' },
      { key: 'tie_beam_w', label: 'Tie Beam W', min: 0.12, max: 0.3, step: 0.02, default: 0.18, unit: 'm' },
      { key: 'tie_beam_h', label: 'Tie Beam H', min: 0.14, max: 0.34, step: 0.02, default: 0.22, unit: 'm' },
      { key: 'king_post_w', label: 'King Post W', min: 0.1, max: 0.26, step: 0.02, default: 0.16, unit: 'm' },
      { key: 'rafter_w', label: 'Rafter Width', min: 0.06, max: 0.18, step: 0.01, default: 0.1, unit: 'm' },
      { key: 'rafter_h', label: 'Rafter Depth', min: 0.1, max: 0.26, step: 0.01, default: 0.16, unit: 'm' },
      { key: 'ridge_w', label: 'Ridge Width', min: 0.08, max: 0.2, step: 0.02, default: 0.12, unit: 'm' },
      { key: 'ridge_h', label: 'Ridge Depth', min: 0.14, max: 0.32, step: 0.02, default: 0.22, unit: 'm' },
      { key: 'purlin_w', label: 'Purlin Width', min: 0.08, max: 0.2, step: 0.02, default: 0.12, unit: 'm' },
      { key: 'purlin_h', label: 'Purlin Depth', min: 0.1, max: 0.24, step: 0.02, default: 0.14, unit: 'm' },
      { key: 'sheathing_t', label: 'Sheathing T', min: 0.02, max: 0.06, step: 0.005, default: 0.035, unit: 'm' },
      { key: 'tile_t', label: 'Tile Thickness', min: 0.02, max: 0.06, step: 0.004, default: 0.032, unit: 'm' },
    ],
  },
  greek_temple: {
    id: 'greek_temple',
    name: 'Procedural Greek Temple',
    era: 'Classical Greek',
    description: 'Parametric peripteral Greek temple (Doric | Ionic | Corinthian) with 3-step stylobate, entasis colonnade, inner cella with bronze double doors, triglyph/metope frieze, terracotta roof, pediments, acroteria, ruin state, polychrome wear, altars, and votive statues.',
    build: buildGreekTemple,
    schema: [
      { key: 'order', label: 'Architectural Order', min: 0, max: 2, step: 1, default: 0, options: ['Doric', 'Ionic', 'Corinthian'] },
      { key: 'cols_x', label: 'Columns X (Front)', min: 4, max: 10, step: 2, default: 6, unit: '' },
      { key: 'cols_y', label: 'Columns Y (Flank)', min: 6, max: 17, step: 1, default: 11, unit: '' },
      { key: 'col_spacing', label: 'Column Spacing', min: 1.8, max: 3.4, step: 0.1, default: 2.4, unit: 'm' },
      { key: 'col_height', label: 'Column Height', min: 3.6, max: 8.5, step: 0.1, default: 5.2, unit: 'm' },
      { key: 'roof_pitch_deg', label: 'Pediment Pitch', min: 12, max: 28, step: 1, default: 18, unit: '°' },
      { key: 'ruin_state', label: 'Weathering / Ruin', min: 0.0, max: 1.0, step: 0.05, default: 0.0, unit: '' },
      { key: 'polychrome_wear', label: 'Polychrome Wear', min: 0.0, max: 1.0, step: 0.05, default: 0.35, unit: '' },
      { key: 'flanking_altars', label: 'Flanking Altars', min: 0, max: 1, step: 1, default: 1, options: ['Off', 'On'] },
      { key: 'votive_statues', label: 'Votive Statues', min: 0, max: 6, step: 2, default: 4, unit: '' },
      { key: 'interior_view', label: 'Interior Cutaway', min: 0, max: 2, step: 1, default: 0, options: ['Exterior (Open Doors)', 'Cutaway Roof', 'Cutaway Roof & Side'] },
    ],
  },
  greek_gymnasium: {
    id: 'greek_gymnasium',
    name: 'Greek Gymnasium & Garden',
    era: 'Classical Greek',
    description: 'Parametric athletic & philosophical complex (Doric | Ionic, Urban Palaestra | Suburban Grove) with sand palaestra, 4-sided peristyle, ephebeion, oil room, loutron washbasins, covered xystos track, sacred garden, exedra benches, tree groves, water channels, herms, statues, and prop sockets.',
    build: buildGreekGymnasium,
    schema: [
      { key: 'plot_w', label: 'Plot Width (W)', min: 20, max: 40, step: 1, default: 28, unit: 'm' },
      { key: 'plot_l', label: 'Plot Length (L)', min: 26, max: 54, step: 1, default: 38, unit: 'm' },
      { key: 'order', label: 'Architectural Order', min: 0, max: 1, step: 1, default: 0, options: ['Doric', 'Ionic'] },
      { key: 'layout_mode', label: 'Layout Mode', min: 0, max: 1, step: 1, default: 1, options: ['Urban Palaestra', 'Suburban Grove'] },
      { key: 'foliage_density', label: 'Foliage Density', min: 0.0, max: 1.0, step: 0.05, default: 0.75, unit: '' },
      { key: 'ruin_state', label: 'Ruin / Aging State', min: 0.0, max: 1.0, step: 0.05, default: 0.0, unit: '' },
      { key: 'water_fullness', label: 'Water Fullness', min: 0.0, max: 1.0, step: 0.05, default: 0.85, unit: '' },
      { key: 'prop_density', label: 'Prop Sockets', min: 0.0, max: 1.0, step: 0.05, default: 0.8, unit: '' },
    ],
  },
  procedural_tree: {
    id: 'procedural_tree',
    name: 'Procedural Tree Generator',
    era: 'Landscape / Flora',
    description: 'Recursive parametric tree generator with species presets (Broadleaf Oak | Mediterranean Olive | Cypress | Umbrella Pine), root flare, multi-level branching, foliage density, seasonal palettes, and deterministic seed.',
    build: buildProceduralTree,
    schema: [
      { key: 'species', label: 'Tree Species', min: 0, max: 3, step: 1, default: 0, options: ['Broadleaf Oak', 'Mediterranean Olive', 'Cypress', 'Umbrella Pine'] },
      { key: 'height', label: 'Tree Height', min: 3.0, max: 12.0, step: 0.2, default: 6.5, unit: 'm' },
      { key: 'trunk_radius', label: 'Trunk Radius', min: 0.14, max: 0.55, step: 0.02, default: 0.3, unit: 'm' },
      { key: 'branch_levels', label: 'Branch Levels', min: 1, max: 4, step: 1, default: 3, unit: '' },
      { key: 'branch_spread', label: 'Branch Spread', min: 18, max: 58, step: 2, default: 36, unit: '°' },
      { key: 'foliage_density', label: 'Foliage Density', min: 0.0, max: 1.0, step: 0.05, default: 0.85, unit: '' },
      { key: 'season', label: 'Season Palette', min: 0, max: 3, step: 1, default: 0, options: ['Summer Green', 'Spring Blossom', 'Autumn Gold', 'Winter Bare'] },
      { key: 'seed', label: 'Variation Seed', min: 1, max: 99, step: 1, default: 17, unit: '' },
    ],
  },
  procedural_item: {
    id: 'procedural_item',
    name: 'Procedural Everyday Item',
    era: 'Industrial / Everyday Object',
    description: 'Parametric everyday object generator spanning 16 physical archetypes (Handheld Device, Hard Case, Bottle, Dial Gauge, Long Tool, Coil/Strap, Notebook, Pen, Bag/Pack, Folding Frame, Board/Mat, Wedge/Triangle, Input Deck, Lock Hardware, Brush/Pad, Bin/Basket) with 8 material presets, dimensions, detail density, wear, and seed.',
    build: buildProceduralItem,
    schema: [
      {
        key: 'archetype',
        label: 'Object Archetype',
        min: 0,
        max: 15,
        step: 1,
        default: 0,
        options: [
          'Handheld Device',
          'Hard Case / Safe',
          'Bottle / Canister',
          'Dial / Optical Gauge',
          'Long Tool / Rod',
          'Cable / Coil / Strap',
          'Notebook / Pad',
          'Pen / Stylus',
          'Bag / Pack / Pouch',
          'Folding Frame / Stand',
          'Panel / Mat / Board',
          'Triangle / Wedge',
          'Keyboard / Input Deck',
          'Lock / Hardware',
          'Brush / Sponge / Pad',
          'Tray / Bin / Basket',
        ],
      },
      {
        key: 'material_preset',
        label: 'Material Preset',
        min: 0,
        max: 7,
        step: 1,
        default: 0,
        options: [
          'Matte Tactical',
          'Machined Brass & Wood',
          'Stainless Industrial',
          'Safety Hi-Vis',
          'Editorial Ceramic & Canvas',
          'Outdoor Olive & Sand',
          'Cobalt Marine',
          'Archival Paper & Ink',
        ],
      },
      { key: 'width', label: 'Width', min: 0.25, max: 2.4, step: 0.05, default: 0.9, unit: 'm' },
      { key: 'height', label: 'Height', min: 0.15, max: 2.2, step: 0.05, default: 0.7, unit: 'm' },
      { key: 'depth', label: 'Depth', min: 0.12, max: 1.8, step: 0.05, default: 0.55, unit: 'm' },
      { key: 'detail_level', label: 'Detail Density', min: 0.0, max: 1.0, step: 0.05, default: 0.75, unit: '' },
      { key: 'wear', label: 'Surface Wear', min: 0.0, max: 1.0, step: 0.05, default: 0.15, unit: '' },
      { key: 'seed', label: 'Variation Seed', min: 1, max: 99, step: 1, default: 17, unit: '' },
    ],
  },
  jumper_cables: {
    id: 'jumper_cables',
    name: 'Heavy-Gauge Jumper Cables (4–6 AWG, 6 m)',
    era: 'Automotive / Recovery',
    description: 'Paired heavy-gauge red (+) and black (-) insulated booster cables coiled in helical loops with four serrated solid-copper alligator clamps, torsion springs, strain-relief boots, and Velcro binder straps.',
    build: buildJumperCables,
    schema: [
      { key: 'wire_gauge_awg', label: 'Wire Gauge (AWG)', min: 4, max: 8, step: 2, default: 4, unit: 'AWG' },
      { key: 'cable_length_m', label: 'Cable Length', min: 3.0, max: 8.0, step: 0.5, default: 6.0, unit: 'm' },
      { key: 'coil_radius', label: 'Coil Radius', min: 0.14, max: 0.32, step: 0.02, default: 0.22, unit: 'm' },
      { key: 'clamp_open_deg', label: 'Clamp Jaw Open', min: 0, max: 28, step: 2, default: 8, unit: '°' },
      { key: 'jaw_material', label: 'Jaw Metal', min: 0, max: 2, step: 1, default: 0, options: ['Solid Copper', 'Copper-Clad Brass', 'Zinc Steel'] },
      { key: 'strap_bound', label: 'Velcro Straps', min: 0, max: 1, step: 1, default: 1, options: ['Loose', 'Bound'] },
      { key: 'wear', label: 'Surface Wear', min: 0.0, max: 1.0, step: 0.05, default: 0.15, unit: '' },
    ],
  },
  warning_triangle: {
    id: 'warning_triangle',
    name: 'Collapsible Roadside Warning Triangles',
    era: 'Automotive / Road Safety',
    description: 'ECE R27 / DOT collapsible roadside reflective warning triangle set with crimson prismatic retro-reflective outer frame, fluorescent orange inner daylight border, weighted swivel X-base with rubber pads, folding corner rivets, and red hard carrying case.',
    build: buildWarningTriangle,
    schema: [
      { key: 'triangle_count', label: 'Triangle Count', min: 1, max: 3, step: 1, default: 3, unit: '' },
      { key: 'side_length', label: 'Side Length', min: 0.34, max: 0.56, step: 0.02, default: 0.44, unit: 'm' },
      { key: 'fold_progress', label: 'Fold / Collapse', min: 0.0, max: 1.0, step: 0.05, default: 0.0, unit: '' },
      { key: 'tilt_deg', label: 'Wind Lean Angle', min: 0, max: 15, step: 1, default: 6, unit: '°' },
      { key: 'include_case', label: 'Hard Carry Case', min: 0, max: 1, step: 1, default: 1, options: ['Off', 'On'] },
      { key: 'wear', label: 'Surface Wear', min: 0.0, max: 1.0, step: 0.05, default: 0.1, unit: '' },
    ],
  },
  kayak_patch_kit: {
    id: 'kayak_patch_kit',
    name: 'Compact Inflatable Kayak Patch & Valve Key',
    era: 'Marine / Watercraft Repair',
    description: 'Waterproof marine repair kit featuring a screw-top dry canister with O-ring seal, 6- or 8-tooth Halkey-Roberts inflatable valve key wrench, layered PVC/Hypalon boat patch swatches, and crimped PVC vinyl adhesive squeeze tube.',
    build: buildKayakPatchKit,
    schema: [
      { key: 'valve_teeth', label: 'Valve Key Teeth', min: 6, max: 8, step: 2, default: 6, unit: '' },
      { key: 'kit_layout', label: 'Kit Layout', min: 0, max: 1, step: 1, default: 0, options: ['Field Spread', 'Compact Pack'] },
      { key: 'patch_count', label: 'PVC Patch Swatches', min: 1, max: 4, step: 1, default: 3, unit: '' },
      { key: 'canister_color', label: 'Canister Color', min: 0, max: 2, step: 1, default: 0, options: ['Rescue Orange', 'Cobalt Marine', 'Hi-Vis Yellow'] },
      { key: 'wear', label: 'Surface Wear', min: 0.0, max: 1.0, step: 0.05, default: 0.12, unit: '' },
    ],
  },
  recon_drone: {
    id: 'recon_drone',
    name: 'Compact Multi-Sensor Recon Drone',
    era: 'Autonomous Aerial / Robotics',
    description: 'Compact folding quadcopter with 3-axis dual-optics gimbal (4K optical camera + Night Vision / Thermal IR sensor & illuminator LEDs), top 360° solid-state LiDAR puck, stereo obstacle-avoidance cameras, ventral optical-flow/ultrasonic rangefinder, folding carbon arms, and optional prop guards.',
    build: buildReconDrone,
    schema: [
      { key: 'arm_fold', label: 'Arm Fold', min: 0.0, max: 1.0, step: 0.05, default: 0.0, unit: '' },
      { key: 'gimbal_pitch', label: 'Gimbal Pitch', min: -90, max: 20, step: 2, default: -12, unit: '°' },
      { key: 'prop_guards', label: 'Propeller Guards', min: 0, max: 1, step: 1, default: 0, options: ['Off', 'Ducted Guards'] },
      { key: 'sensor_suite', label: 'Sensor Suite', min: 0, max: 1, step: 1, default: 1, options: ['Standard', 'Full Recon + LiDAR'] },
      { key: 'finish', label: 'Airframe Finish', min: 0, max: 3, step: 1, default: 0, options: ['DJI Titanium Grey', 'Mini Light Grey', 'Stealth Carbon', 'Rescue Hi-Vis'] },
      { key: 'rotor_spin', label: 'Rotor Angle', min: 0, max: 360, step: 15, default: 25, unit: '°' },
    ],
  },
  cyberpunk_megabuilding: {
    id: 'cyberpunk_megabuilding',
    name: 'Night City Megabuilding 01 (H1)',
    era: 'Cyberpunk / Brutalist Arcology',
    description: 'Night City Megabuilding 01 (H1) residential arcology based on architectural blueprints: octagonal chamfered concrete pylons, 3 stacked modular housing tiers (terracotta-rust & oxidized teal) with X-braced transfer trusses, external central elevator spines, exposed copper HVAC pipes, flared commercial concourse with cylindrical water reclamation tank, cantilevered transit skybridge, rooftop solar crown & tower crane, and full central circular atrium interior revealed automatically when the camera enters inside.',
    build: buildCyberpunkMegabuilding,
    schema: [
      { key: 'floors', label: 'Floors', min: 6, max: 14, step: 2, default: 10, unit: '' },
      { key: 'interior_mode', label: 'Interior Visibility', min: 0, max: 1, step: 1, default: 0, options: ['Auto (Camera Inside)', 'Cutaway Front'] },
      { key: 'neon_palette', label: 'Facade Palette', min: 0, max: 3, step: 1, default: 0, options: ['Blueprint (Rust/Teal)', 'CDPR Ochre/Slate', 'Night City Cyan/Magenta', 'Bio-Corp Emerald/Gold'] },
      { key: 'neon_intensity', label: 'Neon Glow', min: 0.2, max: 1.8, step: 0.1, default: 1.0, unit: '' },
      { key: 'rooftop_av_pad', label: 'Roof Crown & Crane', min: 0, max: 1, step: 1, default: 1, options: ['Minimal', 'Solar + Crane + Comms'] },
      { key: 'seed', label: 'Variation Seed', min: 1, max: 99, step: 1, default: 42, unit: '' },
    ],
  },
  office_megabuilding: {
    id: 'office_megabuilding',
    name: 'Corporate Simulation Megabuilding',
    era: 'Cyberpunk / Corporate Brutalism',
    description: 'Monumental 680m cyberpunk corporate brutalist office megabuilding with 8 tapered exoskeleton pylons, louvered corporate office & R&D wings, cantilevered executive helipad, geodesic atmospheric dome crown, subterranean geothermal piles, and a 4-chamber hollow central simulation core (Quantum Mainframe, Tactical Urban Arena, Volumetric Holo-Core & Biome Spheres, and Zero-G Atmospheric Dome) revealed automatically when the camera enters inside or via Cutaway Front.',
    build: buildOfficeMegabuilding,
    schema: [
      { key: 'height_scale', label: 'Height Scale', min: 0.75, max: 1.35, step: 0.05, default: 1.0, unit: '×' },
      { key: 'interior_mode', label: 'Core Visibility', min: 0, max: 1, step: 1, default: 0, options: ['Auto (Camera Inside)', 'Cutaway Front'] },
      { key: 'core_palette', label: 'Corporate Palette', min: 0, max: 3, step: 1, default: 0, options: ['Arasaka Cyan/Steel', 'Crimson/Holo', 'Bio-Tech Emerald', 'Executive Cobalt/Gold'] },
      { key: 'holo_intensity', label: 'Holo Glow', min: 0.2, max: 2.0, step: 0.1, default: 1.1, unit: '' },
      { key: 'foundation_piles', label: 'Geothermal Piles', min: 0, max: 1, step: 1, default: 1, options: ['Off', 'Subterranean (-60m)'] },
      { key: 'seed', label: 'Variation Seed', min: 1, max: 99, step: 1, default: 68, unit: '' },
    ],
  },
  new_atlantis: {
    id: 'new_atlantis',
    name: 'New Atlantis (Floating Archipelago)',
    era: 'Virtual City / Constructive Maritime Urbanism',
    description: 'Modular floating maritime city governed as a constructive, self-developing democracy: concentric interlocking hexagonal pontoons linked by pedestrian skybridges, a central Civic Agora (Geodesic Glass Dome, Classical Colonnade, or Open Solar Ring), stepped residential terraces, maker ateliers, floating marine agro-rings, solar-sail & wind energy piers, harbor marinas, and translucent ocean cutaway with submerged ballast columns.',
    build: buildNewAtlantis,
    schema: [
      { key: 'rings', label: 'Archipelago Rings', min: 1, max: 3, step: 1, default: 2, unit: '' },
      { key: 'density', label: 'District Density', min: 0.45, max: 1.0, step: 0.05, default: 0.82, unit: '' },
      { key: 'agora_style', label: 'Civic Agora Style', min: 0, max: 2, step: 1, default: 0, options: ['Geodesic Glass Dome', 'Classical Colonnade', 'Open Solar Ring'] },
      { key: 'palette', label: 'Color Palette', min: 0, max: 3, step: 1, default: 0, options: ['Maritime Daylight', 'Terracotta & Teal', 'Swiss Archival', 'Bioluminescent Night'] },
      { key: 'show_ballast', label: 'Ocean & Ballast', min: 0, max: 1, step: 1, default: 1, options: ['Surface Only', 'Translucent + Ballast Cutaway'] },
      { key: 'seed', label: 'Archipelago Seed', min: 1, max: 99, step: 1, default: 42, unit: '' },
    ],
  },
  ...ROBOT_ELEMENTS,
};

export function getDefaultParams(elementId) {
  const entry = ELEMENT_CATALOG[elementId] || ELEMENT_CATALOG.post_and_lintel;
  const out = {};
  for (const field of entry.schema) out[field.key] = field.default;
  return out;
}
