"""Feature and record-scope policy. Only operations in LIVE are enabled in the workspace."""

from .policy import Permission, Role, TEAM_MANAGER_ROLES

A, I, C, D = Role.ADMIN, Role.OWNER, Role.CARRIER, Role.DRIVER
W, R, X, E, S = Role.WAREHOUSE, Role.RECIPIENT, Role.CUSTOMS, Role.ENVIRONMENT, Role.SAFETY

ROLE_NAMES = {
    A: "System Administrator",
    I: "Importer",
    C: "Carrier",
    D: "Driver",
    W: "Warehouse Employee",
    R: "Final Recipient",
    Role.TRAFFIC: "Traffic Police",
    X: "Customs Officer",
    E: "Environmental Reviewer",
    S: "Safety Officer",
}

SCOPES = {
    A: "Platform identities and configuration",
    I: "Own importing organization",
    C: "Shipments assigned to the carrier",
    D: "Trips personally assigned to the driver",
    W: "Assigned warehouse facilities",
    R: "Deliveries addressed to the recipient organization",
    Role.TRAFFIC: "Individual registered shipments from assigned origins",
    X: "Customs cases assigned within jurisdiction",
    E: "Environmental cases within jurisdiction",
    S: "Assigned safety incidents and response area",
}

# A missing role has no grant. Each entry names an operation within that role's record scope.
FEATURES = {
    "access": ("Accounts and organizations", {A: ("Manage access",), **{r: ("Add team accounts (appointed managers)",) for r in TEAM_MANAGER_ROLES - {C}}, C: ("Manage drivers and approve credentials (appointed managers)",)}),
    "dashboard": (
        "Operations dashboard",
        {
            A: ("View simulated fleet",),
            I: ("View",),
            C: ("View", "View simulated fleet"),
            D: ("View trip summary",),
            W: ("View",),
            R: ("View deliveries",),
            X: ("View cases",),
            E: ("View oversight",),
            S: ("View incidents", "View simulated fleet"),
        },
    ),
    "registry": (
        "Material and party registry",
        {
            I: ("View linked entries",),
            C: ("View linked fleet",),
            W: ("View facility materials",),
            X: ("Verify case records",),
            E: ("Review regulated materials",),
            S: ("View incident material data",),
        },
    ),
    "shipments": (
        "Shipment registration",
        {I: ("Create draft", "List shipments", "Read shipment", "Edit draft", "Edit returned request", "Submit for review")},
    ),
    "lookup": (
        "Internal shipment lookup",
        {
            I: ("Look up",),
            C: ("Look up",),
            D: ("Look up",),
            W: ("Look up inbound",),
            R: ("Look up delivery",),
            Role.TRAFFIC: ("Verify shipment and credentials",),
            X: ("Look up case",),
            E: ("Look up case",),
            S: ("Look up incident shipment",),
        },
    ),
    "customs": (
        "Customs and permits",
        {I: ("View decision", "View permit"), X: ("Review", "Approve", "Return for correction", "Issue permit")},
    ),
    "route": (
        "Route planning",
        {
            I: ("View route",),
            C: ("View permit route", "Plan approved trip", "Assign vehicle and driver"),
            D: ("View assigned route",),
            X: ("Record permit route", "Review case route"),
            Role.TRAFFIC: ("Inspect permit route",),
        },
    ),
    "tracking": (
        "Live tracking",
        {
            I: ("View",),
            C: ("Monitor",),
            D: ("View own trip",),
            X: ("View case",),
            S: ("View incident location",),
        },
    ),
    "device": (
        "Device telemetry",
        {
            C: ("Read assigned fleet telemetry",),
            D: ("Read assigned vehicle telemetry",),
            S: ("Read incident telemetry",),
        },
    ),
    "driver-app": (
        "Driver app and checkpoints",
        {D: ("Start trip", "Record checkpoint", "Record and resume stops", "End trip", "Report incident")},
    ),
    "alerts": (
        "Notification center",
        {
            I: ("View",),
            C: ("Acknowledge",),
            D: ("Acknowledge",),
            W: ("Acknowledge",),
            R: ("View delivery alerts",),
            X: ("View case alerts",),
            E: ("Review environmental alerts",),
            S: ("Triage incident alerts",),
        },
    ),
    "incident": (
        "Incident response",
        {
            C: ("Report", "View"),
            D: ("Report incident", "View own report"),
            E: ("Record environmental assessment",),
            S: ("Triage", "Approve escalation", "Close incident"),
        },
    ),
    "environment": (
        "Environmental oversight",
        {E: ("Review", "Record assessment", "Publish findings"), S: ("View linked assessment",)},
    ),
    "warehouse": (
        "Warehouse and inventory",
        {I: ("View receipt",), C: ("View handoff",), W: ("Confirm receipt", "View inventory", "Record inventory movement")},
    ),
    "delivery": (
        "Final delivery",
        {
            I: ("Request delivery", "View receipt"),
            C: ("Coordinate transport",),
            D: ("Record handoff",),
            W: ("Release stock",),
            R: ("Verify delivery", "Confirm receipt"),
        },
    ),
    "reports": (
        "Reports and export",
        {
            I: ("View own summary",),
            C: ("View fleet summary",),
            W: ("View facility summary",),
            X: ("Export customs report",),
            E: ("Export environmental report",),
            S: ("Export incident report",),
        },
    ),
    "agent": (
        "AI assistant",
        {
            I: ("Query own shipments",),
            C: ("Query fleet",),
            D: ("Query trip",),
            W: ("Query facility",),
            X: ("Query case",),
            E: ("Query oversight data",),
            S: ("Summarize driver statement", "Query incident"),
        },
    ),
    "advisor": ("Storage advisor", {I: ("Request advice",), W: ("Request advice",), E: ("Review advice",)}),
    "sds": (
        "Safety data sheets",
        {
            I: ("Upload", "View"),
            C: ("View",),
            D: ("View",),
            W: ("View",),
            R: ("View delivered material sheet",),
            X: ("Review",),
            E: ("Review",),
            S: ("View incident sheet",),
        },
    ),
    "system": ("System integrations", {A: ("View health", "Manage configuration")}),
}

