# Filo Box — hardware

A small box with two big buttons for people who do not use a smartphone. It plugs into the Filo web app and lets the care circle know, once a day, that the person is in touch.

| Part of the box | What it does |
|---|---|
| **Green button "Sto bene"** | One press a day. The circle sees that today's square is filled. |
| **Red button "SOS"** | Hold for **2 seconds**. The Filo app opens the 112 call screen and notifies the circle. The **person** decides; the box never decides. |
| **Green LED** | Steady: today's "Sto bene" is done. Slow blink: not yet today. |
| **Red LED** | Blinks for 30 seconds after an SOS. |
| **Buzzer** | 2 beeps after "Sto bene", 3 beeps after SOS. |
| **Door sensor (optional)** | When the front door opens, the circle sees "Rosa opened the front door". This counts as being in touch. |

## What the box does **not** do

The box follows the hackathon rules (see the main [README](../README.md)):

- It measures **nothing about health**: no pulse, no temperature, no blood oxygen, no sensors on the body.
- It does **not** decide anything or estimate any risk. It only reports that a button was pressed or a door was opened.
- It does **not** call anyone on its own. SOS happens only when the person holds the red button.
- It stores no personal data. It does not know who uses it.

## Components (about €22)

All parts are generic and available from any electronics supplier. Prices are rough estimates for single units.

| # | Component | Qty | Approx. price | Notes |
|---|---|---|---|---|
| 1 | ESP32 development board (USB, 3.3 V logic) | 1 | €6 | Any ESP32 board with a USB connector works. Wi-Fi and Bluetooth are built in for a future wireless version. |
| 2 | Large momentary push button, green, 60 mm | 1 | €3 | Arcade-style, easy to press for stiff fingers. |
| 3 | Large momentary push button, red, 60 mm | 1 | €3 | Same, red. |
| 4 | LED 5 mm, green | 1 | €0.20 | |
| 5 | LED 5 mm, red | 1 | €0.20 | |
| 6 | Resistor 220 Ω | 2 | €0.10 | One per LED. |
| 7 | Active buzzer, 3.3–5 V | 1 | €1 | "Active" means it beeps with a plain on/off signal. |
| 8 | Magnetic reed switch for doors (normally open) | 1 | €2 | Optional. Set `USE_DOOR_SENSOR = false` in the firmware if you leave it out. |
| 9 | USB cable for the board | 1 | €2 | Power and data. |
| 10 | Enclosure (3D-printed or small project box) | 1 | €3 | About 15 × 10 × 6 cm, room for two 60 mm buttons. |
| 11 | Jumper wires, small perfboard | — | €2 | |
| | **Total** | | **≈ €22** | |

## Wiring

All buttons and the door sensor connect between a GPIO pin and **GND**. The firmware turns on the ESP32's internal pull-up resistors, so no extra resistors are needed for them.

| Component | ESP32 pin | Other side |
|---|---|---|
| Green button | GPIO 14 | GND |
| Red button | GPIO 27 | GND |
| Door reed switch | GPIO 32 | GND |
| Green LED (anode, long leg) | GPIO 25 → 220 Ω | LED cathode to GND |
| Red LED (anode, long leg) | GPIO 26 → 220 Ω | LED cathode to GND |
| Buzzer + | GPIO 33 | Buzzer − to GND |

```
                 ESP32 dev board
              ┌───────────────────┐
 green btn ───┤ GPIO14            │
 red btn ─────┤ GPIO27            │
 door reed ───┤ GPIO32            │
              │            GPIO25 ├──[220Ω]──▶|── GND   green LED
              │            GPIO26 ├──[220Ω]──▶|── GND   red LED
              │            GPIO33 ├──(+ buzzer −)── GND
 all buttons  │                   │
 other side ──┤ GND           USB ├──── laptop / tablet running Filo
              └───────────────────┘
```

To use other pins, change the constants at the top of [`firmware/filo_box/filo_box.ino`](firmware/filo_box/filo_box.ino).

## Flashing the firmware

1. Install the Arduino IDE (or `arduino-cli`) and add ESP32 board support from the Boards Manager.
2. Open `firmware/filo_box/filo_box.ino`.
3. Choose your ESP32 board and its USB port, then click **Upload**.
4. Open the Serial Monitor at **115200** baud: you should see `HELLO filo-box 1`. Press the green button: `CHECKIN` appears.

The firmware uses only the standard Arduino API: no extra libraries.

## Connecting to the Filo app

The box talks to the web app over USB using **Web Serial**, which is available in desktop browsers based on Chromium.

1. Plug the box into the computer and open Filo (see the main README).
2. At the bottom of the page open **Filo Box** and click **Collega Filo Box (USB)**.
3. Pick the board's port in the browser's dialog.
4. Press the green button: Rosa is marked "in touch" and the green LED turns steady.

Without a box you can try the same flow from the browser console:

```js
FiloBox.receive('CHECKIN'); // green button
FiloBox.receive('DOOR');    // door opened
FiloBox.receive('SOS');     // red button held
```

## Protocol

Plain text over USB serial, 115200 baud, one message per line (`\n`).

| Direction | Message | Meaning |
|---|---|---|
| Box → app | `HELLO filo-box 1` | Box started, or answer to `PING` |
| Box → app | `CHECKIN` | Green button pressed |
| Box → app | `SOS` | Red button held for 2 seconds |
| Box → app | `DOOR` | Front door opened (at most once every 30 minutes) |
| App → box | `OK` | Today's "Sto bene" is done: green LED steady |
| App → box | `WAIT` | Not yet today: green LED slow blink |
| App → box | `SOSACK` | App received the SOS: one beep |
| App → box | `PING` | Ask the box to say `HELLO` |

## Tests

The firmware logic was compiled and tested on a computer against a fake Arduino API: button bounce, short vs. long press on SOS, the 30-minute door limit, and commands from the app. It has **not** yet been run on a physical board, so check it with the Serial Monitor after flashing.

## Next steps (not built yet)

- **Wireless version:** the ESP32 already has Wi-Fi and Bluetooth. A future version could talk to an open-source server run by a municipality or a volunteer association, so the box works without a computer next to it.
- **Calling 112 from the box:** adding a mobile-network module would let the red button place the 112 call directly. It would still be the person who presses it.
