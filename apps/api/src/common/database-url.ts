/**
 * Where the store database connection comes from.
 *
 * Hostinger (and any panel that stores secrets) hands the password over as its
 * own variable, so the API accepts either a ready-made `DATABASE_URL` or the
 * five separate pieces. `DATABASE_URL` wins when both are present, which keeps
 * local `.env` files and one-line connection strings working unchanged.
 *
 * The password is percent-encoded, so a password with `@`, `:`, `/`, `?`, `#`
 * or `%` in it still produces a valid URL instead of a broken one.
 */

export type EnvLike = Record<string, string | undefined>;

const DEFAULT_PORT = "3306";

/** Host, port and database name may not carry URL syntax. */
const HOST_RE = /^[A-Za-z0-9._-]+$/;
const NAME_RE = /^[A-Za-z0-9$_.-]+$/;

/**
 * A panel value as typed: no surrounding whitespace, and no wrapping quotes.
 *
 * Copying a password out of a password manager or a chat can bring a trailing
 * newline or a pair of quotes with it. Either one becomes part of the secret
 * and turns a correct password into "access denied", so both are removed here
 * rather than left to fail at connect time.
 */
function unquote(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length < 2) return trimmed;

  const first = trimmed[0];
  const last = trimmed[trimmed.length - 1];
  if ((first === '"' || first === "'") && last === first) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function clean(value: string | undefined): string | undefined {
  const cleaned = value === undefined ? "" : unquote(value);
  return cleaned === "" ? undefined : cleaned;
}

/**
 * The connection URL, or null when this environment has no database
 * configured at all.
 */
export function databaseUrl(env: EnvLike = process.env): string | null {
  const direct = clean(env.DATABASE_URL);
  if (direct) return direct;

  const host = clean(env.DB_HOST);
  const user = clean(env.DB_USER);
  const name = clean(env.DB_NAME);
  if (!host || !user || !name) return null;
  if (!HOST_RE.test(host) || !NAME_RE.test(name)) return null;

  const port = clean(env.DB_PORT) ?? DEFAULT_PORT;
  if (!/^\d{1,5}$/.test(port)) return null;

  // An empty password keeps the URL valid but sends no credentials, which is
  // what a password-less database user expects.
  const password = clean(env.DB_PASSWORD) ?? "";
  const credentials = password === ""
    ? encodeURIComponent(user)
    : `${encodeURIComponent(user)}:${encodeURIComponent(password)}`;

  return `mysql://${credentials}@${host}:${port}/${name}`;
}
