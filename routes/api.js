const express = require('express');
const router = express.Router();
const ollamaService = require('../services/ollamaService');

/**
 * GET /api/health
 * Returns service status and connection with local Ollama engine.
 */
router.get('/health', async (req, res) => {
  try {
    const health = await ollamaService.checkHealth();
    const statusCode = health.status === 'online' ? 200 : 503;
    res.status(statusCode).json(health);
  } catch (error) {
    res.status(500).json({ status: 'error', error: error.message });
  }
});

/**
 * GET /api/models
 * List available Ollama models.
 */
router.get('/models', async (req, res) => {
  try {
    const result = await ollamaService.listModels();
    res.json(result);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/ask
 * Simple question & answer endpoint.
 * Body parameters:
 *  - question (required): string
 *  - systemPrompt (optional): string
 *  - model (optional): string (e.g., 'gemma2:2b')
 *  - temperature (optional): number (0 to 1)
 */
router.post('/ask', async (req, res) => {
  try {
    const { question, systemPrompt, model, temperature } = req.body;

    if (!question || typeof question !== 'string' || question.trim() === '') {
      return res.status(400).json({
        success: false,
        error: "Field 'question' is required and must be a non-empty string."
      });
    }

    const result = await ollamaService.askQuestion({
      question: question.trim(),
      systemPrompt,
      model,
      temperature
    });

    return res.json(result);
  } catch (error) {
    console.error('API /ask Error:', error.message);
    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/chat
 * Multi-turn chat context endpoint.
 * Body parameters:
 *  - messages (required): array of { role: 'user'|'assistant'|'system', content: string }
 *  - model (optional): string
 *  - temperature (optional): number
 */
router.post('/chat', async (req, res) => {
  try {
    const { messages, model, temperature } = req.body;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        success: false,
        error: "Field 'messages' is required and must be a non-empty array of objects."
      });
    }

    const result = await ollamaService.chat({
      messages,
      model,
      temperature
    });

    return res.json(result);
  } catch (error) {
    console.error('API /chat Error:', error.message);
    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
