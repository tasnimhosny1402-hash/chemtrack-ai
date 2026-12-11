from fastapi import HTTPException

from ..access.identity import record_event


SCOPES = {
    "owner": "s.organization_id=%s AND s.received_at IS NOT NULL",
    "warehouse": """d.shipment_id IS NOT NULL AND EXISTS (SELECT 1 FROM warehouse_assignments a
                    WHERE a.account_id=%s AND a.warehouse_id=s.warehouse_id)""",
    "recipient": "d.recipient_id=%s AND d.released_at IS NOT NULL",
}

SELECT = """SELECT s.id,s.registration_number,s.verification_token,s.quantity_kg,s.material_id,m.name_en AS material_en,
                   m.name_ar AS material_ar,w.name_en AS warehouse_en,w.name_ar AS warehouse_ar,
                   o.name AS recipient,d.requested_at,d.released_at,d.confirmed_at,
                   CASE WHEN d.confirmed_at IS NOT NULL THEN 'delivered'
                        WHEN d.released_at IS NOT NULL THEN 'released'
                        WHEN d.requested_at IS NOT NULL THEN 'requested' ELSE 'available' END AS status
            FROM shipments s JOIN materials m ON m.id=s.material_id JOIN warehouses w ON w.id=s.warehouse_id
            LEFT JOIN final_deliveries d ON d.shipment_id=s.id LEFT JOIN organizations o ON o.id=d.recipient_id"""


def records(db, user, scope, shipment_id=None):
    query = SELECT + " WHERE " + SCOPES[scope]
    args = [user.id if scope == "warehouse" else user.organization_id]
    if shipment_id is None:
        return db.execute(query + " ORDER BY d.confirmed_at NULLS FIRST,d.requested_at,s.id", args).fetchall()
    row = db.execute(query + " AND s.id=%s", (*args, shipment_id)).fetchone()
    if not row:
        raise HTTPException(404, "Delivery not found")
    return row


ELIGIBLE_RECIPIENT = """o.kind='recipient' AND EXISTS (
    SELECT 1 FROM accounts a JOIN account_roles r ON r.account_id=a.id
    WHERE a.organization_id=o.id AND a.active AND r.role='recipient')"""


def recipients(db):
    return db.execute("SELECT o.id,o.name FROM organizations o WHERE " + ELIGIBLE_RECIPIENT + " ORDER BY o.name").fetchall()


def request_delivery(db, user, shipment_id, recipient_id):
    shipment = db.execute(
        """SELECT id FROM shipments WHERE id=%s AND organization_id=%s AND received_at IS NOT NULL FOR UPDATE""",
        (shipment_id, user.organization_id),
    ).fetchone()
    if not shipment:
        raise HTTPException(404, "Received shipment not found")
    existing = db.execute("SELECT recipient_id FROM final_deliveries WHERE shipment_id=%s", (shipment_id,)).fetchone()
    if existing:
        if existing["recipient_id"] != recipient_id:
            raise HTTPException(409, "Delivery already addressed to another recipient")
    else:
        if not db.execute("SELECT 1 FROM organizations o WHERE o.id=%s AND " + ELIGIBLE_RECIPIENT, (recipient_id,)).fetchone():
            raise HTTPException(422, "Choose an active recipient organization")
        db.execute("INSERT INTO final_deliveries(shipment_id,recipient_id,requested_by) VALUES (%s,%s,%s)",
                   (shipment_id, recipient_id, user.id))
        record_event(db, user.id, user.organization_id, "delivery.requested", shipment_id, {"recipient_id": str(recipient_id)})
    return records(db, user, "owner", shipment_id)


def release(db, user, shipment_id):
    row = db.execute(
        """SELECT d.released_at,s.quantity_kg,s.warehouse_id FROM final_deliveries d
           JOIN shipments s ON s.id=d.shipment_id
           JOIN warehouse_assignments a ON a.warehouse_id=s.warehouse_id AND a.account_id=%s
           WHERE s.id=%s AND s.received_at IS NOT NULL FOR SHARE OF a FOR UPDATE OF d""",
        (user.id, shipment_id),
    ).fetchone()
    if not row:
        raise HTTPException(404, "Delivery not found")
    if row["released_at"] is None:
        db.execute("UPDATE final_deliveries SET released_at=clock_timestamp(),released_by=%s WHERE shipment_id=%s",
                   (user.id, shipment_id))
        record_event(db, user.id, user.organization_id, "delivery.released", shipment_id,
                     {"quantity_kg": str(row["quantity_kg"]), "warehouse_id": row["warehouse_id"]})
    return records(db, user, "warehouse", shipment_id)


def confirm(db, user, shipment_id):
    row = db.execute(
        """SELECT confirmed_at FROM final_deliveries WHERE shipment_id=%s AND recipient_id=%s
           AND released_at IS NOT NULL FOR UPDATE""", (shipment_id, user.organization_id),
    ).fetchone()
    if not row:
        raise HTTPException(404, "Delivery not found")
    if row["confirmed_at"] is None:
        db.execute("UPDATE final_deliveries SET confirmed_at=clock_timestamp(),confirmed_by=%s WHERE shipment_id=%s",
                   (user.id, shipment_id))
        record_event(db, user.id, user.organization_id, "delivery.confirmed", shipment_id)
    return records(db, user, "recipient", shipment_id)
