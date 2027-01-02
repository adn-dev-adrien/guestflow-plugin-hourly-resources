# One row per payment, its colour is its status

| Field | Value |
|---|---|
| **Status** | Implemented |
| **Split with** | `guestFlow`: rules 1, 6-12, 14-18 |
| **Branch** | `feature/payment-row-status` |
| **Created** | 2026-12-28 |
| **Author** | Adrien |
| **Related PR** | (link once opened) |

Amends: `specs/payments/reservation-payment-ledger.md` (row states), `specs/resources/outside-booking-fiche-page.md` rules 30 and 36,
`specs/accounting/qonto-bank-reconciliation.md` rules 25–27 and 33. Summary for decision: `docs/specs/payment-row-status.html`.

---

## 1. Context

The « Paiements » block of a fiche tells the same money twice, and in green both times.

- **Session fiche (nordic bath, any hourly resource).** `buildVisitLedger` returns `rows` (one per bucket: « Séance »,
  « Complément d'arrivée », « Complément de fin de séance ») **and** `payments` (one « Paiement du 26/12 » per money
  movement, with « Modifier » and the « À rapprocher / Rapproché » badge). `ResourceBookingMoney` draws them one under the
  other. A 50 € session paid by card reads « Séance 50 € Perçu » then « Paiement du 26/12 50 € Perçu le 26/12 · CB » —
  two green lines for one payment, and the bank state sits in a small badge under the second one.
- **Stay fiche.** `reservationLedger` already gives one row per due (acompte, solde, échéance n/N, complément, caution),
  but a row turns green « Perçu » the moment it is marked, whether the money reached the account or not. Whether it did
  is told again, line by line, by the « Rapprochement bancaire » card under the ledger (online-payment plugin,
  `ReservationReconciliationCard`) — a second list of the same échéances.

The operator who opens a fiche to check « is this paid? » has to read two lists and match them by amount.

## 2. Goal

One line per payment. Its colour says where the money is: still to collect, late, collected but not yet seen on the
bank account, or done.

## 3. Functional rules

### One line per payment

2. Session fiche: the separate payment rows (`ledger.payments`) disappear. Each payment is drawn on the bucket row it
   settled, in the order SETTLEMENT already files it (sale order). One payment that settles a bucket exactly → that
   bucket's row carries it (the common case: « Encaisser » is pressed on a bucket row). What a payment received beyond the
   shares it filed on the buckets (a bucket lowered after it was paid) is a « Trop-perçu » row (warning, « À rembourser »,
   the payment's source and day in its detail): the rows always add up to what was received.
3. A payment that settles **several buckets at once** (« Encaisser » on a complement while the Séance was still owed)
   → the buckets it fully settled merge into **one row**, labelled with the buckets joined by « + »
   (« Séance + complément d'arrivée », amount = the payment). _(Q1, resolved.)_
4. A bucket paid **in several payments**, or **in part** → one row per payment received for it (label = the bucket,
   amount = the share that payment brought), then one row « <bucket> — reste » with the amount still owed and
   « Encaisser ». A due is never shown twice at the same amount.
5. The « Montant ajusté » pencil stays on the bucket's row (rule 37 of the outside-booking spec) while the bucket is one
   row; on a split or merged row the amount is frozen (« Montant figé : réparti sur plusieurs paiements »), the pencil
   coming back once a single row holds the bucket again.

### The reconciliation card of a stay

13. Under a stay's ledger, the « Rapprochement bancaire » card no longer repeats the échéances: it shows **only what asks
    for an action** — a proposal to confirm or set aside, a gap to resolve, a credit to link, a penalty to declare — with
    the same buttons as today. When nothing asks for an action, the card is not drawn — except while a collected due is
    still awaited by the bank, or the last read failed: the card then holds only its footer (« Un virement manque… » /
    « Rattacher des virements ») and the read error. « Défaire » of a reconciled line is not on the fiche (it stays on the
    « Rapprochement bancaire » page). _(Q2, resolved.)_
## 4. Architecture

See the other half.

## 5. Data model

See the other half.

## 6. UI / UX

See the other half.

## 7. Test plan

- Server unit (7) — `server/src/plugins/hourly-resources/tests/visitLedger.paymentOnRow.unit.test.js`: one payment = one row; payment over two buckets
  merged; bucket in two payments + reste; partial payment; awaited / done / cash tones; closing line words; sources named (rule 15); cancelled sale.
  The existing `outside-booking-fiche-page.*` and `cheque-planned-bank-date.visit` suites read `ledger.rows` instead of `ledger.payments`.

## 8. Out of scope

See the other half.

## 9. Open questions

See the other half.
