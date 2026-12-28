/* atelier · the verbs a person's paired machine may ask of her own computer as her, in the core's contract's own words
 * (contract/ops.ts).
 *
 * The CLI cannot import the core, so this file carries its copy, the one list of them in this program: what connect-verbs.js
 * sends up this computer's line, everything else going to the host. The core's contract/machine-atelier.test.ts
 * holds it to the contract itself, as it holds this program's other copies.
 */

/* The verbs her computer takes on a stream `verbs`, those the contract's op table (contract/ops.ts OPS) marks `device`, in
 * its order: none a press of hers, none of her vault, none on her agents. */
export const DEVICE_VERBS = Object.freeze(['logs', 'ps', 'restart', 'run', 'config', 'data-pull', 'data-push', 'data-size', 'data-backups', 'data-restore', 'files-push', 'files-pull',
  'artifacts-adopt', 'artifacts-take', 'apps-adopt', 'memory-adopt', 'session-adopt', 'storage-list', 'files-list', 'storage-remove']);
