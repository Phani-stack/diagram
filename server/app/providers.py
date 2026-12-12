"""Provider adapters for Groq, OpenAI and Anthropic (Claude)."""
from __future__ import annotations

from typing import Any

import httpx

PROVIDERS: dict[str, dict[str, Any]] = {
    "groq": {
        "label": "Groq",
        "kind": "openai",
        "base_url": "https://api.groq.com/openai/v1",
        "models": ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b"],
    },
    "openai": {
        "label": "OpenAI",
        "kind": "openai",
        "base_url": "https://api.openai.com/v1",
        "models": ["gpt-4o", "gpt-4o-mini", "gpt-4.1", "gpt-4.1-mini", "o4-mini"],
    },
    "anthropic": {
        "label": "Anthropic (Claude)",
        "kind": "anthropic",
        "base_url": "https://api.anthropic.com/v1",
        "models": [
            "claude-sonnet-4-5",
            "claude-opus-4-1",
            "claude-3-5-haiku-latest",
        ],
    },
    "google": {
        "label": "Google AI Studio (Gemini)",
        "kind": "google",
        "base_url": "https://generativelanguage.googleapis.com/v1beta",
        "models": [
            "gemini-3.5-flash-lite",
            "gemini-3.8-flash",
            "gemini-2.5-pro",
            "gemini-2.5-flash",
        ],
    },
    "mistral": {
        "label": "Mistral AI",
        "kind": "openai",
        "base_url": "https://api.mistral.ai/v1",
        "models": ["mistral-large-latest", "mistral-small-latest", "codestral-latest"],
    },
    "deepseek": {
        "label": "DeepSeek",
        "kind": "openai",
        "base_url": "https://api.deepseek.com/v1",
        "models": ["deepseek-chat", "deepseek-reasoner"],
    },
    "together": {
        "label": "Together AI",
        "kind": "openai",
        "base_url": "https://api.together.xyz/v1",
        "models": [
            "meta-llama/Llama-3.3-70B-Instruct-Turbo",
            "Qwen/Qwen2.5-72B-Instruct-Turbo",
            "mistralai/Mixtral-8x7B-Instruct-v0.1",
        ],
    },
    "fireworks": {
        "label": "Fireworks AI",
        "kind": "openai",
        "base_url": "https://api.fireworks.ai/inference/v1",
        "models": [
            "accounts/fireworks/models/llama-v3p3-70b-instruct",
            "accounts/fireworks/models/qwen2p5-72b-instruct",
        ],
    },
    "openrouter": {
        "label": "OpenRouter",
        "kind": "openai",
        "base_url": "https://openrouter.ai/api/v1",
        "models": [
            "openai/gpt-4o",
            "anthropic/claude-3.5-sonnet",
            "google/gemini-2.0-flash-001",
            "meta-llama/llama-3.3-70b-instruct",
        ],
    },
    "xai": {
        "label": "xAI (Grok)",
        "kind": "openai",
        "base_url": "https://api.x.ai/v1",
        "models": ["grok-2-latest", "grok-beta"],
    },
    "perplexity": {
        "label": "Perplexity",
        "kind": "openai",
        "base_url": "https://api.perplexity.ai",
        "models": ["sonar", "sonar-pro", "sonar-reasoning"],
        "json_mode": False,
    },
    "ollama": {
        "label": "Ollama (local)",
        "kind": "openai",
        "base_url": "http://localhost:11434/v1",
        "models": ["llama3.2", "qwen2.5", "mistral"],
    },
}


class ProviderError(Exception):
    def __init__(self, status_code: int, message: str) -> None:
        self.status_code = status_code
        self.message = message
        super().__init__(message)


def _error_from_response(res: httpx.Response) -> ProviderError:
    """Extracts a clean, human-readable message from a provider error response."""
    try:
        data = res.json()
        err = data.get("error")
        msg = err.get("message") if isinstance(err, dict) else data.get("message")
        if not msg:
            msg = res.text[:300]
    except Exception:
        msg = res.text[:300]
    return ProviderError(res.status_code, str(msg))


async def _call_openai_compatible(
    base_url: str,
    api_key: str,
    model: str,
    messages: list[dict],
    temperature: float,
    json_mode: bool = True,
) -> str:
    body: dict[str, Any] = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
    }
    if json_mode:
        body["response_format"] = {"type": "json_object"}
    async with httpx.AsyncClient(timeout=120) as client:
        res = await client.post(
            f"{base_url}/chat/completions",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json=body,
        )
    if res.status_code >= 400:
        raise _error_from_response(res)
    data = res.json()
    try:
        return data["choices"][0]["message"]["content"] or ""
    except (KeyError, IndexError, TypeError) as exc:
        raise ProviderError(502, f"Unexpected provider response: {exc}") from exc


