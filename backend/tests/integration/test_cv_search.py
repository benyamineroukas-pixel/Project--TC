"""POST /cv-search : recherche dans les CV via le service IA (agentic-ai/doxa_bridge).

Le service IA est remplacé par un petit serveur HTTP local (bibliothèque standard) :
le vrai client urllib du backend est donc exercé de bout en bout.
"""

import base64
import json
import socket
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest

from app.core.config import get_settings
from app.core.enums import Role
from app.db.models import AuditLog
from tests.flow import API, ok

TOKEN = "stub-token-0123456789abcdefghij"


class StubAI:
    """État partagé du faux service IA."""

    def __init__(self):
        self.indexed: dict[str, bytes] = {}
        self.calls: list[tuple[str, dict]] = []
        self.search_reply: dict | None = None
        self.search_status = 200


def _handler(state: StubAI):
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def _send(self, code, payload):
            body = json.dumps(payload).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_POST(self):
            if self.headers.get("Authorization") != f"Bearer {TOKEN}":
                return self._send(401, {"error": {"code": "UNAUTHORIZED", "message": "x"}})
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            state.calls.append((self.path, body))
            if self.path == "/v1/index/status":
                ids = body["document_ids"]
                return self._send(200, {"indexed": [i for i in ids if i in state.indexed],
                                        "missing": [i for i in ids if i not in state.indexed]})
            if self.path == "/v1/index":
                for d in body["documents"]:
                    state.indexed[d["document_id"]] = base64.b64decode(d["content_base64"])
                return self._send(200, {"indexed": [d["document_id"] for d in body["documents"]],
                                        "unreadable": [], "failed": []})
            if self.path == "/v1/search":
                if state.search_status != 200:
                    return self._send(state.search_status, {"error": {"code": "QUERY_NOT_UNDERSTOOD",
                                                                      "message": "Aucun critère compris"}})
                return self._send(200, state.search_reply or _reply(body["document_ids"]))
            return self._send(404, {})

    return H


def _reply(doc_ids, extra_ids=()):
    def result(doc_id, proven):
        return {"document_id": doc_id, "similarity": 0.91, "rerank": 2.5, "evidence": [
            {"criterion": "SQL", "statement": "Développe en SQL", "quote": "SQL (5 ans)", "similarity": 0.9,
             "verified": True, "proof_quote": "SQL (5 ans)"},
            {"criterion": "Python", "statement": "Projets Python", "quote": "Python", "similarity": 0.86,
             "verified": proven, "proof_quote": "Python" if proven else None},
        ]}

    ids = list(doc_ids)
    results = [result(i, n == 0) for n, i in enumerate(ids)] + [result(i, True) for i in extra_ids]
    return {"criteria": ["SQL", "Python"], "exclusions": [], "required_entities": [], "preselected": len(results),
            "verification_errors": 0, "scoring_version": "rag-cv-v1", "results": results}


@pytest.fixture
def ai(monkeypatch):
    state = StubAI()
    server = ThreadingHTTPServer(("127.0.0.1", 0), _handler(state))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    settings = get_settings()
    monkeypatch.setattr(settings, "ai_service_url", f"http://127.0.0.1:{server.server_address[1]}")
    monkeypatch.setattr(settings, "ai_service_token", TOKEN)
    yield state
    server.shutdown()
    server.server_close()


def _search(client, actor, **body):
    return client.post(f"{API}/cv-search", json={"query": "Développeur SQL et Python", **body}, headers=actor.h)


# ------------------------------------------------------------------ cas nominal
def test_recruiter_search_indexes_missing_cvs_and_links_applications(client, flow, actors, session, ai):
    a1 = flow.application(email="ines@example.com")
    a2 = flow.application(posting=a1["posting"], email="yacine@example.com")
    ai.indexed.clear()  # comme si le service IA avait démarré après le dépôt des CV
    ai.calls.clear()
    res = ok(_search(client, actors.recruiter, job_posting_id=a1["posting"]["id"]))

    # Les deux CV ont été envoyés au service IA avec leur contenu réel
    assert set(ai.indexed) == {a1["cv"]["id"], a2["cv"]["id"]}
    assert ai.indexed[a1["cv"]["id"]] == b"%PDF-1.4 CV"
    assert res["scanned_documents"] == 2 and res["indexed_now"] == 2 and res["pending_index"] == 0
    assert res["criteria"] == ["SQL", "Python"] and res["verified"] is True
    assert "indicatif" in res["advisory_notice"]

    first, second = res["items"]
    assert first["rank"] == 1 and first["all_criteria_proven"] is True and first["verified_count"] == 2
    assert second["all_criteria_proven"] is False and second["verified_count"] == 1
    by_app = {i["application_id"]: i for i in res["items"]}
    item = by_app[a1["app"]["id"]]
    assert item["candidate_id"] == a1["candidate"]["id"] and item["candidate_name"].startswith("Sarah")
    assert item["job_posting_id"] == a1["posting"]["id"] and item["job_title"] == a1["posting"]["title"]
    assert item["application_status"] == "RECEIVED" and item["file_name"] == "cv.pdf"
    assert item["evidence"][0] == {"criterion": "SQL", "matched_statement": "Développe en SQL",
                                   "matched_quote": "SQL (5 ans)", "similarity": 0.9, "verified": True,
                                   "proof_quote": "SQL (5 ans)"}
    # Aucune donnée personnelle de contact envoyée au service IA
    search_call = next(b for p, b in ai.calls if p == "/v1/search")
    assert set(search_call) == {"query", "document_ids", "verify", "limit"}

    # Recherche tracée dans le journal d'audit
    log = session.exec(AuditLog.__table__.select().where(AuditLog.action == "cv_search.performed")).first()
    assert log is not None and log.details["results"] == 2

    # Deuxième recherche : rien à réindexer
    again = ok(_search(client, actors.hr, job_posting_id=a1["posting"]["id"], verify=False))
    assert again["indexed_now"] == 0 and again["verified"] is False
    assert all(i["all_criteria_proven"] is None and i["verified_count"] is None for i in again["items"])


