/**
 * The sessions booked outside any stay, for the dashboard's « Nouvelles réservations » card
 * (specs/planning/dashboard-ical-new-reservations.md rules 11, 13, 14). A session added to a stay (`reservationId` set) is not a new
 * reservation. Origin: `Site` when a website order (`resource_session_orders`, state `booked`) produced it, else the channel the
 * session's terms were accepted on (`site` → `Site`, `mon-bain` → `Mon bain`), else `Direct`. What paid it in advance goes in
 * `prepaid` (voucher-paid-badge rule 4), in the instrument's own words. `amountLabel` and `status` (rule 20) say what the session brings in and what is
 * left to pay. All three come from `bookingOf(id)`, the booking as its own screens read it (bookingsModel `findById`).
 */

const sdk = require('../sdk');

const CHANNEL_LABELS = Object.freeze({ site: 'Site', 'mon-bain': 'Mon bain' });

// The money of a session: its sale document's figures when it has one, else its own price and payment. A free session says nothing.
function moneyOf(booking) {
  const { toCents, fromCentsRounded, frenchEuros } = sdk.coreModule('money');
  const total = booking.visit ? booking.visit.totalCents : toCents(booking.totalPrice);
  if (!(total > 0)) return {};
  const remaining = booking.visit ? booking.visit.remainingCents : (booking.paid ? 0 : total);
  let status = { tone: 'warning', label: 'À payer' };
  if (remaining <= 0) status = { tone: 'success', label: 'Payé' };
  else if (remaining < total) status = { tone: 'info', label: `Reste ${frenchEuros(fromCentsRounded(remaining))}` };
  return { amountLabel: frenchEuros(fromCentsRounded(total)), status };
}

function createNewBookings(db, { bookingOf = () => null } = {}) {
  function list({ since }) {
    const rows = db.prepare(`
      SELECT rb.id, rb.date, rb.startTime, rb.endTime, rb.people, rb.createdAt,
             c.firstName, c.lastName, r.name AS resourceName,
             EXISTS (SELECT 1 FROM resource_session_orders o WHERE o.bookingId = rb.id AND o.state = 'booked') AS fromSite,
             (SELECT t.channel FROM read_terms_acceptances t WHERE t.subjectType = 'outsideBooking' AND t.subjectRef = rb.id ORDER BY t.id DESC LIMIT 1) AS termsChannel
        FROM resource_bookings rb
        LEFT JOIN read_clients c   ON c.id = rb.clientId
        LEFT JOIN read_resources r ON r.id = rb.resourceId
       WHERE rb.reservationId IS NULL
         AND datetime(rb.createdAt) > datetime(?)
       ORDER BY datetime(rb.createdAt) DESC, rb.id DESC
    `).all(since);
    return rows.map((row) => {
      const booking = bookingOf(row.id);
      const client = `${String(row.firstName || '').trim()} ${String(row.lastName || '').trim()}`.trim();
      return {
        kind: 'session',
        key: `hourly-resources:${row.id}`,
        to: `/passages/${row.id}`,
        clientName: client || `#${row.id}`,
        propertyName: row.resourceName || '',
        date: row.date,
        startTime: row.startTime,
        endTime: row.endTime,
        people: row.people == null ? null : Number(row.people),
        platformLabel: row.fromSite ? 'Site' : (CHANNEL_LABELS[row.termsChannel] || 'Direct'),
        prepaid: booking ? booking.prepaid : [],
        ...(booking ? moneyOf(booking) : {}),
        createdAt: row.createdAt || '',
      };
    });
  }
  return { list };
}

module.exports = { createNewBookings };
