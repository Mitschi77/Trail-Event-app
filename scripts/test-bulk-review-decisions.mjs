import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const start = html.indexOf("async function bulkDecideProposals(status){");
const end = html.indexOf("async function bulkDeferProposals", start);
assert.ok(start >= 0 && end > start, "bulkDecideProposals must exist in index.html");
const functionSource = html.slice(start, end).trim();

async function run(selected, options = {}) {
  const calls = [];
  const alerts = [];
  const stored = [];
  let selection = [...selected];
  let rendered = 0;
  const context = {
    isReviewOwner: () => true,
    cloudUser: { id: "owner-test" },
    cloudReady: true,
    REVIEW_DEFERRED_KEY: "review-deferred-test",
    getSelectedProposalIds: () => selection,
    getDeferredProposalIds: () => ["keep-me", ...selected.map(String)],
    setSelectedProposalIds: value => { selection = value; },
    confirm: () => true,
    alert: message => alerts.push(message),
    renderReviewQueue: async () => { rendered += 1; },
    localStorage: { setItem: (...args) => stored.push(args) },
    cloudClient: {
      from(table) {
        assert.equal(table, "event_change_proposals");
        return { update(payload) {
          return { in(column, ids) {
            assert.equal(column, "id");
            return { eq: async (statusColumn, status) => {
              assert.equal(statusColumn, "status");
              assert.equal(status, "pending");
              calls.push({ ids, payload });
              if (options.failAt === calls.length) return { error: { message: "mock failure" } };
              return { error: null };
            }};
          }};
        }};
      },
    },
  };
  vm.runInNewContext(functionSource + "\nthis.invokeBulk = bulkDecideProposals;", context);
  await context.invokeBulk("approved");
  return { calls, alerts, stored, selection, rendered };
}

for (const count of [1, 50, 51, 251]) {
  const ids = Array.from({ length: count }, (_, i) => "proposal-" + i);
  const result = await run(ids);
  const expectedSizes = Array.from({ length: Math.ceil(count / 50) }, (_, i) => Math.min(50, count - i * 50));
  assert.deepEqual(result.calls.map(call => call.ids.length), expectedSizes, count + " selections must be processed in batches of at most 50");
  assert.ok(result.calls.every(call => call.payload.status === "approved" && call.payload.decided_by === "owner-test"));
  assert.equal(result.selection.length, 0, "selection clears only after all batches succeed");
  assert.equal(result.rendered, 1);
  assert.equal(result.alerts.length, 0);
}
{
  const result = await run(["a", "a", "", "   ", null, undefined, "b"]);
  assert.equal(JSON.stringify(result.calls.map(call => Array.from(call.ids))), JSON.stringify([["a", "b"]]), "IDs must be stringified, filtered and deduplicated");
}
{
  const ids = Array.from({ length: 120 }, (_, i) => "proposal-" + i);
  const result = await run(ids, { failAt: 2 });
  assert.equal(result.calls.length, 2, "processing stops at the first failed batch");
  assert.equal(result.alerts.length, 1);
  assert.match(result.alerts[0], /teilweise gespeichert/);
  assert.match(result.alerts[0], /Auswahl bleibt erhalten/);
  assert.equal(result.selection.length, 120, "selection must remain available for retry");
  assert.equal(result.stored.length, 0, "deferred state must not be cleared after a partial failure");
  assert.equal(result.rendered, 1);
}
console.log("Bulk review decision regression tests passed (1, 50, 51, 251 IDs, deduplication, partial failure).");
