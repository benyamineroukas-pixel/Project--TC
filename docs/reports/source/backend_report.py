"""Rapport technique DOXA — Backend et base de données (HTML imprimable en PDF)."""

from common import (AMBER, AMBER_INK, BORDER, GREY, INK, LIME, LIME_SOFT, LINE, MUTED, OBSIDIAN, ROSE,
                    ROSE_INK, SKY, SKY_INK, ErdTable, arrow, box, figure, group, label_tag, page, path_arrow,
                    pill, rel, svg, table, text)

DATE = "22 décembre 2026"


# ============================================================ schémas
def d_architecture() -> str:
    b = []
    b.append(group(392, 28, 496, 330, "Render (hébergement cloud)", fill="#f3f9ec", stroke="#9ccf73", ink="#2d5a1e"))
    b.append(box(18, 150, 150, 92, "Navigateur", ["7 rôles métier", "HTTPS"]))
    b.append(box(200, 150, 160, 92, "Frontend DOXA", ["React 19 · TypeScript", "SPA (Vite 6)"], fill=GREY))
    b.append(box(420, 66, 210, 120, "API FastAPI", ["Web Service Render", "uvicorn · Python 3.14", "/api/v1 · 96 routes",
                                                    "JWT HS256 · Argon2"], fill="#ffffff", stroke=OBSIDIAN))
    b.append(box(680, 66, 186, 120, "PostgreSQL", ["base managée Render", "18 tables · UUID", "TIMESTAMPTZ (UTC)"],
                 fill=SKY, stroke="#7fb6d6", ink=SKY_INK))
    b.append(box(420, 232, 210, 92, "Stockage des fichiers", ["disque local (STORAGE_DIR)", "CV, lettres, diplômes"],
                 fill=AMBER, stroke="#e3c27a", ink=AMBER_INK, dashed=True))
    b.append(box(680, 232, 186, 92, "Dépôt GitHub", ["code source", "build + déploiement"], fill="#fff"))
    b.append(box(200, 300, 160, 86, "Service IA « CV »", ["agentic-ai/doxa_bridge", "hors Render"], dashed=True))
    b.append(arrow(168, 196, 200, 196))
    b.append(arrow(360, 180, 420, 140, "HTTPS · JSON · JWT", lx=380, ly=128))
    b.append(arrow(630, 126, 680, 126, "SQL", ly=118))
    b.append(arrow(525, 186, 525, 232, "fichiers", lx=556, ly=214))
    b.append(arrow(680, 278, 632, 278, "déploie", dashed=True, ly=270))
    b.append(arrow(420, 170, 362, 320, "HTTP + jeton de service", dashed=True, lx=330, ly=268))
    return svg(900, 400, "".join(b))


def d_layers() -> str:
    b = []
    steps = [
        ("Requête HTTP", ["Authorization: Bearer <JWT>"], "#fff", INK),
        ("router.py", ["route + schéma d'entrée", "aucune logique métier"], LIME_SOFT, "#1f4313"),
        ("schemas.py", ["Pydantic : XxxCreate / XxxRead", "extra = forbid"], LIME_SOFT, "#1f4313"),
        ("service.py", ["règles R-xx / BR-xx, périmètre", "transaction, audit, notifications"], SKY, SKY_INK),
        ("models.py", ["SQLModel / SQLAlchemy 2.1", "tables (db/models.py)"], AMBER, AMBER_INK),
        ("PostgreSQL", ["contraintes CHECK, UNIQUE, FK"], "#eef0ff", "#2f3a8f"),
    ]
    x, w = 24, 132
    for i, (t, lines, fill, ink) in enumerate(steps):
        bx = x + i * (w + 14)
        b.append(box(bx, 36, w, 92, t, lines, fill=fill, ink=ink, line_size=9.4, title_size=12))
        if i:
            b.append(arrow(bx - 14, 82, bx, 82))
    b.append(group(24, 160, 852, 112, "app/core — transverse (dépendances FastAPI, pas de middleware maison)"))
    cores = [("deps.py", "session, utilisateur, rôles"), ("access.py", "périmètres → 404"),
             ("security.py", "Argon2, JWT"), ("errors.py", "format d'erreur unique"),
             ("pagination.py", "page / size ≤ 100"), ("config.py", "variables d'env.")]
    for i, (t, s) in enumerate(cores):
        b.append(box(40 + i * 138, 196, 126, 60, t, [s], fill="#fff", title_size=11, line_size=9))
    b.append(path_arrow("M310,128 C310,150 300,170 300,196", dashed=True))
    b.append(path_arrow("M600,128 C600,150 320,165 240,196", dashed=True))
    return svg(900, 290, "".join(b))


def d_modules() -> str:
    b = []
    cols = [
        ("Identité", ["auth", "users", "structures"], LIME_SOFT, "#1f4313"),
        ("Besoin & offre", ["recruitment_requests", "job_postings"], SKY, SKY_INK),
        ("Candidatures", ["candidates", "documents", "applications", "matching", "cv_search"], AMBER, AMBER_INK),
        ("Évaluation", ["interviews", "evaluations"], "#eef0ff", "#2f3a8f"),
        ("Décision", ["decisions", "employees"], ROSE, ROSE_INK),
    ]
    for ci, (title, mods, fill, ink) in enumerate(cols):
        x = 18 + ci * 176
        b.append(text(x + 80, 26, title, 12, 700, ink))
        for mi, m in enumerate(mods):
            b.append(box(x, 38 + mi * 40, 160, 32, m, (), fill=fill, ink=ink, title_size=11, rx=8))
    b.append(group(18, 262, 864, 74, "Modules appelés, qui n'appellent jamais les autres"))
    b.append(box(220, 288, 200, 36, "audit", ["record() dans la transaction"], fill="#fff", title_size=11, line_size=9))
    b.append(box(480, 288, 200, 36, "notifications", ["notify() sans commit"], fill="#fff", title_size=11,
                 line_size=9))
    b.append(path_arrow("M450,240 L450,262", dashed=True))
    b.append(label_tag(560, 252, "chaque service de 1er niveau appelle audit (+ notifications)", 9.2))
    return svg(900, 345, "".join(b))