async def _call_anthropic(
    base_url: str, api_key: str, model: str, messages: list[dict], temperature: float
) -> str:
    system = "\n".join(m["content"] for m in messages if m["role"] == "system")
    convo = [m for m in messages if m["role"] != "system"]
    async with httpx.AsyncClient(timeout=120) as client:
        res = await client.post(
            f"{base_url}/messages",
            headers={
                "x-api-key": api_key,
                "anthropic-version": "2023-06-01",
                "Content-Type": "application/json",
            },
            json={
                "model": model,
                "max_tokens": 4096,
                "temperature": temperature,
                "system": system,
                "messages": convo,
            },
        )
    if res.status_code >= 400:
        raise _error_from_response(res)
    data = res.json()
    blocks = data.get("content", [])
    return "".join(b.get("text", "") for b in blocks if b.get("type") == "text")


async def _call_google(
    base_url: str, api_key: str, model: str, messages: list[dict], temperature: float
) -> str:
    system = "\n".join(m["content"] for m in messages if m["role"] == "system")
    contents = []
    for m in messages:
        if m["role"] == "system":
            continue
        role = "user" if m["role"] == "user" else "model"
        contents.append({"role": role, "parts": [{"text": m["content"]}]})
    body: dict[str, Any] = {
        "contents": contents,
        "generationConfig": {
            "temperature": temperature,
            "responseMimeType": "application/json",
        },
    }
    if system:
        body["systemInstruction"] = {"parts": [{"text": system}]}
    async with httpx.AsyncClient(timeout=120) as client:
        res = await client.post(
            f"{base_url}/models/{model}:generateContent",
            params={"key": api_key},
            headers={"Content-Type": "application/json"},
            json=body,
        )
    if res.status_code >= 400:
        raise _error_from_response(res)
    data = res.json()
    try:
        parts = data["candidates"][0]["content"]["parts"]
        return "".join(p.get("text", "") for p in parts)
    except (KeyError, IndexError, TypeError) as exc:
        raise ProviderError(502, f"Unexpected provider response: {exc}") from exc


async def _dispatch(
    info: dict[str, Any],
    api_key: str,
    model: str,
    messages: list[dict],
    temperature: float,
    json_mode: bool = True,
) -> str:
    if info["kind"] == "anthropic":
        return await _call_anthropic(info["base_url"], api_key, model, messages, temperature)
    if info["kind"] == "google":
        return await _call_google(info["base_url"], api_key, model, messages, temperature)
    return await _call_openai_compatible(
        info["base_url"],
        api_key,
        model,
        messages,
        temperature,
        json_mode and info.get("json_mode", True),
    )


async def call_provider(
    provider: str,
    api_key: str,
    model: str,
    messages: list[dict],
    temperature: float = 0.2,
    json_mode: bool = True,
) -> str:
    info = PROVIDERS.get(provider)
    if info is None:
        raise ProviderError(400, f"Unknown provider: {provider}")
    if not api_key:
        raise ProviderError(400, "Missing API key for provider")
    if not model or model == "auto":
        try:
            available = await list_models(provider, api_key)
            model = available[0] if available else info["models"][0]
        except ProviderError:
            model = info["models"][0]
    try:
        return await _dispatch(info, api_key, model, messages, temperature, json_mode)
    except ProviderError as exc:
        # Retry once with another available model when the chosen one is retired
        # (404) or does not support chat (400 "multiturn ... not enabled").
        msg = exc.message.lower()
        retryable = exc.status_code == 404 or (
            exc.status_code == 400 and ("multiturn" in msg or "not enabled" in msg)
        )
        if retryable:
            try:
                available = await list_models(provider, api_key)
            except ProviderError:
                available = []
            fallback = next((m for m in available if m != model), None)
            if fallback:
                return await _dispatch(info, api_key, fallback, messages, temperature, json_mode)
        raise


async def list_models(provider: str, api_key: str) -> list[str]:
    """Fetch the models actually available to this API key."""
    info = PROVIDERS.get(provider)
    if info is None:
        raise ProviderError(400, f"Unknown provider: {provider}")
    if not api_key:
        raise ProviderError(400, "Missing API key for provider")
    kind = info["kind"]
    base = info["base_url"]
    async with httpx.AsyncClient(timeout=30) as client:
        if kind == "google":
            res = await client.get(f"{base}/models", params={"key": api_key})
            if res.status_code >= 400:
                raise _error_from_response(res)
            data = res.json()
            out: list[str] = []
            blocked = ("tts", "embedding", "aqa", "image", "vision", "learnlm", "gemma")
            for m in data.get("models", []):
                name = m["name"].split("/")[-1]
                if "generateContent" not in m.get("supportedGenerationMethods", []):
                    continue
                if any(x in name.lower() for x in blocked):
                    continue
                out.append(name)
            # Prefer flash/pro chat models first.
            out.sort(key=lambda n: (0 if "flash" in n else 1 if "pro" in n else 2, n))
            return out
        if kind == "anthropic":
            res = await client.get(
                f"{base}/models",
                headers={"x-api-key": api_key, "anthropic-version": "2023-06-01"},
            )
            if res.status_code >= 400:
                raise _error_from_response(res)
            data = res.json()
            return [m["id"] for m in data.get("data", [])]
        res = await client.get(f"{base}/models", headers={"Authorization": f"Bearer {api_key}"})
        if res.status_code >= 400:
            raise _error_from_response(res)
        data = res.json()
        return [m["id"] for m in data.get("data", [])]
