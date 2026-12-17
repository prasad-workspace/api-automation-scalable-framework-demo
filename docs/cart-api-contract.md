# Cart API contract

## Entity

| Field | Rule |
|---|---|
| id | API-generated UUID |
| userId | Required ID of an existing user |
| items | Required non-empty array of { productId, quantity } |
| productId | Must identify an existing product. Each product appears once |
| quantity | Positive integer no greater than current product stock |
| createdAt, updatedAt | API-generated ISO 8601 timestamps |

Unknown fields, duplicate product lines and invalid values are rejected. Replacing or patching items revalidates product existence and stock.

## Routes

| Method | Path | Success |
|---|---|---|
| GET | /api/carts | 200 with { data: Cart[], pagination } |
| GET | /api/carts/:id | 200 with { data: Cart } |
| POST | /api/carts | 201 with created cart |
| PUT | /api/carts/:id | 200 with full replacement |
| PATCH | /api/carts/:id | 200 with supplied fields updated |
| DELETE | /api/carts/:id | 204 with empty body |

Invalid cart data returns 400 VALIDATION_ERROR. Missing users return USER_NOT_FOUND. Missing products return PRODUCT_NOT_FOUND. Quantities above stock return 409 INSUFFICIENT_STOCK. Missing carts return 404 CART_NOT_FOUND.

Collection routes accept `page` and `limit`. `page` defaults to 1; `limit` defaults to 5 and accepts
values from 5 through 7. Responses include `pagination: { page, limit, total, totalPages }`; the
final page may contain fewer items. Invalid pagination values return 400 VALIDATION_ERROR.
