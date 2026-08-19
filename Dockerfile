FROM node:20-slim

# Install system dependencies & Ollama engine
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    ca-certificates \
    procps \
    && curl -fsSL https://ollama.com/install.sh | sh \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy package requirements and install production dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy application source files
COPY . .

# Pre-download Gemma model into the Docker image so container boots instantly on Railway
RUN ollama serve > /tmp/ollama-build.log 2>&1 & sleep 5 && ollama pull gemma2:2b

# Grant execution permission to entrypoint script
RUN chmod +x /app/docker-entrypoint.sh

# Expose Railway container port
EXPOSE 3000

ENV PORT=3000
ENV OLLAMA_HOST=http://127.0.0.1:11434
ENV DEFAULT_MODEL=gemma2:2b

# Launch container using entrypoint script
ENTRYPOINT ["/app/docker-entrypoint.sh"]
