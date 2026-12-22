"""Rapport technique DOXA — Frontend (HTML imprimable en PDF)."""

from common import (AMBER, AMBER_INK, BORDER, GREY, INK, LIME, LIME_SOFT, LINE, MUTED, OBSIDIAN, ROSE,
                    ROSE_INK, SKY, SKY_INK, arrow, box, figure, group, label_tag, page, path_arrow, svg, table,
                    text)

DATE = "22 décembre 2026"


# ============================================================ schémas
def d_architecture() -> str:
    b = []
    b.append(group(16, 24, 520, 330, "Navigateur — application monopage (SPA)", fill="#fbfcfa"))
    b.append(box(36, 60, 230, 120, "React 19 + TypeScript", ["pages par espace de travail", "composants UI partagés",
                                                            "Tailwind CSS 4 + tokens DOXA"], fill=LIME_SOFT,
                 ink="#1f4313"))
    b.append(box(290, 60, 226, 120, "État & navigation", ["React Router 7 (gardes de rôle)", "TanStack Query 5 (cache)",
                                                         "AuthContext (session)"], fill=SKY, ink=SKY_INK))
    b.append(box(36, 210, 480, 60, "apiClient (fetch)", ["JWT Bearer · format d'erreur unique · 401 → déconnexion"],
                 fill="#fff", stroke=OBSIDIAN))
    b.append(box(36, 288, 480, 50, "Stockage du jeton : localStorage (« rester connecté ») ou sessionStorage", (),
                 fill=AMBER, ink=AMBER_INK, title_size=11))
    b.append(arrow(151, 180, 151, 210))
    b.append(arrow(403, 180, 403, 210))
    b.append(group(580, 24, 304, 330, "Render", fill="#f3f9ec", stroke="#9ccf73", ink="#2d5a1e"))
    b.append(box(604, 70, 256, 110, "API DOXA (FastAPI)", ["https://project-tc.onrender.com", "/api/v1 · JSON · JWT",
                                                          "CORS (origines autorisées)"], stroke=OBSIDIAN))
    b.append(box(604, 220, 256, 80, "PostgreSQL", ["accessible uniquement par l'API"], fill=SKY, ink=SKY_INK,
                 stroke="#7fb6d6"))
    b.append(arrow(732, 180, 732, 220))
    b.append(arrow(516, 240, 604, 130, "HTTPS", lx=560, ly=176))
    return svg(900, 370, "".join(b))


def d_layers() -> str:
    b = []
    rows = [
        ("Pages (features/<espace>/…)", "écrans par rôle : tableaux de bord, listes, formulaires, détails", LIME_SOFT, "#1f4313"),
        ("Hooks et modules API par espace", "recruiterApi, hrApi, coordinatorApi… · useXxxData()", SKY, SKY_INK),
        ("TanStack Query", "cache 30 s, pas de nouvel essai sur 401/403/404/422, invalidation après mutation", "#eef0ff", "#2f3a8f"),
        ("lib/api/client.ts", "fetch · en-tête Authorization · erreurs ApiError(code, message, details)", "#ffffff", INK),
        ("API REST /api/v1", "backend FastAPI hébergé sur Render", AMBER, AMBER_INK),
    ]
    for i, (t, s, fill, ink) in enumerate(rows):
        y = 16 + i * 62
        b.append(box(150, y, 600, 46, t, [s], fill=fill, ink=ink, title_size=12, line_size=9.8))
        if i:
            b.append(arrow(450, y - 16, 450, y))
    b.append(box(12, 16, 120, 108, "components/", ["layout (AppShell)", "routing (gardes)", "ui (Button, Card,",
                                                   "Badge, Form…)"], fill=GREY, title_size=11, line_size=9))
    b.append(box(768, 16, 120, 108, "context/", ["AuthContext :", "utilisateur,", "login, logout"], fill=GREY,
                 title_size=11, line_size=9))
    b.append(box(12, 140, 120, 92, "types/", ["domain, enums,", "api (copie des", "schémas backend)"], fill=GREY,
                 title_size=11, line_size=9))
    b.append(box(768, 140, 120, 92, "styles/", ["tokens.css", "(design system)", "index.css"], fill=GREY,
                 title_size=11, line_size=9))
    return svg(900, 330, "".join(b))


