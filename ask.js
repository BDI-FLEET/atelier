#!/usr/bin/env node
/* atelier ask "<question>" — a question from a program on this computer to her agent, its answer printed (connect-says.js). */
import { saysVerb } from './connect-says.js';

await saysVerb('ask');
