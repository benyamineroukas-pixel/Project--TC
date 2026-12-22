"""Service HTTP « recherche dans les CV » pour DOXA.

Expose le moteur RAG de l'équipe IA (agentic-ai_equipe3_TC/retrive_info_cv.py) au backend,
SANS modifier ses fichiers : on importe et on réutilise ses fonctions
(understand, chunks, extract_facts, retrieve, verify_slice, norm).

Différences avec le script d'origine :
- l'index est indexé par `documents.id` (UUID de la base DOXA) et non par nom de fichier ;
- les CV arrivent du backend (contenu envoyé en base64), pas d'un dossier local ;
- la recherche est limitée aux `document_ids` envoyés par le backend, qui applique
  les permissions de l'utilisateur. Ce service ne lit jamais la base de données.

Lancement (voir README.md) :
    DOXA_AI_SERVICE_TOKEN=... python cv_search_service.py --port 8100

Dépendances : celles de agentic-ai_equipe3_TC/requirements.txt (aucune nouvelle).
"""

import argparse
import base64
import binascii
import hashlib
import hmac
import json
import logging
import os
import pickle
import re
import sys
import threading
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Protocol

logger = logging.getLogger("doxa_cv_search")

RAG_DIR = Path(__file__).resolve().parent.parent / "agentic-ai_equipe3_TC"
DEFAULT_INDEX = Path.home() / ".doxa" / "cv_index.pkl"  # hors du dépôt Git : le texte des CV n'y entre jamais
SCORING_VERSION = "rag-cv-v1"
MAX_BODY_BYTES = 60 * 1024 * 1024
MAX_DOCUMENT_IDS = 5000
MAX_LIMIT = 30


class QueryNotUnderstood(Exception):
    """La demande ne contient aucun critère exploitable."""


class Engine(Protocol):
    def index_status(self, document_ids: list[str]) -> dict[str, list[str]]: ...

    def index(self, documents: list[dict[str, Any]]) -> dict[str, list[str]]: ...

    def search(self, query: str, document_ids: list[str], verify: bool, limit: int) -> dict[str, Any]: ...