def erd_tables():
    A, B, C, D = 16, 296, 600, 904
    T = {}
    T["structures"] = ErdTable("structures", A, 10, [
        ("id", "uuid", "PK"), ("name", "varchar", ""), ("description", "text", ""),
        ("parent_structure_id", "uuid", "FK"), ("created_at / updated_at", "timestamptz", "")])
    T["recruitment_requests"] = ErdTable("recruitment_requests", A, 120, [
        ("id", "uuid", "PK"), ("structure_id", "uuid", "FK"), ("manager_id → users", "uuid", "FK"),
        ("title", "varchar", ""), ("reason · urgency", "varchar", ""), ("number_of_positions ≥ 1", "int", ""),
        ("contract_type", "varchar", ""), ("desired_start_date", "date", ""), ("status", "varchar", ""),
        ("hr_comment", "text", ""), ("decided_by → users", "uuid", "FK"), ("decision_date", "timestamptz", ""),
        ("need_summary · missions", "text · jsonb", ""), ("experience_level", "varchar", ""),
        ("required_education", "varchar", ""), ("team_context · constraints", "text", ""),
        ("created_at / updated_at", "timestamptz", "")])
    T["job_skills"] = ErdTable("job_skills", A, 410, [
        ("id", "uuid", "PK"), ("recruitment_request_id", "uuid", "FK"), ("name", "varchar", ""),
        ("family (TECHNICAL|BEHAVIORAL)", "varchar", ""), ("category (MUST|NICE)", "varchar", ""),
        ("required_level", "varchar", ""), ("needed_day_one", "bool", ""), ("learnable_after_hiring", "bool", ""),
        ("learning_time · internal_training", "", ""), ("justification", "text", "")])
    T["users"] = ErdTable("users", A, 595, [
        ("id", "uuid", "PK"), ("first_name · last_name", "varchar", ""), ("email (minuscules)", "varchar", "UQ"),
        ("password_hash (Argon2id)", "varchar", ""), ("role (7 valeurs CHECK)", "varchar", ""),
        ("is_active", "bool", ""), ("created_at / updated_at", "timestamptz", "")], color="#2d5a1e")
    T["job_postings"] = ErdTable("job_postings", B, 10, [
        ("id", "uuid", "PK"), ("recruitment_request_id", "uuid", "FK"), ("created_by → users", "uuid", "FK"),
        ("approved_by → users", "uuid", "FK"), ("title", "varchar", ""), ("description · responsibilities", "text", ""),
        ("location · contract_type", "varchar", ""), ("required_documents", "jsonb", ""),
        ("distribution_channels", "jsonb", ""), ("closing_date", "date", ""), ("status · version", "", ""),
        ("ahp_matrix", "jsonb", ""), ("weights_validated_by → users", "uuid", "FK"),
        ("weights_validated_at", "timestamptz", ""), ("created_at / updated_at", "timestamptz", "")])
    T["job_criteria"] = ErdTable("job_criteria", B, 270, [
        ("id", "uuid", "PK"), ("job_posting_id", "uuid", "FK"), ("requirement_id", "uuid", "FK"),
        ("category · value", "text", ""), ("synonyms", "jsonb", ""), ("is_mandatory", "bool", ""),
        ("weight (0..1)", "numeric", ""), ("minimum_level", "varchar", ""), ("min_score (1..5)", "smallint", ""),
        ("created_at / updated_at", "timestamptz", "")])
    T["audit_logs"] = ErdTable("audit_logs", B, 455, [
        ("id", "uuid", "PK"), ("user_id → users", "uuid", "FK"), ("action", "varchar", ""),
        ("entity_type · entity_id", "varchar · uuid", ""), ("details", "jsonb", ""),
        ("created_at", "timestamptz", "")], color="#2d5a1e")
    T["notifications"] = ErdTable("notifications", B, 580, [
        ("id", "uuid", "PK"), ("recipient_id → users", "uuid", "FK"), ("event_type", "varchar(100)", ""),
        ("title · message", "text", ""), ("related_entity_type / _id", "", ""), ("read_at", "timestamptz", ""),
        ("created_at", "timestamptz", "")], color="#2d5a1e")
    T["candidates"] = ErdTable("candidates", C, 10, [
        ("id", "uuid", "PK"), ("first_name · last_name", "varchar", ""), ("email", "varchar", ""),
        ("phone_number", "varchar", ""), ("created_at / updated_at", "timestamptz", "")])
    T["documents"] = ErdTable("documents", C, 120, [
        ("id", "uuid", "PK"), ("candidate_id", "uuid", "FK"), ("application_id", "uuid", "FK"),
        ("document_type (CV|…)", "varchar", ""), ("file_name · mime_type", "varchar", ""),
        ("storage_provider / bucket", "varchar", ""), ("storage_key", "text", ""), ("file_size", "bigint", ""),
        ("created_at", "timestamptz", "")])
    T["applications"] = ErdTable("applications", C, 290, [
        ("id", "uuid", "PK"), ("candidate_id", "uuid", "FK"), ("job_posting_id", "uuid", "FK"),
        ("cv_id", "uuid", "FK"), ("status", "varchar", ""), ("applied_at", "timestamptz", ""),
        ("created_at / updated_at", "timestamptz", ""), ("UNIQUE (candidate_id, job_posting_id)", "", "UQ")])
    T["employees"] = ErdTable("employees", C, 445, [
        ("id", "uuid", "PK"), ("candidate_id", "uuid", "FU"), ("application_id", "uuid", "FU"),
        ("employee_number", "varchar", "UQ"), ("department · job_title", "varchar", ""), ("hire_date", "date", ""),
        ("employment_status", "varchar", ""), ("created_at / updated_at", "timestamptz", "")])
    T["application_match_assessments"] = ErdTable("application_match_assessments", D, 10, [
        ("id", "uuid", "PK"), ("application_id", "uuid", "FK"), ("score", "numeric", ""),
        ("scoring_version", "varchar", ""), ("criteria_snapshot", "jsonb", ""), ("explanation", "jsonb", ""),
        ("created_at", "timestamptz", "")], w=246)
    T["interviews"] = ErdTable("interviews", D, 145, [
        ("id", "uuid", "PK"), ("application_id", "uuid", "FK"), ("scheduled_at", "timestamptz", ""),
        ("location", "varchar", ""), ("status", "varchar", ""), ("notes", "text", ""),
        ("created_at / updated_at", "timestamptz", "")], w=246)
    T["interview_evaluators"] = ErdTable("interview_evaluators", D, 280, [
        ("interview_id", "uuid", "PF"), ("evaluator_id → users", "uuid", "PF")], w=246)
    T["evaluations"] = ErdTable("evaluations", D, 345, [
        ("id", "uuid", "PK"), ("interview_id", "uuid", "FK"), ("evaluator_id → users", "uuid", "FK"),
        ("overall_score · recommendation", "", ""), ("comments", "text", ""), ("submitted_at", "timestamptz", ""),
        ("UNIQUE (interview_id, evaluator_id)", "", "UQ")], w=246)
    T["criterion_scores"] = ErdTable("criterion_scores", D, 480, [
        ("id", "uuid", "PK"), ("application_id", "uuid", "FK"), ("criterion_id", "uuid", "FK"),
        ("author_id → users", "uuid", "FK"), ("score (1..5)", "smallint", ""), ("comment", "text", ""),
        ("UNIQUE (application, criterion, author)", "", "UQ")], w=246)
    T["decisions"] = ErdTable("decisions", D, 615, [
        ("id", "uuid", "PK"), ("application_id", "uuid", "FK"), ("decided_by → users", "uuid", "FK"),
        ("decision (HIRE|REJECT|NO_HIRE)", "varchar", ""), ("reason", "text", ""), ("decided_at", "timestamptz", ""),
        ("manager_approved_by → users", "uuid", "FK"), ("manager_approved_at", "timestamptz", "")], w=246)
    return T