LIVE = {
    "lookup": {"Verify shipment and credentials": Permission.VERIFY_TRAFFIC},
    "dashboard": {"View simulated fleet": Permission.VIEW_FLEET_DEMO},
    "agent": {"Summarize driver statement": Permission.REVIEW_INCIDENT,
              **{action: Permission.ASK_ADVISOR for action in
                 ("Query fleet", "Query trip", "Query oversight data", "Query incident")}},
    "sds": {"View incident sheet": Permission.REVIEW_INCIDENT},
    "reports": {"View own summary": Permission.REPORT_IMPORTER, "View fleet summary": Permission.REPORT_FLEET,
                "View facility summary": Permission.REPORT_WAREHOUSE, "Export customs report": Permission.REPORT_CUSTOMS,
                "Export environmental report": Permission.REPORT_ENVIRONMENT, "Export incident report": Permission.REPORT_SAFETY},
    "environment": {"Review": Permission.ASSESS_ENVIRONMENT, "Record assessment": Permission.ASSESS_ENVIRONMENT,
                    "View linked assessment": Permission.REVIEW_INCIDENT},
    "incident": {"Record environmental assessment": Permission.ASSESS_ENVIRONMENT, "Report incident": Permission.REPORT_INCIDENT, "View own report": Permission.REPORT_INCIDENT,
                 "Triage": Permission.REVIEW_INCIDENT, "Approve escalation": Permission.REVIEW_INCIDENT,
                 "Close incident": Permission.REVIEW_INCIDENT},
    "delivery": {"Request delivery": Permission.REQUEST_DELIVERY, "Release stock": Permission.RELEASE_STOCK,
                 "Verify delivery": Permission.CONFIRM_DELIVERY, "Confirm receipt": Permission.CONFIRM_DELIVERY,
                 "View receipt": Permission.REQUEST_DELIVERY},
    "warehouse": {
        "Confirm receipt": Permission.RECEIVE_SHIPMENT,
        "View inventory": Permission.READ_INVENTORY,
        "View receipt": Permission.READ_SHIPMENTS,
        "View handoff": Permission.MANAGE_FLEET,
    },
    "route": {
        "Assign vehicle and driver": Permission.MANAGE_FLEET, "View assigned route": Permission.DRIVE_TRIP,
        "View permit route": Permission.MANAGE_FLEET, "View route": Permission.READ_SHIPMENTS,
        "Record permit route": Permission.ISSUE_PERMIT, "Review case route": Permission.ISSUE_PERMIT,
        "Inspect permit route": Permission.VERIFY_TRAFFIC,
    },
    "tracking": {"Monitor": Permission.MANAGE_FLEET, "View own trip": Permission.DRIVE_TRIP},
    "driver-app": {"Start trip": Permission.DRIVE_TRIP, "Record checkpoint": Permission.DRIVE_TRIP,
                   "Record and resume stops": Permission.DRIVE_TRIP,
                   "End trip": Permission.DRIVE_TRIP, "Report incident": Permission.REPORT_INCIDENT},
    "customs": {
        "Review": Permission.REVIEW_CUSTOMS,
        "Approve": Permission.APPROVE_CUSTOMS,
        "Issue permit": Permission.ISSUE_PERMIT,
        "View permit": Permission.READ_SHIPMENTS,
        "Return for correction": Permission.RETURN_CUSTOMS,
        "View decision": Permission.READ_SHIPMENTS,
    },
    "access": {"Manage access": Permission.MANAGE_ACCESS, "Add team accounts (appointed managers)": Permission.MANAGE_TEAM, "Manage drivers and approve credentials (appointed managers)": Permission.MANAGE_TEAM},
    "shipments": {
        "Create draft": Permission.CREATE_SHIPMENTS,
        "Edit draft": Permission.EDIT_SHIPMENTS,
        "Edit returned request": Permission.EDIT_SHIPMENTS,
        "Submit for review": Permission.SUBMIT_SHIPMENTS,
        "List shipments": Permission.READ_SHIPMENTS,
        "Read shipment": Permission.READ_SHIPMENTS,
    },
}


