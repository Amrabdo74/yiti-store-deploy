// Hostinger starts an app with `node <file>` from the repository root, and its
// output-directory field is not reachable, so the storefront gets the same
// treatment as the API: a launcher here, with the real entry point below it.
//
// The standalone server changes into its own directory on start, so the
// relative paths it needs resolve the same way whether it is started from here
// or from its own folder.
require('./apps/web/.next/standalone/apps/web/server.js');
