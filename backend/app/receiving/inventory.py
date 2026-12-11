from fastapi import HTTPException


def balances(db, user):
    rows = db.execute(
        """SELECT w.name_ar AS warehouse_ar, w.name_en AS warehouse_en,
                  m.id AS material_id, m.name_ar, m.name_en, sum(v.quantity_kg) AS balance_kg
           FROM warehouse_assignments a
           JOIN warehouses w ON w.id=a.warehouse_id
           LEFT JOIN warehouse_inventory_movements v ON v.warehouse_id=w.id
           LEFT JOIN materials m ON m.id=v.material_id
           WHERE a.account_id=%s
           GROUP BY w.id,m.id ORDER BY m.id""",
        (user.id,),
    ).fetchall()
    if not rows:
        return {"warehouse": None, "materials": []}
    return {
        "warehouse": {"name_ar": rows[0]["warehouse_ar"], "name_en": rows[0]["warehouse_en"]},
        "materials": [
            {key: row[key] for key in ("material_id", "name_ar", "name_en", "balance_kg")}
            for row in rows if row["material_id"] is not None
        ],
    }


def material(db, user, material_id):
    rows = db.execute(
        """SELECT m.name_ar,m.name_en,w.name_ar AS warehouse_ar,w.name_en AS warehouse_en,
                  v.shipment_id,v.registration_number,v.quantity_kg,v.moved_at,e.username AS received_by
           FROM warehouse_assignments a
           JOIN warehouse_inventory_movements v ON v.warehouse_id=a.warehouse_id
           JOIN warehouses w ON w.id=a.warehouse_id
           JOIN materials m ON m.id=v.material_id
           JOIN accounts e ON e.id=v.employee_id
           WHERE a.account_id=%s AND v.material_id=%s
           ORDER BY v.moved_at DESC,v.shipment_id""",
        (user.id, material_id),
    ).fetchall()
    if not rows:
        raise HTTPException(404, "Material not found in your warehouse inventory")
    first = rows[0]
    return {
        "warehouse": {"name_ar": first["warehouse_ar"], "name_en": first["warehouse_en"]},
        "material_id": material_id, "name_ar": first["name_ar"], "name_en": first["name_en"],
        "balance_kg": sum(row["quantity_kg"] for row in rows),
        "movements": [
            {key: row[key] for key in ("shipment_id", "registration_number", "quantity_kg", "moved_at", "received_by")}
            for row in rows
        ],
    }