def permissions(roles, *, team_manager=False):
    granted = set()
    for key, enabled in LIVE.items():
        _, rules = FEATURES[key]
        for role in roles:
            granted.update(enabled[action] for action in rules.get(role, ()) if action in enabled)
    if not team_manager:
        granted.discard(Permission.MANAGE_TEAM)
    return granted


def features_for(roles):
    result = []
    for key, (name, grants) in FEATURES.items():
        for role in roles:
            if role in grants:
                actions = grants[role]
                live = LIVE.get(key, {})
                result.append(
                    {
                        "key": key,
                        "name": name,
                        "role": role,
                        "scope": SCOPES[role],
                        "available": [a for a in actions if a in live],
                        "planned": [a for a in actions if a not in live],
                    }
                )
    return result


def markdown():
    lines = [
        "# ChemTrack feature access matrix",
        "",
        "The backend catalog defines this matrix. An empty cell denies access. Each grant applies only within the role scope listed below. The bilingual demo contains simulated data and can illustrate workflows for any role.",
        "",
        "**Available in the authenticated workspace** — platform account administration and organization-scoped importer registration, draft editing and submission, origin assignment for customs officers, review, approval or return of pending cases in assigned origins, and importer correction and resubmission under the original registration number. Traffic police can verify one shipment by exact number or QR in their assigned origins. Inspections are audited. Customs can include an approved route description and ordered checkpoints at issuance. The importer, assigned driver, carrier and scoped traffic officer can read the permit route. Google Maps suggestions remain separate. Driver certification and a driving license are separate. Customs officers can issue a transport permit for an approved shipment in their jurisdiction. Importers can view their own permits. Administrators link registry fleets and drivers to workspace identities. A carrier dispatches permitted shipments in its fleet. The assigned driver confirms four pre-trip checks to start the trip, then records checkpoints and completes it. The driver and carrier can review the confirmation, stop reasons and durations in trip history. Tracking in this phase shows driver-reported events. A warehouse employee can confirm receipt of a completed trip at their assigned destination. The employee can view material balances and inbound movement history for that warehouse. The carrier and importer can view the receipt time. The importer addresses a delivery order to a recipient organization. Warehouse release reserves the shipment until that recipient confirms delivery and posts the issue. Drivers can report incidents on active assigned trips and follow their own reports. Safety officers review incidents in areas assigned to their organization and record a closure or escalation decision. Environmental reviewers assess escalations in their assigned origins. Safety officers can read the linked assessment and the versioned material safety sheet for incidents in their response areas. With OpenAI configured, safety officers can request a draft summary of an excerpt from a scoped driver statement. Report views follow the grants below. CSV export is available for customs, environment and safety within their assigned jurisdictions. Administrators, carriers and safety officers can view the simulated fleet dashboard. This permission grants no operational fleet data. The AI Safety Agent answers scoped record questions for carriers, drivers, safety officers and environmental reviewers only. All other business actions below are planned. Every active account can sign in, sign out and change its password. Only platform administrators can view the read-only access matrix. The platform administrator designates team managers. A designated manager provisions staff within their own organization and assigned scope. Carrier managers manage linked driver accounts and approve driving licenses and material eligibility for their own fleet. Assignment and departure recheck current credentials. Traffic officers see license and eligibility status and expiry without the driving license number. The platform administrator creates carrier staff accounts. Driver accounts have no team management grant.",
        "",
        "| App feature | " + " | ".join(ROLE_NAMES[role] for role in Role) + " |",
        "|---|" + "---|" * len(Role),
    ]
    for name, grants in FEATURES.values():
        lines.append(
            "| " + name + " | " + " | ".join(", ".join(grants.get(role, ("—",))) for role in Role) + " |"
        )
    lines.extend(["", "## Record scope", ""])
    lines.extend(f"- **{ROLE_NAMES[role]}** (`{role.value}`) — {scope}." for role, scope in SCOPES.items())
    lines.extend(
        [
            "",
            "## Public and demo pages",
            "",
            "The homepage and standalone prototype are public. The guided workspace tour requires a session and follows existing role permissions. Simulated fleet data is marked explicitly. Public shipment verification uses a separate read-only endpoint with either an exact registration number or a random per-shipment QR token. Only the registration number and verification status (registered or final receipt confirmed) are public. Drafts have no public verification result. Driver identities, contacts, documents, live coordinates and internal case data stay private.",
            "",
            "Customs, environment and safety have separate grants. The combined regulator selector exists in the demo. A platform administrator has no implicit customs approval, shipment-read or incident authority. AI must use the caller’s record scope. Commands sent to physical devices require a future explicit policy.",
            "",
        ]
    )
    return "\n".join(lines)


if __name__ == "__main__":
    print(markdown(), end="")
