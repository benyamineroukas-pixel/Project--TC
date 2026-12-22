from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.deps import SessionDep, require_roles
from app.core.enums import Role
from app.core.errors import error_responses
from app.db.models import User
from app.modules.cv_search import service
from app.modules.cv_search.schemas import CvSearchRequest, CvSearchResult

router = APIRouter(prefix="/cv-search", tags=["cv-search"])

Searcher = Annotated[User, Depends(require_roles(*service.SEARCH_ROLES))]


@router.post("", response_model=CvSearchResult,
             summary="Rechercher des profils dans les CV en langage naturel (DRH, recruteur)",
             description="Fonctionnalité « retrieve info CV » de l'équipe IA. La recherche porte uniquement sur "
             "les CV (documents de type CV) du périmètre de l'utilisateur, éventuellement limités à une offre. "
             "Chaque résultat cite les passages du CV qui justifient chaque critère. Résultat indicatif : "
             "aucun statut n'est modifié. Les candidats et employés n'y ont pas accès. "
             "Erreurs propres : 503 AI_SERVICE_UNAVAILABLE, 422 AI_QUERY_NOT_UNDERSTOOD.",
             responses=error_responses(401, 403, 404, 422, 503))
def search_cvs(data: CvSearchRequest, session: SessionDep, user: Searcher):
    return service.search(session, user, data)