def d_tree() -> str:
    lines = [
        (0, "frontend/", True), (1, "index.html · vite.config.ts · tsconfig.*.json · package.json", False),
        (1, "src/", True), (2, "main.tsx · App.tsx", False),
        (2, "config/env.ts", False), (2, "context/AuthContext.tsx", False),
        (2, "routes/router.tsx", False),
        (2, "components/", True), (3, "layout/AppShell.tsx", False), (3, "routing/RouteGuards.tsx · ByRole.tsx", False),
        (3, "ui/Badge · Button · Card · EmptyState · Form · PageHeader", False),
        (2, "lib/", True), (3, "api/client.ts · endpoints.ts", False), (3, "auth/tokenStorage.ts · permissions.ts", False),
        (3, "query/queryClient.ts", False),
        (2, "features/", True),
        (3, "auth · dashboard · notifications · common", False),
        (3, "manager · hr · recruiter · coordinator · evaluator · candidate", False),
        (3, "cv-search (recherche IA dans les CV)", False),
        (2, "types/ api.ts · auth.ts · domain.ts · enums.ts", False),
        (2, "styles/ tokens.css · index.css", False),
    ]
    b = []
    for i, (lvl, name, folder) in enumerate(lines):
        y = 22 + i * 19
        x = 20 + lvl * 26
        if lvl:
            b.append(f'<path d="M{x - 16},{y - 15} V{y - 4} H{x - 4}" fill="none" stroke="{BORDER}"/>')
        color = "#2d5a1e" if folder else INK
        b.append(f'<rect x="{x}" y="{y - 11}" width="9" height="9" rx="2" fill="{LIME if folder else "#d8dcd3"}"/>')
        b.append(text(x + 15, y - 2, name, 11, 700 if folder else 400, color, "start"))
    return svg(620, 22 + len(lines) * 19, "".join(b))


def d_routing() -> str:
    b = []
    b.append(box(16, 120, 120, 64, "URL demandée", ["ex. /candidates"], fill=GREY, title_size=11.5))
    b.append(box(168, 120, 150, 64, "ProtectedRoute", ["connecté ?", "sinon → /login"], title_size=11.5))
    b.append(box(350, 120, 150, 64, "RoleGuard", ["rôle autorisé ?", "sinon → tableau de bord"], title_size=11.5))
    b.append(box(532, 120, 120, 64, "ByRole", ["page selon le rôle"], title_size=11.5))
    b.append(box(16, 20, 300, 60, "PublicOnlyRoute (/login)", ["déjà connecté → /dashboard"], fill=GREY,
                 title_size=11.5))
    b.append(arrow(136, 152, 168, 152))
    b.append(arrow(318, 152, 350, 152))
    b.append(arrow(500, 152, 532, 152))
    targets = [("HR", "HrCandidatesPage"), ("RECRUITER", "RecruiterCandidatesPage"),
               ("INTERNAL_EVALUATOR", "CoordinatorCandidatesPage"), ("OPERATIONAL_EVALUATOR", "EvaluatorCandidatesPage")]
    for i, (role, pg) in enumerate(targets):
        y = 40 + i * 58
        b.append(box(700, y, 188, 46, pg, [role], fill=LIME_SOFT, ink="#1f4313", title_size=10.5, line_size=9))
        b.append(path_arrow(f"M652,152 C676,152 676,{y + 23} 700,{y + 23}"))
    b.append(text(450, 236, "Les gardes améliorent l'ergonomie ; la sécurité réelle est appliquée par l'API "
                            "(403 / 404).", 10.5, 600, ROSE_INK))
    return svg(900, 260, "".join(b))


def d_workspaces() -> str:
    spaces = [
        ("Manager", ["Dashboard", "Requests (+ création)", "Job Postings (AHP)", "Decisions"], SKY, SKY_INK),
        ("DRH (HR)", ["Dashboard · Requests", "Job Postings · Applications", "Candidates · Interviews",
                      "Decisions · CV Search", "Administration (4)"], LIME_SOFT, "#1f4313"),
        ("Recruteur", ["Dashboard · Assignments", "Job Postings · Candidates", "AI Matching · CV Search",
                       "Preprocessing · Interviews"], AMBER, AMBER_INK),
        ("Coordinateur", ["Dashboard", "Workflow (kanban)", "Operations", "Candidates"], "#eef0ff", "#2f3a8f"),
        ("Évaluateur", ["Dashboard", "Assigned Evaluations", "Candidates", "My Evaluations (+ formulaire)"],
         ROSE, ROSE_INK),
        ("Candidat / Employé", ["Dashboard · My Profile", "My Applications", "Interviews", "Documents"], GREY, INK),
    ]
    b = []
    for i, (title, items, fill, ink) in enumerate(spaces):
        col, row = i % 3, i // 3
        x, y = 16 + col * 296, 14 + row * 150
        b.append(f'<rect x="{x}" y="{y}" width="280" height="136" rx="12" fill="{fill}" stroke="{BORDER}"/>')
        b.append(text(x + 14, y + 24, title, 13, 700, ink, "start"))
        for j, it in enumerate(items):
            b.append(f'<circle cx="{x + 18}" cy="{y + 46 + j * 19}" r="2.6" fill="{ink}"/>')
            b.append(text(x + 28, y + 50 + j * 19, it, 10.6, 400, INK, "start"))
    b.append(text(450, 318, "Communs à tous : barre latérale blanche, cloche de notifications (rafraîchie toutes les "
                            "60 s), déconnexion.", 10.2, 500, MUTED))
    return svg(900, 328, "".join(b))


