const { Ollama } = require('ollama');

const ollamaHost = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
const defaultModel = process.env.DEFAULT_MODEL || 'gemma2:2b';
const geminiApiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

const ollama = new Ollama({ host: ollamaHost });

/**
 * Call Google Gemini REST API as cloud fallback if configured.
 */
async function callGeminiApi(prompt, systemInstruction = '', temperature = 0.7) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiApiKey}`;
  
  const contents = [];
  if (systemInstruction) {
    contents.push({ role: 'user', parts: [{ text: `System Instruction: ${systemInstruction}` }] });
    contents.push({ role: 'model', parts: [{ text: 'Understood.' }] });
  }
  contents.push({ role: 'user', parts: [{ text: prompt }] });

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents,
      generationConfig: { temperature: parseFloat(temperature) }
    })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'Gemini API call failed');
  }

  return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

/**
  * Check if AI engine (Ollama or Cloud Gemini) is reachable.
  */
async function checkHealth() {
  const hasCloudKey = Boolean(geminiApiKey);

  try {
    const modelsResponse = await ollama.list();
    const models = modelsResponse.models || [];
    const hasDefaultModel = models.some(m => m.name.startsWith('gemma') || m.name === defaultModel);
    
    return {
      status: 'online',
      provider: 'ollama',
      ollamaHost,
      defaultModel,
      installedModels: models.map(m => m.name),
      isDefaultModelReady: hasDefaultModel,
      cloudFallbackEnabled: hasCloudKey
    };
  } catch (error) {
    if (hasCloudKey) {
      return {
        status: 'online',
        provider: 'gemini-cloud-fallback',
        defaultModel: 'gemini-2.0-flash',
        message: 'Ollama offline; operating using Google Gemini Cloud API key'
      };
    }

    return {
      status: 'offline',
      provider: 'ollama',
      ollamaHost,
      cloudFallbackEnabled: false,
      error: error.message || 'Could not connect to local Ollama server at ' + ollamaHost
    };
  }
}

/**
  * Get list of all installed Ollama models.
  */
async function listModels() {
  try {
    const response = await ollama.list();
    return { success: true, models: response.models };
  } catch (error) {
    if (geminiApiKey) {
      return { success: true, models: [{ name: 'gemini-2.0-flash (cloud)' }] };
    }
    throw new Error(`Failed to list models: ${error.message}`);
  }
}

/**
  * Ask a question / prompt to the Gemma model (or Gemini cloud fallback).
  */
async function askQuestion({ question, systemPrompt, model, temperature = 0.7 }) {
  const targetModel = model || defaultModel;
  const startTime = Date.now();

  try {
    const response = await ollama.generate({
      model: targetModel,
      prompt: question,
      system: systemPrompt,
      options: {
        temperature: parseFloat(temperature)
      },
      stream: false
    });

    const durationMs = Date.now() - startTime;

    return {
      success: true,
      provider: 'ollama',
      model: targetModel,
      question,
      answer: response.response,
      durationMs,
      evalCount: response.eval_count,
      evalDurationMs: response.eval_duration ? Math.round(response.eval_duration / 1e6) : null
    };
  } catch (error) {
    if (geminiApiKey) {
      console.warn(`Ollama error (${error.message}). Using Cloud Gemini API fallback.`);
      const answer = await callGeminiApi(question, systemPrompt, temperature);
      return {
        success: true,
        provider: 'gemini-cloud-fallback',
        model: 'gemini-2.0-flash',
        question,
        answer,
        durationMs: Date.now() - startTime
      };
    }
    throw new Error(`Ollama generation error (${targetModel}): ${error.message}`);
  }
}

/**
  * Multi-turn chat with Gemma model (or Gemini cloud fallback).
  */
async function chat({ messages, model, temperature = 0.7 }) {
  const targetModel = model || defaultModel;
  const startTime = Date.now();

  try {
    const response = await ollama.chat({
      model: targetModel,
      messages,
      options: {
        temperature: parseFloat(temperature)
      },
      stream: false
    });

    const durationMs = Date.now() - startTime;

    return {
      success: true,
      provider: 'ollama',
      model: targetModel,
      message: response.message,
      durationMs
    };
  } catch (error) {
    if (geminiApiKey) {
      console.warn(`Ollama chat error (${error.message}). Using Cloud Gemini API fallback.`);
      const lastUserMsg = messages.filter(m => m.role === 'user').pop()?.content || '';
      const answer = await callGeminiApi(lastUserMsg, '', temperature);
      return {
        success: true,
        provider: 'gemini-cloud-fallback',
        model: 'gemini-2.0-flash',
        message: { role: 'assistant', content: answer },
        durationMs: Date.now() - startTime
      };
    }
    throw new Error(`Ollama chat error (${targetModel}): ${error.message}`);
  }
}

module.exports = {
  checkHealth,
  listModels,
  askQuestion,
  chat,
  defaultModel
};

