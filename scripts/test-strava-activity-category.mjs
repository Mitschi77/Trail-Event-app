import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const migration = await readFile(
  new URL("../supabase/migrations/20261129100000_strava_activity_category.sql", import.meta.url),
  "utf8"
);

assert.match(html, /activity_category/,"Strava activity UI must use the persisted activity category");
assert.match(html, /\.update\(\{activity_category:category\}\)/,"Training/race classification must persist to Supabase");
assert.match(migration, /add column if not exists activity_category text not null default 'training'/);
assert.match(migration, /check \(activity_category in \('training', 'race'\)\)/);
assert.match(migration, /grant update \(activity_category\)/);
assert.match(migration, /for update\s+to authenticated\s+using \(\(select auth\.uid\(\)\) = user_id\)/);

console.log("Strava activity-category frontend/schema contract tests passed.");
