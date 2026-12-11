from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from psycopg import Connection

from ..reporting import service
from .dependencies import Database, User, database

router = APIRouter(prefix="/reports", tags=["Role reports"])
Kind = Literal["importer", "fleet", "warehouse", "customs", "safety", "environment"]
Search = Annotated[str, Query(max_length=80)]
# The server-side cursor must remain open until the CSV response has finished.
ExportDatabase = Annotated[Connection, Depends(database, scope="request")]


@router.get("/{kind}")
def report(kind: Kind, user: User, db: Database, shipment: Search = "", start: date | None = None,
           end: date | None = None, page: Annotated[int, Query(ge=1, le=2147483647)] = 1):
    scope = service.scope(kind, user)
    query, params = service.filtered(kind, scope, shipment, start, end)
    return service.page(db, query, params, page)


@router.get("/{kind}/export")
def export(kind: Kind, user: User, db: ExportDatabase, shipment: Search = "", start: date | None = None,
           end: date | None = None):
    scope = service.scope(kind, user, export=True)
    query, params = service.filtered(kind, scope, shipment, start, end)
    return StreamingResponse(service.export_csv(db, query, params), media_type="text/csv; charset=utf-8",
                             headers={"Content-Disposition": f'attachment; filename="chemtrack-{kind}.csv"'})
