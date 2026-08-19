"""
Gemma AI REST API Python Client (Railway Cloud Hosted)
======================================================
This module provides a Python interface built exclusively for calling your
Railway-hosted Gemma AI REST API server.

Requirements:
    pip install requests

Usage:
    from python_client import GemmaClient

    client = GemmaClient(base_url="https://your-app.up.railway.app")
    response = client.ask("Explain quantum computing in simple terms.")
    print(response.get('answer'))
"""

import os
import sys
import requests
from typing import Dict, Any, List, Optional


class GemmaClient:
    def __init__(self, base_url: Optional[str] = None):
        """
        Initialize the Gemma REST API Client for Railway.
        
        :param base_url: Your Railway application URL (e.g. 'https://your-app.up.railway.app')
        """
        env_url = os.getenv("RAILWAY_URL", "https://your-app.up.railway.app")
        self.base_url = (base_url or env_url).rstrip("/")
        self.api_url = f"{self.base_url}/api"

    def health(self) -> Dict[str, Any]:
        """Check Railway backend health and Gemma model status."""
        url = f"{self.api_url}/health"
        try:
            response = requests.get(url, timeout=15)
            return response.json()
        except Exception as e:
            return {"status": "error", "message": f"Could not connect to Railway server at {self.base_url}: {str(e)}"}

    def ask(
        self,
        question: str,
        system_prompt: Optional[str] = None,
        model: Optional[str] = None,
        temperature: float = 0.7
    ) -> Dict[str, Any]:
        """
        Send a question/prompt to the Railway Gemma AI backend.
        """
        url = f"{self.api_url}/ask"
        payload = {
            "question": question,
            "systemPrompt": system_prompt,
            "model": model,
            "temperature": temperature
        }
        payload = {k: v for k, v in payload.items() if v is not None}

        try:
            response = requests.post(url, json=payload, timeout=60)
            try:
                return response.json()
            except ValueError:
                response.raise_for_status()
                return {"success": False, "error": response.text}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def chat(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        temperature: float = 0.7
    ) -> Dict[str, Any]:
        """
        Multi-turn conversational chat with Railway Gemma backend.
        
        :param messages: List of dicts, e.g. [{"role": "user", "content": "Hello!"}]
        """
        url = f"{self.api_url}/chat"
        payload = {
            "messages": messages,
            "model": model,
            "temperature": temperature
        }
        payload = {k: v for k, v in payload.items() if v is not None}

        try:
            response = requests.post(url, json=payload, timeout=60)
            try:
                return response.json()
            except ValueError:
                response.raise_for_status()
                return {"success": False, "error": response.text}
        except Exception as e:
            return {"success": False, "error": str(e)}


if __name__ == "__main__":
    railway_url = sys.argv[1] if len(sys.argv) > 1 else os.getenv("RAILWAY_URL", "https://your-app.up.railway.app")
    print(f"Connecting to Railway Gemma Cloud Backend at: {railway_url}")

    client = GemmaClient(base_url=railway_url)

    print("\n--- Health Check ---")
    print(client.health())

    print("\n--- Asking Gemma on Railway ---")
    prompt = "What are 3 benefits of cloud computing?"
    print(f"Question: {prompt}\nGenerating answer from Railway...")
    res = client.ask(prompt)
    
    if res.get("success"):
        print("\nAnswer:\n", res.get("answer"))
    else:
        print("Note / Response:", res)
