/** The production database. Preview deploys and local dev use FanSync_staging. */
export const PRODUCTION_DB = "FanSync";

/** The database name in a MongoDB connection string, or null if it has none. */
export function dbName(url: string | undefined) {
  if (!url) return null;
  const m = /^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/.exec(url);
  return m?.[1] ? decodeURIComponent(m[1]) : null;
}

/**
 * Stops anything that isn't a production deploy from writing to the production
 * database. Local dev and previews point at FanSync_staging; a copied prod URL
 * in .env.local fails loudly instead of filling prod with test fans.
 * ALLOW_PROD_DB=true is the escape hatch for a deliberate one-off.
 */
export function prodDbProblem(env: {
  DATABASE_URL?: string;
  VERCEL_ENV?: string;
  NODE_ENV?: string;
  ALLOW_PROD_DB?: string;
}) {
  if (env.VERCEL_ENV === "production") return null;
  if (env.NODE_ENV === "test") return null;
  if (env.ALLOW_PROD_DB === "true") return null;
  if (dbName(env.DATABASE_URL) !== PRODUCTION_DB) return null;
  return (
    `DATABASE_URL points at the production database (${PRODUCTION_DB}) ` +
    `outside production. Use FanSync_staging (\`vercel env pull .env.local\` ` +
    `gets it), or set ALLOW_PROD_DB=true for a deliberate one-off.`
  );
}
