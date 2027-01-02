# Fiche payment coverage — the summary says what each payment paid; the banners go

| Field | Value |
|---|---|
| **Status** | Implemented (2026-12-09) |
| **Split with** | `guestFlow`: rules 4, 5, 7-15, 15b |
| **Branch** | `feature/fiche-payment-coverage` |
| **Created** | 2026-12-09 |
| **Author** | Adrien |
| **Related PR** | (link once opened) |
| **Maquette** | `docs/specs/2026-12-09-fiche-payment-coverage.html` |

---

## 1. Context

The top of a fiche stacks `Alert` banners above the cards. On a **session fiche** (bain nordique outside a stay,
`client/src/plugins/hourly-resources/OutsideBookingPage.jsx`) that is invoiced and paid, two of them always show
together and say the money state loudly — the one the operator calls « celle qui dit annulé » is
« Facturée, donc à annuler dans Qonto avant de la modifier. Seule la note reste modifiable. »:

- it repeats, word for word, the line the Finance card's invoice block already draws
  (`BookingInvoiceBlock` → `InvoiceToMake`) — the same information twice on one screen;
- next to it, « Encaissé : CB, 45,00 €, le 12/12. » (green `Alert`) gives the payment of a legacy booking,
  while a payment taken through the sale document is said nowhere near the lines it paid.

Meanwhile the « Résumé tarifaire » lists the lines (session, equipment, options, moments « À l'arrivée » / « En fin de
séance », VAT, total) with only « Déjà payé / Reste à payer » at the bottom. A session can be paid in several goes —
a voucher for the session, card at the door for the towels, cash at the end for a drink — and nothing says which
payment settled which line, although the server already stores it, line by line.

### 1.1 Inventory of the banners at the top of a fiche (2026-12-09, `origin/master` 3b151b3e4)

**Session fiche** — `OutsideBookingPage.jsx` L370-381, above `SeanceCard`:

| # | Component / condition | Text | Introduced by | Proposal |
|---|---|---|---|---|
| S1 | `SavedWarning` — `location.state.savedWarning` after a save whose stored price differs from the preview | « Enregistré à 48,00 € — l'aperçu affichait 45,00 €. » | `resource-supplements-total-server-side` | **Keep** (one-off, money; Q7) |
| S2 | `booking.noShow` | « Client absent : la visite est close. » | `outside-booking-fiche-page` §6 | **Remove** — the bar already shows the « Absent » badge (`cardState`) |
| S3 | `error` (an action failed) | the server's message | `outside-booking-fiche-page` | **Keep** (not a status) |
| S4 | `legacyPayment` = `booking.paid && booking.payment.onTheBooks` (a payment recorded on the booking before the sale document existed) | « Encaissé : CB, 45,00 €, le 12/12. » + « Retirer le paiement » | `resource-booking-pricing-and-invoicing` rule 29, kept by `outside-booking-fiche-page` §10 | **Move into the summary** (green lines + its payment chip); the action moves to the Finance card (Q5) |
| S5 | `booking.frozen` = a Qonto invoice not cancelled | « Facturée, donc à annuler dans Qonto avant de la modifier. Seule la note reste modifiable. » | `resource-booking-pricing-and-invoicing` rules 14-19 | **Remove** (duplicate of the Finance card); a discreet « Facturée » badge in the bar subtitle (Q4) |

Inside the Finance card (not at the top, unchanged): « Facture F-… annulée dans Qonto. Une nouvelle peut être créée. »
(`BookingInvoiceBlock`, cancelled invoice), the invoice outcome error, « Facture en attente », the refunds owed.
They carry an action or a legal fact and stay where the invoice is handled.

**Stay fiche** — `client/src/pages/ReservationPage.jsx` L4449-4529 (no invoice, no « encaissé » banner):

