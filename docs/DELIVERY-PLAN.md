# ChemTrack delivery phases

The team maintains the bilingual prototype in the root `index.html`. Angular and FastAPI implement accepted features incrementally. Use the [feature access matrix](ACCESS-MATRIX.md) when moving a screen or operation into the authenticated workspace. Blank grants deny access. Proposed authority and jurisdiction boundaries require confirmation from the relevant stakeholders before those workflows go live.

| Phase | Deliverable | Gate to complete | Status |
|---|---|---|---|
| 0 · Foundation and demo | Docker Compose, Swarm manifest, PostgreSQL, FastAPI, bilingual Angular demo | Stack healthy and migrated UI workflows pass | Local gate passed · [PR #3](https://github.com/tasnimhosny1402-hash/chemtrack-ai/pull/3) |
| 1 · Identity and record access | Protected workspace, local accounts, organization membership, role grants, session revocation, administration, audit events, private importer drafts | Anonymous writes denied, importer A and B isolated in list and detail, other roles denied business writes, access changes invalidate sessions, records survive restart | Local gate passed · [PR #4](https://github.com/tasnimhosny1402-hash/chemtrack-ai/pull/4) |
| 2 · Shipment registration | Migrate the existing form to the draft API, add material, party and license references, server validation, status transitions, and submission | A valid draft submits exactly once for customs review. Invalid or stale submissions leave the draft intact. English and Arabic show the same record | Local gate passed · [PR #5](https://github.com/tasnimhosny1402-hash/chemtrack-ai/pull/5) |
| 3 · Customs and transport | Jurisdiction assignments, customs review and permits, carrier and driver assignment, checkpoints and authorized tracking | Only assigned customs staff can approve. Carriers see their fleet and drivers see their own trips. All decisions have an audit trail | Local gate passed · customs, permits, carrier dispatch and driver-reported progress |
| 4 · Receipt and final delivery | Facility assignments, warehouse receipt, inventory movement, recipient confirmation and public QR verification | Cross-facility and cross-recipient tests pass. Public verification exposes only agreed fields | Local gate passed · receiving, inventory, final delivery and public QR verification |
| 5 · Oversight and intelligence | Incident triage, environmental assessments, reporting, role-scoped AI and SDS processing | Scope enforced on queries, exports and assistant tools. Escalation and regulated decisions require authorized human action | In progress · driver reporting, safety review, environmental assessment, scoped reports and incident material sheets |
| 6 · Hermes release | HTTPS reverse proxy, deployment secrets, production identity and recovery decision, database backup and restore, monitoring and operational acceptance | Restore rehearsal and deployment rollback verified. Secure sessions, approved permissions and access audit reviewed on the target | Public demo live on Hermes. HTTPS, sign-in and baseline database restore verified. Production identity, monitoring and rollback acceptance pending. |

## GitHub handoff for every phase

When a phase passes its acceptance gate, commit its changes on a phase branch, push the branch to GitHub and open a pull request. Include the scope, verification results and any dependencies in the PR description. Target `main` for independent phases. If a phase builds on an open PR, target the preceding phase branch and identify the review order. After the dependency merges, verify the base and diff before merging the dependent PR.

## Phase 1 operating model

One account belongs to one organization and may have several compatible roles. Carrier organizations can assign carrier and driver roles separately or together. Platform administrators onboard organizations, appoint their team managers, control grants and can disable accounts. Appointed managers onboard staff in **My team**, or drivers in **Drivers** for carrier organizations. The server chooses the organization from the manager’s session. Newly created staff receive one operational role and cannot appoint team managers.

| Organization | Accounts the appointed manager can create | Scope of work |
|---|---|---|
| Carrier | Drivers only | The platform administrator creates carrier staff accounts. The carrier manager can list driver accounts, create them, link them to the fleet and suspend or restore their access. An administrator must restore an account disabled by an administrator. Drivers see only personally assigned trips. |
| Importer | Importer staff | Register shipments and follow decisions and receipts for their organization. |
| Warehouse | Warehouse staff | Receive completed shipments at the manager’s assigned facility. |
| Customs | Customs officers | Review and issue permits only within the origins assigned to the manager at onboarding. |
| Recipient, environment and safety | Staff of the same organization type | Recipients confirm shipments addressed to their organization. Environmental oversight and safety incident workflows follow their respective delivery phases. |

The manager designation grants team onboarding separately from operational roles. Drivers cannot hold that designation on a driver-only account. Platform administrators retain account suspension, role changes and reassignments.

A second administrator must change an administrator's own access. Customs, environment and safety are separate organization types.

`GET /api/me` returns the server-derived identity, organization, roles and active permissions. Only platform administrators can inspect the read-only **Feature access** matrix. The backend catalog fixes the permissions for each role. Administrators assign those roles to accounts. Only the **Available now** actions have operational APIs. Future grants are planning data.

The importer can create a private draft with a reference. This establishes ownership, list and detail scoping, and the audit transaction. Phase 2 supplies the complete registration fields. The demo can still exercise the simulated end-to-end journey with sample data. It has no API credentials of its own.

Local authentication uses Argon2id password hashes and eight-hour, opaque HttpOnly sessions. Session digests are stored in PostgreSQL. Password changes, access edits and disabling an account revoke its sessions. Audited changes include actor, organization, action, target and time. API mutations require the same-origin request header `X-ChemTrack-Request: 1`. Production defaults to Secure cookies. Compose enables HTTP cookies for loopback development.

The first administrator is created through the trusted container console. Further accounts are created in the workspace. Account recovery, external identity, production audit retention and fine-grained driver, facility and jurisdiction assignments have gates above. No public registration is enabled.

## Phase 2 registration workflow

An administrator records the importer organization’s license number and expiry. An importer creates a private draft, selects the material, quantity in kilograms, origin, warehouse, carrier, vehicle and driver, then saves the changes. The material register supplies the UN number and hazard class. The warehouse supplies the destination. The authenticated account supplies the importer organization.

Submission checks the saved revision, current credentials (including the importer license), warehouse hazard classes, vehicle capacity and carrier assignments. Expiry dates are inclusive in Oman time. A successful submission sets `pending_customs`, assigns a unique `CT-YYYY-…` number and records the actor and registry evidence in the same transaction. Retrying the same revision returns the original registration. Older edits receive HTTP 409. Existing Phase 1 drafts remain editable.

Docker Compose loads the prototype’s fictional reference directory for local testing. The seed runs only with `CHEMTRACK_SAMPLE_REGISTER=1` and preserves existing rows and expiry dates on restart. Use a separate database populated with verified reference records for production. The authenticated customs review queue receives submitted registrations.

## Phase 3 · Customs review queue

For the local pilot, the shipment origin defines the customs jurisdiction. Administrators assign individual officers to Sohar Port, Sohar Free Zone or both in **Customs jurisdictions**. A new officer starts with no origins. Changes take effect on the next API request. Approving a shipment requires current access to its origin.

The bilingual workspace lists pending registrations oldest first. An officer opens a registration number to inspect the registry evidence saved on submission. Approval records the actor, jurisdiction and case revision, removes the case from the queue, and shows the decision to its importer. Existing Phase 2 submissions appear when their origin is assigned.

An officer can return a pending case with a required explanation. The importer opens the returned record, corrects and saves its registration, then resubmits under the same number. Each submission revalidates current credentials and captures fresh registry evidence. The latest origin determines which officers can review the resubmission. Return reasons and decisions remain in the audit history.

After approval, **Transport permits** lists approved shipments within the officer’s current origin assignments, including approvals recorded before permit issuance was introduced. The officer explicitly issues one internal pilot permit per shipment. The local reference uses the registration suffix with a `CTP-` prefix. The importer sees that number on the shipment detail page. A retry returns the issued permit. Issuance records the officer, time and approved revision in PostgreSQL.

Under **Fleet links**, the administrator links a registered carrier to its workspace organization. Its designated manager creates and links driver accounts under **My team**. The platform administrator can correct the fleet mapping. Under **Fleet shipments**, the carrier opens a permitted shipment and assigns it to its registered driver. Dispatch revalidates carrier, vehicle and driver credentials and vehicle capacity. It records the assigned organization and driver account so that later directory edits cannot transfer an existing trip.

Under **My trips**, the assigned driver can start the trip, record named checkpoints and end the trip. The carrier and driver see the same event history in Oman time. Trip milestones are entered by the driver. Vehicle GPS updates are recorded separately. Confirm jurisdiction boundaries with stakeholders before production.

### Driver mobile pilot

The [Kotlin Multiplatform driver client](../mobile/README.md) shares Compose screens and a session-scoped FastAPI client across Android and iOS. Drivers can view assigned trips, start and end a trip, register a named checkpoint with an optional pin or Places result, report an incident, view trip history and their incident decisions, inspect the route and GPS track, and manage their profile and password. The server enforces the same record scope and version checks as the dashboard.

The current tracking source is the driver’s phone. The driver opts in on an active assigned trip and grants foreground location access. Updates pause when the app loses foreground activity and resume on return during the same session. Android and iOS use native location services. Authorized carrier and driver views render the phone track on Google Maps. Offline phone fixes are queued per account and synced with their original capture time and message ID when connected in the foreground. The carrier can expand Location history to compare capture and arrival times. Hardware integration is deferred. The Hermes release requires the matching server and database migration.

## Phase 4 · Warehouse receiving

The platform administrator assigns a warehouse supervisor to a destination under **Warehouse assignments**. Employees onboarded by that supervisor inherit the same facility. The administrator can also assign or transfer individual employees. The employee opens **Inbound shipments**, checks the shipment number, permit, material and registered quantity, then confirms receipt. Only completed trips to the currently assigned warehouse are visible. The transaction records the employee and time once, including when two employees confirm simultaneously. The importer and carrier can view the handoff time in their existing shipment and fleet detail pages. Under **Inventory**, the assigned employee can open a material balance and see each inbound movement, the originating shipment, quantity, employee and receipt time in Oman. Each confirmed receipt contributes one inbound movement, including receipts recorded before inventory was introduced. The balance is the sum of these movements. In **Final delivery**, the importer addresses one full received shipment to a recipient organization with an active recipient account. The assigned warehouse employee opens **Stock releases** and releases the shipment. The ledger reserves its quantity immediately. The named recipient sees it in **My deliveries** and confirms receipt. Confirmation clears the reservation and deducts the quantity from on-hand stock. Both steps are audited and idempotent. The original inbound movement is retained. The importer can obtain the public verification QR on a registered shipment. Authorized parties can also open it from final delivery details. The same link works after sign-out and for previously registered shipments. The public view shows the registration number and either registered status or final receipt confirmation. The URL carries a random verification token independent of the internal ID and registration number.

## Phase 5 · Incident reporting and safety review

The assigned driver can report an incident from an in-progress trip. The trip detail shows the driver’s own reports and their status after review, including after the trip ends. For the local pilot, the administrator maps each shipment origin to one safety organization under **Safety response areas**. Officers of that organization see reports for those origins. Reports from unassigned origins are retained and become visible when an area is assigned. Reassigning an origin transfers queue access. Validate the response-area boundaries with stakeholders before production.

A safety officer opens a report, records a decision reason, and either closes it or approves escalation. The decision and actor are audited. Escalation is an internal decision in this release. An escalated incident enters the environmental queue for its shipment origin. Under **Environmental jurisdictions**, an administrator independently assigns each origin to an environmental organization. Earlier escalations are included. Reassigning the origin immediately transfers environmental case access.

An authorized reviewer reads the driver statement and safety rationale, selects the observed impact, and records findings. The assessment is final, tied to the incident, and records the reviewer, organization and time. The safety officer can read the linked assessment in the incident detail. External notifications are subsequent work.

### Optional incident summaries

Officers with incident review access can preview a driver statement and remove sensitive words. Only the reviewed excerpt is submitted on demand. The API rechecks jurisdiction and rejects added words. The summary and clarification questions are drafts displayed in memory. They never set severity, fill the decision or trigger escalation. The original review remains available without the provider.

### Role-scoped reporting

The importer sees its own registrations and drafts, the carrier its permitted fleet shipments, and warehouse employees the arrivals and receipts of their assigned facility. Customs reports cover registered shipments in the officer’s assigned origins. Safety reports include every incident in the safety organization’s response areas. Environmental reports include only escalations in the environmental organization’s assigned origins, along with the assessment when recorded. Administrator, driver-only and recipient accounts have no operational report grant.

Report pages show totals by status and paginated records. Filters match shipment numbers (or the reference for an importer draft) and inclusive Oman dates for the event named in the date column. Customs, safety and environmental officers can download the full filtered CSV. Each view and download resolves the caller’s current scope on the server. CSV timestamps include the Oman UTC offset.

### Material safety sheets

Safety officers open the current material sheet from an incident in their assigned response area. The link identifies a specific revision. Each document read rechecks the incident jurisdiction and the shipment material. Local Compose seeds eight bilingual training sheets at version 1.0 from the prototype material directory. Operational deployments require verified supplier documents for the actual products.

### Approved route on a transport permit

At issuance, a scoped customs officer may include `approved_route` with a one-line `description` (up to 300 characters) and ordered `checkpoints` (up to 20 names, 100 characters each). Omitting the route keeps the permit valid. Existing permits stay unchanged. The permit and audit entry are written together. Reissuing with a different description or checkpoint order returns a conflict. Importers, carriers, assigned drivers and traffic officers read the itinerary within their existing scopes. Public verification omits it. Google Maps does not receive the description or checkpoints, and its driving suggestion cannot change the permit.

### Checkpoint maps

Drivers can select an optional checkpoint location using Google Places search in Oman, a map click or a draggable pin, then confirm it before recording the event. Fleet and assigned-driver trip details show the recorded positions. Opening a trip detail page loads Google Maps automatically when configured. Historical points without coordinates stay in the timeline. The trip map overlays reported checkpoints on a suggested driving route between the shipment origin and the registered warehouse area. A blue pin marks the origin, an amber diamond marks a checkpoint, and a warehouse icon marks the destination. The legend identifies the dashed blue suggested route and solid teal GPS track. The road line is a planning reference, not evidence of vehicle movement or hazmat route approval.

For local Compose, configure a website-restricted browser key for the Maps JavaScript, Places (New) and Routes APIs in `.secrets/maps-local.env` as `CHEMTRACK_MAPS_BROWSER_KEY=...`. The map is optional. Use the same browser key and runtime variable for the Hermes API service at deployment. The shared key allows the Maps JavaScript, Places (New) and Routes APIs from `http://127.0.0.1:8000/*`, `http://localhost:8000/*` and `https://chemtrack.optimistgm.xyz/*`. Confirm quotas and billing for production. DNS and HTTPS are part of the Hermes release.

### Trip location and Google Maps

The signed-in app sends phone observations to `POST /api/transport/trips/{shipment_id}/phone-location` over HTTPS. Each observation includes a message UUID, capture time, latitude and longitude. FastAPI checks the assignment and active trip interval. Once a trip receives a phone observation, its map uses phone history. Carrier and driver trip maps refresh the truck marker every 5 seconds while open. A top-down tanker follows the GPS track and turns with the reported course or direction between fixes. The map connects the most recent 60 observations and breaks the line across missing fixes or gaps over 2 minutes. The initial overview includes the suggested route, reported checkpoints and the truck’s most recent connected GPS segment. With no position it frames the available route and checkpoints. The marker shows the last valid fix and labels simulated or older readings (over 2 minutes). A lost fix retains the previous position.

### Earlier vehicle-device pilot

Provision each device once from the trusted server console. Provide the resulting random token to the authorized relay through secure provisioning. Use a separate device registration with `--simulated` for development. Capture the token in a protected file, for example:

```sh
(umask 077 && docker compose exec -T api python -m app.telemetry.provision CT-IOT-DEMO VH-3317 --simulated > .secrets/gps-demo-token)
```

Sign in with the assigned driver’s account via `POST /api/auth/login` with `username`, `password` and `"role": "driver"` and retain the session cookie. Send the following payload to `POST /api/telemetry/gps` with the cookie, `Content-Type: application/json`, `X-ChemTrack-Request: 1` and `X-ChemTrack-Device-Token`. Generate one UUID per observation and retain it with the original timestamp across offline retries.

```json
{"schema_version":1,"type":"gps.fix","device_id":"CT-IOT-DEMO","message_id":"cf552b0c-20e8-41f2-b0ff-2f126baaa005","captured_at":"2026-12-11T12:05:00Z","gps":{"fix":true,"lat":24.35,"lng":56.74,"speed_kmh":36.5,"course_deg":128}}
```

Speed (km/h) and course (degrees clockwise from north) are optional. For signal loss send `{"fix":false}` in `gps`. A successful write or identical retry returns HTTP 200 with `message_id` and `duplicate`. A conflicting ID, future capture or ambiguous assignment returns 409. Retain delayed fixes within their original trip interval. Reauthenticate on 401. Autonomous device uploads and the native hardware link are future work.

## Planned review of the public homepage

Review the dynamic elements on the bilingual homepage (`/#home`) with the team. For each element, record what visitors see, what currently supplies it (including simulated data), and whether an existing FastAPI endpoint provides the data with suitable public access. Identify any gaps. Decide together which elements to keep as static content, label as demo data, connect to the API, move into an authorized workspace, or remove. Record those decisions before implementation.

## Keeping the matrix current

Change the role catalog in `backend/app/access/catalog.py`. Add server-side permission and record-scope checks, negative tests and Angular controls before marking an action available. Regenerate the matrix from the repository root:

```sh
(cd backend && python3 -m app.access.catalog) > docs/ACCESS-MATRIX.md
```

## Next delivery milestones

See the [Arabic roadmap](ROADMAP-AR.md) for the monitoring pilot, police roles, driver compliance, feedback and device integration.
