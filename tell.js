#!/usr/bin/env node
/* atelier tell "<words>" — a result from a program on this computer handed to her agent, no answer waited for (connect-says.js). */
import { saysVerb } from './connect-says.js';

await saysVerb('tell');
