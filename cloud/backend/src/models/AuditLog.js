
import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    event_type: {
      type: String,
      required: true,
    },
    action: {
      type: String,
      required: true,
    },
    actor_id: {
      type: Number,
      default: null,
    },
    actor_username: {
      type: String,
      default: 'Système',
    },
    result: {
      type: String,
      required: true,
    },
    reason: {
      type: String,
      default: null,
    },
    resource: {
      type: String,
      default: null,
    },
    ip_address: {
      type: String,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    fog_event_id: {
      type: Number,
      default: null,
    },
    created_at: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    collection: 'audit_logs',
    versionKey: false,
  }
);

auditLogSchema.index({ created_at: -1 });
auditLogSchema.index({ result: 1, created_at: -1 });

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

export default AuditLog;
