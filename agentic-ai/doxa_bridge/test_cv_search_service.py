"""Tests de la couche HTTP du service (sans modèles ni LLM : moteur factice).

Lancer :  python -m unittest test_cv_search_service.py   (bibliothèque standard uniquement)
"""

import base64
import json
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer

from cv_search_service import QueryNotUnderstood, make_handler

TOKEN = "test-token-0123456789abcdefghij"


class FakeEngine:
    def __init__(self):
        self.indexed: dict[str, bytes] = {}

    def index_status(self, document_ids):
        return {"indexed": [d for d in document_ids if d in self.indexed],
                "missing": [d for d in document_ids if d not in self.indexed]}

    def index(self, documents):
        ok, bad = [], []
        for d in documents:
            (ok if d["content"] else bad).append(d["document_id"])
            if d["content"]:
                self.indexed[d["document_id"]] = d["content"]
        return {"indexed": ok, "unreadable": bad, "failed": []}

    def search(self, query, document_ids, verify, limit):
        if query == "???":
            raise QueryNotUnderstood("Aucun critère compris : reformule la demande.")
        hits = [d for d in document_ids if d in self.indexed][:limit]
        return {"criteria": ["SQL"], "exclusions": [], "required_entities": [], "preselected": len(hits),
                "verification_errors": 0, "scoring_version": "fake",
                "results": [{"document_id": d, "similarity": 0.9, "rerank": None, "evidence": []} for d in hits]}


class ServiceHttpTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.engine = FakeEngine()
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), make_handler(cls.engine, TOKEN))
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.base = f"http://127.0.0.1:{cls.server.server_address[1]}"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()

    def call(self, path, payload, token=TOKEN):
        req = urllib.request.Request(self.base + path, json.dumps(payload).encode(), method="POST",
                                     headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=5) as r:
                return r.status, json.load(r)
        except urllib.error.HTTPError as e:
            return e.code, json.load(e)

    def test_health_is_public(self):
        with urllib.request.urlopen(self.base + "/health", timeout=5) as r:
            self.assertEqual(json.load(r), {"status": "ok"})

    def test_wrong_token_is_refused(self):
        status, body = self.call("/v1/index/status", {"document_ids": []}, token="nope")
        self.assertEqual(status, 401)
        self.assertEqual(body["error"]["code"], "UNAUTHORIZED")

    def test_index_then_search_only_allowed_ids(self):
        docs = [{"document_id": "a", "file_name": "a.pdf", "content_base64": base64.b64encode(b"CV A").decode()},
                {"document_id": "b", "file_name": "b.pdf", "content_base64": base64.b64encode(b"CV B").decode()}]
        status, body = self.call("/v1/index", {"documents": docs})
        self.assertEqual((status, sorted(body["indexed"])), (200, ["a", "b"]))
        status, body = self.call("/v1/index/status", {"document_ids": ["a", "zz"]})
        self.assertEqual(body, {"indexed": ["a"], "missing": ["zz"]})
        status, body = self.call("/v1/search", {"query": "SQL", "document_ids": ["b"], "verify": False, "limit": 5})
        self.assertEqual(status, 200)
        self.assertEqual([r["document_id"] for r in body["results"]], ["b"])

    def test_validation_errors(self):
        self.assertEqual(self.call("/v1/search", {"query": "x", "document_ids": []})[0], 400)
        self.assertEqual(self.call("/v1/search", {"query": "SQL", "document_ids": [], "limit": 99})[0], 400)
        self.assertEqual(self.call("/v1/index", {"documents": [{"document_id": "a",
                                                                "content_base64": "@@"}]})[0], 400)
        self.assertEqual(self.call("/v1/unknown", {})[0], 404)

    def test_query_not_understood_is_422(self):
        status, body = self.call("/v1/search", {"query": "???", "document_ids": []})
        self.assertEqual(status, 422)
        self.assertEqual(body["error"]["code"], "QUERY_NOT_UNDERSTOOD")


if __name__ == "__main__":
    unittest.main()
