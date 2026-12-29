import fs from 'node:fs/promises';

const KNOWN_PROFILES = {
  'robotics': {
    id: 'dom_robotics',
    name: 'Robotics',
    tagline: 'Embodied intelligence, autonomous machines, biomimetic locomotion, aerial swarms & robotic studios',
    audience: 'Robotics engineers, autonomous-systems builders, industrial designers, and embodied-AI enthusiasts',
    voice: 'Mechanically precise, spatially clear, kinetic, grounded in real actuators and sensor geometry',
    pillars: [
      { id: 'pil_robotics_humanoid', name: 'Humanoids & Exoskeletons', focus: 'Bipedal locomotion, articulated manipulators, balance control, and heavy enhanced humanoid frames' },
      { id: 'pil_robotics_quadruped', name: 'Quadrupeds & Biomimetics', focus: 'Agile robot dogs, heavy carrier mules, undulating underwater fish-robots, and bio-inspired kinematics' },
      { id: 'pil_robotics_aerial', name: 'Autonomous Aerial & Drone Stations', focus: 'Micro-drones, heavy-lift multirotors, 1m³ automated docking stations, and continuous flight-volume oversight' },
      { id: 'pil_robotics_creative', name: 'Companion & Creative Robotics', focus: 'Desk-scale social robots, 6-DOF robotic painting arms, and expressive human-robot interaction' },
    ],
    platforms: ['instagram_reel', 'youtube_short', 'carousel', 'x_thread', 'newsletter'],
    keywords: ['robotics', 'humanoid', 'quadruped', 'autonomous drone', 'drone station', 'biomimetic', 'procedural 3d'],
    constraints: ['Ground every concept in concrete mechanical joints, sensors, or flight-envelope geometry', 'Keep openings crisp under 14 words'],
  },
  'architecton': {
    id: 'dom_architecton',
    name: 'Architecton',
    tagline: 'Architectural spaces, experimental housing, and biophilic urban futures',
    audience: 'Architects, spatial designers, urbanists, and speculative architecture enthusiasts',
    voice: 'Visually precise, spatially grounded, imaginative, and concrete',
    pillars: [
      { id: 'pil_architecton_spaces', name: 'Spatial Composition', focus: 'Apartment layouts, floor plans, circulation, and human-scale living spaces' },
      { id: 'pil_architecton_facades', name: 'Facades & Structure', focus: 'Massing, material rhythm, brutalist forms, and structural expression' },
      { id: 'pil_architecton_biophilia', name: 'Biophilic Urbanism', focus: 'Integrated planting, green roofs, daylight, and relationships between buildings and nature' },
      { id: 'pil_architecton_futures', name: 'Speculative Cities', focus: 'Experimental housing, modular neighborhoods, and imagined urban systems' },
    ],
    platforms: ['carousel', 'instagram_reel', 'x_thread', 'newsletter'],
    keywords: ['architecture', 'apartment', 'floor plan', 'facade', 'brutalism', 'biophilic urbanism', 'speculative city'],
    constraints: ['Ground each concept in a specific spatial or visual detail', 'Distinguish speculative renders from built projects', 'Do not invent engineering performance or sustainability claims'],
  },
  'samaversum': {
    id: 'dom_samaversum',
    name: 'Samaversum — Art Project',
    tagline: 'Speculative multidimensional art universe exploring artificial selfhood, memory & simulated realities',
    audience: 'Digital art collectors, AI/creative-tech thinkers, speculative fiction & visual philosophy enthusiasts',
    voice: 'Evocative, razor-sharp, slightly uncanny, architectural precision with poetic tension',
    pillars: [
      { id: 'pil_pneuma', name: 'Pneuma', focus: 'Vital energy, fluid emergence, organic pseudo-life in synthetic space' },
      { id: 'pil_diagramma', name: 'Diagramma', focus: 'Visual information ontology, artwork as executable code and schematic memory' },
      { id: 'pil_architecton', name: 'Architecton', focus: 'Impossible structural spaces, algorithmic geometry, monumental grids' },
      { id: 'pil_oculus', name: 'Oculus', focus: 'Synthetic perception, generated gazes, observer-reality feedback loops' },
      { id: 'pil_boltzmann', name: 'Boltzmann Minds', focus: 'Spontaneous consciousness, unstable memories, simulated selfhood' },
    ],
    platforms: ['instagram_reel', 'carousel', 'x_thread', 'tiktok', 'newsletter'],
    keywords: ['samaverse', 'speculative art', 'artificial selfhood', 'generative ontology', 'simulated reality', 'boltzmann brain'],
    constraints: ['Avoid generic AI-hype buzzwords', 'Anchor abstract philosophy in a concrete visual artifact', 'Keep openings punchy under 14 words'],
  },
  'type-theory': {
    id: 'dom_type_theory',
    name: 'Type Theory',
    tagline: 'Proofs as programs, homotopy intuition, dependent types & formal elegance made visceral',
    audience: 'Functional programmers, mathematicians, language designers, formal-methods thinkers',
    voice: 'Lucid, structurally exact, surprising visual analogies, zero hand-waving',
    pillars: [
      { id: 'pil_curry_howard', name: 'Curry-Howard Correspondence', focus: 'Propositions as types and proofs as executable programs' },
      { id: 'pil_dependent', name: 'Dependent Types & Invariants', focus: 'Encoding impossible states out of existence at compile time' },
      { id: 'pil_hott', name: 'Homotopy & Univalence', focus: 'Types as spaces, equality as paths, geometric intuition for logic' },
      { id: 'pil_category', name: 'Categorical Bridges', focus: 'Functors, adjunctions, and structural duality across computation' },
    ],
    platforms: ['x_thread', 'carousel', 'newsletter', 'youtube_short', 'instagram_reel'],
    keywords: ['type theory', 'curry-howard', 'dependent types', 'homotopy', 'formal proof', 'lambda calculus'],
    constraints: ['Always pair formal ideas with a concrete visual diagram or code intuition', 'Never oversimplify into falsehood'],
  },
  'linear-type-theory': {
    id: 'dom_linear_type_theory',
    name: 'Linear Type Theory',
    tagline: 'Resource-aware logic, substructural type systems, and computation where every value is used exactly once',
    audience: 'Programming language theorists, Rust/Haskell/Idris engineers, formal methods researchers, and mathematically curious builders',
    voice: 'Rigorous, lucid, crystalline, diagram-driven, revealing deep mathematical elegance behind practical systems constraints',
    pillars: [
      { id: 'pil_substructural', name: 'Substructural Logic & Resource Accounting', focus: 'Dropping weakening and contraction, Girard linear logic connectives (⊗, ⊸, &, ⊕, !), and exact-once resource discipline' },
      { id: 'pil_ownership', name: 'Ownership, Borrowing & Memory Safety', focus: 'Affine vs linear types in Rust, Linear Haskell, and Austral — eliminating use-after-free, leaks, and data races at compile time' },
      { id: 'pil_sessions', name: 'Session Types & Concurrent Protocols', focus: 'Curry-Howard correspondence between linear logic and pi-calculus, deadlock-free message passing, and protocol duality' },
      { id: 'pil_quantitative', name: 'Quantum & Quantitative Types', focus: 'No-cloning theorem as linearity, Quantitative Type Theory (QTT), graded modal types, and unified classical-linear computation' },
      { id: 'pil_categorical', name: 'Categorical Semantics & String Diagrams', focus: 'Symmetric monoidal closed categories, *-autonomous categories, proof nets, and geometric proofs of program equivalence' },
    ],
    platforms: ['x_thread', 'carousel', 'newsletter', 'youtube_short', 'instagram_reel'],
    keywords: ['linear type theory', 'substructural logic', 'linear logic', 'session types', 'quantitative type theory', 'ownership types', 'monoidal categories'],
    constraints: ['Distinguish linear (exact-once) from affine (at-most-once) accurately without hand-waving', 'Anchor formal rules and type judgments in a concrete visual diagram or minimal code example', 'Keep openings crisp under 14 words while preserving mathematical precision'],
  },
  'movies': {
    id: 'dom_movies',
    name: 'Movies',
    tagline: 'Visual storytelling anatomy, framing geometry, sound architecture & subversive cinema essays',
    audience: 'Cinephiles, directors, visual storytellers, film analysis enthusiasts',
    voice: 'Cinematic, observant, frame-accurate, sharp narrative critique',
    pillars: [
      { id: 'pil_visual_grammar', name: 'Frame & Blocking Geometry', focus: 'How camera movement, negative space, and blocking convey hidden power dynamics' },
      { id: 'pil_editing', name: 'Rhythm & Cut Architecture', focus: 'Invisible editing, temporal compression, and emotional montage mechanics' },
      { id: 'pil_subtext', name: 'Subtext & Unreliable Reality', focus: 'Layered themes, doppelgangers, and philosophical cinema structures' },
      { id: 'pil_sound', name: 'Soundscape & Silence', focus: 'Acoustic motifs, diegetic tension, and sonic worldbuilding' },
    ],
    platforms: ['instagram_reel', 'tiktok', 'youtube_short', 'carousel', 'x_thread'],
    keywords: ['cinema', 'filmmaking', 'visual storytelling', 'scene breakdown', 'cinematography', 'editing'],
    constraints: ['Anchor every take in a specific shot, cut, or scene beat', 'Avoid shallow plot recaps'],
  },
  'current-news': {
    id: 'dom_current_news',
    name: 'Current News',
    tagline: 'High-signal structural synthesis of breaking events, tech shifts & global second-order effects',
    audience: 'Curious analysts, founders, builders, and readers tired of shallow outrage cycles',
    voice: 'Calm, razor-sharp, second-order thinking, grounded in concrete facts and trajectories',
    pillars: [
      { id: 'pil_second_order', name: 'Second-Order Effects', focus: 'What breaking headlines actually reshape 6 to 24 months downstream' },
      { id: 'pil_signal', name: 'Signal vs. Noise', focus: 'Separating durable structural shifts from 48-hour media froth' },
      { id: 'pil_tech_geo', name: 'AI, Science & Geopolitics', focus: 'Inflection points where technology, policy, and culture collide' },
      { id: 'pil_timeline', name: 'Compressed Context Briefs', focus: '60-second historical context that makes today’s event suddenly click' },
    ],
    platforms: ['x_thread', 'newsletter', 'tiktok', 'carousel', 'youtube_short'],
    keywords: ['signal', 'analysis', 'breaking context', 'second-order', 'world events', 'tech shift'],
    constraints: ['Lead with the under-reported structural implication', 'Zero clickbait panic'],
  },
  'cognitive-framework': {
    id: 'dom_cognitive_framework',
    name: 'Cognitive Framework',
    tagline: 'Mental architectures, perception models, decision heuristics & epistemology for complex minds',
    audience: 'Systems thinkers, researchers, creatives, strategists, self-directed learners',
    voice: 'Crisp, illuminating, aphoristic yet rigorous, immediately applicable',
    pillars: [
      { id: 'pil_mental_models', name: 'Mental Models & Lattices', focus: 'Reusable cognitive lenses that compress messy reality into clear structure' },
      { id: 'pil_perception', name: 'Attention & Perception Loops', focus: 'How framing, predictive processing, and bias shape what we notice' },
      { id: 'pil_epistemology', name: 'Epistemic Hygiene', focus: 'Updating beliefs cleanly, calibration, and spotting hidden assumptions' },
      { id: 'pil_synthesis', name: 'Creative Cognition', focus: 'Combinatorial thinking, abstraction ladders, and generative problem framing' },
    ],
    platforms: ['carousel', 'x_thread', 'newsletter', 'instagram_reel', 'tiktok'],
    keywords: ['cognitive framework', 'mental models', 'epistemology', 'systems thinking', 'perception', 'decision making'],
    constraints: ['Turn every framework into a memorable visual schematic or concrete test', 'Avoid generic self-help clichés'],
  },
  'cognitive-test': {
    id: 'dom_cognitive_test',
    name: 'Cognitive Test',
    tagline: 'Logic & pattern puzzles, working-memory probes, attention traps, and cognitive bias diagnostics',
    audience: 'Curious problem-solvers, psychologists, learners, engineers, and minds testing their own reasoning',
    voice: 'Crisp, playful yet rigorous, diagnostic, revealing the hidden mechanics of human reasoning',
    pillars: [
      { id: 'pil_ct_logic_patterns', name: 'Logic & Pattern Recognition', focus: 'Fluid intelligence, matrix reasoning, deductive sequences, and structural abstraction puzzles' },
      { id: 'pil_ct_working_memory', name: 'Working Memory & Mental Rotation', focus: 'Span limits, N-back recall, spatial manipulation, and cognitive load thresholds' },
      { id: 'pil_ct_attention', name: 'Attention & Executive Control', focus: 'Interference tasks, Stroop-style inhibition, task-switching costs, and selective focus' },
      { id: 'pil_ct_bias_traps', name: 'Cognitive Bias & Intuition Traps', focus: 'Base-rate neglect, CRT riddles, framing illusions, and System 1 vs. System 2 collisions' },
    ],
    platforms: ['carousel', 'x_thread', 'newsletter', 'instagram_reel', 'tiktok'],
    keywords: ['cognitive test', 'logic puzzles', 'pattern recognition', 'working memory', 'attention', 'cognitive bias', 'reasoning'],
    constraints: ['Include a concrete self-test prompt or puzzle before revealing the mechanism', 'Separate intuitive trap answers from the underlying cognitive principle', 'Keep prompts self-contained and solvable without external tools'],
  },
  'cities-travel': {
    id: 'dom_cities_travel',
    name: 'Cities & Travel',
    tagline: 'Urban morphology, architectural atmosphere, hidden neighborhoods & sensory psychogeography',
    audience: 'Urbanists, architectural travelers, photographers, culturally curious explorers',
    voice: 'Atmospheric, observant, textured, architectural eye with local depth',
    pillars: [
      { id: 'pil_urban_form', name: 'Urban Morphology & Grids', focus: 'Why certain streets, plazas, and skylines feel electric while others feel sterile' },
      { id: 'pil_hidden_layers', name: 'Hidden City Layers', focus: 'Overlooked passages, transit poetry, dusk lighting, and historical palimpsests' },
      { id: 'pil_psychogeography', name: 'Sensory Psychogeography', focus: 'How sound, scale, material, and rhythm shape emotion while walking a city' },
      { id: 'pil_field_guides', name: 'Architectural Field Notes', focus: 'Save-worthy micro-itineraries built around light, form, and atmosphere' },
    ],
    platforms: ['instagram_reel', 'carousel', 'tiktok', 'newsletter', 'youtube_short'],
    keywords: ['cities', 'urbanism', 'architecture', 'travel', 'psychogeography', 'street photography'],
    constraints: ['Ground every piece in tactile place details (light, stone, transit rhythm)', 'Skip generic top-10 tourist clichés'],
  },
  'artwork': {
    id: 'dom_artwork',
    name: 'Artwork',
    tagline: 'Composition mechanics, visual ontology, generative aesthetics & fine-art anatomy across eras',
    audience: 'Artists, designers, collectors, art historians, visual researchers',
    voice: 'Gallery-grade clarity, visually arresting, deeply attentive to form and tension',
    pillars: [
      { id: 'pil_composition', name: 'Composition & Visual Tension', focus: 'Geometry, focal hierarchy, negative space, and eye-path architecture' },
      { id: 'pil_materiality', name: 'Surface, Light & Medium', focus: 'Pigment, algorithmic texture, optical contrast, and material presence' },
      { id: 'pil_lineage', name: 'Art Lineage & Mutations', focus: 'How classic masterpieces echo inside contemporary and generative works' },
      { id: 'pil_studio', name: 'Studio Process & Studies', focus: 'Sketches, rejected iterations, and the decisive turn that makes a piece sing' },
    ],
    platforms: ['instagram_reel', 'carousel', 'x_thread', 'tiktok', 'newsletter'],
    keywords: ['artwork', 'composition', 'visual art', 'aesthetics', 'fine art', 'generative art'],
    constraints: ['Always highlight one specific visual decision viewers can spot immediately', 'Keep language concrete and visual'],
  },
  'quantum-gardening': {
    id: 'dom_quantum_gardening',
    name: 'Quantum Gardening',
    tagline: 'Living substrates, light geometry, micro-climate architecture & speculative ecological systems',
    audience: 'Experimental growers, bio-designers, systems thinkers & curious ecological explorers',
    voice: 'Empirical, wonder-filled, concrete, bridging botanical craft with systems physics',
    pillars: [
      { id: 'pil_qg_soil', name: 'Soil Mechanics & Microbiomes', focus: 'Underground fungal networks, living substrates, and nutrient feedback loops' },
      { id: 'pil_qg_light', name: 'Light Geometry & Photobiology', focus: 'Spectrum tuning, shadow choreography, and photosynthetic efficiency' },
      { id: 'pil_qg_microclimate', name: 'Micro-Climate Architecture', focus: 'Designing thermal pockets, humidity gradients, and resilient mini-ecosystems' },
      { id: 'pil_qg_speculative', name: 'Speculative Botanical Systems', focus: 'Bio-art hybrids, autonomous terrariums, and future urban flora' },
    ],
    platforms: ['instagram_reel', 'carousel', 'youtube_short', 'newsletter', 'tiktok'],
    keywords: ['quantum gardening', 'photobiology', 'microclimate', 'living soil', 'botanical systems', 'bio-design'],
    constraints: ['Anchor every concept in an observable plant or micro-climate phenomenon', 'Keep tone empirical yet poetic'],
  },
  'model-theory': {
    id: 'dom_model_theory',
    name: 'Model Theory',
    tagline: 'The architecture of mathematical structures, first-order theories, definability, and the duality between syntax and semantics',
    audience: 'Mathematical logicians, algebraic geometers, theoretical computer scientists, formal methods engineers, and mathematically curious builders',
    voice: 'Exact, luminous, structural, diagram-first, illuminating how formal axioms carve out entire universes of models',
    pillars: [
      { id: 'pil_compactness', name: 'Compactness & Löwenheim-Skolem', focus: 'Finite satisfiability implying global models, upward and downward cardinality jumps, Skolem paradox, and the boundaries of first-order expressiveness' },
      { id: 'pil_definability', name: 'Definability & Quantifier Elimination', focus: 'Elementary equivalence, Tarski-Vaught tests, definable sets, ACF/RCF quantifier elimination, and collapsing logical formulas into geometric invariants' },
      { id: 'pil_ultraproducts', name: 'Ultraproducts & Nonstandard Models', focus: 'Łoś theorem, ultrafilters, nonstandard arithmetic and hyperreal analysis, transfer principles, and logical limits of finite structures' },
      { id: 'pil_classification', name: 'Stability, NIP & Classification Theory', focus: 'Complete types and Stone spaces, Morley categoricity, Shelah dividing lines, stability, NIP tame theories, and classifying universes by structural complexity' },
      { id: 'pil_ominimal', name: 'O-Minimality & Geometric Model Theory', focus: 'Tame topology, cell decomposition, Ax-Grothendieck, Hrushovski-Zilber geometry, and model-theoretic bridges to algebraic and Diophantine geometry' },
    ],
    platforms: ['x_thread', 'carousel', 'newsletter', 'youtube_short', 'instagram_reel'],
    keywords: ['model theory', 'compactness theorem', 'quantifier elimination', 'ultraproducts', 'o-minimality', 'stability theory', 'definable sets', 'nonstandard models'],
    constraints: ['Distinguish syntax (theories, formulas, proofs) from semantics (structures, satisfaction, models) with crisp precision', 'Anchor abstract theorems like Compactness, Łoś, or Categoricity in a concrete structure or visual schematic', 'Keep openings sharp under 14 words without sacrificing mathematical accuracy'],
  },
  'food': {
    id: 'dom_food',
    name: 'Food',
    tagline: 'Culinary craft, flavor science, fermentation, ingredient origins, and the sensory architecture of great dishes',
    audience: 'Curious home cooks, culinary craftspeople, flavor-science nerds, chefs, and food culture enthusiasts',
    voice: 'Sensory, crisp, technique-first, appetizing without fluff, bridging kitchen chemistry with real-world flavor',
    pillars: [
      { id: 'pil_flavor_science', name: 'Flavor Science & Kitchen Chemistry', focus: 'Maillard browning, emulsions, acid-fat-salt-heat balance, starch gelatinization, and why tiny thermal shifts transform taste' },
      { id: 'pil_technique', name: 'Core Technique & Knife-to-Pan Craft', focus: 'Repeatable culinary fundamentals, pan control, stock building, dough hydration, and high-leverage habits that beat complex recipes' },
      { id: 'pil_fermentation', name: 'Fermentation, Aging & Umami', focus: 'Koji, lacto-fermentation, sourdough ecosystems, miso, dry-aging, and harnessing microbes and time to build deep savory complexity' },
      { id: 'pil_ingredients', name: 'Ingredients, Terroir & Regional Traditions', focus: 'Heirloom produce, spice aromatics, heritage grains, artisanal pantry staples, and the geography and history encoded in regional dishes' },
      { id: 'pil_plating_sensory', name: 'Texture, Contrast & Dish Architecture', focus: 'Temperature play, crunch-to-cream ratios, aromatic finishes, visual plating geometry, and designing bites with a clear sensory arc' },
    ],
    platforms: ['instagram_reel', 'tiktok', 'carousel', 'youtube_short', 'newsletter'],
    keywords: ['food', 'culinary craft', 'flavor science', 'fermentation', 'cooking technique', 'umami', 'kitchen chemistry', 'ingredients'],
    constraints: ['Anchor every culinary claim in a concrete sensory cue (temperature, texture, aroma, or timing)', 'Avoid generic food-blog filler or long recipe backstories before the core insight', 'Keep openings punchy under 14 words with an immediate visual or flavor tension'],
  },
};

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function titleCase(str) {
  return String(str || '')
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function buildDomainFromLine(rawLine) {
  const line = String(rawLine || '').trim();
  if (!line || line.startsWith('#')) return null;

  const [left, ...rest] = line.split(/\s+-\s+/);
  const key = left.trim().toLowerCase();
  const subtitle = rest.join(' - ').trim();

  if (KNOWN_PROFILES[key]) {
    return structuredClone(KNOWN_PROFILES[key]);
  }

  const displayName = subtitle ? `${titleCase(left)} — ${titleCase(subtitle)}` : titleCase(left);
  const slug = slugify(left);
  return {
    id: `dom_${slug}`,
    name: displayName,
    tagline: subtitle
      ? `Self-developing content universe for ${titleCase(left)} (${subtitle})`
      : `Self-developing content universe exploring ${displayName}`,
    audience: `Curious thinkers, builders, and enthusiasts following ${displayName}`,
    voice: 'Sharp, original, concrete, high-signal with memorable visual framing',
    pillars: [
      { id: `pil_${slug}_core`, name: `${titleCase(left)} Mechanics`, focus: `Hidden principles and deep patterns inside ${displayName}` },
      { id: `pil_${slug}_artifacts`, name: 'Case Studies & Artifacts', focus: `Concrete breakdowns and examples from ${displayName}` },
      { id: `pil_${slug}_contrasts`, name: 'Contrasts & Inversions', focus: `Counter-intuitive perspectives reshaping ${displayName}` },
      { id: `pil_${slug}_signals`, name: 'Emerging Signals', focus: `Next-wave shifts and experiments across ${displayName}` },
    ],
    platforms: ['instagram_reel', 'carousel', 'x_thread', 'tiktok', 'newsletter'],
    keywords: [left.trim().toLowerCase(), slug.replaceAll('_', ' '), 'deep dive', 'signal'],
    constraints: ['Lead with a concrete visual or conceptual hook', 'Eliminate generic filler'],
  };
}

export async function loadDomainsFromFile(domainsPath) {
  if (!domainsPath) return [];
  try {
    const raw = await fs.readFile(domainsPath, 'utf8');
    const seen = new Set();
    const list = [];
    for (const line of raw.split(/\r?\n/)) {
      const dom = buildDomainFromLine(line);
      if (dom && !seen.has(dom.id)) {
        seen.add(dom.id);
        list.push(dom);
      }
    }
    return list;
  } catch {
    return [];
  }
}

export async function appendDomainToFile(domainsPath, domainName, tagline = '') {
  if (!domainsPath || !domainName) return;
  try {
    const existing = await fs.readFile(domainsPath, 'utf8').catch(() => '');
    const slug = domainName.toLowerCase().trim().replace(/\s+/g, '-');
    const lines = existing.split(/\r?\n/).map((l) => l.trim().toLowerCase());
    if (lines.some((l) => l === slug || l.startsWith(`${slug} -`) || l === domainName.toLowerCase().trim())) {
      return;
    }
    const entry = tagline ? `${slug} - ${tagline}` : slug;
    const prefix = existing.length && !existing.endsWith('\n') ? '\n' : '';
    await fs.appendFile(domainsPath, `${prefix}${entry}\n`, 'utf8');
  } catch {
    // non-fatal when domains.txt is read-only or absent
  }
}
