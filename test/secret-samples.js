// Samples with the shapes of real credentials, for the tests of the filter that hides them, each built at run time from
// pieces that are not key-shaped by themselves: no file of this repository holds one (no-credential-shape.test.js).
// None is a real credential.

/* A sample joined from its pieces. */
export const shaped = (...pieces) => pieces.join('')

/* One sample for each of the contract's SECRET_SHAPES, in their order. */
export const SECRET_SAMPLES = Object.freeze([
  shaped('-----BEGIN OPENSSH ', 'PRIVATE KEY-----\n', 'b3BlbnNzaC1rZXktdjEAAAAA', '\n-----END OPENSSH ', 'PRIVATE KEY-----'),
  shaped('sk-', 'ant-api03-', 'AbCdEfGhIjKlMnOpQrStUvWx'),
  shaped('gh', 'p_', 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789'),
  shaped('github', '_pat_', 'AbCdEfGhIjKlMnOpQrStUv_0123'),
  shaped('gl', 'pat-', 'AbCdEfGhIjKlMnOpQrStUv'),
  shaped('xo', 'xb-', '1234567890-abcdefghijkl'),
  shaped('AK', 'IA', 'ABCDEFGHIJKLMNOP'),
  shaped('AI', 'za', 'B'.repeat(35)),
  shaped('np', 'm_', 'c'.repeat(36)),
  shaped('sk', '_live_', 'AbCdEfGhIjKl'),
  shaped('eyJ', 'hbGciOiJIUzI1NiJ9', '.', 'eyJzdWIiOiIxMjM0NTY3ODkwIn0', '.', 'dBjftJeZ4CVPmB92K27uhbUJU1p1r_wW1gFWFOEjXk'),
  shaped('api_', 'key=', 'abcd1234efgh'),
  shaped('"api', 'Token": "', 'abcd1234efgh"'),
  shaped('DB_', 'PASSWORD: ', 'abcd1234efgh'),
  shaped('postgres://', 'ana:', 'hunter22@'),
])

/* By name, the samples a test names. */
export const ANTHROPIC_SAMPLE = SECRET_SAMPLES[1]
export const AWS_SAMPLE = SECRET_SAMPLES[6]
export const NAMED_ANTHROPIC_SAMPLE = shaped('ANTHROPIC_API_', 'KEY=', ANTHROPIC_SAMPLE)
