# Specs — index

The specs of what this repository does: the spec answers *why*, the code answers *what*. Paths and method are those of
GuestFlow ([specs/README.md](https://github.com/adn-dev-adrien/guestFlow/blob/master/specs/README.md)); a spec cited but absent here is one of GuestFlow.
Paths `server/src/plugins/…` and `client/src/plugins/…` are where GuestFlow lays this repository.

## accounting

- `finance-internal-cash-and-plugin-activity` — on the Suivi financier, the caisse interne next to the revenue (never inside it) and the plugins' activity (nordic bath, gift vouchers) as cards beside the logements through `ctx.financeActivity`. Code: `server/src/domains/finance/utils/internalCash.js`, `server/src/plugins/hostSupport/pluginFinanceActivity.js`, `server/src/domains/finance/models/financeDashboardModel.js`, `client/src/pages/FinancePage.jsx`.

## emails

- `stay-confirmation-calendar-invitation` — the stay confirmation carries a calendar invitation (one block arrival → departure); the stay « Annulation » and a new « Annulation de séance » mail cancel the event; one generic ICS builder shared by sessions and stays. Code: `server/src/shared/calendarInvitation.js`, `server/src/domains/reservations/utils/stayInvitation.js`, `server/src/domains/reservations/utils/sessionInvitation.js`.

## payments

- `fiche-payment-coverage` — (Draft) the fiche summary tints each line a payment settled and lets the operator pick a payment to see its lines; the « Facturée » / « Encaissé » banners leave the top of the session fiche. Code: `server/src/domains/pricing/utils/paymentCoverage.js`, `client/src/components/fiche/PaymentCoverageChips.jsx`.
- `payment-row-status` — one row per payment on a fiche's « Paiements » (a session's payment rows folded onto their bucket), the row's colour is its status: à percevoir, en retard, perçu attendu en banque, rapproché; the stay's reconciliation card keeps only what asks for an action. Code: `server/src/plugins/hourly-resources/visitLedger.js`, `server/src/domains/payments/utils/pluginLedgerTranches.js`, `server/src/plugins/online-payment/reconciliation/controller.js`, `client/src/components/LedgerList.jsx`.

## planning

- `dashboard-events-fiche-and-sas` — (Draft) on the home, a tile opens the fiche and a separate button runs the SAS (reception: button only); a departure is sent once its arrival is done; compact bath tile. Code: `server/src/domains/calendar/controllers/planningController.js`, `client/src/components/SasLaunchButton.jsx`.

## pricing

- `hourly-absences` — an absence entered by date and hour beside the closures: refuses customers' bath sessions during it or to be lit during it, keeps the stay shop open with its reopening announced and no delivery meanwhile; nights, iCal and voucher sales untouched. Code: `server/src/domains/calendar/models/operatorAbsencesModel.js`, `server/src/plugins/hourly-resources/availability.js`, `client/src/pages/EstablishmentClosuresPage.jsx`.

## resources

- `resource-hourly-scheduling` — Sessions scheduled from the fiche with start/end times, time-banded pricing (day/evening), 30-min steps, first hour whole. Code: `server/src/plugins/hourly-resources/hourlyPricing.js`, `server/src/plugins/hourly-resources/schedulingModel.js`.
- `hourly-resource-quantity-and-sas-scheduling` — Hourly resources sold by the hour never vanish from the quote; scheduled in the arrival SAS « Planifier » step; heat-up and free minutes rules. Code: `server/src/plugins/hourly-resources/scheduler.js`, ~~`client/src/plugins/hourly-resources/SasResourceSchedulingPage.jsx`~~.
- `resource-supplements-total-server-side` — Booking-dialog price and SAS evening supplement are computed by the server. Code: `server/src/plugins/hourly-resources/sessionQuote.js`, `client/src/plugins/hourly-resources/useResourceBookingPreview.js`.
- `resource-booking-pricing-and-invoicing` — Resource bookings outside a stay: priced like a fiche, offered time, Qonto invoice and accounting journal. Code: `server/src/plugins/hourly-resources/bookingPricing.js`, `server/src/plugins/hourly-resources/invoicing.js`, ~~`client/src/plugins/hourly-resources/ResourceBookingDialog.jsx`~~.
- `resource-ignition-task` — A « démarrer » Planning task the day before for a resource needing heat-up when a morning session exists. Code: `server/src/plugins/hourly-resources/availability.js`, `client/src/plugins/hourly-resources/planningTasks.js`.
- `per-person-equipment` — An hourly resource can name an equipment per person (the bath's bathrobe): an outside party pays it beyond the included people (its own « Personne supplémentaire » line; the offer names the people the price covers, rule 35), a voucher is sold for a number of people, a visit's people move its price, a hosted session carries a count that becomes one option line of the stay. Code: `server/src/plugins/hourly-resources/equipment.js`, `server/src/domains/reservations/utils/sessionEquipment.js`, `client/src/plugins/hourly-resources/PeopleField.jsx`.
- `outside-booking-fiche-page` — An outside booking has one full-page fiche shaped like a stay's reservation fiche, opened from anywhere with `?from=` and closed back there; its mini SAS is reached like a stay's SAS (card icon, reception day lock, « Arrivées du jour »). Code: `client/src/plugins/hourly-resources/OutsideBookingPage.jsx`, `client/src/plugins/hourly-resources/PlanningResourceCard.jsx`.
- `outside-booking-client-record` — An outside booking always points to a client record with an e-mail (sessions dated today or later), shown by the stay's client card; the site, « Mon bain » and vouchers find or make the client by e-mail; visitors already stored get one by migration; every client write is traced in a client history readable at the bottom of « Modifier le client ». Code: `server/src/plugins/hourly-resources/bookingsModel.js`, `server/src/domains/clients/models/clientsModel.js`, `client/src/plugins/hourly-resources/ResourceBookingForm.jsx`.
- `resource-advised-ignition` — An optional « Allumage conseillé » (`ignitionLeadMinutes`, empty = the heat-up) sets when the « Allumer » push and the planning's ignition card come, while « Montée en chauffe » stays the minimum that opens cold slots; a push whose moment has passed leaves at the next pass; the thermal durations are typed in hours + minutes (0-24 h, refused out of bounds). Code: `server/src/plugins/hourly-resources/ignition.js`, `server/src/plugins/hourly-resources/sessionPushRunner.js`, `client/src/components/DurationField.jsx`.
- `resource-ignition-and-session-push` — The `hourly-resources` plugin pushes « Allumer <ressource> à HH:MM » at the moment a resource must be lit (from 08:00 at that moment, else the evening before at a settable time, default 20:00) and « <ressource> HH:MM » at the start of every session, stay or outside, once, never caught up after a restart; both go through the one scheduled-push pass shared with the lodging arrival / departure and the breakfast.
- `session-booking-billing-address` — the site's session booking form asks the billing address (street, postcode, city, country) whenever something is paid; it goes to the client record and the country to Qonto; cities suggested from a French postcode (also on the voucher form). Code: `integrations/wordpress/guestflow-booking/blocks/session-booking/view.js`, `server/src/plugins/hourly-resources/publicSessionService.js`, `server/src/shared/billingAddress.js`.

## sas

- `outside-booking-sas` — mini SAS for an outside client's session: extras, offered lines, several payments, amount left, all computed by the server. Code: `client/src/plugins/hourly-resources/OutsideBookingPage.jsx`, `server/src/plugins/hourly-resources/controller.js`.

## site

- `site-outside-resource-booking` — « Réserver une séance » page: book an hourly resource outside a stay, paid online or with a gift voucher (recap before a slot, voucher prefills the form, options grouped by category), shared `online-sales` push channel. Code: `server/src/plugins/hourly-resources/publicSessionService.js`, `integrations/wordpress/guestflow-booking/blocks/session-booking`.
