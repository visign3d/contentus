import * as THREE from 'three';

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

  // 2. Peripteral Colonnade (X x Y perimeter)
  let cIdx = 0;
  for (let ix = 0; ix < colsX; ix++) {
    for (let iz = 0; iz < colsY; iz++) {
      if (ix > 0 && ix < colsX - 1 && iz > 0 && iz < colsY - 1) continue;
      cIdx++;
      const cx = -spanX * 0.5 + ix * spacing;
      const cz = -spanZ * 0.5 + iz * spacing;
      const rBot = colH * (order === 0 ? 0.095 : order === 1 ? 0.078 : 0.072);
      const rTop = rBot * 0.78;

      let frac = 1.0;
      if (ruin > 0.08 && rng() < ruin * 0.75) {
        frac = Math.max(0.18, 1.0 - ruin * (0.35 + rng() * 0.65));
      }
      let actualH = colH * frac;
      let yCur = yStylo;

      if (order === 1 || order === 2) {
        const baseH = rBot * 0.95;
        addBox(g, `Col_${cIdx}_Plinth`, [rBot * 2.5, baseH * 0.45, rBot * 2.5], [cx, yCur + baseH * 0.225, cz], matMarble);
        addCyl(g, `Col_${cIdx}_Torus`, rBot * 1.22, rBot * 1.12, baseH * 0.55, [cx, yCur + baseH * 0.725, cz], matMarble, 16);
        yCur += baseH;
        actualH = Math.max(0.4, actualH - baseH);
      }

      const capH = rBot * (order === 0 ? 0.95 : order === 1 ? 1.15 : 1.85);
      const intact = frac > 0.96;
      const shaftH = Math.max(0.35, actualH - (intact ? capH : 0));
      const rTopCur = rBot + (rTop - rBot) * (shaftH / colH);
      addMesh(g, `Col_${cIdx}_Shaft`, createEntasisCylGeo(rBot, rTopCur, shaftH, order === 0 ? 16 : 20, 6), matMarble, [cx, yCur, cz]);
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
          addCyl(g, `Col_${cIdx}_Bell`, rTop * 0.96, rBot * 1.48, capH * 0.78, [cx, yTop + capH * 0.39, cz], matMarble, 16);
          for (let k = 0; k < 8; k++) {
            const ang = (2 * Math.PI * k) / 8;
            addBox(g, `Col_${cIdx}_Leaf_${k}`, [rBot * 0.45, capH * 0.48, rBot * 0.28], [cx + Math.cos(ang) * rBot * 1.12, yTop + capH * 0.32, cz + Math.sin(ang) * rBot * 1.12], matMarble, [0, -ang, 0]);
          }
          addBox(g, `Col_${cIdx}_Abacus`, [rBot * 2.65, capH * 0.22, rBot * 2.65], [cx, yTop + capH * 0.89, cz], matMarble);
        }
      } else {
        const dr = rBot * 0.92;
        addCyl(g, `Col_${cIdx}_Drum`, dr, dr * 0.97, rBot * 1.45, [cx + (rng() - 0.5) * 1.4, yStylo + dr, cz + (rng() - 0.5) * 1.4], m.limestonePlinth, 14, [Math.PI * 0.5, 0, rng() * Math.PI]);
      }
    }
  }

  // 3. Inner Cella Sanctuary + Bronze Double Doors
  const cellaW = Math.max(2.4, spanX - spacing * 1.75);
  const cellaL = Math.max(3.6, spanZ - spacing * 2.1);
  const cellaH = colH * (ruin < 0.45 ? 1.0 : Math.max(0.42, 1.0 - (ruin - 0.35) * 0.7));
  const wallT = 0.55;

  for (const [side, sx] of [['Left', -1], ['Right', 1]]) {
    addBox(g, `Cella_Wall_${side}`, [wallT, cellaH, cellaL], [sx * (cellaW * 0.5 - wallT * 0.5), yStylo + cellaH * 0.5, 0], matCella);
  }
  addBox(g, 'Cella_Wall_Back', [cellaW, cellaH, wallT], [0, yStylo + cellaH * 0.5, -cellaL * 0.5 + wallT * 0.5], matCella);

  const doorW = Math.min(2.2, cellaW * 0.42);
  const doorH = Math.min(3.8, cellaH * 0.76);
  const pierW = Math.max(0.4, (cellaW - doorW) * 0.5);
  const zFront = cellaL * 0.5 - wallT * 0.5;
  for (const [side, sx] of [['Left', -1], ['Right', 1]]) {
    addBox(g, `Cella_Pier_${side}`, [pierW, cellaH, wallT], [sx * (doorW * 0.5 + pierW * 0.5), yStylo + cellaH * 0.5, zFront], matCella);
  }
  if (cellaH > doorH + 0.2) {
    const lh = cellaH - doorH;
    addBox(g, 'Cella_DoorLintel', [doorW + 0.3, lh, wallT * 1.08], [0, yStylo + doorH + lh * 0.5, zFront], matMarble);
  }
  const leafW = doorW * 0.48;
  for (const [side, sx] of [['Left', -1], ['Right', 1]]) {
    addBox(g, `Bronze_Door_${side}`, [leafW, doorH - 0.06, 0.12], [sx * (leafW * 0.5 + 0.02), yStylo + (doorH - 0.06) * 0.5, zFront - 0.08], matBronze, [0, -sx * 0.1, 0]);
  }

  // 4. Entablature (Architrave + Triglyph/Metope Frieze + Cornice)
  const yEntab = yStylo + colH;
  const archH = 0.52;
  const friezeH = 0.58;
  const corniceH = 0.28;
  const entabW = spanX + 0.92;
  const entabL = spanZ + 0.92;

  if (ruin < 0.72) {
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
};

export function getDefaultParams(elementId) {
  const entry = ELEMENT_CATALOG[elementId] || ELEMENT_CATALOG.post_and_lintel;
  const out = {};
  for (const field of entry.schema) out[field.key] = field.default;
  return out;
}
