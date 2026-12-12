from datetime import datetime
from uuid import UUID

from ..access.identity import record_event
from .service import MUSCAT
from ..transport.eligibility import state as credential_state


def inspect_shipment(db, officer, key: str | UUID):
    # Read the last submitted declaration, never unpublished edits to a returned shipment.
    # Resolve credentials from today's registry, not the snapshot that customs reviewed.
    qr = isinstance(key, UUID)
    predicate = "s.verification_token=%s" if qr else "s.registration_number=%s"
    row = db.execute(
        f"""SELECT s.id, s.registration_number, s.status, s.permit_number, s.permit_issued_at,
                   s.approved_route,
                   s.received_at, t.status AS trip, f.confirmed_at, o.name AS importer,
                   j.origin, COALESCE(e.details->>'quantity_kg',
                       CASE WHEN s.status <> 'returned' THEN s.quantity_kg::text END) AS quantity_kg,
                   e.details->'registry' AS registry, l.number AS importer_number,
                   l.expires_on AS importer_expiry, c.license AS carrier_number, c.expires_on AS carrier_expiry,
                   v.expires_on AS vehicle_expiry, d.certificate AS driver_number, d.expires_on AS driver_expiry,
                   p.license_expiry,p.eligibility_expiry,p.material_ids,
                   w.license AS warehouse_number, w.expires_on AS warehouse_expiry
            FROM shipments s
            JOIN LATERAL (
                SELECT details FROM access_events WHERE target_id=s.id AND action='shipment.submitted'
                ORDER BY id DESC LIMIT 1
            ) e ON true
            JOIN traffic_jurisdictions j ON j.account_id=%s AND j.origin=COALESCE(
                e.details->>'origin', CASE WHEN s.status <> 'returned' THEN s.origin END)
            JOIN accounts a ON a.id=j.account_id AND a.active
            JOIN organizations agency ON agency.id=a.organization_id AND agency.kind='traffic'
            JOIN organizations o ON o.id=s.organization_id
            LEFT JOIN importer_licenses l ON l.organization_id=s.organization_id
            LEFT JOIN carriers c ON c.id=e.details#>>'{{registry,carrier_id,id}}'
            LEFT JOIN vehicles v ON v.id=e.details#>>'{{registry,vehicle_id,id}}' AND v.carrier_id=c.id
            LEFT JOIN drivers d ON d.id=e.details#>>'{{registry,driver_id,id}}' AND d.carrier_id=c.id
            LEFT JOIN carrier_links cl ON cl.carrier_id=c.id
            LEFT JOIN driver_links dl ON dl.driver_id=d.id
            LEFT JOIN driver_credentials p ON p.driver_id=d.id AND p.organization_id=cl.organization_id
                 AND p.account_id=dl.account_id
            LEFT JOIN warehouses w ON w.id=e.details#>>'{{registry,warehouse_id,id}}'
            LEFT JOIN trips t ON t.shipment_id=s.id
            LEFT JOIN final_deliveries f ON f.shipment_id=s.id
            WHERE {predicate} AND s.registration_number IS NOT NULL
            FOR SHARE OF a,j,s""",
        (officer.id, key if qr else key.upper()),
    ).fetchone()
    if not row or not row["quantity_kg"]:
        return None

    now = datetime.now(MUSCAT)
    registry = row["registry"]

    def label(field):
        entry = registry[field]
        return {"en": entry["name_en"], "ar": entry["name_ar"]}

    def document(kind):
        expiry = row[kind + "_expiry"]
        number = row.get(kind + "_number")
        state = "missing"
        if expiry and (number or kind == "vehicle"):
            state = "expired" if expiry < now.date() else "current"
        return {"number": number, "expires_on": expiry, "state": state}

    material = registry["material_id"]
    documents = {kind: document(kind) for kind in ("vehicle", "driver", "carrier", "importer", "warehouse")}
    for kind in ("license", "eligibility"):
        applies = kind == "license" or material["id"] in (row["material_ids"] or [])
        expiry = row[kind + "_expiry"] if applies else None
        documents[kind] = {"number": None, "expires_on": expiry, "state": credential_state(expiry, now.date())}
    record_event(db, officer.id, officer.organization_id, "traffic.verified", row["id"],
                 {"method": "qr" if qr else "number", "origin": row["origin"]})
    return {
        "checked_at": now, "registration_number": row["registration_number"],
        "origin": row["origin"], "status": row["status"],
        "trip": "delivered" if row["confirmed_at"] else "received" if row["received_at"] else row["trip"],
        "approved_route": row["approved_route"],
        "permit_number": row["permit_number"], "permit_issued_at": row["permit_issued_at"],
        "material": {**label("material_id"), "un_number": material["un_number"],
                     "hazard_class": material["hazard_class"], "packing_group": material["packing_group"],
                     "quantity_kg": row["quantity_kg"]},
        "importer": row["importer"], "carrier": label("carrier_id"), "vehicle": label("vehicle_id"),
        "driver": label("driver_id"), "warehouse": label("warehouse_id"),
        "documents": documents,
    }
