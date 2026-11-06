# Billing

Mexico billing for QRVeo: Stripe Checkout, PaymentOrder, package fulfillment.

## Language

**Source**:
The Stripe metadata value that marks an object as belonging to QRVeo Mexico billing. Always `cuplayer-mexico-billing`.
_Avoid_: cuplayer, app, 产品归属字段

**CheckoutSession**:
The Stripe Checkout Session created when a user starts an upgrade payment. Webhook filtering reads `metadata.source` on this object.
_Avoid_: 回调信封, 支付页

**PaymentOrder**:
The local payment record. Fulfillment happens only when one exists for the CheckoutSession.
_Avoid_: 订单 (when it could mean a catalog package)

**Fulfillment**:
Applying a paid PaymentOrder onto the user's packagetype and traffic/expiration.
_Avoid_: 开通, 升级成功

**Webhook**:
A Stripe event POSTed to `/billing/webhook/stripe`. Multiple endpoint URLs on one Stripe account still receive all subscribed event types.
_Avoid_: 回调 (when it means the browser success_url)

**Reconcile**:
The logged-in path that retrieves CheckoutSessions from Stripe and fulfills pending PaymentOrders after the user returns to the console.
