
#include <WiFi.h>
#include <MQTT.h>
#include <LiquidCrystal_I2C.h>
#include <ESP32Servo.h>

const char* MQTT_HOST = "10.84.170.39";
const int SERVO_PIN = 18, LED_ROUGE = 25, LED_VERTE = 26;

WiFiClient net;
MQTTClient mqtt;
LiquidCrystal_I2C lcd(0x27, 16, 2);
Servo barriere;

bool occupee[2] = {false, false};
bool ouverte = false, majEcran = true;
String commande = "";

// Reception des messages MQTT
void recevoir(String& topic, String& message) {
  if (topic == "parking/place1") {
    occupee[0] = (message == "occupee");
  }
  else if (topic == "parking/place2") {
    occupee[1] = (message == "occupee");
  }
  else if (topic == "parking/barriere/commande") {
    commande = message;
  }

  majEcran = true;
}

// Ouverture / fermeture de la barriere
void bouger(bool ouvrir) {
  if (ouverte == ouvrir) return;

  ouverte = ouvrir;
  barriere.write(ouvrir ? 90 : 0);
  majEcran = true;

  mqtt.publish(
    "parking/barriere/etat",
    ouvrir ? "ouvert" : "ferme",
    true,
    1
  );

  Serial.println(ouvrir ? "Barriere ouverte" : "Barriere fermee");
}

// Affichage LCD et LEDs
void afficher() {
  int libres = !occupee[0] + !occupee[1];

  digitalWrite(LED_ROUGE, libres == 0);
  digitalWrite(LED_VERTE, libres > 0);

  lcd.clear();
  lcd.print("Places libres: ");
  lcd.print(libres);

  lcd.setCursor(0, 1);
  lcd.print(ouverte ? "Barriere ouverte" :
            (libres == 0 ? "COMPLET" : "Bienvenue"));
}

unsigned long dernierEssaiMQTT = 0;

// Connexion MQTT
void connecter() {
  if (WiFi.status() != WL_CONNECTED) return;

  if (!mqtt.connected()) {
    if (millis() - dernierEssaiMQTT > 3000) {
      dernierEssaiMQTT = millis();

      Serial.println("Tentative connexion MQTT...");

      if (mqtt.connect("esp32-acces")) {
        Serial.println("MQTT connecte !");

        mqtt.subscribe("parking/place1", 1);
        mqtt.subscribe("parking/place2", 1);
        mqtt.subscribe("parking/barriere/commande", 1);
      }
    }
  }
}

void setup() {
  Serial.begin(115200);

  pinMode(LED_ROUGE, OUTPUT);
  pinMode(LED_VERTE, OUTPUT);

  lcd.init();
  lcd.backlight();
  lcd.print("Connexion...");

  barriere.attach(SERVO_PIN, 500, 2400);

  WiFi.begin("Wokwi-GUEST", "", 6);

  mqtt.begin(MQTT_HOST, 1883, net);
  mqtt.onMessage(recevoir);
}

void loop() {
  mqtt.loop();

  if (!mqtt.connected()) connecter();

  // Commandes envoyees depuis le mobile
  String c = commande;
  commande = "";

  if (c == "ouvrir") {
    bouger(true);
  }
  else if (c == "fermer") {
    bouger(false);
  }

  // Fermeture automatique si les deux places sont occupees
  if (occupee[0] && occupee[1] && ouverte) {
    Serial.println("Parking complet : fermeture automatique");
    bouger(false);
  }

  if (majEcran) {
    majEcran = false;
    afficher();
  }

  delay(10);
}