| # | Component / condition | Text | Introduced by | Proposal |
|---|---|---|---|---|
| R1 | `Slot reservation.banners` — the intake plugins (`booking-intake`, `gites-de-france-intake`, `airbnb-intake`) | « Rempli depuis le mail… », sender not verified, rent to choose, error | `platforms/*-intake` §4.1 | Keep — one-off, closable, carries choices |
| R2 | `isSupersededReservation` | « Doublon de la réservation n° … » + « Rétablir » | `planning/calendar-property-parity` | Keep — action |
| R3 | admin, `form.bookingConflictAt`, open fiche | « Ces dates chevauchent une autre réservation. » + « Écarter comme doublon » | `reservations/edit-reservation-blocked-by-overlap` | Keep — action (the bar also shows `ReservationConflictBadge`) |
| R4 | `isReservationLocked` | `LOCKED_FICHE_BANNER` / `MID_STAY_EXTRAS_BANNER` + « Déverrouiller cette fiche » | `reservations/admin-unlock-past-reservations` | Kept — a later candidate: a « Verrouillée » badge + the action in the bar |
| R5 | `rereadFailed` | « Fiche non relue après la vente. » + retry | `payments/reservation-payment-ledger` | Keep — error with retry |
| R6 | `pastUnlocked` | `UNLOCKED_FICHE_BANNER` / `UNLOCKED_NEW_FICHE_BANNER` | `reservations/admin-unlock-past-reservations` | Keep |
| R7 | `pastNewReservation && isAdmin` | « L'arrivée est dans le passé… » + « Déverrouiller cette fiche » | `reservations/admin-unlock-past-reservations` | Keep |

The stay's cancelled state is already a chip in the bar (« Annulée le 03/12 », red) — not a banner.

## 2. Goal

On an invoiced, paid fiche, the operator reads the money state in the summary itself: each line a payment settled is
tinted green, and each payment can be picked to see exactly which lines it paid. The top of the fiche no longer
shouts « facturée » or « encaissé ».

## 3. Functional rules

1. Banners S2 (« Client absent… »), S4 (« Encaissé : … ») and S5 (« Facturée, donc à annuler… ») are removed from
   the top of the session fiche. S1 and S3 stay.
2. An invoiced booking (`booking.frozen`) shows a neutral `StatusBadge` « Facturée » in the `PageActionBar`
   subtitle, after the card-state badge. Its tooltip (and `aria-label`) is « Facture F-2026-0042 · à annuler dans
   Qonto pour modifier la séance » — the number is the server's `booking.invoice.number`; without one, « Facturée ·
   à annuler dans Qonto pour modifier la séance ». A cancelled invoice shows no badge (the Finance card says it).
3. The legacy payment's « Retirer le paiement » (S4) moves to the Finance card, on the row of that payment, with its
   existing confirmation. Its availability is the server's (`editable`, not invoiced) — unchanged.

**Coverage in the summary**

6. A legacy booking payment (S4: `booking.payment.onTheBooks`, no sale payment) is one entry
   `{ paymentKey: 'booking', label: booking.payment.label, paidAt: booking.payment.paidAt, amountCents }` on the lines
   it paid (the `paidElsewhere` lines of the document, rule 34 of the outside-visit spec).
## 4. Architecture

### 4.1 Server side (`server/src/`)

| Layer | File | T/C | Responsibility in this change |
|---|---|---|---|
| plugin model | `server/src/plugins/hourly-resources/summaryFigures.js` | T | Accepts `coverage` (from `paymentCoverage`) and attaches it to `session`, `equipment`, `options[]`, `buckets[].lines[]`; adds `payments` |
| plugin model | `server/src/plugins/hourly-resources/ficheModel.js` | T | `summaryOf` passes `paidByOf(saleId)` and the legacy booking payment (rule 6) |
| plugin model | `server/src/plugins/hourly-resources/draftSummary.js` | T | `coverage: null`, `payments: []` on a draft (rule 11) |
| plugin model | `server/src/plugins/hourly-resources/visitBuckets.js` | T | Bucket lines carry `ref` next to `lineId`, so coverage maps a bucket line without a second lookup |

### 4.2 Client side (`client/src/`)

| Layer | File | T/C | Responsibility in this change |
|---|---|---|---|
| plugin page | `client/src/plugins/hourly-resources/OutsideBookingPage.jsx` | T | Removes S2, S4, S5; adds the « Facturée » badge (rule 2) |
| plugin component | `client/src/plugins/hourly-resources/ResourceBookingMoney.jsx` | T | `SessionSummary` / `BucketGroup` wrap each line in `CoverageFrame`; chips under « Reste à payer »; `FinanceCard` gets the legacy payment row (`data-testid="legacy-payment"`: « CB · 04/03 · 60,00 € ») with « Retirer le paiement » (rule 3) |

