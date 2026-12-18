export function createParkingController({ state, barrierService }) {
  return {
    getParkingState(req, res) {
      res.json({
        places: state.places,
        barriere: state.barriere,
        status: state.status,
        places_occupees: state.occupied,
        capacite_totale: state.capacity,
      });
    },

    async controlBarrier(req, res) {
      const result = await barrierService.handleRequest(req.user, req.body, {
        ipAddress: req.ip,
      });

      if (result.status !== "OK") {
        const statusCode = result.status === "RATE_LIMITED"
          ? 429
          : result.status === "ANOMALIE"
            ? 400
            : result.reason === "MQTT broker is unavailable."
              ? 503
              : 403;
        return res.status(statusCode).json({
          error: {
            code: result.status,
            message: result.reason,
          },
        });
      }

      return res.json({
        message: "Commande envoyée.",
        commande: result.command,
        motif: result.motif,
      });
    },
  };
}
