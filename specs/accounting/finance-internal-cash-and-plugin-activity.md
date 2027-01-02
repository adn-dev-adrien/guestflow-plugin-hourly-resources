# Finance — caisse interne, and the plugins' activity (nordic bath, gift vouchers) in the Suivi financier

| Field | Value |
|---|---|
| **Status** | Implemented |
| **Split with** | `guestFlow`: rules 1-12, 11b, 13 |
| **Branch** | `feature/finance-internal-cash` |
| **Created** | 2026-12-07 |
| **Author** | Adrien |
| **Related PR** | (link once opened) |

Validation summaries with the interactive mock-ups: `docs/specs/2026-12-07-finance-caisse-and-pace.html` (part 1, caisse) and
`docs/specs/2026-12-07-finance-bath-and-vouchers.html` (bath and vouchers). Decisions of 2026-12-07 recorded in §9. The second
half of the first summary (booking pace) is `specs/pricing/booking-pace-readability.md`, a separate PR.

---

## 1. Context

The Suivi financier (`specs/accounting/finance-dashboard-redesign.md`) reads only the stays of the logements, and only their
money **on the books**:

- **The caisse interne is absent from every figure.** By design (`collect-stay-payment-at-check-in.md` rules 17-18, decision
  2026-08-30): « hors comptabilité » means out of the turnover, so a stay paid entirely in the caisse shows 0 €. The operator
  has no place to see how much money went through the caisse over a period.
- **No sale outside a stay is counted.** The nordic bath's outside sessions (plugin `hourly-resources`) and the gift vouchers
  (plugin `gift-vouchers`) reach the accounting journal through `ctx.standaloneSales`, but the Suivi financier never reads them.
  A session taken during a stay is already in that stay's « total de séjour », hence in its logement's revenue.
- The core must not learn about `resource_bookings` or vouchers: a plugin's figures come **from the plugin**. A precedent exists
  on this very page: the « Versements à venir » tile is fed by the online-payment plugin through `ctx.incomingPayments`
  (`utils/pluginIncomingPayments.js` → `models/incomingPaymentsModel.js` → `financeDashboardModel.incomingTile`).

## 2. Goal

On the Suivi financier, the operator sees how much went through the caisse interne next to the turnover (never inside it), and
sees the nordic bath and the gift vouchers as cards of their own beside the logements, with « Tout le domaine » adding them all.

## 3. Functional rules

### 3.3 The nordic bath (`hourly-resources` 1.24.0)

14. One card per resource that shows a planning card (`priceType = 'per_hour' AND showsPlanningCard = 1`), named after it
    (Solio: one card « Bain nordique »).
15. **Revenue = sessions outside a stay only** (decision B1). A session taken during a stay keeps its money in the stay's total,
    hence in its logement's revenue; the bath card counts its **hours** (rule 18) and says it in a note: « dont 41 h pendant des
    séjours, comptées dans les logements ».
