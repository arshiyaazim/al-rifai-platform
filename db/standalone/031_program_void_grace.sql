-- 031: Vessel delete grace window.
--
-- Admin delete keeps the 24-hour undo rule requested by the Owner:
--   * state becomes VOIDED immediately (soft delete),
--   * the operator and the reason are stored for the audit trail,
--   * the failed row can be restored inside the window,
--   * an automatic purge removes it after 24 hours only when no connection
--     (assignment/pay/delivery) exists.

ALTER TABLE programs
  ADD COLUMN IF NOT EXISTS voided_at timestamptz,
  ADD COLUMN IF NOT EXISTS voided_by text,
  ADD COLUMN IF NOT EXISTS void_reason text,
  ADD COLUMN IF NOT EXISTS voided_from_state text;

CREATE INDEX IF NOT EXISTS programs_voided_purge_idx
  ON programs (voided_at)
  WHERE state = 'VOIDED' AND voided_at IS NOT NULL;
