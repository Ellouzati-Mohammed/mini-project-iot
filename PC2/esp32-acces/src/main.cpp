
#include <WiFi.h>
#include <MQTT.h>
#include <LiquidCrystal_I2C.h>
#include <ESP32Servo.h>

// Configuration
const char* MQTT_HOST = "10.84.170.39";
const int SERVO_PIN = 18;
const int LED_ROUGE = 25;
const int LED_VERTE = 26;

WiFiClient net;
MQTTClient mqtt;
LiquidCrystal_I2C lcd(0x27, 16, 2);
Servo barriere;

// Etats du parking
bool occupee[2] = {false, false};
bool ouverte = false;
bool ouvertureManuelle = false;
bool majEcran = true;

String commande = "";

unsigned long dernierEssaiMQTT = 0;

// --------------------------------------------------
// Reception des messages MQTT
// --------------------------------------------------

void recevoir(String& topic, String& message) {

  Serial.print("Topic : ");
  Serial.println(topic);

  Serial.print("Message : ");
  Serial.println(message);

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

// --------------------------------------------------
// Controle de la barriere
// --------------------------------------------------

void bouger(bool ouvrir) {

  ouverte = ouvrir;

  barriere.write(ouvrir ? 90 : 0);

  majEcran = true;

  mqtt.publish(
    "parking/barriere/etat",
    ouvrir ? "ouvert" : "ferme",
    true,
    1
  );

  Serial.println(
    ouvrir ? "BARRIERE OUVERTE" : "BARRIERE FERMEE"
  );
}

// --------------------------------------------------
// Affichage LCD et LEDs
// --------------------------------------------------

void afficher() {

  int libres = 0;

  if (!occupee[0]) libres++;
  if (!occupee[1]) libres++;

  digitalWrite(LED_ROUGE, libres == 0);
  digitalWrite(LED_VERTE, libres > 0);

  lcd.clear();

  lcd.setCursor(0, 0);
  lcd.print("Places libres: ");
  lcd.print(libres);

  lcd.setCursor(0, 1);

  if (ouverte) {
    lcd.print("Barriere ouverte");
  }
  else if (libres == 0) {
    lcd.print("COMPLET");
  }
  else {
    lcd.print("Bienvenue");
  }
}

// --------------------------------------------------
// Connexion MQTT
// --------------------------------------------------

void connecter() {

  if (WiFi.status() != WL_CONNECTED) {
    return;
  }

  if (!mqtt.connected()) {

    if (millis() - dernierEssaiMQTT >= 3000) {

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

// --------------------------------------------------
// Initialisation
// --------------------------------------------------

void setup() {

  Serial.begin(115200);

  pinMode(LED_ROUGE, OUTPUT);
  pinMode(LED_VERTE, OUTPUT);

  lcd.init();
  lcd.backlight();

  lcd.print("Connexion...");

  barriere.attach(SERVO_PIN, 500, 2400);
  barriere.write(0);

  WiFi.begin("Wokwi-GUEST", "", 6);

  mqtt.begin(MQTT_HOST, 1883, net);
  mqtt.onMessage(recevoir);
}

// --------------------------------------------------
// Boucle principale
// --------------------------------------------------

void loop() {

  mqtt.loop();

  if (!mqtt.connected()) {
    connecter();
  }

  // Traitement des commandes MQTT
  String c = commande;
  commande = "";

  if (c == "ouvrir") {

    Serial.println("OUVERTURE MANUELLE ADMIN");

    ouvertureManuelle = true;
    bouger(true);

  }
  else if (c == "fermer") {

    Serial.println("FERMETURE MANUELLE ADMIN");

    ouvertureManuelle = false;
    bouger(false);

  }

  // Fermeture automatique uniquement si l'ouverture
  // n'a pas ete demandee manuellement.
  if (
    ouverte &&
    !ouvertureManuelle &&
    occupee[0] &&
    occupee[1]
  ) {

    Serial.println("PARKING COMPLET : FERMETURE AUTOMATIQUE");

    bouger(false);

  }

  // Actualisation de l'affichage
  if (majEcran) {

    majEcran = false;
    afficher();

  }

  delay(10);
}