def d_auth() -> str:
    lanes = [("Utilisateur", 80), ("LoginPage / AuthContext", 290), ("apiClient + stockage", 510), ("API (Render)", 720)]
    b = []
    for name, x in lanes:
        b.append(box(x - 78, 10, 156, 34, name, (), fill=GREY, title_size=11, rx=8))
        b.append(f'<line x1="{x}" y1="44" x2="{x}" y2="372" stroke="{BORDER}" stroke-dasharray="4 4"/>')
    msgs = [
        (80, 290, 72, "email + mot de passe (+ « rester connecté »)", False),
        (290, 720, 102, "POST /auth/login (sans jeton)", False),
        (720, 290, 130, "access_token (60 min) + profil", True),
        (290, 510, 160, "tokenStorage.set : localStorage ou sessionStorage", False),
        (290, 80, 190, "redirection vers /dashboard du rôle", True),
        (510, 720, 228, "chaque appel : Authorization: Bearer <jeton>", False),
        (290, 720, 258, "rechargement de page : GET /auth/me", False),
        (720, 510, 290, "401 (jeton expiré ou invalide)", True),
        (510, 290, 318, "logout() : jeton effacé + cache vidé → /login", True),
        (510, 510, 348, "exception : keepSessionOn401 (changement de mot de passe)", False),
    ]
    for x1, x2, y, label, ret in msgs:
        if x1 == x2:
            b.append(path_arrow(f"M{x1},{y - 8} h34 v14 h-30"))
            b.append(text(x1 + 42, y + 3, label, 9.6, 400, INK, "start"))
            continue
        b.append(arrow(x1, y, x2 + (-6 if x2 > x1 else 6), y, dashed=ret, color=LINE if ret else OBSIDIAN))
        b.append(label_tag((x1 + x2) / 2, y - 5, label, 9.4, INK))
    return svg(800, 380, "".join(b))


def d_dataflow() -> str:
    b = []
    b.append(box(16, 40, 170, 80, "Composant", ["useQuery({ queryKey,", "queryFn })"], fill=LIME_SOFT, ink="#1f4313"))
    b.append(box(240, 40, 190, 80, "Cache TanStack Query", ["clé ['recruiter', 'postings']", "staleTime 30 s"],
                 fill="#eef0ff", ink="#2f3a8f"))
    b.append(box(484, 40, 170, 80, "Module API", ["recruiterApi.listPostings", "→ apiClient.get"], fill=SKY, ink=SKY_INK))
    b.append(box(708, 40, 176, 80, "API Render", ["GET /api/v1/job-postings", "page=1&size=100"], fill=AMBER,
                 ink=AMBER_INK))
    b.append(arrow(186, 80, 240, 80))
    b.append(arrow(430, 80, 484, 80, "si périmé", ly=72))
    b.append(arrow(654, 80, 708, 80))
    b.append(box(16, 168, 170, 70, "Action utilisateur", ["useMutation (ex. soumettre)"], fill=LIME_SOFT, ink="#1f4313"))
    b.append(box(240, 168, 414, 70, "onSuccess : invalidateQueries([…])", ["les listes concernées sont rechargées ; "
                                                                           "onError : message ApiError affiché"],
                 fill="#fff", stroke=OBSIDIAN))
    b.append(arrow(186, 203, 240, 203))
    b.append(path_arrow("M447,168 L380,122"))
    return svg(900, 250, "".join(b))