def d_erd() -> str:
    T = erd_tables()
    r = []
    r.append(rel(T["structures"], "parent_structure_id", T["structures"], side="right", offset=12))
    r.append(rel(T["recruitment_requests"], "structure_id", T["structures"], offset=10))
    r.append(rel(T["job_skills"], "recruitment_request_id", T["recruitment_requests"], offset=10))
    r.append(rel(T["job_postings"], "recruitment_request_id", T["recruitment_requests"]))
    r.append(rel(T["job_criteria"], "job_posting_id", T["job_postings"], offset=10))
    r.append(rel(T["job_criteria"], "requirement_id", T["job_skills"]))
    r.append(rel(T["documents"], "candidate_id", T["candidates"], offset=10))
    r.append(rel(T["applications"], "candidate_id", T["candidates"], offset=20))
    r.append(rel(T["applications"], "job_posting_id", T["job_postings"]))
    r.append(rel(T["applications"], "cv_id", T["documents"], side="right", offset=12))
    r.append(rel(T["documents"], "application_id", T["applications"], side="right", offset=22))
    r.append(rel(T["employees"], "candidate_id", T["candidates"], offset=30))
    r.append(rel(T["employees"], "application_id", T["applications"], offset=10))
    for t in ("application_match_assessments", "interviews", "criterion_scores", "decisions"):
        r.append(rel(T[t], "application_id", T["applications"]))
    r.append(rel(T["interview_evaluators"], "interview_id", T["interviews"], offset=10))
    r.append(rel(T["evaluations"], "interview_id", T["interviews"], offset=20))
    r.append(rel(T["criterion_scores"], "criterion_id", T["job_criteria"]))
    body = "".join(r) + "".join(t.render() for t in T.values())
    legend = (text(16, 772, "Légende : PK clé primaire · FK clé étrangère · UQ unicité · « → users » : clé étrangère "
                   "vers users (lien non tracé pour la lisibilité) · ● côté « plusieurs », ▶ côté « un »",
                   10, 400, MUTED, "start")
              + text(16, 788, "Domaines : vert foncé = identité & traçabilité · noir = métier du recrutement",
                     10, 400, MUTED, "start"))
    return svg(1160, 795, body + legend, max_height="160mm")


