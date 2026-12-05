// Vessel delete grace purger.
//
// Programs voided by an admin stay restorable for 24 hours. This loop removes
// the ones whose window expired and that have no live connection (assignment,
// pay row or draft delivery). It runs in the app process, uses the owner-role
// transaction inside purgeVoidedPrograms(), and never sends WhatsApp messages.
//
// Disable with PROGRAM_PURGE_ENABLED=0.

import {purgeVoidedPrograms} from './standalone/programs.ts';

let timer: ReturnType<typeof setTimeout> | null = null;
let started = false;
let running = false;

function intervalMs(): number {
  const raw = Number(process.env.PROGRAM_PURGE_INTERVAL_MS ?? 600_000);
  if (!Number.isFinite(raw)) return 600_000;
  return Math.min(Math.max(Math.floor(raw), 60_000), 3_600_000);
}

async function tick(): Promise<void> {
  if (running) return;
  running = true;
  try {
    const result = await purgeVoidedPrograms(20);
    if (result.scanned > 0) {
      console.error(`Program purge tick scanned=${result.scanned} purged=${result.purged} skipped=${result.skipped}.`);
    }
  } catch (error) {
    const code = error instanceof Error && /^[A-Z][A-Z0-9_]{3,80}$/.test(error.message)
      ? error.message
      : 'PROGRAM_PURGE_TICK_FAILED';
    console.error(`Program purge tick failed (${code}).`);
  } finally {
    running = false;
    if (started) {
      timer = setTimeout(() => { void tick(); }, intervalMs());
      timer.unref?.();
    }
  }
}

export function startProgramPurgeWorker(): {started: boolean; intervalMs: number; reason?: string} {
  if (process.env.PROGRAM_PURGE_ENABLED === '0') {
    return {started: false, intervalMs: intervalMs(), reason: 'DISABLED'};
  }
  if (started) return {started: true, intervalMs: intervalMs()};
  started = true;
  timer = setTimeout(() => { void tick(); }, 30_000);
  timer.unref?.();
  return {started: true, intervalMs: intervalMs()};
}
