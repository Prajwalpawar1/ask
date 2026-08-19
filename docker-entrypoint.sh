#!/bin/sh
set -e

echo "=================================================="
echo "🚀 Starting Gemma AI Docker Container for Railway"
echo "=================================================="

# 1. Start Ollama engine in background
echo "📦 [1/3] Starting background Ollama engine..."
ollama serve > /tmp/ollama.log 2>&1 &

# 2. Wait for Ollama service to respond
echo "⏳ Waiting for Ollama engine readiness..."
ATTEMPT=0
MAX_ATTEMPTS=15
until curl -sf http://127.0.0.1:11434/api/tags > /dev/null 2>&1 || [ $ATTEMPT -ge $MAX_ATTEMPTS ]; do
    ATTEMPT=$((ATTEMPT + 1))
    sleep 1
done

if [ $ATTEMPT -ge $MAX_ATTEMPTS ]; then
    echo "⚠️ Ollama engine startup took longer than expected. Continuing..."
else
    echo "✅ Ollama engine is online!"
fi

# 3. Ensure default model is ready
DEFAULT_MODEL="${DEFAULT_MODEL:-gemma2:2b}"

if [ -n "$GEMINI_API_KEY" ]; then
    echo "☁️ GEMINI_API_KEY detected! Cloud fallback mode enabled."
fi

echo "🔍 [2/3] Verifying model '${DEFAULT_MODEL}'..."
if ollama list 2>/dev/null | grep -q "${DEFAULT_MODEL%%:*}"; then
    echo "✅ Model '${DEFAULT_MODEL}' is ready!"
else
    echo "📥 Downloading model '${DEFAULT_MODEL}' (this may take a few moments)..."
    ollama pull "${DEFAULT_MODEL}" || echo "⚠️ Model pull skipped or failed. Fallback active if key configured."
fi

echo "🚀 [3/3] Starting Railway Gemma AI REST API on PORT ${PORT:-3000}..."
exec node railway_server.js

