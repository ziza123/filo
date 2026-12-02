const int PIN_BTN_YES = 14;
const int PIN_BTN_SOS = 27;
const int PIN_LED_INV = 13;
const int PIN_LED_OK  = 25;
const int PIN_LED_SOS = 26;
const int PIN_BUZZER  = 33;

const unsigned long DEBOUNCE_MS       = 40;
const unsigned long SOS_HOLD_MS       = 2000;
const unsigned long SOS_BLINK_MS      = 30UL * 1000;
const unsigned long INVITE_BEEP_EVERY = 2UL * 60 * 60 * 1000;
const unsigned long BEEP_MS           = 120;

enum BoxState { STATE_IDLE, STATE_INVITE, STATE_CALLME, STATE_BOOKED, STATE_REMIND };
BoxState boxState = STATE_IDLE;

struct Button {
  int pin;
  int stable;
  int lastRead;
  unsigned long changedAt;
  unsigned long pressedAt;
  bool longFired;
};

Button btnYes = { PIN_BTN_YES, HIGH, HIGH, 0, 0, false };
Button btnSos = { PIN_BTN_SOS, HIGH, HIGH, 0, 0, false };

unsigned long sosUntil = 0;
unsigned long lastInviteBeep = 0;
bool buzzerOn = false;
unsigned long buzzerUntil = 0;
int beepsLeft = 0;
unsigned long nextBeepAt = 0;

char rx[32];
int rxLen = 0;

void send(const char* msg) { Serial.println(msg); }

void beep(int count) {
  beepsLeft = count;
  nextBeepAt = millis();
}

void updateBeeper(unsigned long now) {
  if (buzzerOn && now >= buzzerUntil) {
    digitalWrite(PIN_BUZZER, LOW);
    buzzerOn = false;
    nextBeepAt = now + BEEP_MS;
  }
  if (!buzzerOn && beepsLeft > 0 && now >= nextBeepAt) {
    digitalWrite(PIN_BUZZER, HIGH);
    buzzerOn = true;
    buzzerUntil = now + BEEP_MS;
    beepsLeft--;
  }
}

bool updateButton(Button& b, unsigned long now) {
  int level = digitalRead(b.pin);
  if (level != b.lastRead) { b.lastRead = level; b.changedAt = now; }
  if (now - b.changedAt >= DEBOUNCE_MS && level != b.stable) {
    b.stable = level;
    if (b.stable == LOW) { b.pressedAt = now; b.longFired = false; return true; }
  }
  return false;
}

void setState(BoxState s, unsigned long now) {
  if (s == boxState) return;
  boxState = s;
  if (s == STATE_INVITE) { beep(2); lastInviteBeep = now; }
  else if (s == STATE_REMIND) beep(3);
  else if (s == STATE_CALLME || s == STATE_BOOKED) beep(1);
}

void updateLeds(unsigned long now) {
  bool sosActive = sosUntil != 0 && now < sosUntil;
  if (!sosActive) sosUntil = 0;
  digitalWrite(PIN_LED_SOS, (sosActive && (now / 250) % 2 == 0) ? HIGH : LOW);

  bool slowBlink = (now / 1000) % 2 == 0;
  bool inv = boxState == STATE_CALLME || (boxState == STATE_INVITE && slowBlink);
  bool ok;
  if (boxState == STATE_BOOKED) ok = true;
  else if (boxState == STATE_REMIND) ok = slowBlink;
  else if (boxState == STATE_IDLE) ok = (now % 6000) < 200;
  else ok = false;
  digitalWrite(PIN_LED_INV, inv ? HIGH : LOW);
  digitalWrite(PIN_LED_OK, ok ? HIGH : LOW);

  if (boxState == STATE_INVITE && now - lastInviteBeep >= INVITE_BEEP_EVERY) {
    lastInviteBeep = now;
    beep(2);
  }
}

void handleCommand(const char* cmd, unsigned long now) {
  if (strcmp(cmd, "IDLE") == 0) setState(STATE_IDLE, now);
  else if (strcmp(cmd, "INVITE") == 0) setState(STATE_INVITE, now);
  else if (strcmp(cmd, "CALLME") == 0) setState(STATE_CALLME, now);
  else if (strcmp(cmd, "BOOKED") == 0) setState(STATE_BOOKED, now);
  else if (strcmp(cmd, "REMIND") == 0) setState(STATE_REMIND, now);
  else if (strcmp(cmd, "SOSACK") == 0) beep(1);
  else if (strcmp(cmd, "PING") == 0) send("HELLO filo-box 2");
}

void readSerial(unsigned long now) {
  while (Serial.available() > 0) {
    char c = (char)Serial.read();
    if (c == '\r') continue;
    if (c == '\n') {
      rx[rxLen] = '\0';
      if (rxLen > 0) handleCommand(rx, now);
      rxLen = 0;
    } else if (rxLen < (int)sizeof(rx) - 1) {
      rx[rxLen++] = c;
    } else {
      rxLen = 0;
    }
  }
}

void setup() {
  pinMode(PIN_BTN_YES, INPUT_PULLUP);
  pinMode(PIN_BTN_SOS, INPUT_PULLUP);
  pinMode(PIN_LED_INV, OUTPUT);
  pinMode(PIN_LED_OK, OUTPUT);
  pinMode(PIN_LED_SOS, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  digitalWrite(PIN_BUZZER, LOW);

  Serial.begin(115200);
  send("HELLO filo-box 2");
  beep(1);
}

void loop() {
  unsigned long now = millis();
  readSerial(now);

  if (updateButton(btnYes, now)) {
    send("YES");
    if (boxState == STATE_INVITE) setState(STATE_CALLME, now);
    else beep(1);
  }

  updateButton(btnSos, now);
  if (btnSos.stable == LOW && !btnSos.longFired && now - btnSos.pressedAt >= SOS_HOLD_MS) {
    btnSos.longFired = true;
    send("SOS");
    sosUntil = now + SOS_BLINK_MS;
    beep(3);
  }

  updateBeeper(now);
  updateLeds(now);
}
