// specs/plugins/plugin-repositories.md rule 6b in GuestFlow — a migration production has run is never renamed, reordered nor deleted: under another name it
// would run again. A new migration goes at the end, here too.
const test = require('node:test');
const assert = require('node:assert/strict');
const { MIGRATIONS } = require('../migrations');

const NAMES = [
  'tables_v1',
  'resource_bookings_counter_floor_v7',
  'release_floor_v4_32_0',
  'resource_session_orders_requested_v1',
];

test('the migrations are the published ones, in order', () => {
  assert.deepEqual(MIGRATIONS.map((m) => m.name), NAMES);
});
