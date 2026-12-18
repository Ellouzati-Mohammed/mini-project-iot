
#include <Arduino.h>
#include <WiFi.h>
#include <PubSubClient.h>
#include "secrets.h"

WiFiClient espClient;
PubSubClient mqtt(espClient);

const int SEUIL_CM = 100;

struct Place {
  int trig, echo, rouge, verte;
  int etat;
  int etatPublie;
};

Place places[2] = {
  {33, 32, 25, 26, -1, -1},
  {5, 18, 23, 22, -1, -1}
};

unsigned long dernierEssaiMQTT = 0;

float distanceCm(int trig, int echo) {
  digitalWrite(trig, LOW);
  delayMicroseconds(2);

  digitalWrite(trig, HIGH);
  delayMicroseconds(10);

  digitalWrite(trig, LOW);

  long duree = pulseIn(echo, HIGH, 30000);

  return duree == 0 ? 999 : duree / 58.0;
}

void connecterWiFi() {
  Serial.print("Connexion Wi-Fi");

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println("\nWi-Fi connecte !");
  Serial.println(WiFi.localIP());
}

void connecterMQTT() {
  if (mqtt.connected()) return;

  if (millis() - dernierEssaiMQTT < 2000) return;

  dernierEssaiMQTT = millis();

  Serial.print("Connexion MQTT...");

  String clientId = "ESP32-PC1-" +
                    String((uint32_t)ESP.getEfuseMac(), HEX);

  if (mqtt.connect(
        clientId.c_str(),
        MQTT_USERNAME,
        MQTT_PASSWORD,
        "parking/status/pc1",
        1,
        true,
        "offline")) {
    Serial.println("Connecte !");

    if (mqtt.publish("parking/status/pc1", "online", true)) {
      Serial.println("MQTT -> parking/status/pc1 : online");
    } else {
      Serial.println("Echec publication status PC1");
    }

    // Republier les états après reconnexion
    for (auto& p : places) {
      p.etatPublie = -1;
    }
  } else {
    Serial.print("Echec, code = ");
    Serial.println(mqtt.state());
  }
}

void publierEtats() {
  if (!mqtt.connected()) return;

  int numero = 1;

  for (auto& p : places) {
    if (p.etat != p.etatPublie && p.etat != -1) {

      char topic[30];
      snprintf(topic, sizeof(topic),
               "parking/place%d", numero);

      const char* message =
          p.etat == 1 ? "occupee" : "libre";

      // Publication avec Retained
      if (mqtt.publish(topic, message, true)) {
        p.etatPublie = p.etat;

        Serial.printf("MQTT -> %s : %s\n",
                      topic, message);
      }
    }

    ++numero;
  }
}

void setup() {
  Serial.begin(115200);

  for (auto& p : places) {
    pinMode(p.trig, OUTPUT);
    pinMode(p.echo, INPUT);
    pinMode(p.rouge, OUTPUT);
    pinMode(p.verte, OUTPUT);
  }

  mqtt.setServer(MQTT_BROKER_HOST, MQTT_BROKER_PORT);

  connecterWiFi();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    WiFi.reconnect();
    delay(100);
    return;
  }

  connecterMQTT();
  mqtt.loop();

  int numero = 1;

  for (auto& p : places) {
    int occupee =
        distanceCm(p.trig, p.echo) < SEUIL_CM;

    if (occupee != p.etat) {
      p.etat = occupee;

      digitalWrite(p.rouge, occupee);
      digitalWrite(p.verte, !occupee);

      Serial.printf("Place %d -> %s\n",
                    numero,
                    occupee ? "occupee" : "libre");
    }

    ++numero;
    delay(50);
  }

  publierEtats();
  mqtt.loop();
}
