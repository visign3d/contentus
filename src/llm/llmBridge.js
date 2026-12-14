/**
 * Unified LLM Bridge for contentus.samaversum.
 * - Uses Gemini API or OpenAI-compatible API via native Node 20 fetch when configured.
 * - Transparently reports active mode ('gemini' | 'openai' | 'local') and falls back cleanly
 *   to the deterministic/evolutionary local synthesis engine when no API key is present or on error.
 */

export class LLMBridge {
  constructor(config) {
    this.config = config;
  }

  updateConfig(partial) {
    this.config = { ...this.config, ...partial };
  }

  getActiveProvider() {
    const pref = (this.config.llmProvider || 'auto').toLowerCase();
    if (pref === 'local') return 'local';
    if (pref === 'gemini' && this.config.geminiApiKey) return 'gemini';
    if (pref === 'openai' && this.config.openaiApiKey) return 'openai';
    if (pref === 'auto') {
      if (this.config.geminiApiKey) return 'gemini';
      if (this.config.openaiApiKey) return 'openai';
    }
    return 'local';
  }

  getStatus() {
    const active = this.getActiveProvider();
    return {
      activeProvider: active,
      configuredPreference: this.config.llmProvider,
      hasGeminiKey: Boolean(this.config.geminiApiKey),
      hasOpenAIKey: Boolean(this.config.openaiApiKey),
      geminiModel: this.config.geminiModel,
      openaiModel: this.config.openaiModel,
    };
  }

  async generateJSON({ systemPrompt, userPrompt, temperature = 0.75, timeoutMs = 25000 }) {
    const provider = this.getActiveProvider();
    if (provider === 'local') {
      return { ok: false, provider: 'local', reason: 'local_mode' };
    }

    try {
      const text =
        provider === 'gemini'
          ? await this.#callGemini({ systemPrompt, userPrompt, temperature, timeoutMs })
          : await this.#callOpenAI({ systemPrompt, userPrompt, temperature, timeoutMs });

      const parsed = extractJSON(text);
      if (!parsed) {
        return { ok: false, provider, reason: 'json_parse_failed', raw: text };
      }
      return { ok: true, provider, data: parsed };
    } catch (err) {
      return { ok: false, provider, reason: err.message || 'llm_error' };
    }
  }

  /**
   * Generate an image using the user-supplied Gemini API key (Gemini Imagen 3 / image generation endpoint).
   * Returns { ok, base64Data, mimeType } or { ok: false, reason }.
   */
  async generateImage({ prompt, aspectRatio = '16:9', timeoutMs = 35000 } = {}) {
    if (!this.config.geminiApiKey) {
      return { ok: false, reason: 'missing_gemini_key' };
    }
    const model = this.config.geminiImageModel || 'imagen-3.0-generate-002';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:predict?key=${encodeURIComponent(this.config.geminiApiKey)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          instances: [{ prompt }],
          parameters: { sampleCount: 1, aspectRatio },
        }),
      });
      if (!res.ok) {
        return { ok: false, reason: `Gemini Imagen HTTP ${res.status}` };
      }
      const json = await res.json();
      const b64 = json?.predictions?.[0]?.bytesBase64Encoded;
      const mimeType = json?.predictions?.[0]?.mimeType || 'image/png';
      if (!b64) return { ok: false, reason: 'no_image_returned' };
      return { ok: true, base64Data: b64, mimeType };
    } catch (err) {
      return { ok: false, reason: err.message || 'image_gen_error' };
    } finally {
      clearTimeout(timer);
    }
  }

  async #callGemini({ systemPrompt, userPrompt, temperature, timeoutMs }) {
    const model = this.config.geminiModel || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(this.config.geminiApiKey)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature,
            responseMimeType: 'application/json',
          },
        }),
      });
      if (!res.ok) {
        throw new Error(`Gemini HTTP ${res.status}`);
      }
      const json = await res.json();
      return json?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    } finally {
      clearTimeout(timer);
    }
  }

  async #callOpenAI({ systemPrompt, userPrompt, temperature, timeoutMs }) {
    const base = (this.config.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
    const url = `${base}/chat/completions`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.config.openaiApiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.config.openaiModel || 'gpt-4o-mini',
          temperature,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!res.ok) {
        throw new Error(`OpenAI HTTP ${res.status}`);
      }
      const json = await res.json();
      return json?.choices?.[0]?.message?.content ?? '';
    } finally {
      clearTimeout(timer);
    }
  }
}

function extractJSON(text) {
  if (!text) return null;
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}
