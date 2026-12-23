import { rejectCanonicalField, rejectIfSigner } from '@dcl/crypto-middleware'

/**
 * The `signer` an explorer sets on an auth chain signed on a scene's behalf.
 * @public
 */
export const SCENE_SIGNER = 'decentraland-kernel-scene'

/**
 * The `intent` the explorer auto-signs on every realm connect (the comms handshake).
 * @public
 */
export const EXPLORER_COMMS_HANDSHAKE_INTENT = 'dcl:explorer:comms-handshake'

/**
 * The "this service is not for scenes" gate, shared by the HTTP routes and the WebSocket handshake.
 *
 * Wired as the `metadataValidator`, which runs before signature verification — so a rejection here
 * is a `400`, not a `401`, and costs no catalyst round-trip.
 *
 * `@dcl/crypto-middleware` 6.x binds the metadata bytes into the signed payload and canonicalizes
 * nothing, so `signer` reaches us exactly as it was signed. The gate therefore *refuses* a `signer`
 * that is not already trimmed and lowercase instead of folding it before comparing: folding would
 * base the decision on a value the handler never sees, and comparing without folding would let
 * `Decentraland-Kernel-Scene` read as "not a scene" and walk through. A request carrying no
 * `signer` passes — it is not claiming to be one.
 *
 * Built once at module load rather than per request: the predicate throws on a non-canonical
 * argument, so a typo is a startup failure instead of a gate that silently never fires.
 *
 * @public
 */
export const rejectSceneSigner = rejectIfSigner(SCENE_SIGNER)

const rejectCommsHandshake = rejectCanonicalField('intent', EXPLORER_COMMS_HANDSHAKE_INTENT)

/**
 * {@link rejectSceneSigner}, and additionally refuses the explorer's auto-signed comms-handshake.
 *
 * The explorer signs `intent: dcl:explorer:comms-handshake` on every realm connect, without user
 * confirmation. This service never reads `intent`, and its clients send their own metadata (the
 * explorer's social connection signs empty metadata), so refusing exactly this one ambient intent
 * closes that path without touching any legitimate caller.
 *
 * `rejectCanonicalField` is folding-safe: it refuses a delivered `{"Intent":…}` or a non-canonical
 * value outright, so a re-spelling cannot read as "no intent"; a request carrying no `intent` passes.
 *
 * @public
 */
export const rejectSceneSignerAndCommsHandshake = (metadata: any): boolean =>
  rejectSceneSigner(metadata) && rejectCommsHandshake(metadata)
