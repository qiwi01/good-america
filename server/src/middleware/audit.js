import { query } from '../db/pool.js';

// Append an entry to the immutable audit log. Never throws into the request
// path — a failed audit write is logged loudly instead.
export async function audit(req, action, entity = null, entityId = null, detail = null) {
  try {
    await query(
      'INSERT INTO audit_logs (actor_id, action, entity, entity_id, detail, ip) VALUES ($1,$2,$3,$4,$5,$6)',
      [req.user?.id ?? null, action, entity, entityId != null ? String(entityId) : null,
       detail ? JSON.stringify(detail) : null, req.ip ?? null]
    );
  } catch (err) {
    console.error(`AUDIT WRITE FAILED action=${action}`, err);
  }
}
