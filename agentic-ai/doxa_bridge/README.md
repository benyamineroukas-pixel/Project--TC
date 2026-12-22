# Pont DOXA ↔ moteur « retrieve info CV »

Ce dossier relie le moteur RAG de l'équipe IA ([`../agentic-ai_equipe3_TC/retrive_info_cv.py`](../agentic-ai_equipe3_TC/retrive_info_cv.py)) au backend et au frontend DOXA. **Aucun fichier de l'équipe IA n'est modifié** : le service importe et réutilise ses fonctions (`understand`, `chunks`, `extract_facts`, `retrieve`, `verify_slice`).

Décision d'architecture : [ADR-019](../../docs/ARCHITECTURE-DECISIONS.md) (🟡 proposée).

## Fonctionnement

```mermaid
sequenceDiagram
    participant UI as Frontend (page CV Search)
    participant API as Backend /api/v1/cv-search
    participant AI as cv_search_service.py
    participant LLM as LLM (clé de l'équipe IA)
    UI->>API: POST /cv-search {query, job_posting_id?} + JWT
    API->>API: CV visibles par l'utilisateur (tables documents, applications)
    API->>AI: POST /v1/index/status {document_ids}
    API->>AI: POST /v1/index {CV inconnus, base64}
    AI->>LLM: extraction des faits cités (une fois par CV)
    API->>AI: POST /v1/search {query, document_ids}
    AI->>LLM: compréhension de la demande + vérification stricte
    AI-->>API: résultats par document_id + citations
    API-->>UI: résultats rattachés aux candidats et candidatures
```

- L'index est indexé par **`documents.id`** (UUID de la base DOXA), pas par nom de fichier. Il est stocké dans `~/.doxa/cv_index.pkl` (droits 600), **hors du dépôt Git** ; on peut changer ce chemin avec `DOXA_AI_INDEX_PATH`.
- Le service ne lit jamais la base. Il ne voit que les CV que le backend lui envoie, et cherche uniquement parmi les `document_ids` fournis, donc dans le périmètre de l'utilisateur.
- Formats lus : PDF (PyMuPDF) et TXT. Un CV DOC, DOCX ou scanné est signalé comme « illisible ».

## Lancer

```bash
cd agentic-ai
python3 -m venv .venv-ai && source .venv-ai/bin/activate
pip install -r agentic-ai_equipe3_TC/requirements.txt   # aucune dépendance supplémentaire
export DOXA_AI_SERVICE_TOKEN="<secret de 24 caractères minimum>"
python doxa_bridge/cv_search_service.py --port 8100     # écoute sur 127.0.0.1 par défaut
```

Côté backend (`backend/.env`) : `AI_SERVICE_URL=http://127.0.0.1:8100` et `AI_SERVICE_TOKEN=<même secret>`.

Au premier démarrage, les modèles `intfloat/multilingual-e5-small` et `cross-encoder/mmarco-mMiniLMv2-L12-H384-v1` sont téléchargés (quelques centaines de Mo). La première recherche sur une offre indexe ses CV : 20 au plus par requête, avec une extraction LLM d'environ 5 CV en parallèle. Les CV déposés ensuite sont indexés automatiquement juste après leur dépôt.

## API interne (backend → service)

Toutes les routes `/v1/*` exigent `Authorization: Bearer <DOXA_AI_SERVICE_TOKEN>`.

| Méthode | Chemin | Corps | Réponse |
|---|---|---|---|
| GET | `/health` | — | `{"status": "ok"}` |
| POST | `/v1/index/status` | `{"document_ids": [...]}` | `{"indexed": [...], "missing": [...]}` |
| POST | `/v1/index` | `{"documents": [{"document_id", "file_name", "content_base64"}]}` | `{"indexed", "unreadable", "failed"}` |
| POST | `/v1/search` | `{"query", "document_ids", "verify", "limit"}` | `{"criteria", "exclusions", "required_entities", "preselected", "verification_errors", "scoring_version", "results": [{"document_id", "similarity", "rerank", "evidence": [{"criterion", "statement", "quote", "similarity", "verified", "proof_quote"}]}]}` |

Erreurs : `{"error": {"code", "message"}}`. Codes : 401 `UNAUTHORIZED`, 400 `BAD_REQUEST`, 422 `QUERY_NOT_UNDERSTOOD`, 500 `INTERNAL_ERROR`.

## Tests

```bash
cd agentic-ai/doxa_bridge && python3 -m unittest test_cv_search_service.py
```

Ces tests couvrent la couche HTTP avec un moteur factice (bibliothèque standard uniquement). Ils ne chargent ni modèle ni LLM.

## Points ouverts (❓)

- Le texte des CV part chez le fournisseur du LLM. Les emails et téléphones sont masqués par l'équipe IA, mais le nom du candidat est envoyé lors de la vérification stricte. À valider (consentement, RGPD).
- Hébergement : il faut une machine avec au moins 2 Go de RAM, ce que l'offre gratuite de Render n'a pas.
- `.env` de l'équipe IA : il est suivi dans leur dépôt Git. À vérifier par l'équipe IA, et changer la clé si ce dépôt est public.