## 5. Data model

See the other half.

## 6. UI / UX

See the other half.

## 7. Test plan

### Server unit tests (one file per subject)

- [x] (6 + 4) `server/src/plugins/hourly-resources/tests/fiche-payment-coverage.summary.unit.test.js` and `…voucher.unit.test.js` — rules 4-6, 9-11 on
      `pageOf`: voucher + card at the door; legacy booking payment (`paymentKey: 'booking'`); draft → `null`; bucket lines carry `ref` and `coverage`.

### Client tests (one file per subject)
- [x] (8) `client/src/plugins/hourly-resources/__tests__/OutsideBookingPage.top-banners.test.jsx` — rules 1-3: no S2/S4/S5,
      « Facturée » badge + tooltip, « Retirer le paiement » in the Finance card.
- [x] (4) `client/src/plugins/hourly-resources/__tests__/OutsideBookingPage.payment-coverage.test.jsx` — rule 11: dirty fiche hides coverage and chips.
- [x] (2) `client/src/plugins/hourly-resources/__tests__/OutsideBookingPage.sale-paid-invoice.test.jsx` — rule 3: a session paid by its sale still offers « Créer la facture » (also after a cancelled invoice).

## 7bis. Implementation notes (2026-12-09)

Deviations forced by the code, none touching the decisions of §9:

- **The selection lives in `SummaryCard`**, not in `PaymentCoverageChips`: the lines are drawn before the chips, so the chips cannot be the context's provider. A payment that disappears from the list (taken back, fiche re-read) clears the selection.
- **Line keys.** `coverage.lineId` / `summary.payments[].lineIds` use the line's id; a line with no id (the session paid on the booking, all stay lines — three tables share ids) is named by its ref (`line:reservation_options:5`).
- **Stay labels.** `payment_allocations` of a stay carry no method: a bucket payment reads « Acompte », « Solde », « Complément d’arrivée », « Complément de fin de séjour », a note « Note du séjour », an installment « Échéance », a settlement the methods of its tenders (« CB », « Espèces + CB »); a payment filed on no line keeps that name and carries `scope` « Séjour entier » (« Taxe de séjour » when only the tourist-tax line holds it); installments read « Échéance N » (their `number`) when the plan has several. The tourist-tax line carries no coverage (its row has several shapes); its money stays in the chips.
- **Legacy booking payment** (rule 6): the entry `booking` is added for any payment recorded on the booking, a caisse-interne one included (its label says « (caisse interne) »); only « Retirer le paiement » stays limited to `onTheBooks`.
- **The stay fiche shows the LIVE quote unless the stored money drifted** (`storedDrift`), so the coverage is attached to both: `buildStoredSummary` (stored mode) and `attachLiveCoverage` on the `calculate-price` answer of a stored stay (lines matched to their `lineRef` by `lineRefsByKey`), and `PricingSummary` draws it when `mode === 'stored'` or `showCoverage` (the page passes `!showLiveMoney && !isDirty`: nothing edited, locked fiche included). A line the quote cannot match to a stored line has none.
- **« Créer la facture »** (rule 3) depends on the sale's payment (`paid` and `onTheBooks`), never on the `booking` entry; only the **« Retirer le paiement » row** shows only when the server lists the entry `booking` in `summary.payments`: a payment of the sale document is the sale's, never taken back from there.
- **Chip text** is « label · dd/mm · amount » (the maquette's), not « label » alone.
- **Server tests** are split in two plugin files because the voucher fixture (`outsideBookingFixture`) and the fiche fixture (`ficheFixture`) cannot share a process: `fiche-payment-coverage.voucher.unit.test.js` (voucher + card) and `fiche-payment-coverage.summary.unit.test.js` (legacy booking payment, partial, offered, draft).
- « Facturée, donc à annuler… » still reads inside the Finance card (the invoice block's own line, kept): only the copy at the top is gone.

## 8. Out of scope

See the other half.

## 9. Open questions

See the other half.
