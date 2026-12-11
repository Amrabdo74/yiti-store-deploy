import { databaseUrl } from '../src/common/database-url.ts';

const assert = (name, cond) => { if (!cond) { console.error('FAIL', name); process.exitCode = 1; } else console.log('ok  ', name); };

// DATABASE_URL wins over the separate variables.
assert('DATABASE_URL is used when set', databaseUrl({
  DATABASE_URL: 'mysql://u:p@db.local:3306/store',
  DB_HOST: 'ignored', DB_USER: 'ignored', DB_NAME: 'ignored',
}) === 'mysql://u:p@db.local:3306/store');

// Nothing configured at all.
assert('no configuration gives null', databaseUrl({}) === null);
assert('blank DATABASE_URL is ignored', databaseUrl({ DATABASE_URL: '   ' }) === null);
assert('partial pieces give null', databaseUrl({ DB_HOST: 'h', DB_USER: 'u' }) === null);

// Built from the separate variables, default port.
const built = databaseUrl({ DB_HOST: 'localhost', DB_USER: 'yiti', DB_PASSWORD: 'secret', DB_NAME: 'yiti_store' });
assert('builds from separate variables', built === 'mysql://yiti:secret@localhost:3306/yiti_store');

// Custom port.
assert('honours DB_PORT', databaseUrl({ DB_HOST: 'db', DB_PORT: '3307', DB_USER: 'u', DB_PASSWORD: 'p', DB_NAME: 'd' }) === 'mysql://u:p@db:3307/d');

// Empty password.
assert('empty password has no colon', databaseUrl({ DB_HOST: 'db', DB_USER: 'u', DB_PASSWORD: '', DB_NAME: 'd' }) === 'mysql://u@db:3306/d');

// A password full of URL syntax survives the round trip.
const tricky = 'p@ss:w/rd?#%&+= and space';
const url = databaseUrl({ DB_HOST: 'db.example.com', DB_USER: 'yiti', DB_PASSWORD: tricky, DB_NAME: 'yiti_store' });
const parsed = new URL(url);
assert('tricky password round-trips', decodeURIComponent(parsed.password) === tricky);
assert('user and database survive', parsed.username === 'yiti' && parsed.pathname === '/yiti_store');
assert('host and port survive', parsed.hostname === 'db.example.com' && parsed.port === '3306');

// A username with an @ is encoded too.
const userUrl = new URL(databaseUrl({ DB_HOST: 'db', DB_USER: 'a@b', DB_PASSWORD: 'p', DB_NAME: 'd' }));
assert('username is encoded', decodeURIComponent(userUrl.username) === 'a@b' && userUrl.hostname === 'db');

// Values that would change the URL's shape are refused, not pasted in.
assert('rejects a host with a path', databaseUrl({ DB_HOST: 'db/evil', DB_USER: 'u', DB_PASSWORD: 'p', DB_NAME: 'd' }) === null);
assert('rejects a non-numeric port', databaseUrl({ DB_HOST: 'db', DB_PORT: 'abc', DB_USER: 'u', DB_PASSWORD: 'p', DB_NAME: 'd' }) === null);
assert('rejects a database name with a slash', databaseUrl({ DB_HOST: 'db', DB_USER: 'u', DB_PASSWORD: 'p', DB_NAME: 'a/b' }) === null);

// Panel values arrive as typed: a trailing newline or wrapping quotes are not
// part of the secret and must not reach the database.
assert('trims a trailing newline from the password',
  databaseUrl({ DB_HOST: 'db', DB_USER: 'u', DB_PASSWORD: 'secret\n', DB_NAME: 'd' }) === 'mysql://u:secret@db:3306/d');
assert('strips double quotes around the password',
  databaseUrl({ DB_HOST: 'db', DB_USER: 'u', DB_PASSWORD: '"se cret"', DB_NAME: 'd' }) === 'mysql://u:se%20cret@db:3306/d');
assert('strips single quotes around the password',
  databaseUrl({ DB_HOST: 'db', DB_USER: 'u', DB_PASSWORD: "'secret'", DB_NAME: 'd' }) === 'mysql://u:secret@db:3306/d');
assert('strips quotes around the other pieces too',
  databaseUrl({ DB_HOST: '"db"', DB_USER: "'u'", DB_PASSWORD: 'p', DB_NAME: '"d"' }) === 'mysql://u:p@db:3306/d');
assert('a quoted empty password stays empty',
  databaseUrl({ DB_HOST: 'db', DB_USER: 'u', DB_PASSWORD: '""', DB_NAME: 'd' }) === 'mysql://u@db:3306/d');
