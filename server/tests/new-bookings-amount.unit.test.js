// specs/planning/dashboard-ical-new-reservations.md rule 20 — what an outside session brings in, and its status, on the « Nouvelles réservations » card.
const test = require('node:test');
const assert = require('node:assert/strict');
const { testDb, insertRow } = require('../../../tests/testDb');
const { createNewBookings } = require('../newBookings');
const { create } = require('../bookingsModel');

const since = '2000-01-01 00:00:00'; // date-literal-ok: before any row of the test

function rowOf(columns, enriched = {}) {
  const db = testDb({ plugins: ['hourly-resources'] });
  insertRow(db, 'resources', { id: 1, name: 'Bain nordique' });
  insertRow(db, 'resource_bookings', { resourceId: 1, date: '2030-06-01', startTime: '18:00', endTime: '20:00', ...columns }); // date-literal-ok: the card reads createdAt, never this day
  const bookings = create(db);
  const [row] = createNewBookings(db, { bookingOf: (id) => ({ ...bookings.findById(id), ...enriched }) }).list({ since });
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
