# Product API contract

## Entity

| Field | Rule |
|---|---|
| id | API-generated UUID |
| name | Required, trimmed, 2–100 characters |
| description | Optional string, up to 1,000 characters |
| price | Required finite number greater than or equal to zero |
| stock | Required non-negative integer |
| categoryId | Required ID of an existing category |
| createdAt, updatedAt | API-generated ISO 8601 timestamps |

Unknown fields and invalid types are rejected. Product deletion is blocked while any cart or order references it.

## Routes

| Method | Path | Success |
|---|---|---|
| GET | /api/products | 200 with { data: Product[] }. Optional categoryId filter |
| GET | /api/products/:id | 200 with { data: Product } |
| POST | /api/products | 201 with created product |
| PUT | /api/products/:id | 200 with full replacement |
| PATCH | /api/products/:id | 200 with supplied fields updated |
| DELETE | /api/products/:id | 204 with empty body |

Validation errors return 400 VALIDATION_ERROR. Missing products return 404 PRODUCT_NOT_FOUND. A missing category returns CATEGORY_NOT_FOUND. Referenced products return 409 PRODUCT_IN_USE.