16. A session's money is read where it lives: the core sale document of a visit (`standalone_sales` with `originRef =
    'resource-booking:<id>'`, its lines, payments and allocations) since 4.2.0, the legacy columns of `resource_bookings`
    (`paid`, `paidAt`, `paymentTenders`, `paidVatRate`) before — the same two readings `standaloneSales` already reconciles
    without double counting (`bookingsModel.js` l.909-913). **Revenue TTC = the session's price on the books, paid or still
    owed** — what was paid on the books plus `toCollect` (rule 20), like a stay's « total de séjour » (Adrien, 2026-12-11:
    « tu le traites comme les logements »; until then it was the money paid only). What went to the caisse interne (rule 17)
    and what a voucher paid (rule 18) stay out. HT from the frozen VAT, the owed part at the document's own VAT share — or, for a session not yet validated (no
    document, no frozen rate: it is created on the planning and only gets its rate on payment), at the rate in force for it
    (`bookingsModel.vatFor`), never left equal to the TTC.
    `collected` = what was paid on the books, `toCollect` = what is still owed, so `revenue = collected + toCollect` for a
    session entry. A cancelled session and a no-show with nothing paid owe nothing (rule 20), so they add no revenue. A refund only ever settles an obligation (a lowered or offered line, a link surplus), and the sale document's remaining already nets what was given back (`remaining = total − (received − refunded)`): `toCollect` is that remaining as it is, with no second subtraction — a line added after a refund is owed in full.
17. **Caisse interne of a session** = its tenders/allocations flagged internal; never in the revenue (rule 1's logic).
18. **Session paid by a gift voucher** (decision B4): counted in hours and sessions, **not** in the revenue (the money was
    counted when the voucher was sold — the `:prepaid` allocations are off books, as in the journal). Only the remainder paid by
    card, transfer or cash enters the revenue.
19. **Attribution date** (decision B6): the day the session was settled (its last payment day), else the session's date — as a
    stay is attributed to its settlement, else its departure. Refunds and avoirs of a session reduce its revenue on their own
    date; a refund from the caisse reduces the caisse.
20. **`toCollect`** = what a session still owes — counted in the revenue too since 2026-12-11 (rule 16) (a `due` document, a past session not paid); a no-show (`noShowAt`) with nothing
    paid owes nothing.
21. **Measure** (decision B3): hours booked in the window = outside sessions + stay sessions (`occupancyModel.listRange`), each
    session counted for its length; **occupancy** = hours booked ÷ open hours of the window (opening days and hours of the
    resource × its `quantity`, closed days and establishment closures excluded); **price** = revenue ÷ outside hours sold, in
    €/h; units = number of sessions (outside + stay). Notes: the stay hours (rule 15) and « dont N séances payées par bon ».
22. Caption: « 34 % occupé · 52 €/h ».

### 3.4 Gift vouchers (`gift-vouchers`, next MINOR)

23. One card « Bons cadeaux » (decision B5). Revenue = the vouchers sold, on the day they were collected, at their frozen VAT —
    the exact entries of the plugin's `standaloneSales` (`books.js`: sales and refund avoirs); a voucher « Offert » is no sale.
24. Caisse = a voucher sold in cash kept in the caisse interne (« Caisse interne » of the desk sale, `online-sale-invoices.md`
    rule 7, 2026-12-07): its amount is the card's caisse on the day it was sold, never its revenue, and it counts as a voucher sold;
    a cancellation that gives the cash back takes it out of the caisse on the day it was opened. No such voucher → 0 and no caisse line.
25. Measure: units = vouchers sold; note « dont N utilisés pour une séance » when the bath plugin is live (read through the
    voucher's redemptions, not through the bath's tables). No occupancy, no price per unit. Caption: « 23 bons vendus ».

**Edge cases:**
- No caisse movement in the window → no line under the CA, the tile shows « 0 € », its table « Aucun mouvement en caisse sur
  la période. » (`EmptyState`).
- A stay entirely paid in the caisse → CA 0 €, its whole amount in the caisse (the case behind the request).
- A bath session both stay-linked and paid separately cannot exist (rule 46 of `resource-booking-pricing-and-invoicing.md`).
- Bath plugin live, gift-vouchers off → no voucher card; voucher-paid sessions still count in hours, not in revenue.
- A plugin card with no entry and no activity in the window → shown with 0 € (the operator sees the bath exists); a plugin
  that returns no card → nothing.
- Exercise before the plugin existed → its N-1 is 0 € and the comparison reads « — » (no % over 0), never « +∞ ».

---

## 4. Architecture

### 4.1 Server side (`server/src/`)

| Layer | File | T/C | Responsibility in this change |
|---|---|---|---|
| `server/src/plugins/hourly-resources/` | `server/src/plugins/hourly-resources/financeActivity.js` (C), `server/src/plugins/hourly-resources/index.js`, `server/src/plugins/hourly-resources/manifest.json` (T) | C/T | Rules 14-22; version 1.24.0, `sdk: "^2.60.0"`, French changelog + « Demande le SDK 2.60.0 de GuestFlow. » |

## 5. Data model

See the other half.

## 6. UI / UX

See the other half.

## 7. Test plan

### Server unit tests (one file per subject)
- `server/src/plugins/hourly-resources/tests/hourly-resources-finance-activity.unit.test.js` (14 tests, next to the plugin's other suites) — outside session revenue (document and legacy), stay
  session in hours not revenue, voucher-paid part out of revenue, caisse part, refund, attribution date, occupancy and €/h.

## 8. Out of scope

See the other half.

## 9. Decisions (2026-12-07)

See the other half.

## 10. Implementation progress

- [x] Caisse interne (rules 1-7)
- [x] SDK entry point and core reader (rules 8-13)
- [x] Bath card (rules 14-22)
- [x] Voucher card (rules 23-25)

### Readings made while implementing (2026-12-07)

- **Where the plugin suites live**: next to the plugin (`server/src/plugins/<id>/tests/`), as every plugin suite of the repository, not under `server/src/tests/`.
- **`standaloneSale.refundsOf(saleId)`** (core, additive) lists the money given back on a visit's document with whether it left the books or the caisse interne: it is how the bath reads rule 19 without reaching the core tables.
- **Total above the month's stack** (rule 7): with a caisse segment on top, the month's compact total is drawn above the whole stack (`labelOn: 'cash'`); the tooltip says which part is the caisse.
- **The cash projection** (« Trésorerie de l'exercice ») stays the stays' own, also under « Tout le domaine »; it is hidden for a plugin card selected (no stays, nothing to project).
- **« Tout le domaine » tables**: « Déjà payé » and « À encaisser » list the plugin cards' lines among the stays' (a line with a `link` opens its page), so each table still adds up to its tile.
- **Price per hour** (rule 21) is the card's revenue (net of refunds, extras of the visit included) over the outside hours that were not a no-show, voucher-paid hours included, as written; a month where vouchers carry most sessions therefore reads a low €/h.
- **Review of 2026-12-07 (fresh reviewer), fixed in this PR:** a voucher spent on a stay was counted twice under « Tout le domaine »
  (rule 11b); the detail panel could draw a tile of the previous scope while the dashboard of the new one was loading (it now waits
  for both, and a tile the new scope lacks closes); a session ticked « Payé » before the payment record (`paid = 1`,
  `paymentRecordedAt` NULL) read as owed — it now owes nothing and brings no revenue, its hours count; the caisse's N-1 « as it
  stood » keeps only the movements dated by then (rule 3); a voucher's share given back on a session no longer reads as a caisse
  refund (`refundsOf` returns `prepaid`). The caisse detail cites the fiche by its `reservationNumber`, never its id.
- **A bath session refunded or cancelled**: a refund of a visit's document reduces revenue (or the caisse) on the refund's own day; a cancelled document owes nothing. An unsettled session is attributed to its own day with the money on the books so far.
