// llm.js — LLM provider abstraction for browser-based API calls

export const PROVIDERS = {
  OPENROUTER: 'openrouter',
  ANTHROPIC: 'anthropic',
  OPENAI: 'openai'
};

export const DEFAULT_MODELS = {
  openrouter: 'anthropic/claude-sonnet-4',
  anthropic: 'claude-sonnet-4-20250514',
  openai: 'gpt-4o'
};

const PROVIDER_CONFIG = {
  openrouter: {
    url: 'https://openrouter.ai/api/v1/chat/completions',
    headers: (key) => ({ 'Authorization': `Bearer ${key}` }),
    format: 'openai'
  },
  anthropic: {
    url: 'https://api.anthropic.com/v1/messages',
    headers: (key) => ({
      'x-api-key': key,
      'anthropic-dangerous-direct-browser-access': 'true',
      'anthropic-version': '2023-06-01'
    }),
    format: 'anthropic'
  },
  openai: {
    url: 'https://api.openai.com/v1/chat/completions',
    headers: (key) => ({ 'Authorization': `Bearer ${key}` }),
    format: 'openai'
  }
};

async function handleResponse(response) {
  if (response.ok) return;

  let detail = '';
  try {
    const body = await response.json();
    detail = body.error?.message || JSON.stringify(body.error) || '';
  } catch {
    // no parseable body
  }

  if (response.status === 401) {
    throw new Error('Invalid API key. Please check your key and try again.');
  }
  if (response.status === 429) {
    throw new Error('Rate limited. Please wait a moment and try again.');
  }
  if (response.status === 400) {
    throw new Error('Bad request: ' + (detail || response.statusText));
  }
  throw new Error(`API error ${response.status}: ${detail || response.statusText}`);
}

function buildOpenAIBody(messages, model, options) {
  const body = { model, messages };
  if (options.temperature != null) body.temperature = options.temperature;
  if (options.maxTokens != null) body.max_tokens = options.maxTokens;
  return body;
}

function buildAnthropicBody(messages, model, options) {
  let system;
  const filtered = [];
  for (const msg of messages) {
    if (msg.role === 'system') {
      system = msg.content;
    } else {
      filtered.push({ role: msg.role, content: msg.content });
    }
  }
  const body = { model, messages: filtered, max_tokens: options.maxTokens || 4096 };
  if (system) body.system = system;
  if (options.temperature != null) body.temperature = options.temperature;
  return body;
}

function parseOpenAIResponse(data) {
  const choice = data.choices?.[0];
  if (!choice) throw new Error('Unexpected response format from API.');
  return {
    content: choice.message?.content || '',
    model: data.model || '',
    usage: {
      input: data.usage?.prompt_tokens || 0,
      output: data.usage?.completion_tokens || 0
    }
  };
}

function parseAnthropicResponse(data) {
  const text = data.content?.[0]?.text;
  if (text == null) throw new Error('Unexpected response format from API.');
  return {
    content: text,
    model: data.model || '',
    usage: {
      input: data.usage?.input_tokens || 0,
      output: data.usage?.output_tokens || 0
    }
  };
}

export function createClient(provider, apiKey, model) {
  const config = PROVIDER_CONFIG[provider];
  if (!config) throw new Error(`Unknown provider: ${provider}`);
  const resolvedModel = model || DEFAULT_MODELS[provider];

  async function chat(messages, options = {}) {
    const body = config.format === 'anthropic'
      ? buildAnthropicBody(messages, resolvedModel, options)
      : buildOpenAIBody(messages, resolvedModel, options);

    let response;
    try {
      response = await fetch(config.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...config.headers(apiKey) },
        body: JSON.stringify(body)
      });
    } catch {
      throw new Error('Connection failed. Check your internet connection.');
    }

    await handleResponse(response);

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error('Unexpected response format from API.');
    }

    return config.format === 'anthropic'
      ? parseAnthropicResponse(data)
      : parseOpenAIResponse(data);
  }

  async function testConnection() {
    try {
      const result = await chat([
        { role: 'user', content: 'Say hello in exactly 3 words' }
      ], { maxTokens: 32 });
      return { ok: true, model: result.model };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  return { chat, testConnection, provider, model: resolvedModel };
}
