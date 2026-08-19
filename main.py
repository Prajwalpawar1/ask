import time
from typing import Optional, List
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import ollama

app = FastAPI(
    title="Gemma AI REST API (Python / FastAPI)",
    description="Fast local REST API powering Google Gemma model using Ollama",
    version="1.0.0"
)

# Enable CORS for frontend / external application integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DEFAULT_MODEL = "gemma2:2b"  # Fast, lightweight downloaded Gemma 2 model

class AskRequest(BaseModel):
    question: str = Field(..., description="Question or prompt to ask Gemma", json_schema_extra={"example": "What is Python?"})
    system_prompt: Optional[str] = Field(None, description="Optional system prompt", json_schema_extra={"example": "Be concise."})
    model: Optional[str] = Field(None, description="Model to use (defaults to gemma2:2b)")
    temperature: Optional[float] = Field(0.7, ge=0.0, le=1.0, description="Creativity temperature")

class ChatMessage(BaseModel):
    role: str = Field(..., description="Role: 'user', 'assistant', or 'system'")
    content: str = Field(..., description="Message text")

class ChatRequest(BaseModel):
    messages: List[ChatMessage] = Field(..., description="Conversation history")
    model: Optional[str] = Field(None, description="Model to use")
    temperature: Optional[float] = Field(0.7, ge=0.0, le=1.0)


@app.get("/")
def read_root():
    return {
        "message": "Gemma AI Python REST API is running!",
        "docs_url": "http://localhost:8000/docs",
        "health_url": "http://localhost:8000/health",
        "ask_url": "http://localhost:8000/ask"
    }


@app.get("/health")
def check_health():
    try:
        models_response = ollama.list()
        installed_models = [m.model for m in models_response.models]
        return {
            "status": "online",
            "default_model": DEFAULT_MODEL,
            "installed_models": installed_models
        }
    except Exception as e:
        return {
            "status": "offline",
            "error": str(e)
        }


@app.post("/ask")
def ask_question(request: AskRequest):
    """
    Send a question to the fast Gemma model and receive an answer.
    """
    target_model = request.model or DEFAULT_MODEL
    start_time = time.time()

    try:
        response = ollama.generate(
            model=target_model,
            prompt=request.question,
            system=request.system_prompt,
            options={
                "temperature": request.temperature,
                "num_predict": 256  # Fast response length limit
            }
        )

        duration_ms = round((time.time() - start_time) * 1000, 2)

        return {
            "success": True,
            "model": target_model,
            "question": request.question,
            "answer": response.get("response", "").strip(),
            "duration_ms": duration_ms
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ollama generation error: {str(e)}")


@app.post("/chat")
def chat(request: ChatRequest):
    """
    Multi-turn conversational chat endpoint.
    """
    target_model = request.model or DEFAULT_MODEL
    start_time = time.time()

    try:
        formatted_messages = [{"role": m.role, "content": m.content} for m in request.messages]
        response = ollama.chat(
            model=target_model,
            messages=formatted_messages,
            options={
                "temperature": request.temperature,
                "num_predict": 256
            }
        )

        duration_ms = round((time.time() - start_time) * 1000, 2)

        return {
            "success": True,
            "model": target_model,
            "message": response.get("message", {}),
            "duration_ms": duration_ms
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ollama chat error: {str(e)}")


if __name__ == "__main__":
    import uvicorn
    print("Starting Gemma Python REST API on http://localhost:8000 ...")
    uvicorn.run(app, host="0.0.0.0", port=8000)
