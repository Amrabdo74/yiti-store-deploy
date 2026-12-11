import { hashOcPassword, verifyOcPassword, makeSalt, sha1 } from '../src/auth/password.ts';
import { createSessionToken, readSessionToken } from '../src/auth/token.ts';

const assert = (n, c) => { if (!c) { console.error('FAIL', n); process.exitCode = 1; } else console.log('ok  ', n); };

const salt = 'ab12cd34e';
assert('sha1 of empty', sha1('') === 'da39a3ee5e6b4b0d3255bfef95601890afd80709');
assert('matches OC3 formula', hashOcPassword('secret', salt) === sha1(salt + sha1(salt + sha1('secret'))));
assert('verifies correct password', verifyOcPassword('secret', hashOcPassword('secret', salt), salt));
assert('rejects wrong password', !verifyOcPassword('Secret', hashOcPassword('secret', salt), salt));
assert('rejects empty password', !verifyOcPassword('', hashOcPassword('secret', salt), salt));
assert('rejects empty hash', !verifyOcPassword('secret', '', salt));
assert('rejects garbage hash', !verifyOcPassword('secret', 'zzzz', salt));
assert('salt is 9 chars', makeSalt().length === 9);
assert('two salts differ', makeSalt() !== makeSalt());

process.env.AUTH_SECRET = 'test-secret-value-long-enough';
const token = createSessionToken(42);
assert('token created', typeof token === 'string' && token.includes('.'));
assert('round trip', readSessionToken(token) === 42);
assert('tampered body rejected', readSessionToken('x' + token) === null);
assert('tampered signature rejected', readSessionToken(token.slice(0, -1) + 'A') === null);
assert('empty token rejected', readSessionToken(undefined) === null);
const expired = createSessionToken(7, Date.now() - 40 * 24 * 3600 * 1000);
assert('expired token rejected', readSessionToken(expired) === null);
process.env.AUTH_SECRET = 'short';
assert('short secret disables sessions', createSessionToken(1) === null);

import { dbWritesEnabled } from '../src/common/flags.ts';
delete process.env.ENABLE_DB_WRITES;
assert('writes off by default', dbWritesEnabled() === false);
process.env.ENABLE_DB_WRITES = 'false';
assert('writes off when false', dbWritesEnabled() === false);
process.env.ENABLE_DB_WRITES = '1';
assert('only "true" enables writes', dbWritesEnabled() === false);
process.env.ENABLE_DB_WRITES = 'true';
assert('writes on when true', dbWritesEnabled() === true);
