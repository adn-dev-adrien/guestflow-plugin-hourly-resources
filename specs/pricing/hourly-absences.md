# Hourly absences: nobody on site to deliver an order or light the bath

| Field | Value |
|---|---|
| **Status** | Implemented |
| **Split with** | `guestFlow`: rules 1-4, 16 |
| **Branch** | `claude/dreamy-ride-o895x3` |
| **Created** | 2026-12-24 |
| **Author** | Adrien |
| **Related PR** | (link once opened) |

---

## 1. Context

Adrien is away for part of a day (25 December, 11:00-22:00) while guests occupy the lodgings. Meanwhile nobody can
deliver an order nor light the nordic bath. Unlike a closure, the lodgings stay occupied and bookable.

Nothing covers this today:

- `establishment_closures` (`establishment-closures`) closes whole nights of the lodgings. It is read by the
  calendars, the iCal export, the prices and the finance occupancy: an evening away must touch none of them.
- Those closures do not block the bath on the website, the gift vouchers or « Mon bain »: `outsideOffer.js` never
  reads them. In the guest app they only close the service hours, hence the ignition of a cold bath.
- « Horaires du service » exceptions (`guest-app` rule 40) have the same limit, and leave a warm slot, a slot lit
  before the absence and an article sold without staff on sale.
- « Jours d'ouverture » of the resource closes a weekday of every week.

## 2. Goal

The operator enters an absence with a start and an end, date and hour, next to the closures. Customers can no longer
take a bath session the absence makes impossible. The stay shop stays open and tells guests from when their articles
can be delivered. Everything goes back to normal by itself.

## 3. Functional rules

### Bath sessions

5. On a customer channel, a session is refused when it overlaps the absence: `start < absence end` and
   `end > absence start`. It applies to a warm bath too.
6. On a customer channel, a session that starts cold is also refused when its latest ignition,
   `start − heatUpMinutes`, falls in the absence: at or after its start and before its end. A warm bath needs no
   ignition and is not concerned.
7. A customer channel is every place where a customer chooses a slot: the website, the use of a gift voucher,
   « Mon bain », the guest app (shop, scheduling and moving a session, one more hour).
8. Only the sessions of rules 5-6 are refused. Sessions on other dates and the sale of gift vouchers stay open during
   the absence.
9. A slot refused by an absence reads as unavailable, like a taken one. No customer reads that nobody is there.
10. Operator screens (fiche, SAS, planning, outside booking) ignore the absence.
11. What is already booked, held or paid is honoured: an absence cancels nothing, and a payment under way for a slot
    held before the absence was entered goes through.

### Stay shop

12. The shop stays open during the absence, except in the case of rule 12ter: every article can still be ordered and paid, for a delivery after the
    reopening. The **reopening** is computed by the server: the first moment at or after the end of the absence when
    the service is open (`guest-app` rule 40: weekly hours, exceptions, closures, another absence). With no service
    hours stored, it is the end of the absence.
12bis. During the absence the shop and the cart carry a notice, in the guest's language: « Vos articles seront
    disponibles à partir du sam. 26 déc. à 8 h. Vous pouvez commander dès maintenant. » It names the reopening and
    never the absence. The first delivery time offered is the reopening plus the preparation lead.
12ter. During the absence, when the reopening is not before the guest's check-out (for « Mon bain », the end of the
    session), the shop is closed to that guest: « La boutique est fermée jusqu'à votre départ. », no article can be
    added, and the server refuses the quote and the order of any article, prepared by the team or not (409
    `SHOP_CLOSED`). Bath sessions follow rules 5-9 only, and orders already placed stay visible and honoured (rule 14).
13. Before, during and after the absence, no delivery time is offered inside it, nor one whose preparation would run
    into it, even when no service hours are stored. The server refuses such a time in an order.
    A breakfast keeps its own hour: a morning whose hour falls in the absence is neither offered nor accepted, whether
    or not the breakfast is marked as prepared by the team.
