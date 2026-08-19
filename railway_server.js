/**
 * Railway Production Server for Gemma AI REST API
 * ===============================================
 * Single self-contained Express REST API server designed specifically
 * for hosting on Railway with Ollama.
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { Ollama } = require('ollama');

const app = express();
const PORT = process.env.PORT || 3000;
const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
const DEFAULT_MODEL = process.env.DEFAULT_MODEL || 'gemma2:2b';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

// Initialize Ollama instance connecting to container's local Ollama server
const ollama = new Ollama({ host: OLLAMA_HOST });

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static web interface from 'public' folder if present
app.use(express.static(path.join(__dirname, 'public')));

/**
 * Cloud Gemini API Fallback call
 */
async function callGeminiApi(prompt, systemInstruction = '', temperature = 0.7) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`;
  const contents = [];
  if (systemInstruction) {
    contents.push({ role: 'user', parts: [{ text: `System Instruction: ${systemInstruction}` }] });
    contents.push({ role: 'model', parts: [{ text: 'Understood.' }] });
  }
  contents.push({ role: 'user', parts: [{ text: prompt }] });

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents,
      generationConfig: { temperature: parseFloat(temperature) }
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Gemini Cloud API call failed');
  return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

/**
 * 1. Health Check Endpoint
 * GET /api/health
 */
app.get('/api/health', async (req, res) => {
  try {
    const listRes = await ollama.list();
    const models = listRes.models || [];
    return res.json({
      status: 'online',
      provider: 'ollama',
      ollamaHost: OLLAMA_HOST,
      defaultModel: DEFAULT_MODEL,
      installedModels: models.map(m => m.name),
      isDefaultModelReady: models.some(m => m.name.includes('gemma'))
    });
  } catch (err) {
    if (GEMINI_API_KEY) {
      return res.json({
        status: 'online',
        provider: 'gemini-cloud-fallback',
        defaultModel: 'gemini-2.0-flash',
        message: 'Ollama offline; operating using Google Gemini API Key'
      });
    }
    return res.status(503).json({
      status: 'offline',
      provider: 'ollama',
      error: 'Could not connect to Ollama server at ' + OLLAMA_HOST + ' (' + err.message + ')'
    });
  }
});

/**
 * 2. Ask Question / Single Prompt Endpoint
 * POST /api/ask
 * Body: { "question": "...", "systemPrompt": "...", "model": "gemma2:2b", "temperature": 0.7 }
 */
app.post('/api/ask', async (req, res) => {
  const { question, systemPrompt, model, temperature = 0.7 } = req.body;
  const targetModel = model || DEFAULT_MODEL;
  const startTime = Date.now();

  if (!question || typeof question !== 'string' || !question.trim()) {
    return res.status(400).json({ success: false, error: "Field 'question' is required." });
  }

  try {
    const response = await ollama.generate({
      model: targetModel,
      prompt: question.trim(),
      system: systemPrompt,
      options: { temperature: parseFloat(temperature) },
      stream: false
    });

    return res.json({
      success: true,
      provider: 'ollama',
      model: targetModel,
      question: question.trim(),
      answer: response.response,
      durationMs: Date.now() - startTime
    });
  } catch (err) {
    if (GEMINI_API_KEY) {
      try {
        const cloudAnswer = await callGeminiApi(question, systemPrompt, temperature);
        return res.json({
          success: true,
          provider: 'gemini-cloud-fallback',
          model: 'gemini-2.0-flash',
          question: question.trim(),
          answer: cloudAnswer,
          durationMs: Date.now() - startTime
        });
      } catch (cloudErr) {
        return res.status(500).json({ success: false, error: cloudErr.message });
      }
    }
    return res.status(500).json({ success: false, error: `Ollama error: ${err.message}` });
  }
});

/**
 * 3. Multi-turn Chat Endpoint
 * POST /api/chat
 * Body: { "messages": [ { "role": "user", "content": "..." } ] }
 */
app.post('/api/chat', async (req, res) => {
  const { messages, model, temperature = 0.7 } = req.body;
  const targetModel = model || DEFAULT_MODEL;
  const startTime = Date.now();

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ success: false, error: "Field 'messages' array is required." });
  }

  try {
    const response = await ollama.chat({
      model: targetModel,
      messages,
      options: { temperature: parseFloat(temperature) },
      stream: false
    });

    return res.json({
      success: true,
      provider: 'ollama',
      model: targetModel,
      message: response.message,
      durationMs: Date.now() - startTime
    });
  } catch (err) {
    if (GEMINI_API_KEY) {
      try {
        const lastUserMsg = messages.filter(m => m.role === 'user').pop()?.content || '';
        const cloudAnswer = await callGeminiApi(lastUserMsg, '', temperature);
        return res.json({
          success: true,
          provider: 'gemini-cloud-fallback',
          model: 'gemini-2.0-flash',
          message: { role: 'assistant', content: cloudAnswer },
          durationMs: Date.now() - startTime
        });
      } catch (cloudErr) {
        return res.status(500).json({ success: false, error: cloudErr.message });
      }
    }
    return res.status(500).json({ success: false, error: `Ollama chat error: ${err.message}` });
  }
});

/**
 * 4. List Models Endpoint
 * GET /api/models
 */
app.get('/api/models', async (req, res) => {
  try {
    const response = await ollama.list();
    return res.json({ success: true, models: response.models });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Root route redirects to UI dashboard if available or JSON welcome
app.get('/', (req, res) => {
  const indexPath = path.join(__dirname, 'public', 'index.html');
  res.sendFile(indexPath, (err) => {
    if (err) {
      res.json({
        service: "Railway Gemma AI REST API",
        status: "online",
        endpoints: {
          ask: "POST /api/ask",
          chat: "POST /api/chat",
          health: "GET /api/health"
        }
      });
    }
  });
});

// Start Express Server on Railway PORT binding to 0.0.0.0
app.listen(PORT, '0.0.0.0', () => {
  console.log(`==================================================`);
  console.log(`🚀 Railway Gemma AI Cloud Server running on PORT ${PORT}`);
  console.log(`💬 POST /api/ask   - Single prompt generation`);
  console.log(`💬 POST /api/chat  - Multi-turn conversational chat`);
  console.log(`🩺 GET  /api/health - Ollama status & model readiness`);
  console.log(`==================================================`);
});

