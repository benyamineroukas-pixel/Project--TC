# Audit technique initial — performance, fiabilité, sécurité (backend DOXA)

> **Statut : 🟠 audit (phase 1 et phase 7) — aucune modification de code ni de schéma.**
> Date : 2026-12-22. Toutes les mesures ci-dessous ont été **réellement exécutées** ; les commandes sont listées en annexe.
> ⚠️ Ce document décrit des vulnérabilités **actives** sur le déploiement Render. Ne pas le diffuser hors de l'équipe avant correction des points critiques.

## 0. Résumé pour décider

| Domaine | Constat principal | Gravité |
|---|---|---|
| Sécurité | Le déploiement Render utilise la **clé JWT par défaut du code** : n'importe qui peut fabriquer un jeton valide pour n'importe quel compte (vérifié : jeton forgé accepté comme DRH) | 🔴 Critique |
| Sécurité | Les mots de passe des comptes de démonstration (DRH compris) sont dans des fichiers **publiés sur un dépôt GitHub public**, et ces comptes existent sur Render | 🔴 Critique |
| Sécurité | Pas de limitation de débit sur `/auth/login` ; énumération des comptes par le temps de réponse (113 ms vs 1 606 ms) | 🟠 Élevée / 🟡 Moyenne |
| Base de données | Aucun index secondaire hors clés primaires/uniques : toutes les listes font des *seq scans*. Négligeable aujourd'hui (≈ 50 lignes), coûteux à volume réaliste ; **15 index** proposés, mesurés (jusqu'à ×4 600) | 🟡 Moyenne |
| Performance | Lecture p95 **< 210 ms** en séquentiel ; **908 ms** à 10 clients simultanés : limite = instance Render (CPU, 1 processus), pas les requêtes | 🟡 Moyenne |
| Idempotence | Doublons possibles sur demandes, candidats, documents, entretiens, scores IA, décisions concurrentes | 🟡 Moyenne |
| Fiabilité | Stockage des CV sur disque **éphémère** Render (fichiers déjà perdus : `FILE_MISSING`) ; aucun journal applicatif | 🟠 Élevée |
| Assistant IA CV | **Aucune donnée exploitable** aujourd'hui : le texte des CV n'est jamais extrait ni stocké, `agentic-ai/` est vide, aucun fournisseur IA configuré | — (prérequis) |

**Actions immédiates côté équipe (aucun code requis)** : définir `JWT_SECRET_KEY` sur Render (valeur aléatoire longue), changer les mots de passe des comptes de démonstration sur Render (ou les désactiver), vérifier le compte DRH ajouté à 05:52 (voir §7.3).

---

## 1. Architecture existante (constat)

- **Monolithe modulaire FastAPI** conforme à CLAUDE.md : 16 modules (`auth`, `users`, `structures`, `recruitment_requests`, `job_postings`, `candidates`, `documents`, `applications`, `matching`, `interviews`, `evaluations`, `decisions`, `employees`, `notifications`, `audit`), couches `router → schemas → service → models`, ≈ 5 400 lignes.
- **Autorisation** centralisée dans `app/core/access.py` (fonctions `*_scope` appliquées en SQL) : une ressource hors périmètre renvoie 404. Le rôle est **relu en base à chaque requête** (pas celui du jeton) : un changement de rôle ou une désactivation s'applique immédiatement. ✅
- **Transactions** : un `commit` par opération métier dans le service de premier niveau ; audit dans la même transaction. ✅
- **Pagination** `page/size` (max 100) sur toutes les collections, avec total. ✅
- **Chargements groupés** déjà en place (`_with_candidates`, classement IA par `DISTINCT ON`, synthèse par jointures) : **aucun N+1 significatif trouvé** dans les listes.
- **Schéma** : il n'y a **pas d'Alembic** dans le dépôt. Le README backend indique que *le schéma appartient au coéquipier BD et que le backend ne crée ni ne modifie aucune table* ; les tests utilisent `tests/schema_from_erd.sql`. Cela **contredit l'ADR-003** (« SQLModel + Alembic ») : incohérence documentaire à trancher (❓ question ouverte, §9).