14. An order already placed is honoured. A card order paid too late for its delivery time moves to the next one, as in
    `guest-app` rule 35.

### Whole-day closures

15. A closure of every lodging blocks the bath sessions like an absence from its start date 00:00 to its end date
    00:00. A closure of one lodging does not.

### Before saving
17. **The plugin words its own lines of « Fermetures & absences »** _(added 2026-12-26, loop dec3 r2)_. The bath plugin declares, through
    `ctx.absenceWording` (`server/src/plugins/hourly-resources/absenceWording.js`), its « Séances, quand tous les logements sont fermés » (closure) and
    « Séances pendant l'absence, et celles à allumer pendant » (absence) lines, the purpose « préparer une séance » of the empty state and the group
    title « Séances » of the dialog; the shop plugin (`server/src/plugins/guest-app/absenceWording.js`) its « Livraisons de la boutique » /
    « Commandes de la boutique » lines, the purpose « livrer » and the group « Commandes à livrer ». The core names none (closures-absences-split
    rule 19). Test: `server/src/tests/closures-wording.unit.test.js`.

**Edge cases** (heat-up 5 h, absence 18:00-23:00):
- 14:00-16:00, cold → offered: lit at 09:00, over before the absence.
- 17:00-19:00 → refused (rule 5).
- 23:00-24:00, cold → refused: lit at 18:00 (rule 6).
- The next day 03:00, cold → refused (lit at 22:00); 04:00 → not refused by the absence (lit at 23:00).
- Absence 18:00-20:00, session 22:00, cold → offered: lit at 17:00, before leaving.

**Edge cases, shop** (absence on 25 December 11:00-22:00):
- Service 08:00-19:00 every day → reopening on the 26th at 08:00.
- Service 08:00-23:00 → reopening on the 25th at 22:00.
- No service hours stored → reopening on the 25th at 22:00.
- The 26th is an exception « fermé » → reopening on the 27th at 08:00.
- Reopening on the 26th at 08:00, check-out on the 26th at 10:00 → open; check-out on the 25th, or on the 26th at
  08:00 or before → closed (rule 12ter).
- Order at 09:00 on the 25th, 30 min lead → delivery offered up to 11:00, then from the reopening.

---

## 4. Architecture

A separate table, not hours on `establishment_closures`: every reader of that table counts nights, and an hourly row
would close the lodgings on the platforms. The operator sees both on the same page.

`customerChannel` already travels to every customer slot check for the booking notice
(`hourly-resource-booking-notice`): the absences follow it.

### 4.1 Server side (`server/src/`)

| Layer | File | T/C | Responsibility in this change |
|---|---|---|---|
| hourly-resources | `server/src/plugins/hourly-resources/availability.js` | T | Rules 5-6: `absences` in `classifyBlock`, `buildDays` and `validateBlock`; new state `absent`. |
| hourly-resources | `server/src/plugins/hourly-resources/scheduler.js` | T | Passes the absences when `customerChannel`. |
| hourly-resources | `server/src/plugins/hourly-resources/outsideOffer.js` | T | Same for the site, vouchers and « Mon bain »; none at payment or for the buyer's own hold (rule 11). |
| hourly-resources | `server/src/plugins/hourly-resources/sessionAccess.js` | T | Rule 7: one more hour. |
| hourly-resources | `server/src/plugins/hourly-resources/absenceImpactModel.js` | C | Rule 16: the booked stay sessions and outside bookings rules 5-6 would refuse. |
| hourly-resources | `server/src/plugins/hourly-resources/index.js` | T | Declares `ctx.absenceImpact`. |

`docs/architecture/model.mjs` gains the new files and the table's owner (calendar). The two plugins and the SDK each
take a `versions.d/` fragment.

### 4.2 Client side (`client/src/`)

**Component reuse declaration:** consumes `PageActionBar`, `TableCard`, `FormDialog`, `ConflictList`, `TimeField`,
`EmptyState`. `AbsenceFields` is specific to this dialog and kept apart so that the page does not grow.

