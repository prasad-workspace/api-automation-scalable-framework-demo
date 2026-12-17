# Order API contract

## Entity

An order contains an API-generated UUID, user ID, item snapshots, calculated total, status, and API timestamps. Item snapshots record product ID, name, quantity, unit price, and line total.

Orders are created from a non-empty cart. The API calculates the total and reserves stock at creation. Orders start in pending status. Only pending orders may transition to confirmed or cancelled. Cancelling or deleting a pending order restores reserved stock. Orders cannot be edited after confirmation or cancellation.

## Routes

| Method | Path | Success |
|---|---|---|
| GET | /api/orders | 200 with { data: Order[], pagination } |
| GET | /api/orders/:id | 200 with { data: Order } |
| POST | /api/orders | 201 with created order. Body: { cartId } |
| PUT | /api/orders/:id | 200 after setting status. Body requires status |
| PATCH | /api/orders/:id | 200 after setting status |
| DELETE | /api/orders/:id | 204 for a pending order |

An empty cart returns 400 EMPTY_CART. A cart that does not exist returns 404 CART_NOT_FOUND. The public Cart API currently requires non-empty items and has no operation that clears all items, so the empty-cart response is not reachable through the public API and is intentionally excluded from end-to-end automation. This is a testability gap until the public Cart API can produce an empty cart.

Insufficient stock returns 409 INSUFFICIENT_STOCK. Invalid transitions return 409 INVALID_ORDER_TRANSITION. Only pending orders can be deleted; deleting a confirmed or cancelled order returns 409 ORDER_NOT_CANCELLABLE. Missing orders return 404 ORDER_NOT_FOUND.

Collection routes accept `page` and `limit`. `page` defaults to 1; `limit` defaults to 5 and accepts
values from 5 through 7. Responses include `pagination: { page, limit, total, totalPages }`; the
final page may contain fewer items. Invalid pagination values return 400 VALIDATION_ERROR.
