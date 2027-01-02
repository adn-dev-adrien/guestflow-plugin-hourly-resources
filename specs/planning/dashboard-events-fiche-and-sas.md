# Home events — the tile opens the fiche, a button opens the SAS, a departure waits for the arrival

| Field | Value |
|---|---|
| **Status** | Implemented (2026-12-09) |
| **Split with** | `guestFlow`: rules 1-7 |
| **Branch** | `feature/home-events-open-fiche` |
| **Created** | 2026-12-09 |
| **Author** | Adrien |
| **Related PR** | (link once opened) |
| **Mockup** | `docs/specs/2026-12-09-dashboard-events-fiche-and-sas.html` |
| **Amends** | `specs/planning/dashboard-upcoming-events.md` rules 9-10 (rule numbers there are kept; this spec numbers its own rules) |

---

## 1. Context

Release 4.23.0 shipped the home's « Événements à venir » list (specs/planning/dashboard-upcoming-events.md, #1263).
After a day of use, three frictions:

1. **The bath tiles are too tall.** `DashboardBookingTile` stacks three lines under the header band (client + payment,
   « 17:00–19:00 · 2 pers. · Hors séjour », then a « Arrivé » / « Parti » badge), where a stay tile lays its body on
   one row from `md`. Next to the stays, a bath reads heavier than a whole stay. The done badge repeats what the greyed
   tile already says.
2. **The tile and the SAS are the same door.** Rule 10 of the upcoming-events spec makes a tap do the role's thing:
   the administrator opens the fiche, a reception account opens the SAS (the bath's dialog over the home, the stay's on
   the Planning through `/planning?sas=…`). There is no SAS button on a home tile. The Planning card has had the
   other model since 2026-06-18 (specs/sas/arrival-departure-sas.md rule 1): **the card opens the fiche, one large
   button opens the SAS** (`ChecklistIcon`, a green ✓ once done, still re-openable). On the home a reception account
   opens a SAS by brushing a tile while scrolling, and the administrator has to go to the Planning to run one.
3. **A departure shows before anyone has arrived.** An outside bath booking gives its « Départ » tile from the start
   (rule 3), so a 17:00–19:00 bath shows two tiles all afternoon, and over 7 days every bath shows twice. A stay
   departure is shown whether or not the stay's arrival was ever recorded.

What « arrival done » means today:
- **Stay** — `reservations.checkInDone` (« Arrivé »), set by the arrival SAS commit (specs/sas/arrival-departure-sas.md
  rule 22, together with `arrivalSasDoneAt`) or ticked by hand on the home / Planning. A platform stay, or any stay
  when the SAS plugin is off, can only be « Arrivé » by the tick.
- **Bath outside a stay** — `resource_bookings.arrivedAt`, set by the booking's arrival SAS
  (specs/sas/outside-booking-sas.md); exposed as `item.arrivalSasDone`. There is no tick.

The administrator fiche of a bath is `/passages/:bookingId` (admin-only route); a reception account has no fiche,
neither for a stay nor for a bath (specs/sas/reception-role-checkin-only.md).

## 2. Goal

On the home, every arrival / departure tile works like the Planning card: touching the tile opens what it is about,
a separate button runs its SAS. A departure appears once its arrival is done. A bath tile is as compact as a stay tile.

## 3. Functional rules

### 3.C A compact bath tile (client)

8. **Same rhythm as a stay tile.** The bath tile's body follows `StayEventBody`'s layout: from `md`, one row —
   client · « 17:00–19:00 · 2 pers. » · payment badge (administrator) · SAS button; below `md`, client and SAS button
   on the first line, the detail line under it. Body padding is the stay tile's.
9. **Nothing said twice.** The « Arrivé » / « Parti » / « Fait » badge goes (the greyed tile and the green ✓ say it);
   « Hors séjour » goes from the detail line (the header band already names « Bain nordique », a stay session says
   « Séance » and its property). The hour range stays: the band gives one hour, the range gives the duration.

**Edge cases:**
- Stay departing today, arrival never recorded (platform stay never ticked, SAS skipped) → no departure tile (Q2).
  It still shows on the Planning.
- Unticking « Arrivé » on a stay later on → its departure disappears at the next load of the home.
- A bath marked absent (`noShowAt`) → no tile at all, as today.
- Departure SAS of a bath for a reception account: the former « inert before arrival » interpretation of the
  upcoming-events spec becomes moot (no departure tile before the arrival).
- SAS plugin off → no button on stay tiles; tiles still open the fiche (administrator) or stay inert (reception).
- Hourly-resources plugin off → no bath tile, as today.

## 4. Architecture

### 4.1 Server side (`server/src/`)

| Layer | File | Responsibility |
|---|---|---|
| plugins | `server/src/plugins/hourly-resources/dayEvents.js` | Emit a booking's departure only when `arrivedAt` is set (rule 1); add `sas` from `arrivalSasDone` / `departureSasDone` and the locks (rule 5). Plugin minor bump + changelog. |

### 4.2 Client side (`client/src/`)

| Layer | File | Responsibility |
|---|---|---|
| plugins | `client/src/plugins/hourly-resources/DashboardBookingTile.jsx` | Tile tap = `/passages/:id` for the administrator, inert for reception; SAS button from `event.sas` opens the arrival / departure dialog; compact body (rules 8-9). |

## 5. Data model

See the other half.

## 6. UI / UX

See the other half.

## 7. Test plan

### Server unit tests
- [x] `server/src/plugins/hourly-resources/tests/dashboard-events-fiche-and-sas.day-events.unit.test.js` (5) — booking
  departure only once arrived, past-midnight departure of yesterday's arrived booking, `sas` field per role.

### Client tests
- [x] `client/src/plugins/hourly-resources/__tests__/DashboardBookingTile.fiche-and-sas.test.jsx` (7) — rule 2 (finishing the SAS reads the day again), compact body
  (no done badge, no « Hors séjour »), tap → `/passages/:id`, button → arrival / departure dialog.

## 8. Out of scope

See the other half.

## 9. Open questions

See the other half.
