import {actorFor, bodyOf, errorResponse, ok} from '../../../_shared';
import {assertCapability} from '@/lib/standalone/authz';
import {restoreProgram} from '@/lib/standalone/programs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Body = {reason?: string};

/** Undo an admin delete inside the 24-hour grace window. */
export async function POST(request: Request, context: {params: Promise<{id: string}>}) {
  try {
    const actor = await actorFor(request);
    assertCapability(actor as never, 'vessel.command');
    const body = await bodyOf<Body>(request);
    const reason = String(body.reason ?? '').trim();
    if (!reason) return ok({error: 'RESTORE_REASON_REQUIRED'}, 400);
    const {id} = await context.params;
    return ok(await restoreProgram(actor as never, decodeURIComponent(id), reason.slice(0, 500)));
  } catch (error) {
    return errorResponse(error);
  }
}
