# DOXA — Système de gestion du recrutement (Training Camp XIII)

Plateforme interne de recrutement : demande du manager → offre d'emploi → candidatures → entretiens et évaluations → décision de la DRH.

| Dossier | Contenu | Équipe |
|---|---|---|
| `backend/` | API FastAPI + PostgreSQL | Backend |
| `frontend/` | Application React (Vite, TypeScript, Tailwind) | Frontend |
| `agentic-ai/` | Assistant IA (à venir) | Agentic AI |
| `docs/` | Documentation partagée | Toutes |

---

## Lancer le projet

Trois façons, de la plus rapide à la plus complète, plus une option pour l'IA.

| Option | Ce qui tourne sur votre machine | Quand l'utiliser |
|---|---|---|
| **A — Frontend seul** | le frontend ; l'API est celle déployée sur Render | tester ou développer l'interface |
| **B — Tout en local** | PostgreSQL + API + frontend | développer le backend, travailler hors ligne |
| **C — Backend avec Docker** | PostgreSQL + API dans des conteneurs | ne pas installer Python ni PostgreSQL |
| **D — Recherche CV par l'IA** | B + le service IA local (`agentic-ai/doxa_bridge`) | utiliser la page CV Search |

### Prérequis

| Outil | Version | Option |
|---|---|---|
| Node.js + npm | Node 20 ou plus récent | A, B, C |
| Python | 3.14 (versions testées dans `backend/requirements.txt`) | B |
| PostgreSQL | 15 ou plus récent | B |
| Docker + Docker Compose | récent | C |

---

### Option A — Frontend seul (API Render)

```bash
cd frontend
npm install          # une seule fois
npm run dev
```

Ouvrir **http://localhost:5173**. Le serveur de développement Vite redirige `/api` vers l'API déployée (`https://project-tc.onrender.com`, voir `frontend/vite.config.ts`) : rien d'autre à configurer.

- Au premier appel, l'API Render peut mettre jusqu'à une minute à se réveiller.
- Comptes de démonstration : demander les identifiants à l'équipe Backend. Il y a un compte par rôle : Manager, DRH, Recruteur, Coordinateur (évaluateur interne), Évaluateur, Candidat.

---

### Option B — Tout en local

#### 1. Base de données

```bash
createdb doxa_dev
psql -d doxa_dev -v ON_ERROR_STOP=1 -f backend/tests/schema_from_erd.sql
```

Le backend ne crée aucune table : le schéma est chargé une seule fois à la main, en attendant le DDL officiel du coéquipier BD.

#### 2. Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate           # Windows : .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
```

Éditer `backend/.env` :

| Variable | Valeur en local |
|---|---|
| `DATABASE_URL` | `postgresql+psycopg:///doxa_dev` (PostgreSQL local, socket) ou `postgresql+psycopg://USER:MOT_DE_PASSE@localhost:5432/doxa_dev` |
| `JWT_SECRET_KEY` | une clé aléatoire : `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `CORS_ORIGINS` | `http://localhost:5173` |

Démarrer l'API :

```bash
uvicorn app.main:app --reload --port 8000
```

Vérifier : http://localhost:8000/health doit répondre `{"status":"ok","database":"ok"}`. La documentation interactive est sur http://localhost:8000/docs.

