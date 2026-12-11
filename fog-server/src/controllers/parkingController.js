import { parkingState } from "../services/parkingState.js";
import { publishBarrierCommand } from "../services/mqttService.js";

export function getParkingState(req, res) {
  res.json(parkingState);
}

export function controlBarrier(req, res) {
  const commande = req.body?.commande;

  if (!["ouvrir", "fermer"].includes(commande)) {
    return res.status(400).json({
      message: "Commande invalide"
    });
  }

  const success = publishBarrierCommand(commande);

  if (!success) {
    return res.status(503).json({
      message: "Broker MQTT déconnecté"
    });
  }

  res.json({
    message: "Commande envoyée",
    commande
  });
}