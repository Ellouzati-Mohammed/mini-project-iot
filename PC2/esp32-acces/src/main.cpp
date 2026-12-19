
#include <WiFi.h>
#include <MQTT.h>
#include <LiquidCrystal_I2C.h>
#include <ESP32Servo.h>
#include "secrets.h"

const int SERVO_PIN = 18;
const int LED_ROUGE = 25;
const int LED_VERTE = 26;
const unsigned long EXCEPTION_OPEN_TIMEOUT_MS = 30000;

WiFiClient net;
MQTTClient mqtt;
LiquidCrystal_I2C lcd(0x27, 16, 2);
Servo barriere;

// Etats du parking
bool occupee[2] = {false, false};
bool ouverte = false;
bool ouvertureManuelle = false;
bool majEcran = true;
bool ouvertureExceptionnelle = false;
unsigned long debutOuvertureExceptionnelle = 0;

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

      mqtt.setWill("parking/status/pc2", "offline", true, 1);

      if (mqtt.connect("esp32-acces", MQTT_USERNAME, MQTT_PASSWORD)) {

        Serial.println("MQTT connecte !");

        if (mqtt.publish("parking/status/pc2", "online", true, 1)) {
          Serial.println("MQTT -> parking/status/pc2 : online");
        } else {
          Serial.println("Echec publication status PC2");
        }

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

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  mqtt.begin(MQTT_BROKER_HOST, MQTT_BROKER_PORT, net);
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
    ouvertureExceptionnelle = false;

    Serial.println("OUVERTURE MANUELLE ADMIN");

    ouvertureManuelle = true;
    bouger(true);

  }
  else if (c == "sortie" || c == "urgence") {
    ouvertureExceptionnelle = true;
    debutOuvertureExceptionnelle = millis();
    Serial.println(c == "sortie"
      ? "Ouverture exceptionnelle : SORTIE"
      : "Ouverture exceptionnelle : URGENCE");
    bouger(true);
  }
  else if (c == "fermer") {

<<<<<<< HEAD
    Serial.println("FERMETURE MANUELLE ADMIN");

    ouvertureManuelle = false;
=======
    ouvertureExceptionnelle = false;
>>>>>>> 386f5149d1f677fdda9552b802410c7dbfc8d1d8
    bouger(false);

  }

<<<<<<< HEAD
  // Fermeture automatique uniquement si l'ouverture
  // n'a pas ete demandee manuellement.
  if (
    ouverte &&
    !ouvertureManuelle &&
    occupee[0] &&
    occupee[1]
  ) {
=======
  if (
    ouvertureExceptionnelle &&
    millis() - debutOuvertureExceptionnelle >= EXCEPTION_OPEN_TIMEOUT_MS
  ) {
    Serial.println("Fin du delai d'ouverture exceptionnelle");
    ouvertureExceptionnelle = false;
    bouger(false);
  }
  else if (!ouvertureExceptionnelle && occupee[0] && occupee[1] && ouverte) {
>>>>>>> 386f5149d1f677fdda9552b802410c7dbfc8d1d8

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
