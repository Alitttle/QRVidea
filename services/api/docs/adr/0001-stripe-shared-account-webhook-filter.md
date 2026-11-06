# Filter shared-account Stripe webhooks by Source metadata

This service shares a Stripe account with another product. Multiple webhook URLs still receive every `checkout.session.*` event, so we stamp CheckoutSession and Subscription metadata with `source=cuplayer-mexico-billing` and ignore foreign events with HTTP 200.

Missing local PaymentOrders are acknowledged with a warning instead of 5xx, so Stripe does not retry events from another environment. Users returning to the console still fulfill via Reconcile. Stripe Customer reuse by email is unchanged and remains a known constraint.
