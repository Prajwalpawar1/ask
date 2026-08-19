FROM node:20-slim

# Install system dependencies & Ollama
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    ca-certificates \
    procps \
    && curl -fsSL https://ollama.com/install.sh | sh \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy package definition and install npm dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy application source code
COPY . .

# Expose Railway default port
EXPOSE 3000

ENV PORT=3000
ENV OLLAMA_HOST=http://127.0.0.1:11434
ENV DEFAULT_MODEL=gemma2:2b

# Start Ollama service in background, ensure model is downloaded, then launch Node server
CMD ["sh", "-c", "ollama serve > /dev/null 2>&1 & sleep 3 && (ollama list | grep -q gemma || ollama pull ${DEFAULT_MODEL}) && node server.js"]