### 4.3 API contract

| Method | Endpoint | Request body | Response | Notes |
|---|---|---|---|---|
| GET | `/api/absences` | — | `[{ id, label, startAt, endAt, periodLabel, past }]` | |
| GET | `/api/absences/conflicts?startAt&endAt` | — | `{ sessions: [], orders: [] }` | Rule 16, read-only. |
| POST | `/api/absences` | `{ label, startAt, endAt }` | `{ id }` | 400 `INVALID_RANGE`, 409 `ABSENCE_OVERLAP` |
| PUT | `/api/absences/:id` | same | `{ ok: true }` | 404 when unknown |
| DELETE | `/api/absences/:id` | — | `{ ok: true }` | |

Same roles as `/api/establishment-closures` (administrator only: the reception has no access to either). `startAt` and `endAt` are `YYYY-MM-DDTHH:MM`, Paris wall clock.

---

## 5. Data model

```sql
CREATE TABLE IF NOT EXISTS operator_absences (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label TEXT NOT NULL DEFAULT 'Absence',
  startAt TEXT NOT NULL,
  endAt TEXT NOT NULL,
  createdAt TEXT DEFAULT (datetime('now')),
  updatedAt TEXT DEFAULT (datetime('now'))
);
```

New and empty table: no existing row changes. Rule 15 makes the closures already entered block the bath sessions.

## 6. UI / UX

Mock-up: `docs/specs/2026-12-24-hourly-absences.html`.

- **Page « Fermetures & absences », section « Absences »** (`specs/pricing/closures-absences-split.md`, 2026-12-25, which replaced
  the shared list and the toggle): the section opens on what it stops and what keeps going, its own « Ajouter une absence » action
  opens the dialog, and the absences are listed with their period « ven. 25 déc. 18 h → 23 h », their duration and their state.
- **Dialog:** label, « Départ » and « Retour » (date and hour). The title becomes « Modifier l'absence » when editing one. Under
  the dates, the server's effect lines (bath window, shop reopening, nights still bookable) replace the former sentence about the
  bath. There is no kind to choose.
- **Warnings (rule 16):** « Déjà réservé pendant cette absence », then the sessions and orders. Save stays enabled.
- **Mobile (`xs`):** full-screen dialog, start and end stacked, date and hour side by side; the list follows the
  closures' behaviour. From `md`, start and end share a row, in a wider dialog (below, a half is too narrow for a date and its hour).

## 7. Test plan

### Server unit tests
- [x] `server/src/plugins/hourly-resources/tests/absence-bath-slots.unit.test.js` (11): rules 5, 6 and every edge case of §3, warm and cold.
- [x] `server/src/plugins/hourly-resources/tests/absence-customer-channels.unit.test.js` (7): rules 7-11, 15, 16 on the offer (site, vouchers, « Mon bain »), one more hour and the guest app's scheduler; the operator unaffected.

### Manual UI verification
- [ ] An absence tomorrow evening: slots on the site and in the app, before, during and after; voucher sale still open.
- [ ] Dialog and list at 600, 900 and 1200 px.
- [ ] Regression: a whole-day closure is created and shown on the calendar as before.

## 8. Out of scope

- An absence per lodging or per resource, and recurring absences.
- Early arrivals and late departures sold in the app.
- Showing absences on the planning and the calendars.
- Cancelling or moving what is already booked.

## 9. Open questions

_None._

### Resolved

- 2026-12-24 — The shop stays open during the absence and announces the reopening, computed from the end of the absence
  and the service hours; this replaces the « shop closed » answer given earlier the same day (Adrien, rules 12-12bis).
- 2026-12-24 — When the shop does not reopen before the guest leaves, it is closed to them (Adrien, rule 12ter).
- 2026-12-24 — Whole-day closures of every lodging block the bath sessions too (Adrien, rule 15).
