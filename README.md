# ChemTrack AI

A smart national platform for tracking and managing hazardous chemicals in Oman, from port receipt to final delivery. Built as an interactive prototype for the Omantel hackathon.

## What the prototype shows

- Live shipment tracking on a map of Oman, with the connection switching from 5G to satellite outside mobile coverage
- Temperature and gas alerts, with an AI-style explanation and recommended action
- Shipment registration, electronic permits and QR-based verification
- A Smart Storage Advisor (8 substances) that rates storage as safe, safe with conditions, or dangerous
- A Document Reader that extracts substance data from an SDS (simulated) and pre-fills a shipment
- A 5G-to-satellite connectivity indicator on the tracking page
- A weekly regulator report with a Copy button
- AI agent spotlight: a logistics chat that answers temperature limits and cooling questions, a panel linking truck sensors to the agent, and an AI Agent tab on the Roadmap page
- A regulator dashboard and automatic weekly reports
- A Roadmap & Market page: 3 development phases (17 weeks), MVP scope, market size, competitors and judges Q&A
- Per-material safe temperature limits and an offline store-and-forward note on the tracking page
- Arabic and English interface, with a calmer, smoother look

## Run locally

For the team’s standalone bilingual prototype, open [the root index.html](index.html) in a browser. The [Arabic v1 prototype](v1-arabic-prototype/index.html) is an earlier reference.

For the full stack, use Docker Compose 2.24.4 or newer and OpenSSL. From the repository root, run

```sh
./infra/init-secrets.sh
docker compose up --build --wait
```

