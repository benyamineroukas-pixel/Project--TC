"""Recherche en langage naturel dans les CV (fonctionnalité « retrieve info CV » de l'équipe IA).

Rôle du backend :
1. décider quels CV l'utilisateur peut interroger (même périmètre que GET /documents) ;
2. faire indexer par le service IA les CV qu'il ne connaît pas encore ;
3. lancer la recherche sur CES identifiants uniquement, puis rattacher chaque CV
   à son candidat et à sa candidature (tables documents, candidates, applications) ;
4. tracer la recherche dans le journal d'audit.

Aucune table n'est ajoutée : le service IA garde son propre index (texte, vecteurs) hors
de la base. Pour conserver un résultat, le recruteur l'enregistre comme
application_match_assessments via POST /applications/{id}/match-assessments.
"""

import logging
import uuid

from sqlalchemy import exists, or_
from sqlmodel import Session, select

from app.core.access import get_visible_posting
from app.core.enums import DocumentType, Role
from app.db.models import Application, Candidate, Document, JobPosting, User
from app.integrations.ai import cv_search_client as ai
from app.modules.audit.service import record
from app.modules.cv_search.schemas import CvEvidence, CvSearchItem, CvSearchRequest, CvSearchResult
from app.modules.documents import storage
from app.modules.documents.service import document_scope

logger = logging.getLogger(__name__)

SEARCH_ROLES = (Role.HR, Role.RECRUITER)
MAX_SCANNED_CVS = 2000  # garde-fou : au-delà, filtrer par offre
MAX_INDEX_PER_SEARCH = 20  # indexation LLM coûteuse : le reste sera indexé aux recherches suivantes
MAX_INDEX_BATCH_BYTES = 40 * 1024 * 1024


def _scoped_cvs(session: Session, user: User, posting: JobPosting | None) -> list[Document]:
    stmt = document_scope(select(Document).where(Document.document_type == DocumentType.CV), user)
    if posting is not None:
        stmt = stmt.where(
            exists(
                select(Application.id).where(
                    Application.job_posting_id == posting.id,
                    Application.candidate_id == Document.candidate_id,
                    or_(Application.cv_id == Document.id, Document.application_id == Application.id),
                )
            )
        )
    return list(session.exec(stmt.order_by(Document.created_at.desc()).limit(MAX_SCANNED_CVS)))


def _read_file(doc: Document) -> bytes | None:
    try:
        path = storage.path_for(doc.storage_key)
    except Exception:
        return None
    return path.read_bytes() if path.is_file() else None


def _index_missing(docs_by_id: dict[str, Document], missing: list[str]) -> tuple[int, int, int]:
    """Envoie au service IA les CV inconnus. Renvoie (indexés, illisibles, restant à indexer)."""
    batch: list[tuple[str, str, bytes]] = []
    size = 0
    unreadable = 0
    for doc_id in missing:
        if len(batch) >= MAX_INDEX_PER_SEARCH:
            break
        content = _read_file(docs_by_id[doc_id])
        if content is None:  # fichier absent du stockage
            unreadable += 1
            continue
        if batch and size + len(content) > MAX_INDEX_BATCH_BYTES:
            break
        batch.append((doc_id, docs_by_id[doc_id].file_name, content))
        size += len(content)
    if not batch:
        return 0, unreadable, len(missing) - unreadable
    result = ai.index_documents(batch)
    indexed = len(result["indexed"])
    unreadable += len(result["unreadable"])
    return indexed, unreadable, max(len(missing) - indexed - unreadable, 0)


def _application_for(session: Session, doc: Document, posting: JobPosting | None) -> Application | None:
    stmt = select(Application).where(
        Application.candidate_id == doc.candidate_id,
        or_(Application.cv_id == doc.id, Application.id == doc.application_id),
    )
    if posting is not None:
        stmt = stmt.where(Application.job_posting_id == posting.id)
    return session.exec(stmt.order_by(Application.created_at.desc())).first()


def _opt_float(value) -> float | None:
    try:
        return None if value is None else float(value)
    except (TypeError, ValueError):
        return None


