/**
 * Mathematical primitives for self-developing content optimization:
 * - Marsaglia & Tsang Gamma / Beta sampling for Thompson Sampling
 * - UCB1 exploration bonus
 * - Online multiplicative-weights policy updating
 * - Novelty / anti-saturation decay
 * - Token Jaccard / cosine similarity for deduplication
 */

export function clamp(value, min = 0, max = 1) {
  return Math.max(min, Math.min(max, value));
}

function sampleStandardNormal(rng = Math.random) {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

/**
 * Marsaglia & Tsang method for Gamma(shape, 1)
 */
export function sampleGamma(shape, rng = Math.random) {
  if (shape <= 0) return 0;
  if (shape < 1) {
    const u = Math.max(rng(), 1e-12);
    return sampleGamma(shape + 1, rng) * Math.pow(u, 1 / shape);
  }
  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  while (true) {
    let x;
    let v;
    do {
      x = sampleStandardNormal(rng);
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = rng();
    if (u < 1 - 0.0331 * (x * x) * (x * x)) return d * v;
    if (Math.log(Math.max(u, 1e-12)) < 0.5 * x * x + d * (1 - v + Math.log(v))) {
      return d * v;
    }
  }
}

export function sampleBeta(alpha, beta, rng = Math.random) {
  const x = sampleGamma(Math.max(alpha, 0.05), rng);
  const y = sampleGamma(Math.max(beta, 0.05), rng);
  if (x + y === 0) return 0.5;
  return x / (x + y);
}

export function posteriorMean(alpha, beta) {
  return alpha / (alpha + beta);
}

export function ucbScore(mean, uses, totalUses, c = 0.35) {
  if (uses <= 0) return mean + c * 1.4;
  return mean + c * Math.sqrt(Math.log(Math.max(totalUses, 2)) / uses);
}

/**
 * Update a Beta-Bernoulli / continuous reward posterior in-place.
 * Uses mild forgetting factor (decay) so the engine adapts to shifting platform algorithms.
 */
export function updatePosterior(entity, reward, weight = 1.0, decay = 0.985) {
  const r = clamp(reward, 0, 1);
  // Prevent posteriors from becoming infinitely rigid so drift can be tracked
  entity.alpha = Math.max(1.0, (entity.alpha ?? 2) * decay + r * weight);
  entity.beta = Math.max(1.0, (entity.beta ?? 2) * decay + (1 - r) * weight);
  entity.uses = (entity.uses ?? 0) + 1;
  const prevAvg = entity.avgScore ?? r;
  entity.avgScore = Number(((prevAvg * (entity.uses - 1) + r) / entity.uses).toFixed(4));
  entity.lastUsedAt = new Date().toISOString();
  return entity;
}

/**
 * Online multiplicative-weights update for scoring policy weights.
 * Increases weights of features that aligned with observed reward, decreases misaligned ones.
 */
export function updatePolicyWeights(weights, featureVector, observedReward, learningRate = 0.14) {
  const keys = Object.keys(weights);
  if (!keys.length) return weights;
  const updated = {};
  let sum = 0;
  for (const key of keys) {
    const f = clamp(featureVector[key] ?? 0.5, 0, 1);
    // Alignment signal: high feature + high reward => positive; high feature + low reward => negative
    const alignment = (2 * observedReward - 1) * (f - 0.5);
    const next = Math.max(0.04, weights[key] * Math.exp(learningRate * alignment));
    updated[key] = next;
    sum += next;
  }
  for (const key of keys) {
    updated[key] = Number((updated[key] / sum).toFixed(4));
  }
  return updated;
}

export function normalizeTokens(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 2)
  );
}

export function jaccardSimilarity(a, b) {
  const setA = a instanceof Set ? a : normalizeTokens(a);
  const setB = b instanceof Set ? b : normalizeTokens(b);
  if (!setA.size && !setB.size) return 0;
  let inter = 0;
  for (const token of setA) {
    if (setB.has(token)) inter++;
  }
  return inter / (setA.size + setB.size - inter);
}

/**
 * Select an item from candidates using Thompson Sampling + optional novelty penalty.
 */
export function thompsonSelect(candidates, { recentIds = [], explore = false, rng = Math.random } = {}) {
  const active = candidates.filter((c) => c.status !== 'retired');
  if (!active.length) return candidates[0] ?? null;

  const recentCounts = new Map();
  for (const id of recentIds) {
    recentCounts.set(id, (recentCounts.get(id) ?? 0) + 1);
  }

  let best = null;
  let bestScore = -Infinity;
  for (const item of active) {
    const a = item.alpha ?? 2;
    const b = item.beta ?? 2;
    const sampled = explore
      ? sampleBeta(Math.max(1, a * 0.55), Math.max(1, b * 0.55), rng) + (item.uses < 2 ? 0.18 : 0)
      : sampleBeta(a, b, rng);
    const repeatPenalty = Math.min(0.28, (recentCounts.get(item.id) ?? 0) * 0.08);
    const eliteBonus = !explore && item.status === 'elite' ? 0.04 : 0;
    const score = sampled + eliteBonus - repeatPenalty;
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }
  return best;
}
