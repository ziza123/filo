# Filo — un filo che tiene vicini

Filo è un'applicazione web senza scopo di lucro per le persone anziane che vivono da sole e per chi sta loro vicino. Informa, orienta, ricorda e connette, ma non fa diagnosi.

Filo is a small, non-commercial web app for older people who live alone and for the people around them (family, neighbours, volunteers).

It **informs, orients, reminds and connects**. It does **not** diagnose.

**Hackathon track: 1. Wellbeing and community.** Filo follows, over time, whether people who live alone are in touch; helps them move, eat well and do things together; and brings family, young volunteers and neighbours into the circle.

> In an emergency call **112**. For any health question, ask your family doctor, your pharmacist or the National Health Service.

## Why

- **40%** of people over 65 in Italy live alone (Osservasalute Report 2025).
- **14%** of people over 65 are at risk of social isolation, rising to **32%** over 85 (ISS, PASSI d'Argento 2023-2024).
- Only **58.4%** take up mammography screening and **43.5%** cervical screening (National Screening Observatory, 2025).

## What it does

| Feature | What happens |
|---|---|
| **"Sto bene" check-in** | One big button, once a day. If nobody has tapped it by noon, the circle sees "Da sentire" and is invited to phone. It is a timer, not a health assessment. |
| **Circle view** | Family sees who has been in touch today and who would like a call. |
| **14-day contact strip** | One square per day: tapped "Sto bene" or not. Shows isolation growing over time as a plain record of contact, never as a score or a risk. |
| **Young volunteer view** | Luca, 19, a student, sees who to call today and which activities need a companion. Different generations, same thread. |
| **Do it together** | When the person taps "Mi interessa" on an activity, the circle can answer "Vado con Rosa" and the person sees who will come along. |
| **Reminders** | Doctor visits and screening appointments the person enters. No medicines, supplements or vaccines. |
| **Who to ask** | Points to the family doctor, the pharmacist, the National Health Service booking centre, and 112. |
| **Community** | Fictional local activities (walks, coffee, shared garden, volunteer calls) to fight isolation. |
| **Emergency** | Opens a call to 112. Filo does not assess the situation. |

## Hardware: Filo Box

For people who do not use a smartphone, **Filo Box** is a small box with two big buttons: green **"Sto bene"** and red **SOS** (hold for 2 seconds). It connects to the app over USB and can also report when the front door opens. It measures **nothing** about health.

Components (≈ €22), wiring, firmware and protocol: see [hardware/README.md](hardware/README.md).

## The 8 hackathon rules

1. **Non-commercial.** No business model, ads, sales or data collection.
2. **Unbranded.** No companies, products or drug names.
3. **Open source.** [PolyForm Noncommercial 1.0.0](LICENSE.md): commercial use is not allowed.
4. **Non-diagnostic.** No sensors, vital signs, symptom checks or risk scores.
5. **Alongside the doctor and pharmacist.** Every health question is redirected to them or to the NHS; emergencies go to 112.
6. **No drug intervention.** The app never mentions medicines, doses or vaccines.
7. **No shortcuts.** No buying, no "where to get", no price comparisons.
8. **Synthetic data only.** Rosa, Giuseppe, Lucia, Marta and the town of Borgo Sereno are fictional. Data stays in the browser (`localStorage`); there are no network requests.

## Run it

No build step and no dependencies. Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Demo script (2 minutes)

1. **Persona** view: Rosa, 82, sees the big **Sto bene** button. Do not tap it yet.
2. Open **Comandi della demo** at the bottom and press **+6 ore**: it is now 15:00.
3. Switch to **Cerchia**: Marta sees Lucia at the top, silent for two days, and her 14-day strip with fewer and fewer squares. Rosa is **Da sentire**. Marta taps **Ho chiamato** on Lucia.
4. Back to **Persona**: tap **Sto bene**, then in **Comunità** tap **Mi interessa** on *Caffè del giovedì*.
5. Switch to **Volontario**: Luca, 19, sees *Caffè del giovedì* under **Da fare insieme** and taps **Vado con Rosa**.
6. Back to **Persona** → **Oggi**: Rosa reads "Luca verrà con te: Caffè del giovedì".
7. Show **A chi rivolgersi**, the **Emergenza** button (it only opens a call to 112) and **Perché Filo**.

Switch **IT / EN** at the top for reviewers.

## Files

- `index.html`: entry point
- `app.js`: state, views and events
- `i18n.js`: Italian and English text
- `styles.css`: large-type, high-contrast styles
- `hardware/`: Filo Box components, wiring and ESP32 firmware

## License

[PolyForm Noncommercial License 1.0.0](LICENSE.md).
