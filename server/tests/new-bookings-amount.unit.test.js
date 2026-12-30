// specs/planning/dashboard-ical-new-reservations.md rule 20 — what an outside session brings in, and its status, on the « Nouvelles réservations » card.
const test = require('node:test');
const assert = require('node:assert/strict');
const { requirePlugins } = require('../../sdk/testing');

if (!requirePlugins(['hourly-resources'])) return;

const fx = require('./outsideBookingFixture');
const { createNewBookings } = require('../newBookings');

const since = '2000-01-01 00:00:00'; // date-literal-ok: before any row of the test

function rowOf({ totalPrice, paid = 0 }, enriched = {}) {
  const id = Number(fx.db.prepare(`INSERT INTO resource_bookings (resourceId, date, startTime, endTime, totalPrice, paid)
    VALUES (?, '2030-06-01', '18:00', '20:00', ?, ?)`).run(fx.newResource(), totalPrice, paid).lastInsertRowid); // date-literal-ok: the card reads createdAt, never this day
  const row = createNewBookings(fx.db, { bookingOf: (key) => ({ ...fx.bookings.findById(key), ...enriched }) }).list({ since })
    .find((r) => r.to === `/passages/${id}`);
  return [row.amountLabel && row.amountLabel.replace(/\s/g, ' '), row.status];
}

test('rule 20 — a session with its own price is to pay, then paid', () => {
  assert.deepEqual(rowOf({ totalPrice: 70 }), ['70,00 €', { tone: 'warning', label: 'À payer' }]);
  assert.deepEqual(rowOf({ totalPrice: 70, paid: 1 }), ['70,00 €', { tone: 'success', label: 'Payé' }]);
});

test('rule 20 — a session on a sale document reads the document, options included', () => {
  const visit = { totalCents: 9500, remainingCents: 2500 };
  const [amount, status] = rowOf({ totalPrice: 70 }, { visit });
  assert.equal(amount, '95,00 €');
  assert.equal(status.tone, 'info');
  assert.equal(status.label.replace(/\s/g, ' '), 'Reste 25,00 €');
  assert.equal(rowOf({ totalPrice: 70 }, { visit: { ...visit, remainingCents: 0 } })[1].label, 'Payé');
});

test('rule 20 — a free session carries neither amount nor status', () => {
  assert.deepEqual(rowOf({ totalPrice: 0 }), [undefined, undefined]);
});
