from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from psycopg import sql
from pydantic import Field, StringConstraints

from ..access.identity import Identity, Input, record_event

Key = Annotated[str, StringConstraints(min_length=1, max_length=80)]
Quantity = Annotated[Decimal, Field(ge=1, le=30000, max_digits=8, decimal_places=3)]
MUSCAT = ZoneInfo("Asia/Muscat")
TABLES = {
    "material_id": "materials",
    "carrier_id": "carriers",
    "vehicle_id": "vehicles",
    "driver_id": "drivers",
    "warehouse_id": "warehouses",
}


class Revision(Input):
    version: Annotated[int, Field(ge=1)]


Origin = Literal["sohar_port", "sohar_free_zone"]


class Registration(Revision):
    """Replacement of the editable draft fields. Missing values remain unfilled."""

    material_id: Key | None = None
    quantity_kg: Quantity | None = None
    carrier_id: Key | None = None
    vehicle_id: Key | None = None
    driver_id: Key | None = None
    warehouse_id: Key | None = None
    origin: Origin | None = None


COLUMNS = """id, reference, status, created_at, version, material_id, quantity_kg, origin,
             warehouse_id, carrier_id, vehicle_id, driver_id, submitted_at, registration_number, return_reason,
             permit_number, permit_issued_at, approved_route, received_at,
             CASE WHEN registration_number IS NOT NULL THEN verification_token END AS verification_token"""


def lookup(db, organization_id: UUID, shipment_id: UUID, *, lock=False):
    row = db.execute(
        f"SELECT {COLUMNS} FROM shipments WHERE organization_id=%s AND id=%s"
        + (" FOR UPDATE" if lock else ""),
        (organization_id, shipment_id),
    ).fetchone()
    if row is None:
        raise HTTPException(404, "Shipment not found")
    return row


def license_for(db, organization_id, *, lock=False):
    return db.execute(
        "SELECT number, expires_on FROM importer_licenses WHERE organization_id=%s"
        + (" FOR SHARE" if lock else ""),
        (organization_id,),
    ).fetchone()


def directory(db, organization_id):
    result = {
        table: db.execute(sql.SQL("SELECT * FROM {} ORDER BY id").format(sql.Identifier(table))).fetchall()
        for table in TABLES.values()
    }
    return {**result, "importer_license": license_for(db, organization_id)}


def check(db, fields, organization_id, *, submitting):
    errors = {}
    selected = {}
    today = datetime.now(MUSCAT).date()
    for field, table in TABLES.items():
        value = fields[field]
        if not value:
            if submitting:
                errors[field] = "required"
            continue
        row = db.execute(
            sql.SQL("SELECT * FROM {} WHERE id=%s FOR SHARE").format(sql.Identifier(table)), (value,)
        ).fetchone()
        if row is None:
            errors[field] = "unknown"
            continue
        selected[field] = row
        if submitting and row.get("expires_on") and row["expires_on"] < today:
            errors[field] = "expired"
    for field in ("vehicle_id", "driver_id"):
        if (
            field in selected
            and fields["carrier_id"]
            and selected[field]["carrier_id"] != fields["carrier_id"]
        ):
            errors[field] = "carrier_mismatch"
    material, warehouse = selected.get("material_id"), selected.get("warehouse_id")
    if material and warehouse and material["hazard_class"] not in warehouse["classes"]:
        errors["warehouse_id"] = "incompatible"
    if (
        "vehicle_id" in selected
        and fields["quantity_kg"]
        and fields["quantity_kg"] > selected["vehicle_id"]["capacity_kg"]
    ):
        errors["quantity_kg"] = "capacity"
    if submitting:
        for field in ("origin", "quantity_kg"):
            if not fields[field]:
                errors[field] = "required"
        license = license_for(db, organization_id, lock=True)
        if license is None or license["expires_on"] < today:
            errors["importer_license"] = "expired" if license else "missing_license"
        selected["importer_license"] = license
    if errors:
        raise HTTPException(422, detail={"fields": errors})
    return selected


def editable(row, expected_version):
    if row["status"] not in ("draft", "returned") or row["version"] != expected_version:
        raise HTTPException(409, "Shipment changed. Reload the current record.")


def save(db, user: Identity, shipment_id: UUID, data: Registration):
    row = lookup(db, user.organization_id, shipment_id, lock=True)
    editable(row, data.version)
    fields = data.model_dump(exclude={"version"})
    check(db, fields, user.organization_id, submitting=False)
    result = db.execute(
        f"""UPDATE shipments SET material_id=%(material_id)s, quantity_kg=%(quantity_kg)s,
                        carrier_id=%(carrier_id)s, vehicle_id=%(vehicle_id)s, driver_id=%(driver_id)s,
                        warehouse_id=%(warehouse_id)s, origin=%(origin)s, version=version+1
                        WHERE id=%(id)s RETURNING {COLUMNS}""",
        {**fields, "id": shipment_id},
    ).fetchone()
    record_event(
        db,
        user.id,
        user.organization_id,
        "shipment.correction_saved" if row["status"] == "returned" else "shipment.draft_updated",
        shipment_id,
        {"version": result["version"]},
    )
    return result


def submit(db, user: Identity, shipment_id: UUID, data: Revision):
    row = lookup(db, user.organization_id, shipment_id, lock=True)
    if row["status"] != "draft":
        # A customs decision can advance the shipment before the importer retries submission.
        replay = db.execute(
            """SELECT 1 FROM access_events WHERE target_id=%s AND action='shipment.submitted'
               AND details->>'revision'=%s""",
            (shipment_id, str(data.version)),
        ).fetchone()
        if replay:
            return row
    editable(row, data.version)
    selected = check(db, row, user.organization_id, submitting=True)
    result = db.execute(
        f"""UPDATE shipments SET status='pending_customs', submitted_at=now(), version=version+1,
                        return_reason=NULL, registration_number=COALESCE(registration_number, 'CT-' || to_char(now() AT TIME ZONE 'Asia/Muscat','YYYY') || '-' ||
                                            nextval('shipment_registration_seq')::text)
                        WHERE id=%s RETURNING {COLUMNS}""",
        (shipment_id,),
    ).fetchone()
    # Preserve the registry entries used for this decision, including license identifiers and expiry.
    evidence = {
        key: {k: v.isoformat() if hasattr(v, "isoformat") else v for k, v in entry.items()}
        for key, entry in selected.items()
    }
    record_event(
        db,
        user.id,
        user.organization_id,
        "shipment.submitted",
        shipment_id,
        {
            "registration_number": result["registration_number"],
            "revision": data.version,
            "origin": row["origin"],
            "quantity_kg": str(row["quantity_kg"]),
            "registry": evidence,
        },
    )
    return result
