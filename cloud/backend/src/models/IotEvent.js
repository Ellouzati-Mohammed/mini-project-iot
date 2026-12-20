
import mongoose from 'mongoose';

const iotEventSchema = new mongoose.Schema(
  {
    source: {
      type: String,
      required: true,
    },
    event_type: {
      type: String,
      required: true,
    },
    entity: {
      type: String,
      required: true,
    },
    value: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    global_occupancy: {
      type: Number,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    timestamp: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    collection: 'iot_events',
    versionKey: false,
  }
);

iotEventSchema.index({ timestamp: -1 });
iotEventSchema.index({ source: 1, timestamp: -1 });
iotEventSchema.index({ entity: 1, timestamp: -1 });

const IotEvent = mongoose.model('IotEvent', iotEventSchema);

export default IotEvent;
