export class MqttUnavailableError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "MqttUnavailableError";
  }
}