# ---------------------------------------------------------------- moteur réel
class RagEngine:
    """Adaptateur autour de retrive_info_cv.py. Les modèles sont chargés une seule fois."""

    def __init__(self, index_path: Path):
        sys.path.insert(0, str(RAG_DIR))
        import retrive_info_cv as rag  # charge le .env de l'équipe IA (clé LLM)
        from sentence_transformers import CrossEncoder, SentenceTransformer

        self.rag = rag
        self.index_path = index_path
        self.lock = threading.Lock()
        logger.info("Chargement des modèles d'embedding et de reranking…")
        self.embedder = SentenceTransformer(rag.EMBED_MODEL, device="cpu")
        self.reranker = CrossEncoder(rag.RERANK_MODEL, device="cpu")
        self.store: dict[str, dict] = pickle.loads(index_path.read_bytes()) if index_path.exists() else {}
        logger.info("%d CV déjà indexés", len(self.store))

    # -- persistance
    def _save(self) -> None:
        self.index_path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.index_path.with_suffix(".tmp")
        tmp.write_bytes(pickle.dumps(self.store))
        os.chmod(tmp, 0o600)
        tmp.replace(self.index_path)

    @staticmethod
    def _ready(entry: dict | None) -> bool:
        return bool(entry) and entry.get("fact_vectors") is not None

    # -- extraction de texte
    @staticmethod
    def _lines(file_name: str, content: bytes) -> list[str]:
        suffix = Path(file_name).suffix.lower()
        if suffix == ".pdf":
            import pymupdf

            with pymupdf.open(stream=content, filetype="pdf") as doc:
                text = "\n".join(page.get_text("text", sort=True) for page in doc)
        elif suffix == ".txt":
            text = content.decode("utf-8", errors="replace")
        else:
            return []  # doc/docx/odt/images : non pris en charge par le moteur actuel
        text = unicodedata.normalize("NFKC", text)
        return [line.strip() for line in text.splitlines() if line.strip()]

    # -- API
    def index_status(self, document_ids: list[str]) -> dict[str, list[str]]:
        indexed = [d for d in document_ids if self._ready(self.store.get(d))]
        done = set(indexed)
        return {"indexed": indexed, "missing": [d for d in document_ids if d not in done]}

    def index(self, documents: list[dict[str, Any]]) -> dict[str, list[str]]:
        import numpy as np

        rag = self.rag
        indexed, unreadable, failed = [], [], []
        prepared: list[tuple[str, dict]] = []
        for doc in documents:
            doc_id, content = doc["document_id"], doc["content"]
            digest = hashlib.sha256(content).hexdigest()
            current = self.store.get(doc_id)
            if self._ready(current) and current.get("hash") == digest:
                indexed.append(doc_id)
                continue
            try:
                lines = self._lines(doc.get("file_name", ""), content)
            except Exception:
                lines = []
            if not lines:
                unreadable.append(doc_id)
                continue
            parts = rag.chunks(lines)
            entry = {
                "hash": digest,
                "lines": lines,
                "chunks": parts,
                "vectors": self.embedder.encode(["passage: " + p for p in parts], batch_size=32,
                                                normalize_embeddings=True),
                "facts": [],
                "fact_vectors": None,
            }
            prepared.append((doc_id, entry))

        def extract(item):
            doc_id, entry = item
            try:
                return doc_id, entry, rag.extract_facts(entry["lines"]), None
            except Exception as exc:  # LLM indisponible, JSON invalide…
                return doc_id, entry, None, type(exc).__name__

        with ThreadPoolExecutor(max_workers=rag.MAX_WORKERS) as pool:
            results = list(pool.map(extract, prepared))

        dim = self.embedder.get_sentence_embedding_dimension()
        with self.lock:
            for doc_id, entry, facts, error in results:
                if error:
                    logger.warning("Extraction des faits échouée pour %s (%s)", doc_id, error)
                    failed.append(doc_id)
                    continue
                entry["facts"] = facts
                entry["fact_vectors"] = (
                    self.embedder.encode(["passage: " + f["enonce"] for f in facts], batch_size=32,
                                         normalize_embeddings=True)
                    if facts else np.zeros((0, dim), dtype=np.float32)
                )
                self.store[doc_id] = entry
                indexed.append(doc_id)
            if results:
                self._save()
        return {"indexed": indexed, "unreadable": unreadable, "failed": failed}

    def search(self, query: str, document_ids: list[str], verify: bool, limit: int) -> dict[str, Any]:
        rag = self.rag
        try:
            criteria, exclusions, entities = rag.understand(query)
        except ValueError as exc:
            raise QueryNotUnderstood(str(exc)) from None

        allowed = {d: self.store[d] for d in document_ids if self._ready(self.store.get(d))}
        candidates = rag.retrieve(allowed, self.embedder, self.reranker, criteria, exclusions, use_rerank=True)

        def has_entities(cand: dict) -> bool:
            body = rag.norm(" ".join(allowed[cand["cv"]]["lines"]))
            return all(re.search(r"(?<!\w)" + re.escape(rag.norm(e)) + r"(?!\w)", body) for e in entities)

        preselected = [c for c in candidates if has_entities(c)]
        top = preselected[:limit]
        if verify and top:
            rag.verify_slice(allowed, criteria, top)

        results = []
        for cand in top:
            proofs = cand.get("preuves_llm", {}) if verify else {}
            error = "erreur_llm" in cand
            evidence = []
            for num, criterion in enumerate(criteria, 1):
                fact = cand["matched_facts"].get(num, {})
                evidence.append({
                    "criterion": criterion,
                    "statement": fact.get("enonce"),
                    "quote": fact.get("citation"),
                    "similarity": fact.get("sim"),
                    "verified": (num in proofs) if verify and not error else None,
                    "proof_quote": proofs.get(num),
                })
            results.append({
                "document_id": cand["cv"],
                "similarity": cand["score"],
                "rerank": cand.get("rerank"),
                "verification_error": error,
                "evidence": evidence,
            })

        if verify:  # les CV qui prouvent le plus de critères d'abord
            results.sort(key=lambda r: (-sum(bool(e["verified"]) for e in r["evidence"]), -r["similarity"]))

        return {
            "criteria": criteria,
            "exclusions": exclusions,
            "required_entities": entities,
            "preselected": len(preselected),
            "verification_errors": sum(1 for r in results if r["verification_error"]),
            "scoring_version": SCORING_VERSION,
            "results": results,
        }