Remplir la base (dans un second terminal, toujours dans `backend/` avec l'environnement activé) :

```bash
python -m scripts.seed_dev                                          # un compte par rôle du personnel
python -m scripts.seed_demo_data --base-url http://localhost:8000   # données de démo complètes (API démarrée)
```

Les mots de passe de démonstration sont indiqués dans [backend/README.md](backend/README.md). Ils sont réservés au développement local : ne jamais les utiliser sur un déploiement accessible publiquement.

#### 3. Frontend branché sur l'API locale

Créer `frontend/.env.local` :

```bash
VITE_API_BASE_URL=http://localhost:8000
```

puis :

```bash
cd frontend
npm install
npm run dev
```

Ouvrir **http://localhost:5173**. Pour revenir à l'API Render (option A), supprimer `VITE_API_BASE_URL` de `frontend/.env.local` puis relancer `npm run dev`.

---

### Option C — Backend avec Docker

```bash
cd backend
cp .env.example .env        # renseigner au minimum POSTGRES_PASSWORD et JWT_SECRET_KEY
docker compose up -d --build
docker compose exec -T db psql -U doxa -d doxa_dev -v ON_ERROR_STOP=1 --single-transaction < tests/schema_from_erd.sql
docker compose exec -T api python scripts/seed_dev.py
```

L'API écoute sur le port `API_PORT` du fichier `.env` (8000 par défaut) et PostgreSQL sur `DB_PORT` (5433 par défaut). Brancher ensuite le frontend comme à l'étape B.3, avec `VITE_API_BASE_URL=http://localhost:<API_PORT>`. Arrêter : `docker compose down` (les données sont conservées dans un volume).

### D — Recherche dans les CV par l'IA (optionnel)

La page **CV Search** (DRH, recruteur) interroge le moteur de l'équipe IA par l'intermédiaire d'un petit service local. Le service IA tourne sur votre machine (option B) ; il ne tourne pas sur Render. Guide complet : [agentic-ai/doxa_bridge/README.md](agentic-ai/doxa_bridge/README.md).

```bash
# 1. Service IA (dépendances de l'équipe IA : PyTorch, sentence-transformers… ~2 Go)
cd agentic-ai
python3 -m venv .venv-ai && source .venv-ai/bin/activate
pip install -r agentic-ai_equipe3_TC/requirements.txt
export DOXA_AI_SERVICE_TOKEN="$(python3 -c 'import secrets; print(secrets.token_urlsafe(32))')"
echo "$DOXA_AI_SERVICE_TOKEN"        # à recopier dans backend/.env (AI_SERVICE_TOKEN)
python doxa_bridge/cv_search_service.py --port 8100

# 2. backend/.env, puis redémarrer l'API
AI_SERVICE_URL=http://127.0.0.1:8100
AI_SERVICE_TOKEN=<la même valeur que DOXA_AI_SERVICE_TOKEN>
```

Le fichier `agentic-ai/agentic-ai_equipe3_TC/.env` de l'équipe IA doit contenir la clé du LLM (`ETIC_API_KEY`, `QWEN_MODEL`, `QWEN_BASE_URL`). Sans service IA, la page affiche « service not reachable » (HTTP 503), et le reste de l'application fonctionne normalement.

---

## Commandes utiles

| Où | Commande | Effet |
|---|---|---|
| `frontend/` | `npm run dev` | serveur de développement (http://localhost:5173) |
| `frontend/` | `npx tsc --noEmit -p tsconfig.app.json` | vérification TypeScript (`npm run typecheck` ne vérifie rien : le `tsconfig.json` racine ne liste aucun fichier) |
| `frontend/` | `npm run build` | build de production dans `frontend/dist/` |
| `backend/` | `uvicorn app.main:app --reload --port 8000` | API en développement |
| `backend/` | `python -m pytest -q` | tests automatisés (base isolée `doxa_test`, voir ci-dessous) |

Tests backend : créer une fois une base dédiée (`createdb doxa_test`), puis définir `TEST_DATABASE_URL=postgresql+psycopg:///doxa_test` dans `backend/.env`. Le nom doit finir par `_test` : les tables de cette base sont recréées à chaque exécution.

## Problèmes fréquents

| Symptôme | Cause probable | Solution |
|---|---|---|
| `Network error` ou erreur CORS dans le navigateur (option B) | `CORS_ORIGINS` absent de `backend/.env` | ajouter `CORS_ORIGINS=http://localhost:5173` et redémarrer l'API |
| `relation "users" does not exist` | schéma non chargé | relancer la commande `psql … -f backend/tests/schema_from_erd.sql` |
| Connexion impossible avec un compte de démo | base vide | lancer `python -m scripts.seed_dev` (et `seed_demo_data`) |
| Le port 5173 est déjà utilisé | un autre `npm run dev` tourne | l'arrêter, ou lire dans le terminal le port proposé par Vite |
| CV Search : « service not reachable » (503) | service IA arrêté, ou `AI_SERVICE_URL`/`AI_SERVICE_TOKEN` absents de `backend/.env` | suivre l'option D |
| Téléchargement d'un CV : `FILE_MISSING` | fichier perdu par le disque éphémère de Render | redéposer le document ; correction prévue côté stockage |

---

## Documentation

- [Backend : installation détaillée, tests, Bruno](backend/README.md)
- [PRD — exigences produit](PRD.md)
- [Index de la documentation](docs/README.md)
- [Contrat API (Frontend, IA)](docs/API-CONTRACT.md)
- [Instructions Claude Code (CLAUDE.md)](CLAUDE.md)
