# ChemTrack AI: Project Handoff

> **To Claude in the new account:** This is a full summary of the ChemTrack AI project and everything agreed in the previous conversation. Continue with me from here.
> **Communication instructions:** Talk to me in Arabic only (simple Egyptian dialect), unless I ask for formal Arabic or English for a specific text.

(The original Arabic version is kept in [ChemTrack_Handoff_AR.md](ChemTrack_Handoff_AR.md).)

---

## 1. About me (Tasneem)
- Computer science student at Al Zahra College for Women, Muscat, Oman.
- **The only programmer on the team, and a beginner.** I have built projects before, but only with Claude.
- My role: I decide, design, test and present. Claude writes the code, explains, fixes errors and guides me step by step.
- I need simple explanations with everyday examples.

## 2. About the project
- **Name:** ChemTrack AI
- **Idea:** A national platform in Oman to manage and track hazardous chemicals across their whole lifecycle: import, storage, transport and disposal.
- **Competition:** The Omantel hackathon. We present to a jury, government representatives and investors.
- **Team:** Software engineers, chemists and mechatronics engineers. A mechatronics engineer is responsible for the sensors (temperature, gases, GPS).

## 3. Resources expected from the organizers
| Resource | Why it matters | Notes |
|---|---|---|
| **Hosting** | The site gets a real link, and the server and database run on it | We do not yet know the company |
| **Claude API** | The app itself uses AI (advisor, document reading, alerts, reports) | Key from console.anthropic.com → API Keys → Create Key |
| **Claude subscription** | Used to build the project | Plan: VS Code with Claude Code |

**Important rules for the API key:**
- Put it in the server settings (Environment Variables) only, **not inside the code** or in the front end.
- Never send it in any chat, and never upload it to GitHub.
- The correct path: site → our server (adds the key) → Claude API → our server → site.

**Publishing:**
- From the chat: Claude builds the demo and publishes it as a page with a link (good for presenting and testing).
- Real deployment: VS Code with Claude Code (easiest for a beginner), or upload the files to GitHub from the browser and connect them to Vercel, for example.
- Claude in the chat cannot sign in to the hosting account by itself.

## 4. What is needed: an MVP for the presentation only
- **Not required:** a real integration with government bodies.
- Required: a **demo that shows how the platform works**, with realistic demo data: real substance names and real places in Oman.
- Optional: connect one real sensor (temperature, for example) so the jury can see a number change live.

**MVP limits (deferred until the project wins):**
- Official integration with government bodies.
- A full official chemical database (we start with 20 to 30 substances).
- A mobile app on the app stores (instead, a website that works well on mobile).
- Tracking thousands of trucks, and safety and legal compliance certificates.

## 5. Demo scenario
1. **Register a shipment:** A hazardous substance arrives at Sohar port, its document (SDS) is uploaded, and the AI extracts the substance name, UN number and hazard class.
2. **Tracking on the map:** The truck moves across a map of Oman, showing temperature, location and speed.
3. **Connection switch:** It enters a desert area and the indicator changes from 📶 5G to 🛰️ satellite.
4. **Danger alert:** The temperature rises, a red alert appears, and the AI explains the problem and the action to take.
5. **Smart Storage Advisor:** Questions such as "Can I store this substance next to that one?"
6. **Regulator dashboard:** Statistics on shipments, warehouses and alerts.
7. **Automatic weekly report** at the press of a button.

## 6. Features and proposal wording

### Smart Storage Advisor
> An AI-powered assistant that instantly answers chemical storage questions, such as "Can this substance be stored next to that one?" The assistant analyses the properties of the substance and the conditions of the warehouse, then gives a clear answer on three levels: 🟢 safe, 🟡 safe with conditions, 🔴 dangerous, with the reason and a suggested safe alternative. It aims to reduce storage accidents and to let non-specialist workers make the right decision quickly.

⚠️ A chemical engineer must review the sample questions and answers before the presentation.

### IoT Gateways and satellites
**Simple explanation:**
- Sensors transmit over a short range to save battery.
- The **Gateway** is like a post office: it collects the data from all the sensors around it and sends it far away. There is one in every truck and every warehouse.
- It has two ways to connect: a **mobile SIM (4G/5G)** and a **satellite antenna**.
- If there is mobile coverage it uses that, because it is faster and cheaper. If the signal drops (desert roads, remote areas, the sea) it switches **by itself** to the satellite, and returns to mobile when coverage comes back, like a phone moving between Wi-Fi and mobile data.
- A satellite covers a huge area from above, so it reaches places with no towers.
- In remote areas it sends every so often (for example every 5 minutes) to save cost, unless there is danger, in which case it sends immediately.

