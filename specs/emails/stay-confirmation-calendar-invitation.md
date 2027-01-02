# Calendar invitations — stay confirmation, and cancellation for stays and sessions

| Field | Value |
|---|---|
| **Split with** | `guestFlow`: rules 1-9 |

**Status:** Implemented
**Date:** 2026-12-10
**Mock-up:** `docs/specs/2026-12-10-stay-confirmation-calendar-invitation.html`
**Amends:** [session-confirmation-warm-and-calendar.md](https://github.com/adn-dev-adrien/guestFlow/blob/master/specs/emails/session-confirmation-warm-and-calendar.md) rules 8–12 (the ICS builder becomes a shared core; the session's invitation is unchanged) and §8 (cancellation now sent) · [outside-stay-email-log.md](https://github.com/adn-dev-adrien/guestFlow/blob/master/specs/emails/outside-stay-email-log.md) (one more outside-stay mail kind)

---

## 1. Context

Since 2026-12-07 the bath confirmations carry a calendar invitation (`utils/sessionInvitation.js`): one click
adds the session to the guest's calendar with the address, the pin and the travel time. The stay confirmation
(`reservation_confirmation`, mail 1 of the guest sequence) carries nothing of the kind, although a stay is the
larger commitment and the one guests most often have to find again.

Neither kind of event ever leaves the guest's calendar: a cancelled stay or session stays there. For a stay,
the « Annulation » mail already exists and can carry the removal. For a session there is no cancellation mail at
all: a session is cancelled by deleting it from its fiche (after its payment is taken back), silently.

`sessionInvitation.js` mixes the iCalendar mechanics (timezone block, escaping, folding, Paris clock, Apple
location, alarm, organizer/attendee) with the session's own words. Copying it for the stay would duplicate the
mechanics and the review fixes of #1243.

## 2. Goal

- The stay confirmation carries an invitation: one block from arrival to departure, at the arrival address.
- A cancellation removes the event from the guest's calendar, for a stay and for a session.
- One generic builder of calendar invitations in the core; sessions and stays only describe their event.

## 3. Functional rules

### Session cancellation

10. **Sent only by the operator's choice** (no-automatic-email-without-approval): the delete confirmation of a
    session fiche shows « Prévenir le client par email » **unticked**, only when the session is a booked website order or a booked « Mon bain » use (or, with no order and no live voucher owner, as rule 13 says) and the client has an address.
    _Amended 2026-12-10 (loop 2 r4, emails-e1): the offer no longer reads the mail history — its stay-less rows are purged 30 days after they were sent (outside-stay-email-log rule 15), which hid the box
    for a session booked more than 30 days ahead; the confirmations of those two are the automatic ones (outside-stay-email-log rule 22), and a notice for a confirmation never sent still tells the guest the truth
    (the cancel of an unknown UID is ignored by calendars)._ Test: `session-cancellation-mail.unit.test.js`. _Same date (emails-e2):_ the mode of `session_cancellation_notice` is shown, not offered
    (« Sur ma confirmation »; `PUT` answers 409 `SEND_MODE_LOCKED`), as for `cancellation_notice`. Ticked → the
    session is deleted, then the mail leaves; a failed send never undoes the deletion and is reported to the
    operator (« Séance supprimée, mais le mail n'est pas parti. »), recorded `failed` in the history.
11. A session deleted with the box unticked, or one never confirmed by mail, sends nothing, as today.
12. **« Renvoyer » says the hours the notice cancelled** _(2026-12-10, loop 2 r4, hourly-resources-e3)_. When the notice leaves, the live slot (day, start, end, people) it states is first written on the order, so the resend, read from the order once the booking is gone, repeats the same hours in the text and the calendar file, even for a session moved after it was booked.
13. **A team-made session offers the notice too** _(2026-12-10, loop 2 r4, hourly-resources-e6)_. When a session with neither order nor voucher use is deleted, `cancellationOf` offers the notice if the client has an e-mail address and the old « Envoyer la confirmation » invitation is recorded on the booking (`resource_bookings.invitationSentAt`, copied once by the plugin's migration `resource_bookings_invitation_sent_v23` from the `session-booking:booking-<id>` rows of `email_log` with status `sent`, so it survives the log's 30-day purge); it cancels the event with the same uid `session-booking-<id>` (mail key `session-cancellation:booking-<id>`). « Renvoyer » of that row is refused: the session is gone and no order keeps its hours. The same fact answers for a session WITH a voucher use whose resend owner is not live, or that has no address on the use: the plugin's old confirmation may be in the guest's calendar whatever the use _(2026-12-10, round 4 pass 4)_.

**Edge cases:**
- Stay crossing the October DST change → each end at its own Paris offset (VTIMEZONE).
- Names or addresses with `;` `,` or accents → escaped and folded.
- Dates changed after the confirmation → the guest's event is stale until the confirmation is re-sent (same UID,
  higher SEQUENCE, the event moves).
- Confirmation re-sent twice, then cancelled → the cancel's `SEQUENCE` is above both requests (the plain count: 0, 1, then 2 for the cancel; a stay's e-mail rows are kept until arrival + 3 days, so the count never falls
  before a cancel that matters — _corrected 2026-12-10, loop 2 r4, emails-e3: the clock floor is the session path's, purged at 30 days_). A confirmation re-sent after the cancel (crafted API call on a cancelled stay) ties with the cancel's figure.
- Stay cancelled before any confirmation (devis, platform stay) → no cancel part.
- « Renvoyer » of a session cancellation → the same mail and cancel again.

## 4. Architecture

### 4.1 Server side (`server/src/`)

| Layer | File | Responsibility |
|---|---|---|
| plugins | `server/src/plugins/hourly-resources/bookingsModel.js`, `controller.js` (edit) | `DELETE /:id` body `{ notifyClient }`; the booking payload gains `cancellationMail: { offered, to }` (rule 10). Facts captured before the delete, mail sent after. |
| plugins | `server/src/plugins/hourly-resources/publicSessionService.js` (edit) | `sendCancellation(order)` and its « Renvoyer » handler (site orders). |

### 4.2 Client side (`client/src/`)

| Layer | File | Responsibility |
|---|---|---|
| plugins | `client/src/plugins/hourly-resources/OutsideBookingPage.jsx` (edit) | Delete confirmation: the « Prévenir le client par email » box in the existing `ConfirmDialog` `details` slot, shown per `booking.cancellationMail.offered`; sends `notifyClient`; reports a failed mail. |

## 5. Data model

See the other half.

## 6. UI / UX

See the other half.

## 7. Test plan

See the other half.

## 8. Out of scope

See the other half.

## 9. Open questions

See the other half.

## 10. Implementation progress

Implemented 2026-12-10 on `feature/stay-confirmation-calendar-invitation`. SDK **2.73.0** (`ctx.mail.sentCount`, `invitation.cancel` / `confirmationMailKey` on `sendTemplate`); plugins **hourly-resources 1.36.0**, **gift-vouchers 1.22.0** (`sdk ^2.73.0`).

| Layer | Done |
|---|---|
| utils | `calendarInvitation.js` (generic builder), `sessionInvitation.js` (delegates, `cancel` mode), `stayInvitation.js` (`buildStayInvitation`, `stayCalendarPartFor`), `guestEmailHtml.js` (`icalEvent`), `guestEmailSequenceRunner.js`, `reservationEmailSender.js`, `emailsController.js` (the part rides on every confirmation / notice send) |
| models | `emailLogModel.sentCountFor(templateId, reservationId)` (sent by GuestFlow only) |
| templates | `session_cancellation_notice` (registry, `PLUGIN_OF_TEMPLATE` both plugins, `OUTSIDE_STAY_TEMPLATE_KEYS`, chips, « À la suppression de la séance », sample) |
| SDK | `createContext.js`: `sendTemplate` cancel, `mail.sentCount` |
| plugins | hourly-resources: `publicSessionService.cancellationOf` / `resendCancellation`, `controller.remove` (`notifyClient`) and `cancellationMail` on the booking payload, `session-cancellation` resend; gift-vouchers: `useService.sendCancellation`, `voucher-use-cancellation` resend |
| client | `OutsideBookingPage.jsx` (box in the `ConfirmDialog` details, warning toast), `api.deleteResourceBooking(id, { notifyClient })` |

**Tests:** server `calendar-invitation` 11, `stay-invitation` 16, `stay-invitation-send-paths` 13, `session-cancellation-invitation` 5, `session-cancellation-template` 5; plugins `hourly-resources/tests/session-cancellation-mail` 11, `gift-vouchers/tests/gift-voucher-session-cancellation-mail` 4; client `OutsideBookingPage.cancellation-mail` 6. `session-invitation.unit.test.js` (22) passes unchanged.

**Deviations from the plan above:**
- Review 2026-12-10: `sentCountFor` counts `channel = 'smtp'` rows only (rule 8); the description prints the mail's hour labels (« 16 h »), the raw clock only when no label was rendered (rule 5).
- `stayCalendarPartFor` also takes `logModel` (and optional `to`, `fromAddress`, `now`): the history count is read through the model the caller already holds. It never throws: a calendar that cannot be built is logged and the mail leaves without it.
- `cancellationMail` rides on `withReady` (every booking payload, hence the fiche the page reads), not on `GET /:id` alone.
- A « Mon bain » use is handed to its plugin through a second resend kind (`voucher-use-cancellation`) called in-process with `{ mailKey, to, slot }` (the slot read before the deletion), instead of a new hook.
- « Renvoyer » of a cancellation rebuilds from the order (or use) as recorded: a session moved before it was deleted is re-sent at its original hours, the live slot being gone with the booking. A booking confirmed by the team alone (`booking-<id>`) is not offered the notice (no order nor use to rebuild it from).