def d_palette() -> str:
    colors = [("--doxa-obsidian", "#0d100c"), ("--doxa-lime", "#94e054"), ("--doxa-canvas", "#eaece7"),
              ("--doxa-surface", "#ffffff"), ("--doxa-surface-muted", "#f5f6f3"), ("--doxa-text-primary", "#111310"),
              ("--doxa-text-secondary", "#5e645b"), ("--doxa-border", "#c8ccc4"), ("--doxa-error", "#dc2626"),
              ("--doxa-warning", "#d97706"), ("--doxa-success", "#16a34a"), ("--doxa-focus-green", "#2d5a1e")]
    b = []
    for i, (name, hexv) in enumerate(colors):
        col, row = i % 6, i // 6
        x, y = 16 + col * 146, 10 + row * 92
        b.append(f'<rect x="{x}" y="{y}" width="132" height="46" rx="10" fill="{hexv}" stroke="{BORDER}"/>')
        b.append(text(x, y + 62, name, 9.6, 600, INK, "start"))
        b.append(text(x, y + 76, hexv, 9.4, 400, MUTED, "start"))
    y = 200
    for i, (lbl, r) in enumerate([("radius-sm 8", 8), ("radius-md 10", 10), ("radius-lg 16", 16), ("radius-xl 22", 22),
                                  ("radius-pill", 23)]):
        x = 16 + i * 176
        b.append(f'<rect x="{x}" y="{y}" width="150" height="46" rx="{r}" fill="#fff" stroke="{OBSIDIAN}"/>')
        b.append(text(x + 75, y + 28, lbl, 10.5, 600, INK))
    b.append(f'<rect x="16" y="268" width="130" height="34" rx="17" fill="{LIME}"/>' + text(81, 290, "Primary", 11.5, 700, INK))
    b.append(f'<rect x="160" y="268" width="130" height="34" rx="17" fill="{OBSIDIAN}"/>' + text(225, 290, "Secondary", 11.5, 700, "#fff"))
    b.append(f'<rect x="304" y="268" width="130" height="34" rx="17" fill="#fff" stroke="{BORDER}"/>' + text(369, 290, "Outline", 11.5, 700, INK))
    b.append(f'<rect x="448" y="268" width="130" height="34" rx="17" fill="#fef2f2" stroke="#fecaca"/>' + text(513, 290, "Danger", 11.5, 700, "#b91c1c"))
    for i, (lbl, fill, ink) in enumerate([("Received", "#eff1ec", "#4b5148"), ("Shortlisted", "#e0f2fe", "#075985"),
                                          ("In evaluation", "#fffbeb", "#92400e"), ("Hired", "#ecfdf5", "#065f46"),
                                          ("Rejected", "#fef2f2", "#b91c1c")]):
        x = 600 + (i % 3) * 98
        y2 = 262 + (i // 3) * 26
        b.append(f'<rect x="{x}" y="{y2}" width="90" height="20" rx="10" fill="{fill}"/>' + text(x + 45, y2 + 14, lbl, 9.5, 700, ink))
    return svg(900, 318, "".join(b))


def d_build() -> str:
    b = []
    b.append(group(16, 20, 420, 210, "Développement (npm run dev)", fill="#fbfcfa"))
    b.append(box(36, 56, 170, 70, "Vite 6 (port 5173)", ["rechargement à chaud", "TypeScript + Tailwind"]))
    b.append(box(236, 56, 180, 70, "Proxy /api et /health", ["→ project-tc.onrender.com", "pas de CORS à gérer"],
                 fill=SKY, ink=SKY_INK))
    b.append(box(36, 146, 380, 66, "Variante locale complète", ["VITE_API_BASE_URL=http://localhost:8000 (API locale)"],
                 fill=GREY))
    b.append(arrow(206, 91, 236, 91))
    b.append(group(470, 20, 414, 210, "Production (npm run build)", fill="#fbfcfa"))
    b.append(box(490, 56, 176, 70, "tsc -b + vite build", ["vérification de types", "bundle optimisé"]))
    b.append(box(690, 56, 174, 70, "dist/ statique", ["index.html + JS + CSS", "683 ko (180 ko gzip)"],
                 fill=LIME_SOFT, ink="#1f4313"))
    b.append(box(490, 146, 374, 66, "Hébergement statique (à choisir)", ["VITE_API_BASE_URL = URL Render · origine "
                                                                        "ajoutée à CORS_ORIGINS de l'API"],
                 fill=AMBER, ink=AMBER_INK, dashed=True))
    b.append(arrow(666, 91, 690, 91))
    b.append(arrow(777, 126, 777, 146))
    return svg(900, 240, "".join(b))


# ============================================================ contenu
def build() -> str:
    cover = f"""
<div class="cover">
  <div class="band">
    <div class="tag">DOXA · TRAINING CAMP XIII · RAPPORT TECHNIQUE</div>
    <h1>Rapport technique<br>Frontend</h1>
    <p>Technologies, architecture, espaces de travail par rôle, navigation, gestion des données, sécurité,
    performance et design system.</p>
  </div>
  <div>
    <table class="meta">
      <tr><td>Produit</td><td>DOXA — plateforme interne de gestion du recrutement</td></tr>
      <tr><td>Périmètre</td><td>application web <code>frontend/</code></td></tr>
      <tr><td>API consommée</td><td>backend FastAPI hébergé sur Render</td></tr>
      <tr><td>Version</td><td>doxa-frontend 0.1.0 · état du dépôt au {DATE}</td></tr>
      <tr><td>Rapport compagnon</td><td>Rapport technique Backend et base de données</td></tr>
    </table>
    <h3>Sommaire</h3>
    <div class="toc">
      <div>1. Synthèse</div><div>2. Technologies</div><div>3. Architecture</div>
      <div>4. Structure du code</div><div>5. Espaces de travail par rôle</div><div>6. Navigation et gardes</div>
      <div>7. Authentification et session</div><div>8. Données et appels API</div><div>9. Sécurité</div>
      <div>10. Performance</div><div>11. Design system et UI</div><div>12. Build et déploiement</div>
      <div>13. Qualité, limites et suites</div>
    </div>
  </div>
</div>"""

    s1 = """
<h2>1. Synthèse</h2>
<p>Le frontend DOXA est une <b>application monopage (SPA)</b> en <b>React 19 et TypeScript</b>, construite avec
<b>Vite 6</b>. Elle offre un <b>espace de travail dédié à chacun des 7 rôles</b> (manager, DRH, recruteur,
coordinateur des évaluations, évaluateur, candidat, employé) et consomme exclusivement l'<b>API REST du backend
hébergé sur Render</b>. Aucune donnée n'est lue ailleurs que dans l'API : le frontend ne contient aucun secret et ne
parle jamais à la base de données.</p>
<div class="kpis">
  <div class="kpi"><b>7</b><span>rôles, 6 espaces de travail</span></div>
  <div class="kpi"><b>47</b><span>pages (écrans)</span></div>
  <div class="kpi"><b>88</b><span>fichiers TS/TSX · ≈ 12 100 lignes</span></div>
  <div class="kpi"><b>5</b><span>dépendances d'exécution seulement</span></div>
  <div class="kpi"><b>180 ko</b><span>JavaScript gzip (production)</span></div>
</div>"""

    s2 = "<h2>2. Technologies</h2>" + table(
        ["Domaine", "Technologie", "Usage"],
        [["Langage", "TypeScript ~5.7 (mode <code>strict</code>)", "typage de toutes les données échangées avec l'API"],
         ["Bibliothèque UI", "React 19 · React DOM 19", "composants fonctionnels, hooks, StrictMode"],
         ["Outil de build", "Vite 6 · @vitejs/plugin-react", "serveur de développement, proxy API, bundle de production"],
         ["Routage", "React Router DOM 7 (<code>createBrowserRouter</code>)", "routes imbriquées, gardes d'accès, redirections"],
         ["Données serveur", "TanStack Query 5", "cache, chargement, invalidation, mutations"],
         ["Styles", "Tailwind CSS 4 (@tailwindcss/vite) + variables CSS", "design system DOXA (tokens.css)"],
         ["Icônes", "lucide-react", "icônes vectorielles de la navigation et des actions"],
         ["HTTP", "<code>fetch</code> natif (aucune bibliothèque)", "client unique <code>lib/api/client.ts</code>"],
         ["Maquettes", "Figma (fichier « etic »)", "référence visuelle des espaces de travail"]],
        ["17%", "38%", "45%"]) + """
<p class="small">Choix délibérément sobre : 5 dépendances d'exécution (React, React DOM, React Router, TanStack Query,
lucide-react). Pas de bibliothèque d'état global (Redux…) : l'état serveur est dans TanStack Query, la session dans un
contexte React.</p>"""

    s3 = f"""
<h2>3. Architecture</h2>
<h3>3.1 Vue d'ensemble</h3>
{figure(d_architecture(), "Figure 1 — Le frontend s'exécute dans le navigateur et appelle l'API DOXA hébergée sur Render.")}
<h3>3.2 Couches</h3>
<p>Le code suit une organisation <b>par fonctionnalité</b> (<code>features/</code>) : chaque espace de travail
regroupe ses pages et son module d'API. Les pages ne font jamais d'appel <code>fetch</code> direct : elles passent par
un module d'API typé, lui-même basé sur le client commun.</p>
{figure(d_layers(), "Figure 2 — Couches de l'application et dossiers transverses.")}"""

    s4 = f"""
<h2>4. Structure du code</h2>
<table style="border:none"><tr><td style="border:none;width:62%">{d_tree()}</td>
<td style="border:none;font-size:9.4pt">
<p><b>Alias</b> <code>@/</code> → <code>src/</code> (Vite et TypeScript).</p>
<p><b>Une source par sujet</b> : les chemins d'API sont dans <code>endpoints.ts</code> ; les types et enums
reproduisent exactement les schémas du backend (<code>types/domain.ts</code>, <code>types/enums.ts</code>).</p>
<p><b>Par espace</b> : <code>features/&lt;espace&gt;/api/</code> (appels + hooks),
puis un dossier par écran (<code>dashboard/</code>, <code>candidates/</code>, …).</p>
<p><b>Composants UI</b> réutilisés partout : <code>PageHeader</code>, <code>Card</code>, <code>Button</code>,
<code>Badge</code> (statuts), <code>Form</code> (Field, Alert, StatCard, TableShell, FilterPills), <code>EmptyState</code>.</p>
</td></tr></table>
<p class="small">Figure 3 — Arborescence du dossier <code>frontend/</code>.</p>"""

    s5 = f"""
<h2>5. Espaces de travail par rôle</h2>
{figure(d_workspaces(), "Figure 4 — Les six espaces de travail et leurs menus (le candidat embauché devient « employé » et garde son espace).")}
{table(["Espace", "Écrans principaux", "Endpoints principaux"], [
    ["Manager", "tableau de bord, demandes (création, suivi), offres et matrice AHP, décisions à approuver",
     "<code>/recruitment-requests</code>, <code>/job-postings</code>, <code>/decisions</code>"],
    ["DRH", "examen des demandes et offres, candidatures et décision, entretiens, administration (comptes, structures, employés, audit)",
     "<code>/…/review</code>, <code>/applications/{id}/decisions</code>, <code>/users</code>, <code>/audit-logs</code>"],
    ["Recruteur", "demandes à traiter, éditeur d'offre et critères, candidats et documents, présélection, matching IA, recherche CV",
     "<code>/job-postings</code>, <code>/candidates</code>, <code>/documents</code>, <code>/match-ranking</code>, <code>/cv-search</code>"],
    ["Coordinateur", "kanban du processus d'évaluation, planification des entretiens et affectation des évaluateurs, rapports",
     "<code>/interviews</code>, <code>/interviews/{id}/evaluators</code>, <code>/evaluations</code>"],
    ["Évaluateur", "entretiens affectés, formulaire d'évaluation (notes par critère 1–5 + rapport), historique",
     "<code>/interviews</code>, <code>/criterion-scores</code>, <code>/evaluations/{id}/submit</code>"],
    ["Candidat / Employé", "progression de ses candidatures, entretiens (confirmer, demander un report), documents, profil et mot de passe",
     "<code>/candidates/me</code>, <code>/interviews/{id}/confirm</code>, <code>/auth/change-password</code>"]],
    ["14%", "50%", "36%"])}"""

    s6 = f"""
<h2>6. Navigation et gardes d'accès</h2>
<p>Le routeur (<code>routes/router.tsx</code>) emboîte trois niveaux de protection. Une même URL peut afficher une page
différente selon le rôle grâce au composant <code>ByRole</code> (ex. <code>/candidates</code>, <code>/dashboard</code>,
<code>/interviews</code>). Le menu latéral (<code>AppShell</code>) n'affiche que les entrées autorisées pour le rôle.</p>
{figure(d_routing(), "Figure 5 — Résolution d'une URL : authentification, rôle, puis page propre au rôle.")}
{table(["Groupe de routes", "Rôles autorisés"], [
    ["/dashboard, /notifications", "tous les rôles connectés"],
    ["/requests, /postings, /decisions (+ détails)", "MANAGER, HR (et RECRUITER pour /postings)"],
    ["/assignments, /matching, /preprocessing", "RECRUITER"],
    ["/cv-search", "HR, RECRUITER"],
    ["/workflow, /operations", "INTERNAL_EVALUATOR"],
    ["/assigned, /evaluations, /evaluations/:interviewId", "OPERATIONAL_EVALUATOR"],
    ["/applications, /admin/(users|structures|employees|audit)", "HR"],
    ["/candidates", "HR, RECRUITER, INTERNAL_EVALUATOR, OPERATIONAL_EVALUATOR"],
    ["/profile, /my-applications, /documents", "CANDIDATE, EMPLOYEE"],
    ["/interviews", "HR, RECRUITER, CANDIDATE, EMPLOYEE (coordinateur → /operations, évaluateur → /assigned)"]],
    ["48%", "52%"])}"""

    s7 = f"""
<h2>7. Authentification et session</h2>
{figure(d_auth(), "Figure 6 — Connexion, conservation du jeton, rechargement de page et expiration.")}
<ul>
<li>Le jeton JWT est conservé dans <code>localStorage</code> si l'utilisateur coche « rester connecté », sinon dans
<code>sessionStorage</code> (effacé à la fermeture de l'onglet).</li>
<li>Au démarrage, <code>AuthContext</code> appelle <code>/auth/me</code> : un jeton invalide est effacé.</li>
<li>Tout 401 déclenche une déconnexion centralisée (jeton et cache vidés), sauf les appels marqués
<code>keepSessionOn401</code> (mauvais mot de passe actuel lors d'un changement de mot de passe).</li>
<li>Les téléchargements de documents nécessitent le jeton : ils sont récupérés en <code>blob</code> puis enregistrés,
plutôt qu'ouverts par un lien direct.</li>
</ul>"""

    s8 = f"""
<h2>8. Données et appels API</h2>
{figure(d_dataflow(), "Figure 7 — Lecture via le cache TanStack Query, écriture via mutation puis invalidation.")}
{table(["Règle", "Mise en œuvre"], [
    ["Client unique", "<code>apiClient.get/post/patch/put/delete</code> : JSON ou <code>FormData</code> (dépôt de fichiers), en-tête Bearer automatique"],
    ["Erreurs", "le format backend <code>{error: {code, message, details}}</code> devient une <code>ApiError</code> ; les erreurs 422 listent les champs fautifs"],
    ["Cache", "<code>staleTime</code> 30 s, pas de rechargement au retour sur l'onglet, 2 nouvelles tentatives maximum (aucune sur 401/403/404/422)"],
    ["Clés", "préfixées par l'espace (<code>['recruiter', …]</code>, <code>['coordinator', …]</code>) ; 39 invalidations ciblées après mutation"],
    ["Volume", "210 utilisations de <code>useQuery</code> / <code>useMutation</code> / <code>useQueries</code> ; listes paginées (size ≤ 100)"],
    ["Temps réel", "compteur de notifications rafraîchi toutes les 60 s"],
    ["Configuration", "<code>VITE_API_BASE_URL</code> (vide en développement : passage par le proxy Vite)"]], ["18%", "82%"])}"""

    s9 = """
<h2>9. Sécurité</h2>
""" + table(
        ["Sujet", "Mesure", "Statut"],
        [["Autorité", "le frontend n'applique aucune règle de sécurité définitive : l'API refuse (403) ou masque (404) "
                      "tout accès non autorisé ; les gardes et menus ne servent qu'à l'ergonomie", "✅"],
         ["Secrets", "aucun secret dans le bundle ; seule l'URL publique de l'API est configurée", "✅"],
         ["XSS", "rendu React échappé par défaut ; aucun <code>dangerouslySetInnerHTML</code> ni <code>eval</code> (vérifié)", "✅"],
         ["Jeton", "durée de vie 60 min, effacé à la déconnexion et à tout 401 ; stockage web exposé en cas de XSS "
                   "(alternative : cookie <code>HttpOnly</code>, à décider avec le backend)", "🟡"],
         ["Données sensibles", "le score IA n'est jamais affiché dans l'espace candidat ; les évaluations ne lui sont pas accessibles", "✅"],
         ["Mot de passe", "changement avec mot de passe actuel ; 8 à 128 caractères ; jamais conservé côté client", "✅"],
         ["Fichiers", "dépôt limité aux rôles recruteur/DRH par l'API ; téléchargement authentifié", "✅"],
         ["En-têtes HTTP", "CSP et en-têtes de sécurité à configurer sur l'hébergement statique", "🟡"]],
        ["15%", "72%", "13%"])

    s10 = """
<h2>10. Performance</h2>
""" + table(
        ["Mesure", "Valeur", "Commentaire"],
        [["Bundle JavaScript", "683 ko (180 ko gzip)", "un seul fichier ; Vite signale le dépassement de 500 ko"],
         ["Feuille de style", "34,6 ko (7 ko gzip)", "Tailwind 4 ne génère que les classes utilisées"],
         ["Build de production", "≈ 0,9 s · 1 718 modules", "Vite 6 (esbuild + Rollup)"],
         ["Appels réseau", "cache 30 s, déduplication des requêtes identiques", "TanStack Query"],
         ["Latence API", "p95 &lt; 210 ms en lecture (Render)", "voir le rapport backend § 10"]],
        ["24%", "30%", "46%"]) + """
<div class="note"><b>Optimisation recommandée :</b> découper le bundle par espace de travail avec
<code>React.lazy()</code> et des imports dynamiques dans le routeur. Chaque rôle ne téléchargerait que ses écrans,
ce qui réduirait le premier chargement d'environ la moitié.</div>"""

    s11 = f"""
<h2>11. Design system et interface</h2>
<p>Les couleurs, rayons, ombres et la typographie viennent du design system DOXA (maquettes Figma). Ils sont
définis une seule fois comme variables CSS (<code>styles/tokens.css</code>) et utilisés dans les classes Tailwind
(<code>bg-[var(--doxa-lime)]</code>). Tous les espaces partagent la même mise en page : barre latérale blanche,
contenu sur fond clair, cartes à coins arrondis.</p>
{figure(d_palette(), "Figure 8 — Couleurs, rayons, variantes de boutons et badges de statut.")}
<ul>
<li>Statuts métier affichés par des badges cohérents (demande, offre, candidature, entretien, décision).</li>
<li>États vides, chargements et erreurs gérés sur chaque écran (<code>EmptyState</code>, <code>Alert</code>).</li>
<li>Confirmation explicite avant les actions irréversibles (ex. soumission d’un rapport d’évaluation).</li>
<li>Libellés de l'interface en anglais ; documentation en français.</li>
</ul>"""

    s12 = f"""
<h2>12. Build et déploiement</h2>
{figure(d_build(), "Figure 9 — Développement avec proxy vers Render, et build de production statique.")}
{table(["Commande", "Effet"], [
    ["<code>npm install</code>", "installation des dépendances"],
    ["<code>npm run dev</code>", "serveur de développement sur http://localhost:5173, API Render via proxy"],
    ["<code>npx tsc --noEmit -p tsconfig.app.json</code>", "vérification TypeScript complète"],
    ["<code>npm run build</code>", "build de production dans <code>dist/</code>"],
    ["<code>npm run preview</code>", "prévisualisation locale du build"]], ["45%", "55%"])}
<div class="note"><b>Hébergement.</b> Le backend et la base sont <b>hébergés sur Render</b>. Le frontend se lance
aujourd'hui avec Vite. Le build produit des fichiers statiques déployables sur n'importe quel hébergeur statique (par
exemple un Static Site Render), à condition de définir <code>VITE_API_BASE_URL</code> et d'ajouter l'origine du site
aux <code>CORS_ORIGINS</code> de l'API.</div>"""

    s13 = """
<h2>13. Qualité, limites et prochaines étapes</h2>
<ul>
<li><b>Typage</b> : TypeScript strict (<code>noUnusedLocals</code>, <code>noUnusedParameters</code>) ; la vérification
complète passe sans erreur.</li>
<li><b>Script <code>typecheck</code></b> : <code>npm run typecheck</code> vise le <code>tsconfig.json</code> racine, qui
ne liste aucun fichier ; utiliser <code>tsc -p tsconfig.app.json</code> (à corriger).</li>
<li><b>Lint</b> : le script <code>lint</code> appelle ESLint, absent des dépendances : à ajouter et configurer.</li>
<li><b>Tests</b> : pas encore de tests automatisés côté frontend (proposition : Vitest + Testing Library pour les
composants et les gardes de rôle).</li>
<li><b>Dépôt Git</b> : <code>node_modules/</code> et <code>dist/</code> ont été versionnés par erreur ; à retirer du suivi.</li>
<li><b>Performance</b> : découpage du bundle par espace (§ 10).</li>
<li><b>Déploiement</b> : choisir l'hébergement statique et configurer CSP / en-têtes de sécurité.</li>
</ul>
<p class="small">Sources : code du dépôt (<code>frontend/</code>), build de production mesuré le 22/12/2026,
<code>docs/API-CONTRACT.md</code>, <code>backend/API.md</code>.</p>"""

    return page("DOXA — Rapport technique Frontend",
                cover + s1 + s2 + s3 + s4 + s5 + s6 + s7 + s8 + s9 + s10 + s11 + s12 + s13)