**Path:** Sensors → Gateway → (mobile network / satellite) → ChemTrack server → dashboard and AI

**Proposal wording:**
> **Continuous connectivity everywhere:** Sensors are linked to IoT gateways that collect their data and carry it over long distances, and connect automatically to satellite networks in areas without telecom coverage, ensuring uninterrupted tracking of hazardous materials on desert roads, in remote locations and at sea.

## 7. Registration form answers (in English)
**Problem Statement:**
> Hazardous chemicals in Oman are tracked through scattered, mostly manual records, with no single real-time view of where they are, how they are stored, or whether conditions are safe. Many workers who handle them are not chemistry specialists, so storage mistakes such as placing incompatible chemicals together or keeping them at unsafe temperatures can go unnoticed until an accident happens. This puts workers, communities and the environment at risk, and makes oversight slow and reactive for regulators.

**Solution:**
> ChemTrack AI is a national digital platform that tracks hazardous chemicals across their full lifecycle, from import to storage, transport and disposal. IoT sensors with GPS monitor location, temperature and leaks in real time and send instant alerts when something goes wrong. An AI Smart Storage Advisor tells users whether a chemical can be stored safely in a given place or next to another substance, rating it safe, safe with conditions or dangerous, and suggests the safe alternative. Regulators get a live dashboard and automatic reports, so they can prevent incidents instead of reacting to them.

## 8. Questions for the organizers before starting
1. Which company hosts us? How much API credit do we get? When do we receive them?
2. Must the demo be live with real AI, or is a model with demo data acceptable?
3. What are the judging criteria?
4. When is the final deadline, and exactly what must be submitted?
5. How long is the presentation? Live or video?
6. Intellectual property: do the idea and the code stay ours?

## 9. The prototype (first version, ready)
- **File:** `index.html` (attached with this handoff file). One page with all the code, no external libraries, Arabic (RTL) interface with the IBM Plex Sans Arabic font.
- **Link in the old account:** https://claude.ai/artifact/VY4ZrKwupGBEgJGW6a1thd (private; it must be shared to open from another account). It is best to upload `index.html` in the new account and publish from there.
- **Colors:** White/charcoal, danger red `#d7261e` for alerts, teal `#1f6f8b` for main elements, blue `#3b6fd4` for satellite. Dark mode is supported.

**Pages (navigation with #tracking, #dashboard, #advisor, #shipments and #reports):**
1. **Live Tracking:** Shipment CT-2481, anhydrous ammonia UN1005, 18 tonnes, from Sohar to Salalah via Muscat, Nizwa, Adam, Haima and Thumrait. The Adam–Thumrait section is out of coverage ⇒ satellite. The temperature rises automatically near Haima (above 35° = alert) with a 14 ppm leak. There is a "Simulate temperature rise" button, a pause button, and an event log.
2. **Dashboard:** 24 active shipments, 41 connected warehouses, 3 alerts today, 6 shipments via satellite, the most-handled substances by tonnage, and the latest alerts.
3. **Storage Advisor:** A free question or a choice of two substances, plus warehouse temperature and ventilation ⇒ 🟢/🟡/🔴 with the reason and the action. 8 substances: ammonia, chlorine, sulfuric acid, sodium hydroxide, acetone, hydrogen peroxide, nitric acid, sodium hypochlorite. Programmed conflicts: ammonia + chlorine, ammonia + hypochlorite, ammonia + acids, chlorine + acetone, acids + sodium hydroxide, acetone + peroxide, acetone + nitric, hypochlorite + acids. Currently simple rules; the full version uses the Claude API.
4. **Shipments:** Upload a document or use "sample document" ⇒ simulated AI reading (sodium hypochlorite UN1791, class 8, 12 tonnes, Sohar → Sur) ⇒ the shipment is registered in the table.
5. **Reports:** A sample weekly report with a copy button.

**Notes:**
- All numbers and answers are demo data for the presentation.
- The AI is **not yet connected to the API** (ready-made answers).
- The storage rules and substance information need **review by a chemical engineer**.

## 10. Next steps
1. Review the prototype and adjust it (look, logo, colors, an English version if needed).
2. Send the questions to the organizers.
3. When we receive the accounts: install VS Code and enable Claude Code.
4. Connect the real Claude API to the storage advisor, document reading and alerts, through a simple server that keeps the key.
5. Deploy to the hosting.
6. (Optional) Connect a real temperature sensor from the mechatronics engineer.
7. A quick security review by an experienced programmer before the presentation, especially API key protection.
