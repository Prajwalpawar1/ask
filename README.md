# Gemma AI REST API Server 🚀

A production-ready Node.js REST API backend for **Google Gemma** models via **Ollama** and **Google Gemini API Fallback**. Ready for local development and cloud hosting on **Railway**.

---

## 📌 Features

- ⚡ **Fast REST API Endpoints**: `/api/ask`, `/api/chat`, `/api/health`, `/api/models`.
- ☁️ **Railway Ready**: Bundled Dockerfile with automated Ollama service management.
- 🔀 **Cloud Fallback**: Optional `GEMINI_API_KEY` support for zero-RAM cloud hosting.
- 🐍 **Python Client Interface**: Reusable Python module in `examples/python_client.py`.
- 🌐 **HTML Frontend Interface**: Standalone web UI in `examples/web_client.html`.

---

## ⚡ Quick Start (Local Development)

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Start the Server**:
   ```bash
   npm start
   ```

3. **Open Web Dashboard**:
   Navigate to [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🚂 How to Deploy on Railway (Railway.app)

### Option A: Automatic Docker Deployment (GitHub + Railway)
1. Push your repository to **GitHub**.
2. Go to [railway.app](https://railway.app) and create a **New Project**.
3. Select **Deploy from GitHub repo** and choose this repository.
4. Railway will automatically detect the included `Dockerfile` and `railway.json`.
5. Once deployed, Railway generates your public domain URL (e.g. `https://your-app.up.railway.app`).

### Option B: Deploying with Railway CLI
1. Install Railway CLI: `npm i -g @railway/cli`
2. Log in and link your project:
   ```bash
   railway login
   railway init
   ```
3. Deploy:
   ```bash
   railway up
   ```

### ⚙️ Railway Environment Variables (Optional)
In your Railway dashboard -> **Variables**, you can set:
- `DEFAULT_MODEL`: Model name (default `gemma2:2b`).
- `GEMINI_API_KEY`: *(Optional)* If your Railway container memory is low, add your Google AI Studio Gemini API key as fallback!

---

## 💻 How to Use the REST API in Other Interfaces

### 🐍 1. Python Interface (`examples/python_client.py`)

You can import `GemmaClient` in any Python script, FastAPI server, or Flask application:

```python
from examples.python_client import GemmaClient

# Connect to your Railway deployed backend
client = GemmaClient(base_url="https://your-app.up.railway.app")

# 1. Check Service Health
print(client.health())

# 2. Ask Question
response = client.ask("Explain microservices in simple terms.")
print("Answer:", response.get("answer"))

# 3. Multi-turn Chat
chat_response = client.chat([
    {"role": "system", "content": "You are a Python tutor."},
    {"role": "user", "content": "How do lists work in Python?"}
])
print("AI:", chat_response.get("message", {}).get("content"))
```

---

### 🌐 2. HTML / JavaScript Interface (`examples/web_client.html`)

You can open `examples/web_client.html` directly in any browser or embed the code in your custom frontend:

```html
<script>
async function askGemma(question) {
  const RAILWAY_URL = 'https://your-app.up.railway.app';
  
  const response = await fetch(`${RAILWAY_URL}/api/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question })
  });

  const data = await response.json();
  console.log('Gemma Answer:', data.answer);
  return data.answer;
}
</script>
```

---

## 📡 REST API Reference

### 1. Ask Question / Simple Prompt
- **Endpoint**: `POST /api/ask`
- **Request Body**:
  ```json
  {
    "question": "Explain REST API in simple terms.",
    "systemPrompt": "You are a helpful programming tutor.",
    "model": "gemma2:2b",
    "temperature": 0.7
  }
  ```

### 2. Multi-turn Chat
- **Endpoint**: `POST /api/chat`
- **Request Body**:
  ```json
  {
    "messages": [
      { "role": "user", "content": "How do I create an array in JS?" }
    ]
  }
  ```

### 3. Service Health Check
- **Endpoint**: `GET /api/health`
