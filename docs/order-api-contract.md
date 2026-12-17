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

An empty or missing cart returns 400 EMPTY_CART. Insufficient stock returns 409 INSUFFICIENT_STOCK. Invalid transitions return 409 INVALID_ORDER_TRANSITION. Only pending orders can be deleted, otherwise 409 ORDER_NOT_CANCELLABLE. Missing carts and orders return 404.

Collection routes accept `page` and `limit`. `page` defaults to 1; `limit` defaults to 5 and accepts
values from 5 through 7. Responses include `pagination: { page, limit, total, totalPages }`; the
final page may contain fewer items. Invalid pagination values return 400 VALIDATION_ERROR.
