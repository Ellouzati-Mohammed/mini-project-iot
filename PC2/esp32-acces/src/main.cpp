#include <WiFi.h>
#include <MQTT.h>
#include <LiquidCrystal_I2C.h>
#include <ESP32Servo.h>

const char* MQTT_HOST = "192.168.1.20";   // <-- mettre l'adresse IP dyal li kayhosti MQTT (Our case PC 1)
const int SERVO_PIN = 18, LED_ROUGE = 25, LED_VERTE = 26;

WiFiClient net;
MQTTClient mqtt;
LiquidCrystal_I2C lcd(0x27, 16, 2);
Servo barriere;

bool occupee[2] = {false, false};
bool ouverte = false, majEcran = true;
unsigned long ouverteDepuis = 0;
String commande = "";

// Ne pas publier ici : on note seulement, loop() agit ensuite
void recevoir(String& topic, String& message) {
  if (topic == "parking/place/1/etat") occupee[0] = (message == "occupee");
  else if (topic == "parking/place/2/etat") occupee[1] = (message == "occupee");
  else if (topic == "parking/barriere/commande") commande = message;
  majEcran = true;
}

void bouger(bool ouvrir) {
  ouverte = ouvrir;
  barriere.write(ouvrir ? 90 : 0);
  ouverteDepuis = millis();
  majEcran = true;
  mqtt.publish("parking/barriere/etat", ouvrir ? "ouvert" : "ferme", true, 1);
}

void afficher() {
  int libres = !occupee[0] + !occupee[1];
  digitalWrite(LED_ROUGE, libres == 0);
  digitalWrite(LED_VERTE, libres > 0);
  lcd.clear();
  lcd.print("Places libres: ");
  lcd.print(libres);
  lcd.setCursor(0, 1);
  lcd.print(ouverte ? "Barriere ouverte" : (libres == 0 ? "COMPLET" : "Bienvenue"));
}

unsigned long dernierEssaiMQTT = 0;

void connecter() {
  if (WiFi.status() != WL_CONNECTED) {
    return;
  }

  if (!mqtt.connected()) {
    if (millis() - dernierEssaiMQTT > 3000) {
      dernierEssaiMQTT = millis();

      Serial.println("Tentative connexion MQTT...");

      if (mqtt.connect("esp32-acces")) {
        Serial.println("MQTT connecte !");

        mqtt.subscribe("parking/place/1/etat", 1);
        mqtt.subscribe("parking/place/2/etat", 1);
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
  String c = commande;
  commande = "";
  if (c == "OPEN") bouger(true);
  else if (c == "CLOSE") bouger(false);
  if (ouverte && millis() - ouverteDepuis > 5000) bouger(false);  // fermeture auto
  if (majEcran) { majEcran = false; afficher(); }
  delay(10);
}
