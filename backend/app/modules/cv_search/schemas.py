import uuid

from pydantic import BaseModel, Field

from app.core.enums import ApplicationStatus
from app.core.schemas import InputModel

ADVISORY = (
    "Résultats indicatifs produits par l'IA à partir du texte des CV : ils aident à repérer des profils, "
    "mais ne décident jamais d'une présélection ni d'une embauche. Vérifiez toujours le CV."
)


class CvSearchRequest(InputModel):
    query: str = Field(min_length=3, max_length=500,
                       description="Demande en langage naturel, ex. « 3 ans d'expérience en comptabilité et SAP »")
    job_posting_id: uuid.UUID | None = Field(
        default=None, description="Limiter la recherche aux CV des candidatures de cette offre"
    )
    verify: bool = Field(default=True, description="Vérification stricte de chaque critère par le LLM (plus lent)")
    limit: int = Field(default=10, ge=1, le=30, description="Nombre maximum de CV renvoyés")


class CvEvidence(BaseModel):
    criterion: str
    matched_statement: str | None = Field(description="Fait extrait du CV le plus proche du critère")
    matched_quote: str | None = Field(description="Citation exacte du CV associée à ce fait")
    similarity: float | None
    verified: bool | None = Field(description="null si la vérification LLM n'a pas été demandée")
    proof_quote: str | None = Field(description="Citation exacte retenue par la vérification LLM")


class CvSearchItem(BaseModel):
    rank: int
    document_id: uuid.UUID
    file_name: str
    candidate_id: uuid.UUID
    candidate_name: str
    application_id: uuid.UUID | None
    application_status: ApplicationStatus | None
    job_posting_id: uuid.UUID | None
    job_title: str | None
    similarity: float = Field(description="Similarité sémantique moyenne (0-1)")
    rerank_score: float | None
    verified_count: int | None = Field(description="Critères prouvés par la vérification LLM")
    criteria_count: int
    all_criteria_proven: bool | None
    evidence: list[CvEvidence]


class CvSearchResult(BaseModel):
    query: str
    criteria: list[str] = Field(description="Critères obligatoires compris par l'IA")
    exclusions: list[str]
    required_entities: list[str]
    verified: bool
    scanned_documents: int = Field(description="CV du périmètre pris en compte")
    indexed_now: int = Field(description="CV indexés pendant cette requête")
    pending_index: int = Field(description="CV pas encore indexés (relancer plus tard)")
    unreadable_documents: int = Field(description="CV dont le texte n'a pas pu être extrait (scan, format)")
    preselected: int = Field(description="CV qui passent la présélection sémantique")
    verification_errors: int
    scoring_version: str
    advisory_notice: str = ADVISORY
    items: list[CvSearchItem]
