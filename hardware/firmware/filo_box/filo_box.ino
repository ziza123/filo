// Filo Box — firmware for an ESP32 development board.
//
// A small box with two big buttons for people who do not use a smartphone.
//   - Green button "Sto bene": one press a day tells the care circle "I'm in touch today".
//   - Red button "SOS": hold for 2 seconds. The person decides; the box never decides.
//     The Filo app then shows the 112 call screen and notifies the circle.
//   - Optional magnetic door sensor: "the front door was opened today" counts as contact.
//
// The box measures NOTHING about health: no pulse, no temperature, no sensors on the body.
// It only reports button presses and door openings.
//
// Link to the Filo web app: USB serial, 115200 baud, one text line per message.
//   Box -> app: HELLO filo-box 1 | CHECKIN | SOS | DOOR
//   App -> box: OK (checked in today) | WAIT (not yet today) | SOSACK | PING
//
// License: PolyForm Noncommercial 1.0.0 (see LICENSE.md in the repository root).

// ---------- pins (change here if you wire differently) ----------
const int PIN_BTN_OK  = 14;  // green button to GND (internal pull-up)
const int PIN_BTN_SOS = 27;  // red button to GND (internal pull-up)
const int PIN_DOOR    = 32;  // reed switch to GND: closed door = LOW (optional)
const int PIN_LED_OK  = 25;  // green LED via 220 ohm
const int PIN_LED_SOS = 26;  // red LED via 220 ohm
const int PIN_BUZZER  = 33;  // active buzzer (+ to pin, - to GND)

const bool USE_DOOR_SENSOR = true;  // set false if no door sensor is fitted

// ---------- timings (ms) ----------
const unsigned long DEBOUNCE_MS     = 40;
const unsigned long SOS_HOLD_MS     = 2000;              // hold red button 2 s to avoid accidental calls
const unsigned long DOOR_MIN_GAP_MS = 30UL * 60 * 1000;  // report the door at most every 30 min
const unsigned long SOS_BLINK_MS    = 30UL * 1000;       // red LED blinks 30 s after SOS
const unsigned long BEEP_MS         = 120;

// ---------- state ----------
enum DayState { STATE_UNKNOWN, STATE_WAIT, STATE_OK };
DayState dayState = STATE_UNKNOWN;

struct Button {
  int pin;
  int stable;             // debounced level (HIGH = released, pull-up)
  int lastRead;
  unsigned long changedAt;
  unsigned long pressedAt;
  bool longFired;
};

Button btnOk  = { PIN_BTN_OK,  HIGH, HIGH, 0, 0, false };
Button btnSos = { PIN_BTN_SOS, HIGH, HIGH, 0, 0, false };

bool doorWasClosed = true;
bool doorEverReported = false;
unsigned long doorReportedAt = 0;

unsigned long sosUntil = 0;
bool buzzerOn = false;
unsigned long buzzerUntil = 0;
int beepsLeft = 0;
unsigned long nextBeepAt = 0;

char rx[32];
int rxLen = 0;

// ---------- helpers ----------
void send(const char* msg) { Serial.println(msg); }

void beep(int count) {
  beepsLeft = count;
  nextBeepAt = millis();
}

void updateBeeper(unsigned long now) {
  if (buzzerOn && now >= buzzerUntil) {
    digitalWrite(PIN_BUZZER, LOW);
    buzzerOn = false;
    nextBeepAt = now + BEEP_MS;  // short pause between beeps
  }
  if (!buzzerOn && beepsLeft > 0 && now >= nextBeepAt) {
    digitalWrite(PIN_BUZZER, HIGH);
    buzzerOn = true;
    buzzerUntil = now + BEEP_MS;
    beepsLeft--;
  }
}

// Returns true once when the button goes from released to pressed.
bool updateButton(Button& b, unsigned long now) {
  int level = digitalRead(b.pin);
  if (level != b.lastRead) { b.lastRead = level; b.changedAt = now; }
  if (now - b.changedAt >= DEBOUNCE_MS && level != b.stable) {
    b.stable = level;
    if (b.stable == LOW) { b.pressedAt = now; b.longFired = false; return true; }
  }
  return false;
}

void updateLeds(unsigned long now) {
  // Red LED: fast blink for a while after SOS.
  bool sosActive = sosUntil != 0 && now < sosUntil;
  if (!sosActive) sosUntil = 0;
  digitalWrite(PIN_LED_SOS, (sosActive && (now / 250) % 2 == 0) ? HIGH : LOW);

  // Green LED: steady once today's "Sto bene" is done, slow gentle blink while waiting.
  bool on;
  if (dayState == STATE_OK) on = true;
  else if (dayState == STATE_WAIT) on = (now % 3000) < 800;
  else on = (now % 6000) < 200;  // app not connected yet: short heartbeat
  digitalWrite(PIN_LED_OK, on ? HIGH : LOW);
}

void handleCommand(const char* cmd) {
  if (strcmp(cmd, "OK") == 0) dayState = STATE_OK;
  else if (strcmp(cmd, "WAIT") == 0) dayState = STATE_WAIT;
  else if (strcmp(cmd, "SOSACK") == 0) beep(1);
  else if (strcmp(cmd, "PING") == 0) send("HELLO filo-box 1");
}

void readSerial() {
  while (Serial.available() > 0) {
    char c = (char)Serial.read();
    if (c == '\r') continue;
    if (c == '\n') {
      rx[rxLen] = '\0';
      if (rxLen > 0) handleCommand(rx);
      rxLen = 0;
    } else if (rxLen < (int)sizeof(rx) - 1) {
      rx[rxLen++] = c;
    } else {
      rxLen = 0;  // line too long: drop it
    }
  }
}

// ---------- Arduino entry points ----------
void setup() {
  pinMode(PIN_BTN_OK, INPUT_PULLUP);
  pinMode(PIN_BTN_SOS, INPUT_PULLUP);
  if (USE_DOOR_SENSOR) pinMode(PIN_DOOR, INPUT_PULLUP);
  pinMode(PIN_LED_OK, OUTPUT);
  pinMode(PIN_LED_SOS, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  digitalWrite(PIN_BUZZER, LOW);

  Serial.begin(115200);
  if (USE_DOOR_SENSOR) doorWasClosed = digitalRead(PIN_DOOR) == LOW;
  send("HELLO filo-box 1");
  beep(1);
}

void loop() {
  unsigned long now = millis();
  readSerial();

  // Green: one short press = "Sto bene".
  if (updateButton(btnOk, now)) {
    send("CHECKIN");
    dayState = STATE_OK;  // immediate feedback; the app confirms with OK
    beep(2);
  }

  // Red: must be held for SOS_HOLD_MS, fires once per press.
  updateButton(btnSos, now);
  if (btnSos.stable == LOW && !btnSos.longFired && now - btnSos.pressedAt >= SOS_HOLD_MS) {
    btnSos.longFired = true;
    send("SOS");
    sosUntil = now + SOS_BLINK_MS;
    beep(3);
  }

  // Door: report the moment it opens, at most once every DOOR_MIN_GAP_MS.
  if (USE_DOOR_SENSOR) {
    bool closed = digitalRead(PIN_DOOR) == LOW;
    if (doorWasClosed && !closed &&
        (!doorEverReported || now - doorReportedAt >= DOOR_MIN_GAP_MS)) {
      send("DOOR");
      doorReportedAt = now;
      doorEverReported = true;
    }
    doorWasClosed = closed;
  }

  updateBeeper(now);
  updateLeds(now);
}
