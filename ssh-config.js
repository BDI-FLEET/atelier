#!/usr/bin/env node
/* atelier ssh-config — the block for ~/.ssh/config of a session into the workspace of her own 1:1 or of a room she is in, printed (connect-workspace.js). */
import { sshConfigVerb } from './connect-workspace.js';

await sshConfigVerb();
