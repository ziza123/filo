# Filo Box — hardware

A small box with two big buttons and three lights for people who do not use a smartphone. It brings screening invitations from the National Health Service into the home: a light and a sound say "you have an invitation", and one press says "please call me to book it".

You can try it without any hardware: the **Filo Box** tab in the web app shows the same box on screen and works the same way.

| Part of the box | What it does |
|---|---|
| **Yellow LED "Invito"** | Blinking: an invitation has arrived and has no answer yet. Steady: the request was received and someone will call. |
| **Green LED "Appuntamento"** | Steady: the appointment is booked. Blinking: the appointment is tomorrow. A short flash every 6 seconds: the box is on, nothing pending. |
| **Green button "Sì, chiamatemi"** | One press. The invitation desk and the volunteers see "Giuseppe would like a call to book". |
| **Red button "SOS"** | Hold for **2 seconds**. The Filo app shows "Giuseppe pressed SOS: call him; in an emergency call 112". The **person** decides; the box never decides. |
| **Red LED** | Blinks for 30 seconds after an SOS. |
| **Buzzer** | 2 beeps when an invitation arrives, repeated every 2 hours until it is answered. 3 beeps the day before the appointment. 3 beeps after SOS. |

## What the box does **not** do

The box follows the hackathon rules (see the main [README](../README.md)):

- It measures **nothing about health**: no pulse, no temperature, no blood oxygen, no sensors on the body.
- It does **not** decide who should be screened or estimate any risk. Invitations come only from the health authority; the box only shows that one is waiting.
- It does **not** call anyone on its own. A call happens only when the person presses a button, and the call is made by a person.
- It stores no personal data. It does not know who uses it.

## Components (about €22)

All parts are generic and available from any electronics supplier. Prices are rough estimates for single units.

| # | Component | Qty | Approx. price | Notes |
|---|---|---|---|---|
| 1 | ESP32 development board (USB, 3.3 V logic) | 1 | €6 | Any ESP32 board with a USB connector works. Wi-Fi and Bluetooth are built in for a future wireless version. |
| 2 | Large momentary push button, green, 60 mm | 1 | €3 | Arcade-style, easy to press for stiff fingers. |
| 3 | Large momentary push button, red, 60 mm | 1 | €3 | Same, red. |
| 4 | LED 10 mm, yellow | 1 | €0.30 | Large, easy to see. |
| 5 | LED 10 mm, green | 1 | €0.30 | |
| 6 | LED 5 mm, red | 1 | €0.20 | |
| 7 | Resistor 220 Ω | 3 | €0.15 | One per LED. |
| 8 | Active buzzer, 3.3–5 V | 1 | €1 | "Active" means it beeps with a plain on/off signal. |
| 9 | USB cable for the board | 1 | €2 | Power and data. |
| 10 | Enclosure (3D-printed or small project box) | 1 | €4 | About 15 × 10 × 6 cm, room for two 60 mm buttons and three LEDs. |
| 11 | Jumper wires, small perfboard | — | €2 | |
| | **Total** | | **≈ €22** | |

## Wiring

Both buttons connect between a GPIO pin and **GND**. The firmware turns on the ESP32's internal pull-up resistors, so no extra resistors are needed for them.

| Component | ESP32 pin | Other side |
|---|---|---|
| Green button "Sì, chiamatemi" | GPIO 14 | GND |
| Red button "SOS" | GPIO 27 | GND |
| Yellow LED (anode, long leg) | GPIO 13 → 220 Ω | LED cathode to GND |
| Green LED (anode, long leg) | GPIO 25 → 220 Ω | LED cathode to GND |
| Red LED (anode, long leg) | GPIO 26 → 220 Ω | LED cathode to GND |
| Buzzer + | GPIO 33 | Buzzer − to GND |

```
                 ESP32 dev board
              ┌───────────────────┐
 green btn ───┤ GPIO14     GPIO13 ├──[220Ω]──▶|── GND   yellow LED (invitation)
 red btn ─────┤ GPIO27     GPIO25 ├──[220Ω]──▶|── GND   green LED (appointment)
              │            GPIO26 ├──[220Ω]──▶|── GND   red LED (SOS)
              │            GPIO33 ├──(+ buzzer −)── GND
 both buttons │                   │
 other side ──┤ GND           USB ├──── computer running Filo
              └───────────────────┘
```

To use other pins, change the constants at the top of [`firmware/filo_box/filo_box.ino`](firmware/filo_box/filo_box.ino).

## Flashing the firmware

1. Install the Arduino IDE (or `arduino-cli`) and add ESP32 board support from the Boards Manager.
2. Open `firmware/filo_box/filo_box.ino`.
3. Choose your ESP32 board and its USB port, then click **Upload**.
4. Open the Serial Monitor at **115200** baud: you should see `HELLO filo-box 2`. Type `INVITE` and press Enter: the yellow LED blinks. Press the green button: `YES` appears and the yellow LED stays on.

The firmware uses only the standard Arduino API: no extra libraries.

## Connecting to the Filo app

The box talks to the web app over USB using **Web Serial**, which is available in desktop browsers based on Chromium.

1. Plug the box into the computer and open Filo (see the main README).
2. Open the **Filo Box** tab and click **Collega Filo Box (USB)**.
3. Pick the board's port in the browser's dialog.
4. The real box now shows the same lights as the one on screen. Press its green button: Giuseppe moves to "To call today" in the **Sportello** and **Volontario** views.

Without a box you can use the on-screen box, or send messages from the browser console:

```js
FiloBox.receive('YES'); // green button
FiloBox.receive('SOS'); // red button held
FiloBox.state();        // what the app would send to the box now
```

## Protocol

Plain text over USB serial, 115200 baud, one message per line (`\n`).

| Direction | Message | Meaning |
|---|---|---|
| Box → app | `HELLO filo-box 2` | Box started, or answer to `PING` |
| Box → app | `YES` | Green button pressed |
| Box → app | `SOS` | Red button held for 2 seconds |
| App → box | `INVITE` | Invitation waiting: yellow LED blinks, 2 beeps now and every 2 hours |
| App → box | `CALLME` | Request received, someone will call: yellow LED steady |
| App → box | `BOOKED` | Appointment booked: green LED steady |
| App → box | `REMIND` | Appointment is tomorrow: green LED blinks, 3 beeps |
| App → box | `IDLE` | Nothing pending: short green flash every 6 seconds |
| App → box | `SOSACK` | App received the SOS: one beep |
| App → box | `PING` | Ask the box to say `HELLO` |

## Tests

The firmware logic was compiled and tested on a computer against a fake Arduino API: button bounce, short vs. long press on SOS, every light state, the repeated invitation beep, and unknown or overlong commands. It has **not** yet been run on a physical board, so check it with the Serial Monitor after flashing.

## Next steps (not built yet)

- **Wireless version:** the ESP32 already has Wi-Fi. A future version could receive invitations from an open-source server run by the health authority's community centre, so the box works without a computer next to it.
- **Voice message:** a small speaker module could read the invitation aloud, for people who see poorly.
