#!/usr/bin/env node
/* atelier ssh — a session into the workspace of her own 1:1 or of a room she is in, the system's ssh through a stream up (connect-workspace.js). */
import { sshVerb } from './connect-workspace.js';

await sshVerb();