## 2. Base de données — index et requêtes

### 2.1 Méthode

Le volume réel (≈ 50 lignes par table) ne permet aucune conclusion. Une base locale isolée **`doxa_perf_test`** a été créée avec le DDL de test et un volume **fictif** réaliste (≈ 2,6 M lignes : 1 M `audit_logs`, 500 k `notifications`, 250 k scores IA, 200 k candidatures, 100 k candidats, 150 k documents, 40 k entretiens…). Les 25 requêtes chaudes ont été réécrites **à l'identique du SQL généré par les services**, puis mesurées par `EXPLAIN (ANALYZE, BUFFERS)` (médiane de 5 exécutions), avant et après ajout des index. Aucun index n'a été ajouté ailleurs que dans cette base jetable.

### 2.2 Résultats (avant → après)

| Requête (service d'origine) | Avant | Après | Index utilisé |
|---|---:|---:|---|
| Candidatures d'une offre, page 1 (`list_applications`) | 3,69 ms | 0,007 ms | `ix_applications_posting_applied` |
| Total pour la pagination (même filtre) | 3,69 ms | 0,006 ms | idem (index only) |
| Candidatures par statut, page DRH | 5,49 ms | 0,011 ms | `ix_applications_status_applied` |
| Périmètre manager (EXISTS offre → demande) | 7,19 ms | 0,77 ms | `ix_recruitment_requests_manager_created` |
| Fiche du compte candidat `lower(email)` (**chaque requête candidat**) | 12,30 ms | 0,008 ms | `ix_candidates_lower_email` |
| Documents d'un candidat | 2,81 ms | 0,004 ms | `ix_documents_candidate_created` |
| Dernier score IA d'une candidature (détail, synthèse) | 4,05 ms | 0,002 ms | `ix_match_assessments_app_created` |
| Classement IA d'une offre (`DISTINCT ON`) | 10,41 ms | 0,050 ms | 2 index ci-dessus |
| Entretiens d'une candidature | 0,77 ms | 0,003 ms | `ix_interviews_application` |
| Entretiens d'un évaluateur (30 affectations) | — | 0,048 ms | `ix_interview_evaluators_evaluator` |
| Critères d'une offre / offre verrouillée ? | 0,52 / 0,42 ms | 0,005 / 0,004 ms | `ix_job_criteria_posting`, `ix_criterion_scores_criterion` |
| Demandes d'un manager | 0,10 ms | 0,005 ms | `ix_recruitment_requests_manager_created` |
| Dernière décision d'une candidature | 0,80 ms | 0,003 ms | `ix_decisions_application_decided` |
| Journal d'audit, page 1 | 23,11 ms | 0,005 ms | `ix_audit_logs_created` |
| Journal d'audit d'une entité | 16,16 ms | 0,005 ms | `ix_audit_logs_entity` |
| Notifications d'un utilisateur (page / total) | 6,25 / 6,03 ms | 0,007 / 0,052 ms | `ix_notifications_recipient_created` |
| Recherche candidats `ILIKE '%terme%'` | 26–44 ms | **inchangé** | (voir 2.4) |
| Total exact du journal d'audit (1 M lignes) | 18,7 ms | **inchangé** | (voir 2.4) |

Mesures sur un Mac M-series, données en cache : sur l'instance PostgreSQL Render (CPU et RAM réduits), les *seq scans* seront plusieurs fois plus lents. Les écarts ne comptent qu'à partir de dizaines de milliers de lignes.

### 2.3 Index proposés (🟡 proposé — non appliqués)

```sql
CREATE INDEX ix_applications_posting_applied        ON applications (job_posting_id, applied_at DESC, id);
CREATE INDEX ix_applications_status_applied         ON applications (status, applied_at DESC);
CREATE INDEX ix_candidates_lower_email              ON candidates (lower(email));
CREATE INDEX ix_documents_candidate_created         ON documents (candidate_id, created_at DESC);
CREATE INDEX ix_match_assessments_app_created       ON application_match_assessments (application_id, created_at DESC);
CREATE INDEX ix_interviews_application              ON interviews (application_id);
CREATE INDEX ix_interview_evaluators_evaluator      ON interview_evaluators (evaluator_id);
CREATE INDEX ix_job_criteria_posting                ON job_criteria (job_posting_id);
CREATE INDEX ix_criterion_scores_criterion          ON criterion_scores (criterion_id);
CREATE INDEX ix_job_postings_request                ON job_postings (recruitment_request_id);
CREATE INDEX ix_recruitment_requests_manager_created ON recruitment_requests (manager_id, created_at DESC);
CREATE INDEX ix_decisions_application_decided       ON decisions (application_id, decided_at DESC);
CREATE INDEX ix_audit_logs_created                  ON audit_logs (created_at DESC);
CREATE INDEX ix_audit_logs_entity                   ON audit_logs (entity_type, entity_id, created_at DESC);
CREATE INDEX ix_notifications_recipient_created     ON notifications (recipient_id, created_at DESC);
```

Choix volontaires :
- **Non retenus** (tables petites, gain nul mesuré) : statut des demandes (0,20 ms), décisions en attente (0,69 ms), `users.role`, `structures.parent_structure_id`.
- **Pas de doublon** : `applications.candidate_id` est déjà couvert par `UNIQUE (candidate_id, job_posting_id)` ; `evaluations.interview_id` et `criterion_scores.application_id` par leurs contraintes uniques ; `interview_evaluators.interview_id` par la clé primaire.
- **Coût en écriture mesuré** : les 2 index d'audit ajoutent ≈ **10 µs par action métier** (une ligne d'audit par action). Taille totale des 15 index à ce volume : ≈ 150 Mo, dont 79 Mo pour l'audit.
- En production, créer avec `CREATE INDEX CONCURRENTLY` (pas de verrou d'écriture).

### 2.4 Points non résolus par un index

- **Recherche plein texte des candidats** : `ILIKE '%x%'` sur 3 colonnes ne peut pas utiliser un B-tree. Un index **GIN trigramme** (`pg_trgm`) sur une expression concaténée a été mesuré : **44 ms → 0,62 ms** (4,6 Mo), mais il exige l'extension `pg_trgm` (accord du propriétaire de la base) **et** une réécriture de la requête en une seule expression. 🟡 proposé.
- **Totaux exacts** (`count(*)`) sur les grandes tables (audit, notifications) : coût linéaire inévitable (19 ms pour 1 M lignes). Pistes : total estimé ou pagination par curseur pour le journal d'audit uniquement — changement de contrat API, donc 🟡 proposé, non prioritaire.
- **Contraintes manquantes** (à valider avec le coéquipier BD) : `candidates.email` non unique alors que la propriété d'un dossier candidat repose sur l'email (§7.2) ; pas de `CHECK` sur les statuts (`applications.status`, `interviews.status`…), contrairement à `users.role`.

## 3. Performance de l'API

### 3.1 Environnement et charge

Déploiement Render actuel (`project-tc.onrender.com`, une instance, un processus uvicorn, PostgreSQL Render), données de démonstration (≈ 50 lignes par table). Client : ce poste, via Internet (aller-retour réseau ≈ 110 ms, mesuré sur `/health`).

### 3.2 Séquentiel (30 requêtes par endpoint)

| Endpoint | p50 | p95 | p99 |
|---|---:|---:|---:|
| `GET /health` (référence réseau) | 109 | 135 | 199 |
| `GET /auth/me` | 109 | 131 | 141 |
| `GET /recruitment-requests` | 117 | 128 | 130 |
| `GET /job-postings` / détail | 114 / 123 | 130 / 140 | 136 / 246 |
| `GET /applications` / détail | 119 / 117 | 138 / 196 | 195 / 326 |
| `GET /candidates?search=` | 109 | 127 | 130 |
| `GET /interviews` | 117 | 155 | 392 |
| `GET /decisions` (manager) | 110 | 141 | 160 |
| `GET /job-postings/{id}/match-ranking` | 113 | 127 | 486 |
| `GET /applications/{id}/synthesis` | 122 | 150 | 157 |
| `GET /audit-logs` | 128 | 140 | 142 |
| `GET /notifications/me` | 124 | 201 | 274 |
| `GET /users` | 116 | 150 | 172 |
| `POST /auth/login` | 1 600 | — | 1 638 (max) |

(en ms) Le temps serveur (p50 − réseau) est de 0 à 20 ms : **l'objectif p95 < 500 ms est atteint en lecture séquentielle**.

### 3.3 Concurrence (120 requêtes mélangées sur 6 listes)

| Clients simultanés | Débit | p50 | p95 | p99 | Erreurs |
|---:|---:|---:|---:|---:|---:|
| 5 | 18,3 req/s | 290 ms | 393 ms | 403 ms | 0 |
| 10 | 16,0 req/s | 600 ms | **908 ms** | 1 082 ms | 0 |

Le débit plafonne à ≈ 16–18 req/s quel que soit le parallélisme : le goulot est **l'instance** (CPU et un seul processus Python ; les endpoints synchrones partagent le pool de threads et le pool de connexions par défaut de 5 + 10). Avec si peu de données, les index n'y changent rien. Leviers, par ordre de rapport effort/gain : plusieurs workers uvicorn (`--workers`, si la RAM de l'instance le permet), instance plus puissante, puis profilage (sérialisation Pydantic) avant tout cache. **Redis n'est pas justifié** à ce stade.

### 3.4 Connexion (`/auth/login` ≈ 1,6 s)

Argon2id (64 Mio, t=3, p=4) sur un CPU Render réduit. C'est voulu (résistance au cassage) ; ne pas l'affaiblir. En revanche, 64 Mio par tentative font de `/auth/login` un **vecteur de saturation mémoire** sans limitation de débit (§7).

## 4. Idempotence et fiabilité des transactions

| Opération | Protection actuelle | Doublon possible ? |
|---|---|---|
| `POST /applications` | contrôle préalable + `UNIQUE (candidate_id, job_posting_id)` → 409 | Non |
| `POST /interviews/{id}/evaluations`, scores par critère | contraintes uniques → 409 | Non |
| `POST /recruitment-requests` | aucune | **Oui** (double clic = 2 demandes) |
| `POST /candidates` | aucune (email non unique) | **Oui** |
| `POST /documents` (upload) | aucune | **Oui** (fichier stocké 2 fois) |
| `POST /interviews` | aucune | **Oui** (2 convocations, 2 notifications) |
| `POST /applications/{id}/match-assessments` | aucune (historique) | **Oui** (agent IA relancé) |
| `POST /applications/{id}/decisions` | refus si décision finale ; sinon aucune | **Oui** en concurrence (2 décisions en attente, 2 notifications) |
| Approbation d'embauche (postes ouverts) | comptage sans verrou de ligne | **Dépassement possible** du nombre de postes en concurrence |

Proposition (🟡, nécessite une nouvelle table donc l'accord BD) : en-tête optionnel `Idempotency-Key` sur ces POST, table `idempotency_keys (user_id, key, operation, request_hash, status, response_code, response_body, created_at, expires_at, UNIQUE(user_id, key))`, insertion « en cours » dans la même transaction que l'opération (la contrainte unique bloque l'exécution concurrente), réponse rejouée à l'identique, 422 si même clé avec un corps différent, expiration 24 h. Pour le dépassement de postes : `SELECT … FOR UPDATE` sur la demande de recrutement au moment de l'approbation (correctif de code, sans changement de schéma).

## 5. Assistant IA de recherche de CV — faisabilité

Constat : **le texte des CV n'existe nulle part en base**. `documents` ne stocke que des métadonnées et un chemin de fichier ; les fichiers eux-mêmes ont déjà été perdus sur Render (disque éphémère). `agentic-ai/` est vide et aucun fournisseur IA n'est configuré. Les seules données textuelles exploitables sont les fiches candidats (nom, email), les offres, critères et compétences, et les scores IA historiques.

Prérequis avant tout assistant (chacun requiert un accord, CLAUDE.md règle 4) :
1. **Stockage durable des fichiers** (objet S3/R2 ou disque persistant Render) — sinon rien à indexer.
2. **Extraction du texte** à l'upload (nouvelle dépendance, ex. `pypdf` ; `.docx` en plus) et **colonne ou table** pour le texte + `tsvector` + index GIN (changement de schéma).
3. **Fournisseur IA** (clé API en variable d'environnement, dépendance SDK ou appel HTTP via `httpx` déjà présent) — uniquement pour transformer la demande en critères structurés ; la recherche et le filtrage des droits restent en SQL, appliqués avec le périmètre `application_scope`/`document_scope` de l'utilisateur connecté.
4. **Rôles éligibles** à décider (RECRUITER, HR ; MANAGER limité à ses demandes ? évaluateurs ?). CANDIDATE et EMPLOYEE exclus côté backend (`require_roles`).
5. **Emplacement UI** : il n'existe pas de page « profil » pour le personnel (seul le portail candidat en a une).

Les embeddings / base vectorielle ne sont **pas** justifiés tant que la recherche plein texte PostgreSQL + critères structurés n'a pas été mesurée sur de vrais CV.

## 6. Bonnes pratiques — état

| Thème | État |
|---|---|
| Hachage | ✅ Argon2id, m=64 Mio, t=3, p=4, sel 16 o (valeurs RFC 9106). Pas de `check_needs_rehash` à la connexion (🟢 faible) |
| Jetons | 🟠 Accès 60 min, **pas de jeton de rafraîchissement**, pas de révocation au changement / à la réinitialisation du mot de passe (la désactivation, elle, est immédiate ✅). Jeton stocké en `localStorage` côté frontend (exposé en cas de XSS) |
| Validation | ✅ Pydantic partout (longueurs, bornes, emails, dates futures avec fuseau) ; SQL paramétré via SQLAlchemy, pas de SQL brut concaténé |
| Uploads | ✅ liste blanche d'extensions, taille max en flux, nom assaini, protection `../`, MIME déduit côté serveur, téléchargement en pièce jointe. 🟢 Pas de vérification du contenu (signature binaire) |
| CORS | 🟡 Le code ignore la liste `CORS_ORIGINS` et autorise `*` dès qu'une origine est configurée (avec `allow_credentials=True`). Sur Render, `CORS_ORIGINS` n'est pas défini : CORS inactif (préflight 405) — un frontend déployé sur un autre domaine sera bloqué |
| Erreurs | ✅ format uniforme pour les erreurs métier / validation / intégrité. 🟡 Pas de gestionnaire générique : une exception imprévue renvoie un 500 en texte brut, sans journal |
| Journalisation / observabilité | 🟠 **Aucun `logging`** dans l'application : pas de trace des 500, des temps de réponse ni des échecs de connexion |
| Santé | ✅ `/health` avec test BD ; ✅ conteneur non root avec `HEALTHCHECK` |
| Pool BD | 🟢 Valeurs par défaut (5 + 10, `pool_pre_ping`) — à ajuster avec le nombre de workers |
| Stockage | 🟠 Disque local éphémère sur Render : perte de fichiers à chaque redéploiement (déjà constatée) |
| Documentation API | ✅ OpenAPI complète ; 🟢 `/docs`, `/redoc`, `/openapi.json` publics en production |
| En-têtes de sécurité | 🟢 HSTS, `X-Content-Type-Options`, `X-Frame-Options` absents (API JSON derrière Cloudflare : impact faible) |

## 7. Audit de sécurité et des comptes

### 7.1 Constats

| # | Gravité | Constat (vérifié) | Impact | Remédiation |
|---|---|---|---|---|
| S1 | 🔴 Critique | `JWT_SECRET_KEY` non défini sur Render : la valeur par défaut du code (publique) est utilisée. Un jeton signé avec elle pour l'id de la DRH a été **accepté** (`GET /auth/me` → 200) | Usurpation de **n'importe quel compte, sans mot de passe** | Définir immédiatement une clé aléatoire (≥ 48 o) sur Render ; faire **refuser le démarrage** de l'API si la clé par défaut est utilisée hors développement |
| S2 | 🔴 Critique | Mots de passe des comptes de démo dans `README.md`, `FRONTEND-INTEGRATION-GUIDE.md`, `bruno/environments/local.bru`, scripts de seed — **poussés sur un dépôt GitHub public** ; ces comptes (DRH compris) sont actifs sur Render | Prise de contrôle du déploiement par toute personne lisant le dépôt | Changer les mots de passe sur Render ou désactiver ces comptes ; ne plus semer de comptes à mot de passe connu sur un environnement accessible publiquement ; ne pas réécrire l'historique Git sans accord |
| S3 | 🟠 Élevée | Aucune limitation de débit sur `/auth/login` (12 échecs rapides → 12 × 401) | Force brute ; chaque tentative coûte 64 Mio et ≈ 1,5 s CPU → **déni de service** facile de la petite instance | Limiteur par IP + par email (fenêtre glissante) ; verrouillage temporaire progressif |
| S4 | 🟠 Élevée | Fichiers des CV sur disque éphémère | Perte de données | Stockage objet ou disque persistant |
| S5 | 🟡 Moyenne | Énumération des comptes : email inconnu 113 ms, email connu + mauvais mot de passe 1 606 ms | Liste des comptes existants | Vérifier un hash factice quand l'email est inconnu (temps constant) |
| S6 | 🟡 Moyenne | `GET /applications/{id}` renvoie `latest_match_score` (score IA) au **candidat lui-même** (vérifié : 80,5) | Fuite d'une donnée interne d'aide à la décision | Ne pas exposer ce champ aux rôles CANDIDATE/EMPLOYEE |
| S7 | 🟡 Moyenne | Pas de révocation des jetons au changement / à la réinitialisation du mot de passe ; pas de jeton de rafraîchissement | Un jeton volé reste valable jusqu'à 60 min après réinitialisation | Champ `password_changed_at` (ou version de jeton) comparé à `iat` ; jetons de rafraîchissement en rotation (nouvelle table) |
| S8 | 🟡 Moyenne | La propriété d'un dossier candidat repose sur l'email, non unique : un recruteur peut créer une nouvelle fiche avec l'email d'un compte candidat existant, qui en voit alors les candidatures et documents | Rattachement erroné de données personnelles (acteur interne) | Refuser à la création une fiche dont l'email appartient déjà à un compte CANDIDATE/EMPLOYEE (comme le fait déjà la modification), ou `UNIQUE` sur l'email |
| S9 | 🟡 Moyenne | CORS : `allow_origins=["*"]` + `allow_credentials=True` dès qu'une origine est configurée | Configuration trompeuse ; tout site pourrait appeler l'API depuis un navigateur | Utiliser `settings.cors_origin_list` |
| S10 | 🟡 Moyenne | Compte DRH supplémentaire (§7.3) créé à 05:52 par le compte DRH de démonstration, avec une adresse personnelle réelle | Compte privilégié à l'origine non confirmée (mot de passe DRH public) ; donnée personnelle réelle dans une base de démo | Confirmer avec l'équipe ; sinon le désactiver |
| S11 | 🟢 Faible | Les 7 comptes du seed de développement partagent **le même hash** (même sel) | Un lecteur de la base voit qu'ils partagent un mot de passe | Hacher chaque compte séparément dans `seed_dev.py` |
| S12 | 🟢 Faible | `GET /users` ouvert au recruteur et à l'évaluateur interne pour **tous** les rôles | Annuaire complet (emails) accessible à ces rôles | Restreindre au rôle `OPERATIONAL_EVALUATOR` pour l'évaluateur interne |
| S13 | 🟢 Faible | Pas de journal des échecs de connexion ni des 500 | Pas de détection d'attaque | Journalisation structurée |
| S14 | ℹ️ Info | `alg=none` refusé ✅ ; rôle relu en base ✅ ; ressources hors périmètre → 404 ✅ (couvert par les tests) ; aucun secret ni `.env` versionné ✅ | — | — |

### 7.2 Algorithme de stockage des mots de passe

Tous les chemins d'écriture de `password_hash` passent par `hash_password` (argon2-cffi 25.1, `PasswordHasher()` par défaut) : création de compte, réinitialisation, compte candidat, compte employé (hash aléatoire inutilisable), seed. Format stocké attendu : `$argon2id$v=19$m=65536,t=3,p=4$…` — **sûr**. Vérification compte par compte : elle exige une lecture de la base que l'API ne permet pas ; requête en lecture seule qui **ne renvoie aucun hash**, seulement ses paramètres :

```sql
SELECT id, split_part(password_hash, '$', 2) AS algo, split_part(password_hash, '$', 4) AS params,
       password_hash IS NOT NULL AS has_hash
FROM users ORDER BY role, email;
```

### 7.3 Inventaire des comptes (Render, 2026-12-22)

12 comptes, tous actifs, aucun email en double, aucun rôle manquant (contrainte `CHECK`). Le schéma ne rattache **pas** les utilisateurs à une structure (le lien passe par les demandes de recrutement) : colonne sans objet. Hash : présent pour tous (colonne `NOT NULL`), algorithme attendu Argon2id (non vérifié ligne à ligne, §7.2).

| ID | Prénom | Nom | Email | Rôle | Actif | Créé (UTC) | Problème |
|---|---|---|---|---|---|---|---|
| `12585abd-bfdc-485b-952d-c3eb64803012` | Samira | DRH | drh@dev.doxa.dz | HR | oui | 2026-12-22 04:26 | S2 (mot de passe public) |
| `153ccf67-6f57-471b-b8b2-1dba7ea38da6` | anes | bendjelloul | a\*\*\*@gmail.com (masqué) | HR | oui | 2026-12-22 05:52 | S10 (origine à confirmer, adresse réelle) |
| `dae9db43-b846-496f-ac82-f744637ed118` | Nassim | Manager | manager@dev.doxa.dz | MANAGER | oui | 2026-12-22 04:26 | S2 |
| `13534b8a-47ec-43ed-b62c-b1b17d4ff81f` | Karim | Manager2 | manager2@dev.doxa.dz | MANAGER | oui | 2026-12-22 04:26 | S2 |
| `43f6d57a-b021-48c7-9248-dd4478ab9f57` | Inès | Recruteuse | recruiter@dev.doxa.dz | RECRUITER | oui | 2026-12-22 04:26 | S2 |
| `daa37913-9273-49af-91c2-3b552e588e35` | Yacine | EvalInterne | internal@dev.doxa.dz | INTERNAL_EVALUATOR | oui | 2026-12-22 04:26 | S2 |
| `293b8043-3aaa-4f35-afcd-73fb6f308fb9` | Mehdi | Evaluateur | evaluator@dev.doxa.dz | OPERATIONAL_EVALUATOR | oui | 2026-12-22 04:26 | S2 |
| `50662b06-327b-4651-abf4-6d946b1f9e17` | Lina | Evaluatrice2 | evaluator2@dev.doxa.dz | OPERATIONAL_EVALUATOR | oui | 2026-12-22 04:26 | S2 |
| `6640ef74-ce70-4c07-b5ee-e9e3536e6712` | Lydia | Cherif | lydia.cherif@example.com | CANDIDATE | oui | 2026-12-22 04:26 | S2 |
| `7b49e982-a12f-4d33-a9eb-273980186258` | Farid | Bouzid | farid.bouzid@example.com | CANDIDATE | oui | 2026-12-22 04:26 | S2 |
| `f0eed383-84d9-4a2e-8559-422720d8eeaf` | Amine | Benali | amine.benali@example.com | EMPLOYEE | oui | 2026-12-22 04:26 | S2 |
| `5f20f75e-a346-4a92-aecb-308e18ef5648` | Sara | Haddad | sara.haddad@example.com | EMPLOYEE | oui | 2026-12-22 04:26 | S2 |

Journal d'audit du compte `153ccf67…` : `user.created` puis `user.updated` par « Samira DRH » à 05:52 ; aucune action effectuée par ce compte depuis.

## 8. Tests — référence avant modifications

`pytest` sur la base isolée `doxa_test` : **121 passed in 8,56 s** (aucun échec). Aucune modification de code n'a été faite pendant cet audit.

## 9. Plan proposé et décisions attendues

| Lot | Contenu | Changement d'architecture ? |
|---|---|---|
| **L0 — urgent, opérationnel** | S1, S2, S10 sur Render (variables d'environnement, mots de passe) | Non — action de l'équipe |
| **L1 — correctifs de code sûrs** | Démarrage refusé avec la clé JWT par défaut hors dev ; CORS sur la liste configurée ; temps constant à la connexion (S5) ; masquage du score IA pour les candidats (S6) ; refus d'email de compte existant à la création de candidat (S8) ; gestionnaire 500 + journalisation structurée et temps de réponse ; verrou `FOR UPDATE` sur les postes ; tests associés | Non (pas de schéma, pas de dépendance ; S6 modifie une réponse pour 2 rôles, à noter au contrat) |
| **L2 — index** | Les 15 index du §2.3 (+ `pg_trgm` en option) | **Oui** : schéma — porteur à choisir (❓ Q1) |
| **L3 — limitation de débit** | Limiteur en mémoire sans dépendance (suffisant avec 1 processus) ou `slowapi` | Dépendance éventuelle (❓ Q3) |
| **L4 — idempotence** | §4 | **Oui** : nouvelle table + en-tête dans le contrat |
| **L5 — jetons** | Révocation au changement de mot de passe, jetons de rafraîchissement | **Oui** : schéma + contrat |
| **L6 — assistant IA CV** | §5 | **Oui** : stockage, dépendances, schéma, fournisseur IA (❓ Q2) |

Questions ouvertes :
- **Q1** — Le backend introduit-il Alembic (conforme à l'ADR-003) ou livre-t-on des scripts SQL relus au coéquipier BD (conforme au README actuel) ?
- **Q2** — Assistant IA : quel fournisseur et qui fournit la clé ? Quels rôles ? Où l'afficher (pas de page profil pour le personnel) ? Stockage durable des CV disponible ?
- **Q3** — Limitation de débit : implémentation maison sans dépendance, ou `slowapi` (nouvelle dépendance) ?

## Annexe — commandes exécutées

- `pytest -q` avec `TEST_DATABASE_URL=postgresql+psycopg:///doxa_test` → 121 passed.
- Base jetable locale : `createdb doxa_perf_test` ; DDL `tests/schema_from_erd.sql` ; volume fictif `perf/load_volume.sql` (17 s) ; mesures `perf/explain_bench.py before|after`, `perf/followup.py` (scripts hors dépôt, dans le dossier temporaire de session).
- Render, lecture seule : `perf/bench_render.py 30` (séquentiel), `perf/bench_concurrent.py` (5 et 10 clients, 120 requêtes), `perf/sec_live.py` (jeton forgé sur `GET /auth/me`, préflight CORS, minutage de connexion, 12 échecs de connexion, docs publiques, en-têtes), `perf/inventory.py` et `perf/who_created.py` (API DRH, champs sûrs uniquement).
- Aucune écriture sur Render en dehors de 12 tentatives de connexion refusées et des connexions de mesure ; aucun hash, secret ou mot de passe n'a été lu ni affiché.