Open [the Angular application](http://localhost:8000/) or [the FastAPI docs](http://localhost:8000/api/docs). To use a different port, set `CHEMTRACK_PORT` before starting Compose. The API binds to loopback on the host. PostgreSQL 17 is reachable on the Docker network as `db:5432`.

`GET /api/health/live` checks the API process. `GET /api/health/ready` runs a query as the application database user and returns HTTP 503 if PostgreSQL is unavailable. The prototype still uses browser storage for demo data.

`docker compose down` stops the stack and preserves the database volume. The initialization script generates credentials once in `.secrets/`. Keep these files with the local installation so subsequent starts can authenticate to the same database.

## Frontend development

The frontend is an Angular 22 application written in TypeScript. Each feature has a standalone component and a template under `frontend/src/app/features/`. The application shell selects a feature, and shared presentation components handle common fields, headings and icons. The UI supports English and Arabic, including RTL layout.

The `frontend/src/demo/` modules implement the current demo behavior. Shared operations handle shipment, trip and delivery changes. A browser-storage adapter persists the demo, and bilingual fixtures provide sample records. The two language-specific presenters still supply some rich widgets and dialog markup through a sanitized Angular directive. Angular components and templates use strict type checking. The ported demo modules have their own TypeScript configuration to allow gradual typing of the original code.

For live development, use Node 24.15 or newer in the 24.x line. Open [the Angular dev server](http://localhost:4200/). It proxies `/api/` requests to FastAPI on port 8000.

```sh
cd frontend
npm ci
npm start
```

The local `npm run build` includes the prototype. Hermes uses `npm run build:hermes` via `compose.hermes.yaml`. This entry boots the public home, workspace, QR verification and mobile map without the prototype. A build graph check rejects prototype modules in any bundle. The authenticated guided tour and role-scoped fleet simulation remain available. See the [Hermes first-load measurements and reproduction steps](docs/PERFORMANCE-7.3.3-AR.md) for the route-specific loading and caching checks.

To package a committed release from the repository root, use `./infra/hermes-archive.sh > /tmp/chemtrack-release.tar`. Extract it in a fresh release directory and configure the environment and secret mounts separately. The archive excludes standalone prototypes and local demonstration modules.

For live-only tests, point `CHEMTRACK_TEST_URL` to an isolated server running that image and run `CHEMTRACK_HERMES_BUILD=1 npx playwright test hermes.spec.ts` from `frontend/`.

To exercise navigation in both languages, shipment creation and reload, the device simulator and the guided demo, start the local Docker stack and run these commands in `frontend/`.

```sh
npx playwright install chromium
npm run test:e2e
```

## Migrating team updates

The team edits the bilingual `index.html` at the repository root. The last prototype revision used for the Angular migration is `3155b9f3afd74472e76cd951e101ce0018435ed2`. To see changes since that revision, run

```sh
git fetch origin
git diff 3155b9f3afd74472e76cd951e101ce0018435ed2..origin/main -- index.html
```

Port each accepted change into its Angular feature. Put shared behavior in the demo application layer while a workflow is simulated. When a workflow needs server-side persistence or authorization, add it to FastAPI and connect its Angular feature to that API. Compare the affected flows in English and Arabic, then update the recorded revision once all changes through it have been accounted for.

## Guided workspace tour

The homepage tour links and legacy `/#demo` deep link lead to `/workspace/tour`. Sign in to start a bilingual walk-through of the current role’s workspace. Each step opens the normal protected route. Previous, Next and End tour only navigate. Manual actions on those pages still affect the real records. The team’s standalone root prototype remains separate.

Administrators, carriers and safety officers can also open `/workspace/monitoring` to explore eight simulated vehicles. The four monitoring pages never fetch live telemetry, generate AI calls or dispatch notifications. See the [Arabic rollout plan](docs/ROADMAP-AR.md).

## Optional OpenAI incident briefs

Use a private file with mode `0600` at `.secrets/openai-local.env` for local Compose or `.secrets/openai.env` in the shared Hermes secrets directory. Set `OPENAI_API_KEY` with Responses write access and optionally `CHEMTRACK_OPENAI_MODEL` (default `gpt-6-luna`). Recreate only the API container after rotation. Missing or empty keys hide the panel. No secret belongs in frontend builds or the repository.

In Safety → Incident reports, open an incident and choose AI summary. Review the preview before generating. Automated masking is partial. Delete remaining personal and confidential information and use synthetic statements for the pilot. The API sends only the chosen excerpt and fixed instructions to OpenAI with `store=false`. This does not guarantee zero provider retention. Attempts are audited by incident, actor, model and language without the text or output. There is no application request quota or automatic retry. Each generation can incur provider charges.

Run `python3 backend/tests/verify_access.py --browser` for isolated tests without a provider key. Add `--live-brief` to make one billable request with a synthetic statement.

## Pre-trip confirmation

Only an assigned driver may start a trip. After confirming all four items, the web and mobile clients submit one request to `POST /api/transport/trips/{shipment_id}/events` with the current trip version. For example, a newly assigned trip uses the following body.

```json
{
  "version": 1,
  "kind": "started",
  "checklist": {
    "rested": true,
    "vehicle_checked": true,
    "load_secured": true,
    "documents_match": true
  }
}
```

Missing, false, extra and non-boolean answers are rejected. The server rechecks eligibility under the trip lock and records the checklist, driver and time atomically. Retry the same request with the original version after a lost response. Checkpoint and completion events omit the checklist. Old trips retain their original history. Roll out updated clients with the API.

## Hermes demo deployment

Hermes runs the public demo at `https://chemtrack.optimistgm.xyz` as a Docker Compose project named `chemtrack`. Traefik connects to the API over its existing `traefik-public` network. PostgreSQL uses the project's private network and persistent database volume. Both services run without published host ports.

On Hermes, release directories share `.secrets` from `/opt/chemtrack/shared/.secrets`. Run `./infra/init-secrets.sh` for a new installation. The optional `maps.env` holds the website-restricted browser key. In the release's `.env`, set `CHEMTRACK_API_IMAGE` to a revision-tagged image name. The demo sets `CHEMTRACK_SAMPLE_REGISTER=1` for the fictional registry and training sheets. To bring up the release, run

```sh
docker compose -p chemtrack -f stack.yaml -f compose.hermes.yaml up -d --build --wait
```

For the first installation, provision the accounts and their organization assignments before setting `CHEMTRACK_ENABLE_ROUTER=true` in the release's `.env`. Run the same Compose command to activate the HTTPS route. Check `/api/health/ready` and sign-in through the public hostname. Subsequent releases reuse the same project name, volume and database credentials.

## Deploy on Docker Swarm

For Swarm, use a manager and label one node for PostgreSQL so its local volume stays on the same host across service updates. Set `DATABASE_NODE` to that node's name and `CHEMTRACK_API_IMAGE` to a registry image with a release tag. Build the image for the target nodes' architecture. From the repository root, run

```sh
./infra/init-secrets.sh
docker node update --label-add chemtrack_db=true "${DATABASE_NODE:?set the database node}"
export CHEMTRACK_API_IMAGE="${CHEMTRACK_API_IMAGE:?set the registry image and release tag}"
docker build -f backend/Dockerfile -t "$CHEMTRACK_API_IMAGE" .
docker push "$CHEMTRACK_API_IMAGE"
docker stack deploy --with-registry-auth -c stack.yaml chemtrack
docker stack services chemtrack
```

Swarm mounts passwords as Docker secrets and publishes the API on `CHEMTRACK_PORT` (default 8000). PostgreSQL uses a named volume on the labeled node. Back up that volume's data before relying on it for project records.

## Project structure

- `frontend/src/app/` - Angular shell, feature components and shared UI
- `frontend/src/demo/` - demo workflows, fixtures, localized presenters, device integration and browser storage
- `frontend/e2e/` - browser regression tests
- `index.html` - browser entry point for running the prototype directly
- `v1-arabic-prototype/index.html` - the first Arabic-only prototype
- `backend/app/main.py` - FastAPI application factory and static Angular bundle mount
- `backend/app/api/`, `core/` and `db/` - HTTP routes, settings and PostgreSQL access respectively
- `backend/Dockerfile` - builds Angular and packages the compiled UI with FastAPI
- `backend/requirements.in` and `requirements.txt` - direct and locked Python dependencies
- `infra/` - local secret setup and initial PostgreSQL application role
- `compose.yaml` and `stack.yaml` - local development and Docker Swarm deployments
- `ChemTrack_Handoff.md` and `ChemTrack_Handoff_AR.md` - project context in English and Arabic

## Notes

- The public demo uses sample data. The authenticated workspace stores account records, private shipment drafts and submitted registrations locally. Government integrations are planned.
- Storage rules and chemical information are simplified and must be reviewed by a chemical engineer before real use.
- The AI features are simulated in this version. Never put API keys in this repository.

## Authenticated workspace and delivery plan

Open the [team workspace](http://localhost:8000/workspace). On a new installation, provision the first system administrator from the project directory. The prompt accepts a password of 8–128 characters.

```sh
docker compose exec api python -m app.access.bootstrap chemtrack-admin
```

Web sign-in requires an explicit role from `GET /api/auth/roles`. The driver app supplies `driver` automatically. `POST /api/auth/login` requires `role`, `username` and `password` and verifies role membership before issuing a session. Permissions still come from the account. Update older mobile clients before their next sign-in.

Drivers can record a reason for each stop on an active trip from the web or mobile app, then resume. The carrier sees the ongoing duration and the final interval in trip history. Both actions require connectivity and use server timestamps.

Admins start on **Accounts** and use the sidebar for organizations, licenses, customs jurisdictions and the read-only role permission matrix. Importers start on **My shipments** and officers on **Review queue**. Open **Profile** to see your identity and change your password. For an importer, record the license under **Importer license**. The importer can then create a draft, save its transport details and submit it for customs review. After customs approval, the assigned officer can issue an internal transport permit from **Transport permits**. The importer sees its reference on the shipment detail page. PostgreSQL retains the registration, permit and audit event. Local Compose uses sample materials, warehouses and fleets. The demo on the home page uses browser storage. See the [delivery phases and acceptance gates](docs/DELIVERY-PLAN.md) and the [role-by-feature access matrix](docs/ACCESS-MATRIX.md).

Warehouse staff can open **Inventory** to view their assigned facility’s material balances. Selecting a material opens the inbound movement history with links to the original shipments. Existing warehouse receipts are included automatically. In **Final delivery**, the importer chooses the recipient for a whole received shipment. Warehouse staff reserve the quantity in **Stock releases**. The recipient organization confirms in **My deliveries**, which deducts the reserved quantity from on-hand stock. The inventory page shows on-hand, reserved and available quantities.

In **Accounts**, the platform administrator designates a team manager. The manager opens **My team** to add staff for their organization. Carrier managers open **Drivers** to view and manage driver accounts for their own company. They can add a driver, link a fleet record now or later, disable access and restore access they disabled. The platform administrator creates carrier staff accounts and controls administrator-imposed suspensions. Warehouse and customs staff inherit the manager’s facility or origins at creation.

Open **Public verification QR** on a registered shipment or its final delivery details to scan the QR or open the verification link. Visitors can also enter the shipment registration number on the homepage. Both methods show the registration number and confirmation status without signing in. The QR encodes the current application origin, so use a reachable deployment address when scanning from another device.

Under **Fleet links**, the administrator maps the registered carrier and drivers to their workspace organization and accounts. After permit issuance the carrier opens **Fleet shipments** and assigns the shipment. The driver opens **My trips** to see the vehicle and destination, start the trip, record checkpoints and complete it. The carrier can follow the recorded events from the shipment detail.

To verify the access phase, run `python3 backend/tests/verify_access.py --browser` with the Compose stack built and running, the frontend dependencies installed and Playwright Chromium available. The verifier uses a disposable PostgreSQL database and a separate API container, checks all nine roles, registration rules, organization isolation, concurrent submission and bilingual workflows, then removes its test resources. Omit `--browser` for the API checks alone.