# ----------------------------------------------------------------- HTTP
def _decode_documents(raw: Any) -> list[dict[str, Any]]:
    if not isinstance(raw, list) or not raw:
        raise ValueError("documents doit être une liste non vide")
    docs = []
    for item in raw:
        if not isinstance(item, dict) or not isinstance(item.get("document_id"), str):
            raise ValueError("document_id manquant")
        try:
            content = base64.b64decode(item.get("content_base64", ""), validate=True)
        except (binascii.Error, ValueError):
            raise ValueError("content_base64 invalide") from None
        docs.append({"document_id": item["document_id"], "file_name": str(item.get("file_name", "")),
                     "content": content})
    return docs


def _ids(raw: Any) -> list[str]:
    if not isinstance(raw, list) or len(raw) > MAX_DOCUMENT_IDS or not all(isinstance(i, str) for i in raw):
        raise ValueError(f"document_ids doit être une liste de chaînes (max {MAX_DOCUMENT_IDS})")
    return raw


def make_handler(engine: Engine, token: str):
    class Handler(BaseHTTPRequestHandler):
        server_version = "DoxaCvSearch/1.0"

        def log_message(self, fmt, *args):  # pas de contenu de requête dans les logs
            logger.info("%s %s", self.command, self.path.split("?")[0])

        def _send(self, status: int, payload: dict) -> None:
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def _error(self, status: int, code: str, message: str) -> None:
            self._send(status, {"error": {"code": code, "message": message}})

        def do_GET(self):
            if self.path == "/health":
                return self._send(200, {"status": "ok"})
            self._error(404, "NOT_FOUND", "Route inconnue")

        def do_POST(self):
            supplied = self.headers.get("Authorization", "")
            if not hmac.compare_digest(supplied.encode(), f"Bearer {token}".encode()):
                return self._error(401, "UNAUTHORIZED", "Jeton de service invalide")
            try:
                length = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                length = -1
            if length <= 0 or length > MAX_BODY_BYTES:
                return self._error(413 if length > MAX_BODY_BYTES else 400, "BAD_REQUEST", "Corps de requête invalide")
            try:
                body = json.loads(self.rfile.read(length))
                if not isinstance(body, dict):
                    raise ValueError("objet JSON attendu")
                if self.path == "/v1/index/status":
                    return self._send(200, engine.index_status(_ids(body.get("document_ids"))))
                if self.path == "/v1/index":
                    return self._send(200, engine.index(_decode_documents(body.get("documents"))))
                if self.path == "/v1/search":
                    query = body.get("query")
                    if not isinstance(query, str) or not 3 <= len(query.strip()) <= 500:
                        raise ValueError("query : 3 à 500 caractères")
                    limit = body.get("limit", 10)
                    if not isinstance(limit, int) or not 1 <= limit <= MAX_LIMIT:
                        raise ValueError(f"limit : entier entre 1 et {MAX_LIMIT}")
                    return self._send(200, engine.search(query.strip(), _ids(body.get("document_ids")),
                                                         bool(body.get("verify", True)), limit))
                return self._error(404, "NOT_FOUND", "Route inconnue")
            except QueryNotUnderstood as exc:
                return self._error(422, "QUERY_NOT_UNDERSTOOD", str(exc) or "Demande non comprise : reformulez")
            except (ValueError, json.JSONDecodeError) as exc:
                return self._error(400, "BAD_REQUEST", str(exc))
            except Exception:
                logger.exception("Erreur interne du service IA")
                return self._error(500, "INTERNAL_ERROR", "Erreur interne du service IA")

    return Handler


def main() -> None:
    parser = argparse.ArgumentParser(description="Service DOXA de recherche dans les CV")
    parser.add_argument("--host", default=os.getenv("DOXA_AI_HOST", "127.0.0.1"))
    parser.add_argument("--port", type=int, default=int(os.getenv("DOXA_AI_PORT", "8100")))
    parser.add_argument("--index", type=Path, default=Path(os.getenv("DOXA_AI_INDEX_PATH", DEFAULT_INDEX)))
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

    token = os.getenv("DOXA_AI_SERVICE_TOKEN", "")
    if len(token) < 24:
        raise SystemExit("DOXA_AI_SERVICE_TOKEN manquant ou trop court (24 caractères minimum)")

    engine = RagEngine(args.index)
    server = ThreadingHTTPServer((args.host, args.port), make_handler(engine, token))
    logger.info("Service prêt sur http://%s:%d", args.host, args.port)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
