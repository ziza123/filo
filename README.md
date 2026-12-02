# Filo — dall'invito all'appuntamento, nessuno escluso

Filo è un'applicazione web senza scopo di lucro che aiuta le persone a trasformare gli inviti di screening del Servizio Sanitario Nazionale in appuntamenti, anche senza smartphone. Informa, orienta, ricorda e connette, ma non fa diagnosi.

Filo is a small, non-commercial web app, with an open-hardware box, that helps people turn National Health Service screening invitations into appointments, even if they do not use a smartphone.

It **informs, orients, reminds and connects**. It does **not** diagnose.

**Hackathon track: 2. Integrated care.** In services, the system **calls, accompanies and recalls**. Filo:

| What the track asks | How Filo does it |
|---|---|
| Reach people who do not answer invitations, even those who do not use a smartphone | The invitation reaches everyone: in the app, as a light and a sound on **Filo Box**, or as a phone call from the invitation desk or a young volunteer. After 7 days without an answer a reminder goes out; after 14 days the person goes to "To call today". |
| Turn the invitation into a scheduled appointment | **Choose a day and place** in one tap, or press **"Yes, call me"** (in the app or on the box) and someone books it with you on the phone. |
| Direct you to the suitable prevention service, as close as possible | **Near you**: a map of the (fictional) town with the services that offer that screening, sorted by distance, with bus line and step-free access. Volunteers can give a lift. |

> In an emergency call **112**. For any health question, ask your family doctor, your pharmacist or the National Health Service.

## Why

- Only **58.4%** take up mammography screening and **43.5%** cervical screening (National Screening Observatory, 2025).
- **1 in 4** Italians is over 65; by 2050 it could be more than 1 in 3 (ISTAT population forecasts).
- **40%** of people over 65 live alone (Osservasalute Report 2025): often there is nobody at home to remind them or to go with them.

## What it does

| Feature | What happens |
|---|---|
| **Invitation journey** | Each invitation shows five steps: invitation → reminder → phone call → booked → done. Steps move only with time and with what people do, never with health data. |
| **Choose a day and place** | Services that offer that screening, nearest first, with free slots. One tap books it. |
| **"Yes, call me"** | For people who prefer to talk to someone. The desk or a volunteer calls and books on their behalf. |
| **Filo Box** | A box with two big buttons and three lights for people without a smartphone, shown on screen in the **Filo Box** tab and buildable for about €22. |
| **Invitation desk view** | Marta, at the Community Health Centre desk, sees who to call today, who to confirm, who is booked and who is done. "No answer" keeps a count of attempts. |
| **Young volunteer view** | Luca, 19, a student, calls people who have not answered and offers lifts to appointments. Different generations, same thread. |
| **Near you** | A fictional map with screening services, distances, bus lines and step-free access. |
| **Recall** | A reminder the day before, "did you go?" after the appointment ("no" books again), and the year of the next invitation from the health authority. |
| **Who to ask** | Points to the family doctor, the pharmacist, the National Health Service booking centre, and 112. |
| **Emergency** | Opens a call to 112. Filo does not assess the situation. |

## Hardware: Filo Box

A small box for people who do not use a smartphone: a yellow light that blinks when an invitation arrives, a green button **"Sì, chiamatemi"** ("yes, call me"), a green light for the booked appointment, and a red **SOS** button (hold for 2 seconds). It connects to the app over USB. It measures **nothing** about health.

Try it on screen in the **Filo Box** tab. Components (≈ €22), wiring, firmware and protocol: see [hardware/README.md](hardware/README.md).

## The 8 hackathon rules

1. **Non-commercial.** No business model, ads, sales or data collection.
2. **Unbranded.** No companies, products or drug names.
3. **Open source.** [PolyForm Noncommercial 1.0.0](LICENSE.md): commercial use is not allowed.
4. **Non-diagnostic.** No sensors, vital signs, symptom checks or risk scores. Filo never decides who should be screened: invitations come only from the (simulated) health authority, and the journey moves only with the number of days and with people's answers.
5. **Alongside the doctor and pharmacist.** Every health question is redirected to them or to the NHS; emergencies go to 112.
6. **No drug intervention.** The app never mentions medicines, supplements, doses or vaccines. The demo covers cancer screening only.
7. **No shortcuts.** No buying, no "where to get", no price comparisons.
8. **Synthetic data only.** Rosa, Giuseppe, Lucia, Marta, Luca, the town of Borgo Sereno and its four services are fictional. Data stays in the browser (`localStorage`); there are no network requests.

## Run it

No build step and no dependencies. Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Demo script (3 minutes)

1. **Persona**: Rosa, 66, has a new invitation for mammography screening. Tap **Scegli giorno e luogo**: the mobile unit in Piazza Grande is 0.4 km away. Pick a slot, then tap **Mi serve un passaggio**.
2. **Filo Box** tab: Giuseppe, 72, has no smartphone. His yellow light blinks: the invitation is 9 days old. Press **Sì, chiamatemi**: the light stays on.
3. **Sportello**: Marta sees Giuseppe (asked for a call) and Lucia (no answer for 16 days, landline only) under **Da chiamare oggi**. Tap **Ho chiamato: prenota** on Lucia and pick a slot at the family clinic.
4. **Volontario**: Luca calls Giuseppe and books him; under **Accompagnamenti** he taps **Accompagno io Rosa**. Back on the **Filo Box** tab, Giuseppe's green light is on.
5. Open **Comandi della demo** and press **+1 giorno** a few times: Rosa's card goes to **Domani**, then **Oggi**, then asks **Sei andata all'appuntamento?** Tap **Sì, fatto**: her journey shows the next invitation year.
6. Show **Vicino a te**, **A chi rivolgersi**, the **Emergenza** button (it only opens a call to 112) and **Perché Filo**.

Switch **IT / EN** at the top for reviewers.

## Files

- `index.html`: entry point
- `app.js`: state, views and events
- `i18n.js`: Italian and English text
- `styles.css`: large-type, high-contrast styles
- `hardware/`: Filo Box components, wiring and ESP32 firmware

## License

[PolyForm Noncommercial License 1.0.0](LICENSE.md).
