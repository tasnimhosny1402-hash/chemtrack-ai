import re
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from .dependencies import Database

router = APIRouter(prefix="/public/verification", tags=["Public verification"])


class PublicVerification(BaseModel):
    registration_number: str
    status: Literal["registered", "delivered"]


@router.get("/{token}", response_model=PublicVerification)
def verify(token: str, db: Database):
    if re.fullmatch(r"CT-[0-9]{4}-[0-9]{5,19}", token.upper()):
        column = "registration_number"
        key = token.upper()
    else:
        column = "verification_token"
        try:
            key = UUID(token)
        except ValueError:
            raise HTTPException(404, "Shipment not found") from None
    row = db.execute(
        f"""SELECT s.registration_number,
                  CASE WHEN d.confirmed_at IS NULL THEN 'registered' ELSE 'delivered' END AS status
           FROM shipments s LEFT JOIN final_deliveries d ON d.shipment_id=s.id
           WHERE s.{column}=%s AND s.registration_number IS NOT NULL""", (key,),
    ).fetchone()
    if not row:
        raise HTTPException(404, "Shipment not found")
    return row