def d_workflow() -> str:
    steps = [("1", "Demande", "Manager"), ("2", "Examen", "DRH"), ("3", "Offre", "Recruteur"),
             ("4", "Validation · AHP", "DRH"), ("5", "Candidatures", "Recruteur"), ("6", "Présélection", "Recruteur"),
             ("7", "Entretiens", "Coordinateur"), ("8", "Évaluations", "Évaluateurs"),
             ("9", "Décision", "DRH → Manager")]
    b = []
    for i, (n, t, who) in enumerate(steps):
        row, col = divmod(i, 5)
        x = 20 + col * 176 if row == 0 else 20 + (4 - col) * 176 - 0
        if row == 1:
            x = 20 + (3 - col) * 176 + 88
        y = 30 + row * 120
        fill = [LIME_SOFT, SKY, AMBER, "#eef0ff", ROSE][min(i // 2, 4)]
        b.append(f'<rect x="{x}" y="{y}" width="150" height="72" rx="12" fill="{fill}" stroke="{BORDER}"/>')
        b.append(f'<circle cx="{x + 20}" cy="{y + 22}" r="12" fill="{OBSIDIAN}"/>' + text(x + 20, y + 26, n, 11, 700, "#fff"))
        b.append(text(x + 40, y + 27, t, 12, 700, INK, "start"))
        b.append(text(x + 14, y + 52, who, 10.5, 400, MUTED, "start"))
    for i in range(4):
        b.append(arrow(20 + i * 176 + 150, 66, 20 + (i + 1) * 176, 66))
    b.append(path_arrow("M795,102 C795,140 790,150 770,166", ""))
    for col in range(3):
        x2 = 20 + (3 - col) * 176 + 88
        b.append(arrow(x2, 186, x2 - 26, 186))
    b.append(box(20, 268, 860, 40, "Résultat : candidature HIRED → profil employees créé, compte CANDIDATE → EMPLOYEE",
                 (), fill=GREY, title_size=11.5))
    b.append(path_arrow("M196,222 L196,268"))
    return svg(900, 318, "".join(b))


def _sm(states, edges, colors=None, w=440, h=195) -> str:
    b = []
    for name, (x, y, bw) in states.items():
        fill, ink = (colors or {}).get(name, ("#fff", INK))
        b.append(f'<rect x="{x}" y="{y}" width="{bw}" height="30" rx="15" fill="{fill}" stroke="{BORDER}"/>')
        b.append(text(x + bw / 2, y + 19.5, name, 10.4, 700, ink))
    for e in edges:
        b.append(e)
    return svg(w, h, "".join(b))


FINAL_OK = (LIME_SOFT, "#1f4313")
FINAL_KO = (ROSE, ROSE_INK)
MID = (SKY, SKY_INK)


def d_states() -> str:
    req = _sm({"DRAFT": (10, 40, 90), "SUBMITTED": (140, 40, 110), "APPROVED": (300, 6, 104),
               "REJECTED": (300, 74, 104), "NEEDS_CLARIFICATION": (100, 108, 170), "CANCELLED": (10, 160, 100)},
              [arrow(100, 55, 140, 55, "submit", ly=48), arrow(250, 50, 300, 22), arrow(250, 60, 300, 88),
               path_arrow("M200,70 L190,108"), path_arrow("M160,108 L180,70"),
               path_arrow("M55,70 L55,160", "cancel", 82, 124)],
              {"APPROVED": FINAL_OK, "REJECTED": FINAL_KO, "CANCELLED": FINAL_KO, "SUBMITTED": MID})
    post = _sm({"DRAFT": (10, 40, 80), "PENDING_APPROVAL": (130, 40, 150), "PUBLISHED": (320, 40, 100),
                "CLOSED": (320, 108, 100), "CANCELLED": (10, 108, 100)},
               [arrow(90, 55, 130, 55, "submit", ly=48), arrow(280, 55, 320, 55, "approve", ly=48),
                path_arrow("M205,70 C205,92 60,92 52,72", "changes", 130, 98),
                arrow(370, 70, 370, 108, "close", lx=398, ly=92), arrow(50, 70, 50, 108, "cancel", lx=78, ly=92)],
               {"PUBLISHED": MID, "CLOSED": FINAL_OK, "CANCELLED": FINAL_KO, "PENDING_APPROVAL": (AMBER, AMBER_INK)})
    app = _sm({"RECEIVED": (6, 50, 92), "SHORTLISTED": (124, 50, 108), "IN_EVALUATION": (258, 50, 124),
               "EVALUATED": (408, 50, 100), "HIRED": (540, 14, 84), "NOT_SELECTED": (530, 90, 112),
               "REJECTED": (6, 128, 92), "WITHDRAWN": (240, 128, 110)},
              [arrow(98, 65, 124, 65), arrow(232, 65, 258, 65, "1er entretien", ly=44), arrow(382, 65, 408, 65),
               arrow(508, 58, 540, 30), arrow(508, 72, 530, 104), arrow(52, 80, 52, 128, "screen", lx=82, ly=106),
               path_arrow("M458,80 C458,112 360,112 330,82", "complément", 412, 106),
               path_arrow("M300,80 L296,128", ""),
               text(330, 186, "WITHDRAWN : retrait possible depuis tout statut non final", 9.5, 400, MUTED)],
              {"HIRED": FINAL_OK, "NOT_SELECTED": FINAL_KO, "REJECTED": FINAL_KO, "WITHDRAWN": FINAL_KO,
               "IN_EVALUATION": MID, "EVALUATED": (AMBER, AMBER_INK)}, w=660, h=195)
    itv = _sm({"PROPOSED": (10, 40, 100), "CONFIRMED": (160, 40, 104), "COMPLETED": (316, 40, 104),
               "RESCHEDULE_REQUESTED": (110, 108, 190), "CANCELLED": (330, 108, 100)},
              [arrow(110, 55, 160, 55, "confirm", ly=48), arrow(264, 55, 316, 55, "complete", ly=48),
               path_arrow("M212,70 L212,108", ""), path_arrow("M150,108 L80,72", "", ),
               text(100, 168, "nouvelle date → PROPOSED", 9.5, 400, MUTED),
               text(380, 168, "annulation (motif ≥ 3 car.)", 9.5, 400, MUTED)],
              {"COMPLETED": FINAL_OK, "CANCELLED": FINAL_KO, "CONFIRMED": MID,
               "RESCHEDULE_REQUESTED": (AMBER, AMBER_INK)})
    return (f'<table style="border:none"><tr><td style="border:none;width:50%"><b>Demande de recrutement</b>{req}</td>'
            f'<td style="border:none"><b>Offre d\'emploi</b>{post}</td></tr>'
            f'<tr><td colspan="2" style="border:none"><b>Candidature</b>{app}</td></tr>'
            f'<tr><td style="border:none"><b>Entretien</b>{itv}</td><td style="border:none"></td></tr></table>')


def d_auth() -> str:
    lanes = [("Client", 90), ("FastAPI (deps)", 280), ("access.py / service", 490), ("PostgreSQL", 700)]
    b = []
    for name, x in lanes:
        b.append(box(x - 75, 10, 150, 34, name, (), fill=GREY, title_size=11.5, rx=8))
        b.append(f'<line x1="{x}" y1="44" x2="{x}" y2="420" stroke="{BORDER}" stroke-dasharray="4 4"/>')
    msgs = [
        (90, 700, 70, "POST /auth/login (email, mot de passe)", False),
        (700, 90, 98, "vérification Argon2id → JWT HS256 (sub, role, iat, exp = 60 min)", True),
        (90, 280, 140, "GET /api/v1/… + Authorization: Bearer", False),
        (280, 280, 168, "décodage + signature + exp (PyJWT)", False),
        (280, 700, 196, "relecture de l'utilisateur (rôle, is_active)", False),
        (280, 490, 226, "require_roles(…) → 403 si rôle non autorisé", False),
        (490, 700, 256, "requête filtrée par le périmètre du rôle", False),
        (700, 490, 284, "0 ligne", True),
        (490, 90, 314, "404 NOT_FOUND (ne révèle pas l'existence)", True),
        (490, 700, 346, "sinon : opération + audit dans la même transaction → COMMIT", False),
        (490, 90, 378, "200 / 201 + JSON (schéma XxxRead)", True),
    ]
    for x1, x2, y, label, ret in msgs:
        if x1 == x2:
            b.append(path_arrow(f"M{x1},{y - 8} h34 v14 h-30"))
            b.append(text(x1 + 42, y + 3, label, 9.6, 400, INK, "start"))
            continue
        b.append(arrow(x1, y, x2 + (-6 if x2 > x1 else 6), y, dashed=ret, color=OBSIDIAN if not ret else LINE))
        b.append(label_tag((x1 + x2) / 2, y - 5, label, 9.4, INK))
    return svg(780, 400, "".join(b))


def d_perf() -> str:
    rows = [("Journal d'audit, page 1", 23.11, 0.005), ("Recherche candidat lower(email)", 12.30, 0.008),
            ("Classement IA d'une offre", 10.41, 0.050), ("Périmètre manager (EXISTS)", 7.19, 0.77),
            ("Notifications d'un utilisateur", 6.25, 0.007), ("Candidatures par statut", 5.49, 0.011),
            ("Dernier score IA", 4.05, 0.002), ("Candidatures d'une offre", 3.69, 0.007)]
    import math
    b = []
    x0, scale = 270, 100  # 1 décade = 100 px, de 0,001 ms à 100 ms
    def px(v):
        return x0 + (math.log10(v) + 3) * scale
    for d in range(-3, 3):
        x = px(10 ** d)
        b.append(f'<line x1="{x}" y1="22" x2="{x}" y2="{30 + len(rows) * 34}" stroke="#e6e8e2"/>')
        b.append(text(x, 16, f"{10 ** d:g} ms".replace(".", ","), 9.5, 400, MUTED))
    for i, (name, before, after) in enumerate(rows):
        y = 30 + i * 34
        b.append(text(x0 - 10, y + 17, name, 10, 500, INK, "end"))
        b.append(f'<rect x="{x0}" y="{y + 3}" width="{px(before) - x0}" height="11" rx="2" fill="#c7cbc2"/>')
        b.append(f'<rect x="{x0}" y="{y + 16}" width="{max(px(after) - x0, 2)}" height="11" rx="2" fill="{LIME}"/>')
        b.append(text(px(before) + 6, y + 12.5, f"{before:g} ms".replace(".", ","), 9, 400, MUTED, "start"))
        b.append(text(px(after) + 6, y + 25.5, f"{after:g} ms".replace(".", ","), 9, 700, "#2d5a1e", "start"))
    yl = 30 + len(rows) * 34 + 14
    b.append(f'<rect x="{x0}" y="{yl}" width="14" height="10" fill="#c7cbc2"/>' + text(x0 + 20, yl + 9, "sans index", 9.5, 400, MUTED, "start"))
    b.append(f'<rect x="{x0 + 110}" y="{yl}" width="14" height="10" fill="{LIME}"/>' + text(x0 + 130, yl + 9, "avec l'index proposé (échelle logarithmique)", 9.5, 400, MUTED, "start"))
    return svg(900, yl + 20, "".join(b))


def d_render() -> str:
    b = []
    b.append(box(16, 60, 150, 80, "Développeur", ["git push", "(avec accord)"]))
    b.append(box(200, 60, 150, 80, "GitHub", ["dépôt du projet", "dossier backend/"]))
    b.append(group(380, 20, 500, 200, "Render", fill="#f3f9ec", stroke="#9ccf73", ink="#2d5a1e"))
    b.append(box(400, 50, 140, 90, "Build", ["pip install -r", "requirements.txt"], fill="#fff"))
    b.append(box(560, 50, 150, 90, "Web Service", ["uvicorn app.main:app", "--host 0.0.0.0", "--port $PORT"],
                 fill="#fff", stroke=OBSIDIAN))
    b.append(box(730, 50, 130, 90, "PostgreSQL", ["Render Postgres", "DATABASE_URL"], fill=SKY, ink=SKY_INK,
                 stroke="#7fb6d6"))
    b.append(box(400, 158, 460, 46, "Variables d'environnement (tableau de bord Render, jamais dans Git)",
                 ["DATABASE_URL · JWT_SECRET_KEY · CORS_ORIGINS · STORAGE_DIR · MAX_UPLOAD_MB"],
                 fill=AMBER, ink=AMBER_INK, stroke="#e3c27a", title_size=10.5, line_size=9.4))
    b.append(arrow(166, 100, 200, 100))
    b.append(arrow(350, 100, 400, 100, "déclenche", ly=92))
    b.append(arrow(540, 95, 560, 95))
    b.append(arrow(710, 95, 730, 95))
    b.append(text(635, 238, "URL publique : https://project-tc.onrender.com · /health · /docs (OpenAPI)", 10.5, 600,
                  INK))
    return svg(900, 250, "".join(b))


def d_cv_search() -> str:
    b = []
    b.append(box(16, 30, 150, 70, "Page CV Search", ["DRH, recruteur"], fill=GREY))
    b.append(box(220, 30, 200, 70, "POST /cv-search", ["périmètre (documents CV)", "audit cv_search.performed"],
                 stroke=OBSIDIAN))
    b.append(box(480, 30, 200, 70, "Service IA (pont)", ["index par documents.id", "~/.doxa/cv_index.pkl"],
                 dashed=True))
    b.append(box(730, 30, 150, 70, "LLM externe", ["faits cités", "vérification stricte"], fill=AMBER, ink=AMBER_INK))
    b.append(arrow(166, 65, 220, 65, "JWT", ly=57))
    b.append(arrow(420, 55, 480, 55, "ids autorisés", ly=47))
    b.append(arrow(480, 80, 420, 80, "preuves", ly=95, dashed=True))
    b.append(arrow(680, 65, 730, 65))
    b.append(box(220, 130, 460, 40, "Aucune table ajoutée · le résultat peut être conservé dans "
                 "application_match_assessments", (), fill=LIME_SOFT, ink="#1f4313", title_size=10.5))
    return svg(900, 180, "".join(b))


# ============================================================ contenu
def build() -> str:
    cover = f"""
<div class="cover">
  <div class="band">
    <div class="tag">DOXA · TRAINING CAMP XIII · ÉQUIPE BACKEND</div>
    <h1>Rapport technique<br>Backend et base de données</h1>
    <p>Architecture, technologies, schéma de la base, règles métier, sécurité, performance et hébergement sur Render.</p>
  </div>
  <div>
    <table class="meta">
      <tr><td>Produit</td><td>DOXA — plateforme interne de gestion du recrutement</td></tr>
      <tr><td>Périmètre</td><td>API <code>backend/</code> et base PostgreSQL</td></tr>
      <tr><td>Hébergement</td><td>Render (Web Service + PostgreSQL managé)</td></tr>
      <tr><td>Version</td><td>API 1.0.0 · état du dépôt au {DATE}</td></tr>
      <tr><td>Rapport compagnon</td><td>Rapport technique Frontend</td></tr>
    </table>
    <h3>Sommaire</h3>
    <div class="toc">
      <div>1. Synthèse</div><div>2. Technologies</div><div>3. Architecture</div>
      <div>4. Hébergement sur Render</div><div>5. Base de données</div><div>6. Workflow et statuts</div>
      <div>7. Règles métier</div><div>8. API REST</div><div>9. Sécurité</div><div>10. Performance</div>
      <div>11. Fiabilité et transactions</div><div>12. Intégration IA</div><div>13. Tests et qualité</div>
      <div>14. Limites et prochaines étapes</div>
    </div>
  </div>
</div>"""

    s1 = f"""
<h2>1. Synthèse</h2>
<p>Le backend DOXA est une <b>API REST</b> écrite en <b>Python avec FastAPI</b>. Il couvre les neuf étapes du
processus de recrutement, de la demande du manager jusqu'à la décision d'embauche, pour <b>7 rôles</b>. Il est
organisé en <b>monolithe modulaire</b> (16 modules métier) au-dessus d'une base <b>PostgreSQL</b> de 18 tables. L'API
et la base sont <b>hébergées sur Render</b> (<code>https://project-tc.onrender.com</code>).</p>
<div class="kpis">
  <div class="kpi"><b>96</b><span>routes HTTP (/api/v1 + /health)</span></div>
  <div class="kpi"><b>18</b><span>tables PostgreSQL</span></div>
  <div class="kpi"><b>16</b><span>modules métier</span></div>
  <div class="kpi"><b>135</b><span>tests automatisés (tous verts)</span></div>
  <div class="kpi"><b>&lt; 210 ms</b><span>p95 en lecture sur Render</span></div>
</div>
<p>Principes directeurs : l'identité vient <b>uniquement du JWT</b> ; l'autorisation combine <b>rôle et lien avec la
ressource</b> (une ressource hors périmètre renvoie 404) ; <b>une opération métier = une transaction</b>, audit inclus ;
<b>aucune suppression physique</b> des données métier ; le score IA reste <b>indicatif</b>.</p>"""

    s2 = "<h2>2. Technologies</h2>" + table(
        ["Couche", "Technologie (version épinglée)", "Rôle"],
        [["Langage", "Python 3.14", "annotations de type partout, PEP 8"],
         ["Framework web", "FastAPI 0.168 · Starlette 1.11", "routes, validation, dépendances, OpenAPI (/docs)"],
         ["Serveur ASGI", "uvicorn[standard] 0.58", "exécution de l'API sur Render et en local"],
         ["Validation", "Pydantic 2.14 · pydantic-settings 2.16 · email-validator", "schémas d'entrée/sortie, configuration"],
         ["ORM", "SQLModel 0.0.51 · SQLAlchemy 2.1", "modèles de tables, requêtes typées"],
         ["Pilote BD", "psycopg 3.3 (binaire)", "connexion PostgreSQL"],
         ["Base de données", "PostgreSQL (Render managé ; 15+ en local)", "UUID, JSONB, TIMESTAMPTZ, contraintes"],
         ["Authentification", "PyJWT 2.15 (HS256) · argon2-cffi 25.1 (Argon2id)", "jetons d'accès, hachage des mots de passe"],
         ["Fichiers", "python-multipart 0.0.37", "dépôt de documents (multipart)"],
         ["Tests", "pytest 9.2 · httpx 0.29 · Bruno", "tests unitaires, d'intégration, collections d'API"],
         ["Conteneur", "Docker (python:3.14-slim, utilisateur non root)", "exécution locale reproductible"],
         ["Hébergement", "Render", "Web Service + PostgreSQL managé"]],
        ["18%", "42%", "40%"]) + """
<p class="small">Interdits par l'architecture du projet : microservices, MongoDB, Redis, Celery, couche repository sans
justification, middleware maison d'authentification. Toute nouvelle dépendance exige l'accord du binôme Backend.</p>"""

    s3 = f"""
<h2>3. Architecture</h2>
<h3>3.1 Vue d'ensemble</h3>
{figure(d_architecture(), "Figure 1 — Architecture globale : le frontend appelle l'API hébergée sur Render, seule à accéder à la base et aux fichiers.")}
<h3>3.2 Couches d'un module (inspirées de MVC)</h3>
<p>Chaque module de <code>app/modules/</code> suit le même chemin. Le <b>router</b> ne contient aucune logique
métier ; le <b>service</b> porte les règles, les permissions sur la ressource, la transaction et l'audit. Les
contrôles transverses passent par des <b>dépendances FastAPI</b> (<code>Depends</code>), jamais par un middleware maison.</p>
{figure(d_layers(), "Figure 2 — Chemin d'une requête dans un module et socle transverse app/core.")}
<h3>3.3 Carte des modules</h3>
<p>Un module appelle le <b>service</b> d'un autre module, jamais ses tables. <code>audit</code> et
<code>notifications</code> sont appelés et n'appellent personne ; ils ne font jamais de <code>commit</code>.</p>
{figure(d_modules(), "Figure 3 — Les 16 modules regroupés par étape du processus.")}
{table(["Dossier", "Contenu"], [
    ["<code>app/main.py</code>", "création de l'application, CORS, gestionnaires d'erreurs, <code>/health</code>"],
    ["<code>app/api/v1/router.py</code>", "assemblage des routeurs de modules sous <code>/api/v1</code>"],
    ["<code>app/core/</code>", "config, sécurité, dépendances, périmètres d'accès, erreurs, pagination, enums"],
    ["<code>app/db/</code>", "session SQLAlchemy et modèles de tables"],
    ["<code>app/modules/&lt;module&gt;/</code>", "router.py · schemas.py · service.py (+ storage.py pour documents)"],
    ["<code>app/integrations/ai/</code>", "client HTTP du service IA (bibliothèque standard)"],
    ["<code>scripts/</code>", "jeux de données de démonstration fictifs (seed)"],
    ["<code>tests/</code>", "unit/, integration/, schema_from_erd.sql (schéma de test)"]], ["32%", "68%"])}"""

    s4 = f"""
<h2>4. Hébergement sur Render</h2>
<p>Le backend est <b>hébergé sur Render</b> : un <b>Web Service</b> exécute l'API avec uvicorn, et une base
<b>PostgreSQL managée par Render</b> stocke les données. Les secrets et paramètres sont saisis dans le tableau de bord
Render, comme variables d'environnement ; ils ne sont jamais versionnés.</p>
{figure(d_render(), "Figure 4 — Chaîne de déploiement sur Render.")}
{table(["Élément", "Configuration"], [
    ["Service", "Render Web Service, une instance, un processus uvicorn"],
    ["Commande de démarrage", "<code>uvicorn app.main:app --host 0.0.0.0 --port $PORT</code> (répertoire <code>backend/</code>)"],
    ["Base de données", "Render PostgreSQL, connexion par <code>DATABASE_URL</code> (format SQLAlchemy + psycopg 3)"],
    ["Schéma", "créé à partir du DDL de l'équipe BD (aucune migration automatique ni <code>create_all()</code> en production)"],
    ["Santé", "<code>GET /health</code> → état de l'API et de la base (<code>SELECT 1</code>)"],
    ["Documentation", "OpenAPI générée : <code>/docs</code> et <code>/openapi.json</code>"],
    ["Alternative locale", "Docker : image python:3.14-slim, utilisateur non root (uid 1000), HEALTHCHECK intégré"]],
    ["28%", "72%"])}
<div class="note warn"><b>Points d'attention liés à Render.</b> Le disque du Web Service est <b>éphémère</b> : les
fichiers déposés peuvent disparaître lors d'un redéploiement. Un stockage objet (S3/MinIO) ou un disque persistant est
prévu : les colonnes <code>storage_provider</code> et <code>storage_bucket</code> existent déjà pour ce passage.
L'offre actuelle limite aussi la puissance de calcul (voir § 10).</div>"""

    s5 = f"""
<h2>5. Base de données</h2>
<h3>5.1 Conventions</h3>
<ul>
<li>Tables au pluriel en <code>snake_case</code> ; clé primaire <b>UUID</b> générée par l'application.</li>
<li>Toutes les dates en <b>TIMESTAMPTZ</b> (UTC) ; <code>created_at</code> / <code>updated_at</code> sur les tables modifiables.</li>
<li>Statuts stockés en <code>varchar</code> ; valeurs autorisées centralisées dans <code>app/core/enums.py</code> (StrEnum).</li>
<li>Données semi-structurées en <b>JSONB</b> : missions, documents requis, canaux, matrice AHP, synonymes, explications IA.</li>
<li><b>Aucune suppression physique</b> des données métier : statut <code>CANCELLED</code>, <code>WITHDRAWN</code> ou désactivation (<code>is_active</code>).</li>
</ul>
<h3>5.2 Tables par domaine</h3>
{table(["Domaine", "Tables", "Rôle"], [
    ["Identité", "users, structures", "comptes (un rôle par utilisateur), organigramme hiérarchique"],
    ["Besoin", "recruitment_requests, job_skills", "demande du manager et compétences (MUST_HAVE / NICE_TO_HAVE)"],
    ["Offre", "job_postings, job_criteria", "offre publiée, critères pondérés (AHP), seuils"],
    ["Candidats", "candidates, documents, applications", "fiches, fichiers (CV…), candidature par offre"],
    ["IA", "application_match_assessments", "historique des scores IA (jamais écrasé), critères figés"],
    ["Évaluation", "interviews, interview_evaluators, evaluations, criterion_scores", "entretiens, affectations, rapports, notes 1–5"],
    ["Décision", "decisions, employees", "décision HIRE / REJECT / NO_HIRE, profil employé"],
    ["Traçabilité", "audit_logs, notifications", "journal des actions, notifications in-app"]], ["15%", "38%", "47%"])}
<h3>5.3 Contraintes d'intégrité</h3>
{table(["Contrainte", "Garantie"], [
    ["<code>users.email UNIQUE</code> + <code>CHECK (email = lower(email))</code>", "un compte par email, sans doublon de casse"],
    ["<code>users.role CHECK (7 valeurs)</code>", "un seul rôle valide par utilisateur (ADR-018)"],
    ["<code>number_of_positions ≥ 1</code>", "une demande porte sur au moins un poste"],
    ["<code>job_criteria.weight ∈ [0, 1]</code>, <code>min_score ∈ [1, 5]</code>", "poids AHP normalisés, seuils cohérents"],
    ["<code>UNIQUE (candidate_id, job_posting_id)</code>", "une seule candidature par candidat et par offre"],
    ["<code>UNIQUE (interview_id, evaluator_id)</code> (evaluations)", "un rapport par évaluateur et par entretien"],
    ["<code>UNIQUE (application, criterion, author)</code>, <code>score ∈ [1, 5]</code>", "une note par critère et par auteur"],
    ["<code>employees.candidate_id</code> et <code>application_id UNIQUE</code>, <code>employee_number UNIQUE</code>", "un seul profil employé par embauche"],
    ["Index partiel <code>notifications (recipient_id, created_at DESC) WHERE read_at IS NULL</code>", "compteur de non-lus rapide"],
    ["Référence circulaire documents ↔ applications", "FK ajoutée après la création des deux tables"]], ["52%", "48%"])}
<div class="note">Le lien entre un compte candidat (<code>users</code>) et sa fiche (<code>candidates</code>) se fait
par l'<b>email</b>, insensible à la casse (décision d'équipe du 21/12/2026). C'est pourquoi l'email d'une fiche reliée à
un compte ne peut plus être modifié.</div>
<div class="landscape">
<h2>5.4 Schéma relationnel complet</h2>
{figure(d_erd(), "Figure 5 — Modèle entité-association complet (18 tables, issu de tests/schema_from_erd.sql).")}
</div>
"""

    s6 = f"""
<h2>6. Workflow et cycles de vie</h2>
{figure(d_workflow(), "Figure 6 — Les neuf étapes du processus et le rôle responsable de chacune.")}
{figure(d_states(), "Figure 7 — Machines à états. Vert : issue positive · rouge : issue négative ou annulation.")}
<p>Toute transition non prévue est refusée avec <b>409 INVALID_STATE</b>. Chaque changement de statut d'une candidature
est écrit dans le journal d'audit avec l'ancien et le nouveau statut.</p>"""

    s7 = "<h2>7. Règles métier principales</h2>" + table(
        ["Domaine", "Règle appliquée par le service"],
        [["Demande", "seul le manager auteur modifie ou annule ; modifiable uniquement en DRAFT / NEEDS_CLARIFICATION ; "
                     "soumission refusée si incomplète (<code>INCOMPLETE_REQUEST</code>) ; examen DRH seulement si SUBMITTED"],
         ["Offre", "créée uniquement depuis une demande approuvée ; modifiable en DRAFT ; publication refusée tant que les "
                   "poids AHP ne sont pas validés par la DRH ; critères verrouillés dès le premier score"],
         ["Candidature", "uniquement sur une offre publiée ; le CV doit être un document CV du même candidat ; doublon → 409 ; "
                         "présélection depuis RECEIVED avec motif ; transmission à la DRH après au moins une évaluation soumise"],
         ["Entretien", "candidature SHORTLISTED ou IN_EVALUATION ; date future ; au moins un évaluateur opérationnel actif ; "
                       "un évaluateur ayant commencé son rapport ne peut plus être retiré ; nouvelle date → retour à PROPOSED"],
         ["Évaluation", "seul un évaluateur affecté, après l'entretien réalisé ; un rapport par entretien ; soumission exige "
                        "note et recommandation ; un rapport soumis n'est plus modifiable"],
         ["Notes par critère", "1 à 5 ; évaluateurs affectés et manager demandeur ; poids validés par la DRH ; figées après décision finale"],
         ["Décision", "la DRH décide (HIRE / REJECT / NO_HIRE) ; le manager demandeur approuve ; une décision finale est unique ; "
                      "HIRE finale → profil <code>employees</code> et compte CANDIDATE → EMPLOYEE"],
         ["Documents", "dépôt réservé au recruteur et à la DRH ; extensions autorisées (pdf, doc, docx, odt, txt, png, jpg) ; "
                       "10 Mo maximum ; type MIME déduit côté serveur ; chaque téléchargement est audité"],
         ["IA", "score historisé (jamais écrasé), sans effet sur le workflow ; invisible pour le candidat (à corriger, voir § 9.3)"]],
        ["16%", "84%"])

    s8 = "<h2>8. API REST</h2>" + table(
        ["Convention", "Détail"],
        [["Préfixe", "<code>/api/v1</code>, URL en kebab-case au pluriel ; actions métier en <code>POST /ressource/{id}/action</code>"],
         ["Format d'erreur", "<code>{\"error\": {\"code\", \"message\", \"details\"}}</code> avec codes stables (ex. <code>INVALID_STATE</code>, <code>DUPLICATE_APPLICATION</code>)"],
         ["Codes HTTP", "400 requête · 401 non authentifié · 403 rôle insuffisant · 404 introuvable ou hors périmètre · "
                        "409 doublon / transition · 422 validation / règle métier · 503 service externe (IA)"],
         ["Pagination", "<code>page</code> et <code>size</code> (100 max) ; réponse <code>{items, total, page, size}</code>"],
         ["Schémas", "<code>XxxCreate</code>, <code>XxxUpdate</code>, <code>XxxRead</code> ; champs inconnus refusés ; un modèle de table n'est jamais renvoyé"],
         ["Documentation", "OpenAPI automatique (<code>/docs</code>), référence <code>backend/API.md</code>, contrat <code>docs/API-CONTRACT.md</code>, collections Bruno"]],
        ["20%", "80%"]) + table(
        ["Rôle", "Ce qu'il peut faire (résumé)"],
        [["MANAGER", "créer et suivre ses demandes ; voir les candidatures de ses offres ; noter ; approuver les décisions"],
         ["HR (DRH)", "examiner demandes et offres ; valider les poids AHP ; décider ; administrer les comptes ; lire l'audit"],
         ["RECRUITER", "rédiger les offres ; gérer candidats, documents et candidatures ; présélectionner ; scores IA ; recherche CV"],
         ["INTERNAL_EVALUATOR", "coordonner : planifier les entretiens, affecter les évaluateurs, suivre les rapports"],
         ["OPERATIONAL_EVALUATOR", "voir ses entretiens affectés ; rédiger son rapport ; noter les critères"],
         ["CANDIDATE / EMPLOYEE", "voir ses propres candidatures, entretiens et documents ; confirmer ou demander un report"]],
        ["24%", "76%"])

    s9 = f"""
<h2>9. Sécurité</h2>
<h3>9.1 Authentification et autorisation</h3>
{figure(d_auth(), "Figure 8 — Authentification par JWT puis double contrôle : rôle (403) et périmètre de la ressource (404).")}
{table(["Mesure", "Mise en œuvre"], [
    ["Mots de passe", "<b>Argon2id</b> (argon2-cffi, sel aléatoire par hachage) ; jamais stockés ni journalisés en clair"],
    ["Jetons", "JWT <b>HS256</b> signé, 60 min, claims <code>sub</code>, <code>role</code>, <code>iat</code>, <code>exp</code>, <code>type</code> ; <code>alg=none</code> refusé"],
    ["Rôle", "relu en base à chaque requête : un compte désactivé ou changé de rôle perd ses droits immédiatement"],
    ["Périmètre", "<code>app/core/access.py</code> : même fonction pour les listes et les lectures ; hors périmètre → <b>404</b>"],
    ["Validation", "Pydantic strict (<code>extra=forbid</code>), longueurs bornées, enums fermés, contraintes SQL en filet de sécurité"],
    ["Fichiers", "liste blanche d'extensions, taille max, nom nettoyé, protection contre <code>../</code>, type MIME côté serveur"],
    ["Traçabilité", "<code>audit_logs</code> écrit dans la même transaction que l'action (création, décision, téléchargement…)"],
    ["Secrets", "variables d'environnement (Render) ; <code>.env</code> ignoré par Git ; <code>.env.example</code> sans valeur réelle"],
    ["Données", "données de démonstration fictives uniquement ; aucune donnée de CV dans les logs"]], ["20%", "80%"])}
<h3>9.2 Matrice d'accès aux données sensibles</h3>
{table(["Donnée", "HR", "Recruteur", "Manager", "Coordinateur", "Évaluateur", "Candidat"], [
    ["CV et documents", "tous", "tous", "ses offres", "en évaluation", "ses entretiens", "les siens"],
    ["Scores IA", "oui", "oui", "ses offres", "non", "non", "non (cible)"],
    ["Rapports d'évaluation", "oui", "oui", "ses offres", "oui", "les siens", "non"],
    ["Journal d'audit", "oui", "non", "non", "non", "non", "non"]], ["24%", "11%", "13%", "13%", "15%", "14%", "10%"])}
<h3>9.3 Audit de sécurité : points ouverts</h3>
<p>Un audit interne (22/12/2026) a confirmé les contrôles ci-dessus et relevé des actions à mener avant une mise en
production réelle :</p>
{table(["Priorité", "Point", "Action prévue"], [
    ["Critique", "configuration des secrets de l'instance de démonstration", "définir une clé JWT aléatoire sur Render ; refuser le démarrage avec la valeur par défaut"],
    ["Critique", "comptes de démonstration aux mots de passe connus", "les changer ou les désactiver sur l'environnement public"],
    ["Élevée", "pas de limitation de débit sur la connexion", "limiteur par IP et par email, verrouillage progressif"],
    ["Élevée", "fichiers sur disque éphémère", "stockage objet ou disque persistant"],
    ["Moyenne", "énumération des comptes par le temps de réponse", "vérifier un hachage factice si l'email est inconnu"],
    ["Moyenne", "score IA visible par le candidat", "masquer le champ pour CANDIDATE / EMPLOYEE"],
    ["Moyenne", "pas de révocation des jetons après changement de mot de passe", "comparer <code>iat</code> à la date de changement"],
    ["Moyenne", "CORS trop permissif dès qu'une origine est configurée", "utiliser la liste d'origines de la configuration"]],
    ["12%", "40%", "48%"])}"""

    s10 = f"""
<h2>10. Performance</h2>
<h3>10.1 Temps de réponse mesurés sur Render</h3>
{table(["Mesure", "Résultat"], [
    ["Lecture séquentielle (13 endpoints, 30 appels chacun)", "p95 <b>&lt; 210 ms</b>, dont ≈ 110 ms de réseau : temps serveur 0–20 ms"],
    ["5 clients simultanés", "18,3 req/s · p95 393 ms · 0 erreur"],
    ["10 clients simultanés", "16,0 req/s · p95 908 ms · 0 erreur (limite : instance Render, 1 processus)"],
    ["Connexion <code>/auth/login</code>", "≈ 1,6 s : coût volontaire d'Argon2 (64 Mio, protège contre la force brute)"],
    ["Objectif p95 &lt; 500 ms", "<b>atteint</b> en lecture ; au-delà de 5 clients, ajouter des workers ou une instance plus puissante"]],
    ["42%", "58%"])}
<h3>10.2 Index de base de données</h3>
<p>Sur une base de test synthétique de ≈ 2,6 millions de lignes, 15 index ciblés ont été mesurés (EXPLAIN ANALYZE). Ils
font passer les requêtes les plus fréquentes de la <b>milliseconde</b> à la <b>microseconde</b>, pour un surcoût
d'écriture d'environ 10 µs par action. Ils sont proposés à l'équipe BD (propriétaire du schéma).</p>
{figure(d_perf(), "Figure 9 — Temps d'exécution SQL avant et après index (base synthétique, échelle logarithmique).")}
<h3>10.3 Choix de conception favorables</h3>
<ul>
<li>Pagination obligatoire (100 éléments maximum) et totaux calculés côté base.</li>
<li>Périmètres exprimés en SQL (<code>EXISTS</code>) plutôt que filtrés en Python.</li>
<li>Dernier score IA par candidature avec <code>DISTINCT ON</code> (une seule requête pour un classement).</li>
<li>Index partiel pour les notifications non lues ; endpoints synchrones exécutés dans le pool de threads d'uvicorn.</li>
</ul>"""

    s11 = """
<h2>11. Fiabilité et transactions</h2>
<ul>
<li><b>Une opération métier complète = une transaction</b>, validée ou annulée par le service de premier niveau ; les
services appelés (audit, notifications, users) ne font jamais de commit.</li>
<li>Les emails et l'indexation IA sont déclenchés <b>après le commit</b> : un échec externe n'annule pas l'opération.</li>
<li>Dépôt de fichier : si la base refuse l'écriture, le fichier est supprimé (pas de fichier orphelin).</li>
<li>Doublons empêchés par contrainte unique sur les candidatures, évaluations et notes par critère (409).</li>
<li>Proposé : en-tête <code>Idempotency-Key</code> pour les autres POST et verrou de ligne (<code>SELECT … FOR UPDATE</code>)
lors de l'approbation d'une embauche, pour ne jamais dépasser le nombre de postes.</li>
</ul>"""

    s12 = f"""
<h2>12. Intégration de l'IA</h2>
<p>Deux fonctions IA sont reliées au backend, toujours <b>indicatives</b> :</p>
<ul>
<li><b>Matching</b> : <code>POST /applications/{{id}}/match-assessments</code> enregistre un score 0–100 avec les critères
figés et une explication (JSONB) ; <code>GET /job-postings/{{id}}/match-ranking</code> classe les candidatures.</li>
<li><b>Recherche dans les CV</b> (« retrieve info CV ») : <code>POST /cv-search</code>, réservé à la DRH et au recruteur.
Le backend n'envoie au service IA que les CV du périmètre de l'utilisateur ; le service ne lit jamais la base.</li>
</ul>
{figure(d_cv_search(), "Figure 10 — Recherche en langage naturel dans les CV (proposition ADR-019).")}"""

    s13 = "<h2>13. Tests et qualité</h2>" + table(
        ["Élément", "Détail"],
        [["Suite automatisée", "<b>135 tests pytest, tous réussis</b> (13 s) : 5 fichiers unitaires, 9 fichiers d'intégration HTTP"],
         ["Base de test", "PostgreSQL réelle et isolée (nom obligatoirement en <code>_test</code>), schéma recréé, une transaction annulée par test"],
         ["Couverture fonctionnelle", "cas nominal, validation, accès refusé (rôle et ressource), transitions interdites, pour chaque endpoint"],
         ["Collections d'API", "Bruno (<code>backend/bruno/</code>), sans secrets"],
         ["Conventions", "PEP 8, annotations de type, schémas nommés, statuts en StrEnum, codes d'erreur stables"],
         ["Documentation", "API.md, API-CONTRACT.md, ERD, ADR, roadmap, récapitulatifs de phase"]],
        ["24%", "76%"])

    s14 = """
<h2>14. Limites et prochaines étapes</h2>
<ul>
<li><b>Migrations</b> : le schéma est géré par l'équipe BD (DDL) ; l'adoption d'Alembic (ADR-003) reste à arbitrer.</li>
<li><b>Sécurité</b> : appliquer les actions critiques et élevées du § 9.3 avant toute ouverture à de vrais utilisateurs.</li>
<li><b>Stockage</b> : passer les documents sur un stockage objet persistant.</li>
<li><b>Montée en charge</b> : plusieurs workers uvicorn ou instance Render supérieure ; index proposés du § 10.2.</li>
<li><b>IA</b> : héberger le service de recherche CV (≥ 2 Go de RAM) et valider l'envoi du texte des CV au LLM (RGPD).</li>
</ul>
<p class="small">Sources : code du dépôt (<code>backend/</code>), <code>tests/schema_from_erd.sql</code>,
<code>backend/AUDIT-PRODUCTION-READINESS.md</code>, <code>docs/</code>. Mesures réelles, effectuées le 22/12/2026.</p>"""

    return page("DOXA — Rapport technique Backend et base de données",
                cover + s1 + s2 + s3 + s4 + s5 + s6 + s7 + s8 + s9 + s10 + s11 + s12 + s13 + s14)