def search(session: Session, user: User, data: CvSearchRequest) -> CvSearchResult:
    posting = get_visible_posting(session, user, data.job_posting_id) if data.job_posting_id else None
    docs = _scoped_cvs(session, user, posting)
    docs_by_id = {str(d.id): d for d in docs}
    ids = list(docs_by_id)

    indexed_now = unreadable = pending = 0
    raw: dict = {"criteria": [], "exclusions": [], "required_entities": [], "results": []}
    if ids:
        status = ai.index_status(ids)
        missing = [i for i in status["missing"] if i in docs_by_id]
        if missing:
            indexed_now, unreadable, pending = _index_missing(docs_by_id, missing)
        raw = ai.search(data.query, ids, data.verify, data.limit)

    criteria = [str(c) for c in raw.get("criteria", [])]
    items: list[CvSearchItem] = []
    titles: dict[uuid.UUID, str] = {}
    for res in raw.get("results", []):
        doc = docs_by_id.get(str(res.get("document_id")))
        if doc is None:  # jamais hors périmètre, même si le service IA renvoyait un autre id
            continue
        cand = session.get(Candidate, doc.candidate_id)
        app = _application_for(session, doc, posting)
        if app is not None and app.job_posting_id not in titles:
            jp = session.get(JobPosting, app.job_posting_id)
            titles[app.job_posting_id] = jp.title if jp else ""
        evidence = [
            CvEvidence(
                criterion=str(e.get("criterion", "")),
                matched_statement=e.get("statement"),
                matched_quote=e.get("quote"),
                similarity=_opt_float(e.get("similarity")),
                verified=e.get("verified") if isinstance(e.get("verified"), bool) else None,
                proof_quote=e.get("proof_quote"),
            )
            for e in res.get("evidence", [])
        ]
        verified_count = sum(1 for e in evidence if e.verified) if data.verify else None
        items.append(
            CvSearchItem(
                rank=len(items) + 1,
                document_id=doc.id,
                file_name=doc.file_name,
                candidate_id=doc.candidate_id,
                candidate_name=f"{cand.first_name} {cand.last_name}" if cand else "",
                application_id=app.id if app else None,
                application_status=app.status if app else None,
                job_posting_id=app.job_posting_id if app else None,
                job_title=titles.get(app.job_posting_id) if app else None,
                similarity=_opt_float(res.get("similarity")) or 0.0,
                rerank_score=_opt_float(res.get("rerank")),
                verified_count=verified_count,
                criteria_count=len(criteria),
                all_criteria_proven=(verified_count == len(criteria) and len(criteria) > 0)
                if data.verify else None,
                evidence=evidence,
            )
        )

    record(session, user, "cv_search.performed", "job_posting" if posting else "document",
           posting.id if posting else None,
           {"query": data.query, "verify": data.verify, "scanned": len(ids), "results": len(items)})
    session.commit()

    return CvSearchResult(
        query=data.query,
        criteria=criteria,
        exclusions=[str(x) for x in raw.get("exclusions", [])],
        required_entities=[str(x) for x in raw.get("required_entities", [])],
        verified=data.verify,
        scanned_documents=len(ids),
        indexed_now=indexed_now,
        pending_index=pending,
        unreadable_documents=unreadable,
        preselected=int(raw.get("preselected", len(items)) or 0),
        verification_errors=int(raw.get("verification_errors", 0) or 0),
        scoring_version=str(raw.get("scoring_version", "rag-cv-v1")),
        items=items,
    )


def push_to_index(document_id: uuid.UUID, file_name: str, storage_key: str) -> None:
    """Tâche de fond après le dépôt d'un CV : indexation anticipée, au mieux.
    Une erreur ici n'affecte jamais le dépôt (le CV sera indexé à la prochaine recherche)."""
    if not ai.is_configured():
        return
    try:
        path = storage.path_for(storage_key)
        ai.index_documents([(str(document_id), file_name, path.read_bytes())])
    except Exception as exc:
        logger.warning("Indexation anticipée du CV %s impossible : %s", document_id, type(exc).__name__)
