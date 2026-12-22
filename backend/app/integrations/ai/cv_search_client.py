"""Client HTTP du service IA « recherche dans les CV » (agentic-ai/doxa_bridge).

Le service IA ne touche jamais la base de données : le backend lui envoie uniquement
des identifiants de documents et, si besoin, le contenu des CV à indexer. Le périmètre
(quels CV l'utilisateur a le droit de voir) est décidé ici, côté backend.

Bibliothèque standard uniquement (urllib) : aucune dépendance ajoutée.
"""

import base64
import json
import logging
import urllib.error
import urllib.request
from typing import Any

from app.core.config import get_settings
from app.core.errors import BusinessRuleViolation, ServiceUnavailable

logger = logging.getLogger(__name__)

UNAVAILABLE = "AI_SERVICE_UNAVAILABLE"


def is_configured() -> bool:
    s = get_settings()
    return bool(s.ai_service_url and s.ai_service_token)


def _post(path: str, payload: dict[str, Any], timeout: float | None = None) -> dict[str, Any]:
    s = get_settings()
    if not is_configured():
        raise ServiceUnavailable("Le service IA de recherche dans les CV n'est pas configuré", code=UNAVAILABLE)
    req = urllib.request.Request(
        f"{s.ai_service_url.rstrip('/')}{path}",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Authorization": f"Bearer {s.ai_service_token}", "Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout or s.ai_service_timeout_seconds) as resp:
            return json.load(resp)
    except urllib.error.HTTPError as exc:
        # Le message du service IA peut être utile (ex. « reformulez la demande ») ; jamais le jeton.
        try:
            message = json.load(exc).get("error", {}).get("message")
        except Exception:
            message = None
        if exc.code == 422 and message:
            raise BusinessRuleViolation(message, code="AI_QUERY_NOT_UNDERSTOOD") from None
        logger.warning("Service IA %s : HTTP %s", path, exc.code)
        raise ServiceUnavailable("Le service IA a renvoyé une erreur", code=UNAVAILABLE) from None
    except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
        logger.warning("Service IA %s injoignable : %s", path, type(exc).__name__)
        raise ServiceUnavailable("Le service IA est injoignable", code=UNAVAILABLE) from None


def index_status(document_ids: list[str]) -> dict[str, list[str]]:
    """Renvoie {"indexed": [...], "missing": [...]} pour les documents demandés."""
    data = _post("/v1/index/status", {"document_ids": document_ids}, timeout=30)
    return {"indexed": list(data.get("indexed", [])), "missing": list(data.get("missing", []))}


def index_documents(documents: list[tuple[str, str, bytes]]) -> dict[str, list[str]]:
    """Indexe des CV : liste de (document_id, file_name, contenu).
    Renvoie {"indexed": [...], "unreadable": [...], "failed": [...]}."""
    payload = {
        "documents": [
            {"document_id": doc_id, "file_name": name, "content_base64": base64.b64encode(content).decode("ascii")}
            for doc_id, name, content in documents
        ]
    }
    data = _post("/v1/index", payload)
    return {k: list(data.get(k, [])) for k in ("indexed", "unreadable", "failed")}


def search(query: str, document_ids: list[str], verify: bool, limit: int) -> dict[str, Any]:
    """Recherche en langage naturel, limitée aux document_ids fournis par le backend."""
    return _post("/v1/search", {"query": query, "document_ids": document_ids, "verify": verify, "limit": limit})
