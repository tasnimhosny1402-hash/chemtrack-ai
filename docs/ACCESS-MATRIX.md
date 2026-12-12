# ChemTrack feature access matrix

The backend catalog defines this matrix. An empty cell denies access. Each grant applies only within the role scope listed below. The bilingual demo contains simulated data and can illustrate workflows for any role.

**Available in the authenticated workspace** — platform account administration and organization-scoped importer registration, draft editing and submission, origin assignment for customs officers, review, approval or return of pending cases in assigned origins, and importer correction and resubmission under the original registration number. Traffic police can verify one shipment by exact number or QR in their assigned origins. Inspections are audited. Customs can include an approved route description and ordered checkpoints at issuance. The importer, assigned driver, carrier and scoped traffic officer can read the permit route. Google Maps suggestions remain separate. Driver certification and a driving license are separate. Customs officers can issue a transport permit for an approved shipment in their jurisdiction. Importers can view their own permits. Administrators link registry fleets and drivers to workspace identities. A carrier dispatches permitted shipments in its fleet. The assigned driver confirms four pre-trip checks to start the trip, then records checkpoints and completes it. The driver and carrier can review the confirmation, stop reasons and durations in trip history. Tracking in this phase shows driver-reported events. A warehouse employee can confirm receipt of a completed trip at their assigned destination. The employee can view material balances and inbound movement history for that warehouse. The carrier and importer can view the receipt time. The importer addresses a delivery order to a recipient organization. Warehouse release reserves the shipment until that recipient confirms delivery and posts the issue. Drivers can report incidents on active assigned trips and follow their own reports. Safety officers review incidents in areas assigned to their organization and record a closure or escalation decision. Environmental reviewers assess escalations in their assigned origins. Safety officers can read the linked assessment and the versioned material safety sheet for incidents in their response areas. With OpenAI configured, safety officers can request a draft summary of an excerpt from a scoped driver statement. Report views follow the grants below. CSV export is available for customs, environment and safety within their assigned jurisdictions. Administrators, carriers and safety officers can view the simulated fleet dashboard. This permission grants no operational fleet data. The AI Safety Agent answers scoped record questions for carriers, drivers, safety officers and environmental reviewers only. All other business actions below are planned. Every active account can sign in, sign out and change its password. Only platform administrators can view the read-only access matrix. The platform administrator designates team managers. A designated manager provisions staff within their own organization and assigned scope. Carrier managers manage linked driver accounts and approve driving licenses and material eligibility for their own fleet. Assignment and departure recheck current credentials. Traffic officers see license and eligibility status and expiry without the driving license number. The platform administrator creates carrier staff accounts. Driver accounts have no team management grant.

| App feature | System Administrator | Importer | Carrier | Driver | Warehouse Employee | Final Recipient | Traffic Police | Customs Officer | Environmental Reviewer | Safety Officer |
|---|---|---|---|---|---|---|---|---|---|---|
| Accounts and organizations | Manage access | Add team accounts (appointed managers) | Manage drivers and approve credentials (appointed managers) | — | Add team accounts (appointed managers) | Add team accounts (appointed managers) | — | Add team accounts (appointed managers) | Add team accounts (appointed managers) | Add team accounts (appointed managers) |
| Operations dashboard | View simulated fleet | View | View, View simulated fleet | View trip summary | View | View deliveries | — | View cases | View oversight | View incidents, View simulated fleet |
| Material and party registry | — | View linked entries | View linked fleet | — | View facility materials | — | — | Verify case records | Review regulated materials | View incident material data |
| Shipment registration | — | Create draft, List shipments, Read shipment, Edit draft, Edit returned request, Submit for review | — | — | — | — | — | — | — | — |
| Internal shipment lookup | — | Look up | Look up | Look up | Look up inbound | Look up delivery | Verify shipment and credentials | Look up case | Look up case | Look up incident shipment |
| Customs and permits | — | View decision, View permit | — | — | — | — | — | Review, Approve, Return for correction, Issue permit | — | — |
| Route planning | — | View route | View permit route, Plan approved trip, Assign vehicle and driver | View assigned route | — | — | Inspect permit route | Record permit route, Review case route | — | — |
| Live tracking | — | View | Monitor | View own trip | — | — | — | View case | — | View incident location |
| Device telemetry | — | — | Read assigned fleet telemetry | Read assigned vehicle telemetry | — | — | — | — | — | Read incident telemetry |
| Driver app and checkpoints | — | — | — | Start trip, Record checkpoint, Record and resume stops, End trip, Report incident | — | — | — | — | — | — |
| Notification center | — | View | Acknowledge | Acknowledge | Acknowledge | View delivery alerts | — | View case alerts | Review environmental alerts | Triage incident alerts |
| Incident response | — | — | Report, View | Report incident, View own report | — | — | — | — | Record environmental assessment | Triage, Approve escalation, Close incident |
| Environmental oversight | — | — | — | — | — | — | — | — | Review, Record assessment, Publish findings | View linked assessment |
| Warehouse and inventory | — | View receipt | View handoff | — | Confirm receipt, View inventory, Record inventory movement | — | — | — | — | — |
| Final delivery | — | Request delivery, View receipt | Coordinate transport | Record handoff | Release stock | Verify delivery, Confirm receipt | — | — | — | — |
| Reports and export | — | View own summary | View fleet summary | — | View facility summary | — | — | Export customs report | Export environmental report | Export incident report |
| AI assistant | — | Query own shipments | Query fleet | Query trip | Query facility | — | — | Query case | Query oversight data | Summarize driver statement, Query incident |
| Storage advisor | — | Request advice | — | — | Request advice | — | — | — | Review advice | — |
| Safety data sheets | — | Upload, View | View | View | View | View delivered material sheet | — | Review | Review | View incident sheet |
| System integrations | View health, Manage configuration | — | — | — | — | — | — | — | — | — |

## Record scope

- **System Administrator** (`admin`) — Platform identities and configuration.
- **Importer** (`owner`) — Own importing organization.
- **Carrier** (`transport`) — Shipments assigned to the carrier.
- **Driver** (`driver`) — Trips personally assigned to the driver.
- **Warehouse Employee** (`warehouse`) — Assigned warehouse facilities.
- **Final Recipient** (`recipient`) — Deliveries addressed to the recipient organization.
- **Traffic Police** (`traffic`) — Individual registered shipments from assigned origins.
- **Customs Officer** (`customs`) — Customs cases assigned within jurisdiction.
- **Environmental Reviewer** (`env`) — Environmental cases within jurisdiction.
- **Safety Officer** (`safety`) — Assigned safety incidents and response area.

## Public and demo pages

The homepage and standalone prototype are public. The guided workspace tour requires a session and follows existing role permissions. Simulated fleet data is marked explicitly. Public shipment verification uses a separate read-only endpoint with either an exact registration number or a random per-shipment QR token. Only the registration number and verification status (registered or final receipt confirmed) are public. Drafts have no public verification result. Driver identities, contacts, documents, live coordinates and internal case data stay private.

Customs, environment and safety have separate grants. The combined regulator selector exists in the demo. A platform administrator has no implicit customs approval, shipment-read or incident authority. AI must use the caller’s record scope. Commands sent to physical devices require a future explicit policy.
