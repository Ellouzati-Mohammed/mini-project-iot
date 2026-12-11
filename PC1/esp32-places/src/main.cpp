#include <Arduino.h>
#include <PubSubClient.h>

const int SEUIL_CM = 100;

struct Place { int trig, echo, rouge, verte; int etat; };
Place places[2] = {
  {33, 32, 25, 26, -1},
  {5, 18, 23, 22, -1}
};

float distanceCm(int trig, int echo) {
  digitalWrite(trig, LOW);  delayMicroseconds(2);
  digitalWrite(trig, HIGH); delayMicroseconds(10);
  digitalWrite(trig, LOW);
  long duree = pulseIn(echo, HIGH, 30000);
  return duree == 0 ? 999 : duree / 58.0;
}

void setup() {
  Serial.begin(115200);
  for (auto& p : places) {
    pinMode(p.trig, OUTPUT);  pinMode(p.echo, INPUT);
    pinMode(p.rouge, OUTPUT); pinMode(p.verte, OUTPUT);
  }
}

void loop() {
  int numero = 1;
  for (auto& p : places) {
    int occupee = distanceCm(p.trig, p.echo) < SEUIL_CM;
    if (occupee != p.etat) {
      p.etat = occupee;
      digitalWrite(p.rouge, occupee);
      digitalWrite(p.verte, !occupee);
      Serial.printf("Place %d -> %s\n", numero, occupee ? "occupee" : "libre");
    }
    delay(50);
    ++numero;
  }
}