def test_search_is_limited_to_scope_and_cv_documents(client, flow, actors, ai):
    a1 = flow.application(email="ines@example.com")
    other = flow.application(email="karim@example.com")  # autre offre
    flow.upload_cv(a1["candidate"]["id"], name="lettre.pdf", doc_type="COVER_LETTER")
    # Le service IA renvoie (à tort) un id hors périmètre : il doit être ignoré
    ai.search_reply = _reply([a1["cv"]["id"]], extra_ids=[other["cv"]["id"]])
    res = ok(_search(client, actors.recruiter, job_posting_id=a1["posting"]["id"]))
    sent = next(b for p, b in ai.calls if p == "/v1/search")["document_ids"]
    assert sent == [a1["cv"]["id"]]  # ni l'autre offre, ni la lettre de motivation
    assert [i["document_id"] for i in res["items"]] == [a1["cv"]["id"]]

    # Sans offre : tous les CV du périmètre (DRH/recruteur), jamais les lettres
    ai.search_reply = None
    res = ok(_search(client, actors.hr))
    assert res["scanned_documents"] == 2


def test_no_cv_in_scope_returns_empty_without_calling_ai(client, flow, actors, ai):
    posting = flow.posting()
    res = ok(_search(client, actors.recruiter, job_posting_id=posting["id"]))
    assert res["items"] == [] and res["scanned_documents"] == 0 and ai.calls == []


# ------------------------------------------------------------- accès refusé
@pytest.mark.parametrize("role", [Role.MANAGER, Role.INTERNAL_EVALUATOR, Role.OPERATIONAL_EVALUATOR])
def test_staff_without_cv_search_role_is_forbidden(client, make_user, role, ai):
    r = _search(client, make_user(role))
    assert r.status_code == 403 and ai.calls == []


def test_candidate_and_employee_are_forbidden(client, flow, actors, session, ai):
    ctx = flow.application(account=True)
    assert _search(client, ctx["candidate_actor"]).status_code == 403
    ctx["candidate_actor"].user.role = Role.EMPLOYEE
    session.add(ctx["candidate_actor"].user)
    session.commit()
    assert _search(client, ctx["candidate_actor"]).status_code == 403
    assert not [p for p, _ in ai.calls if p != "/v1/index"]  # seule l'indexation du dépôt a eu lieu


def test_requires_authentication(client):
    assert client.post(f"{API}/cv-search", json={"query": "SQL"}).status_code == 401


def test_unknown_posting_is_404(client, actors, ai):
    r = _search(client, actors.recruiter, job_posting_id="00000000-0000-0000-0000-000000000000")
    assert r.status_code == 404


# --------------------------------------------------------------- validation
def test_validation_errors(client, actors, ai):
    assert client.post(f"{API}/cv-search", json={"query": "ab"}, headers=actors.hr.h).status_code == 422
    assert _search(client, actors.hr, limit=99).status_code == 422
    assert _search(client, actors.hr, unknown="x").status_code == 422


# ------------------------------------------------------------ service IA KO
def test_ai_not_configured_is_503(client, flow, actors, monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_service_url", "")
    flow.application()
    r = _search(client, actors.recruiter)
    assert r.status_code == 503 and r.json()["error"]["code"] == "AI_SERVICE_UNAVAILABLE"


def test_ai_unreachable_is_503(client, flow, actors, monkeypatch):
    with socket.socket() as s:  # port libre, puis fermé : connexion refusée
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    monkeypatch.setattr(get_settings(), "ai_service_url", f"http://127.0.0.1:{port}")
    monkeypatch.setattr(get_settings(), "ai_service_token", TOKEN)
    flow.application()
    r = _search(client, actors.recruiter)
    assert r.status_code == 503 and r.json()["error"]["code"] == "AI_SERVICE_UNAVAILABLE"


def test_query_not_understood_is_422(client, flow, actors, ai):
    flow.application()
    ai.search_status = 422
    r = _search(client, actors.recruiter)
    assert r.status_code == 422 and r.json()["error"]["code"] == "AI_QUERY_NOT_UNDERSTOOD"


# -------------------------------------------------- indexation au dépôt du CV
def test_cv_upload_is_pushed_to_ai_index(client, flow, ai):
    cand, _ = flow.candidate()
    cv = flow.upload_cv(cand["id"], content=b"%PDF-1.4 nouveau CV")
    flow.upload_cv(cand["id"], name="diplome.pdf", doc_type="DIPLOMA")
    assert ai.indexed == {cv["id"]: b"%PDF-1.4 nouveau CV"}  # le diplôme n'est pas indexé
