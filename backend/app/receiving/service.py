from fastapi import HTTPException

from ..access.identity import record_event


def assign(db, admin, account_id, previous, warehouse_id):
    employee = db.execute(
        """SELECT a.id FROM accounts a JOIN account_roles r ON r.account_id=a.id
           WHERE a.id=%s AND a.active AND r.role='warehouse' FOR UPDATE OF a""",
        (account_id,),
    ).fetchone()
    if not employee:
        raise HTTPException(404, "Active warehouse employee not found")
    current = db.execute(
        "SELECT warehouse_id FROM warehouse_assignments WHERE account_id=%s", (account_id,)
    ).fetchone()
    current_id = current["warehouse_id"] if current else None
    if current_id == warehouse_id:
        return
    if current_id != previous:
        raise HTTPException(409, "Assignment changed. Reload the page.")
    if warehouse_id is None:
        db.execute("DELETE FROM warehouse_assignments WHERE account_id=%s", (account_id,))
    else:
        if not db.execute("SELECT id FROM warehouses WHERE id=%s", (warehouse_id,)).fetchone():
            raise HTTPException(422, "Unknown warehouse")
        db.execute(
            """INSERT INTO warehouse_assignments (account_id,warehouse_id) VALUES (%s,%s)
                      ON CONFLICT (account_id) DO UPDATE SET warehouse_id=excluded.warehouse_id""",
            (account_id, warehouse_id),
        )
    record_event(
        db,
        admin.id,
        admin.organization_id,
        "warehouse.assignment_changed",
        account_id,
        {"previous": current_id, "warehouse_id": warehouse_id},
    )


INBOUND = """FROM shipments s
             JOIN trips t ON t.shipment_id=s.id AND t.status='completed'
             JOIN warehouse_assignments wa ON wa.warehouse_id=s.warehouse_id AND wa.account_id=%s
             JOIN warehouses w ON w.id=s.warehouse_id
             JOIN materials m ON m.id=s.material_id
             LEFT JOIN accounts receiver ON receiver.id=s.received_by"""
FIELDS = """s.id,s.registration_number,s.permit_number,s.material_id,s.quantity_kg,s.received_at,
            w.name_en AS warehouse_en,w.name_ar AS warehouse_ar,
            m.name_en AS material_en,m.name_ar AS material_ar,receiver.username AS received_by"""


def inbound(db, user, shipment_id=None):
    if shipment_id is None:
        return db.execute(
            f"""SELECT {FIELDS} {INBOUND}
            ORDER BY (s.received_at IS NOT NULL),s.submitted_at,s.id""",
            (user.id,),
        ).fetchall()
    row = db.execute(f"SELECT {FIELDS} {INBOUND} WHERE s.id=%s", (user.id, shipment_id)).fetchone()
    if row is None:
        raise HTTPException(404, "Inbound shipment not found")
    return row


def receive(db, user, shipment_id):
    # Hold the current assignment through the handoff and serialize competing receivers on the shipment.
    row = db.execute(
        f"""SELECT s.warehouse_id,s.received_at {INBOUND}
                         WHERE s.id=%s FOR SHARE OF wa FOR UPDATE OF s""",
        (user.id, shipment_id),
    ).fetchone()
    if row is None:
        raise HTTPException(404, "Inbound shipment not found")
    if row["received_at"] is None:
        db.execute(
            "UPDATE shipments SET received_by=%s,received_at=clock_timestamp() WHERE id=%s",
            (user.id, shipment_id),
        )
        record_event(
            db,
            user.id,
            user.organization_id,
            "warehouse.received",
            shipment_id,
            {"warehouse_id": row["warehouse_id"]},
        )
    return inbound(db, user, shipment_id)
