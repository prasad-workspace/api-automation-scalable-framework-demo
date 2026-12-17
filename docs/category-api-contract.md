# Category API contract

## Entity

| Field | Rule |
|---|---|
| id | API-generated UUID |
| name | Required, trimmed, 2–60 characters, unique ignoring case |
| description | Optional string, up to 300 characters |
| createdAt, updatedAt | API-generated ISO 8601 timestamps |

Unknown fields and invalid types are rejected. A category referenced by a product cannot be deleted.

## Routes

| Method | Path | Success |
|---|---|---|
| GET | /api/categories | 200 with { data: Category[], pagination } |
| GET | /api/categories/:id | 200 with { data: Category } |
| POST | /api/categories | 201 with created category |
| PUT | /api/categories/:id | 200 with replaced name and optional description |
| PATCH | /api/categories/:id | 200 with supplied fields updated |
| DELETE | /api/categories/:id | 204 with empty body |

Errors use { error: { code, message, fields? } }. Validation failures return 400, missing categories return 404 CATEGORY_NOT_FOUND, duplicate names return 409 CATEGORY_NAME_EXISTS, and referenced categories return 409 CATEGORY_IN_USE.

Collection routes accept `page` and `limit`. `page` defaults to 1; `limit` defaults to 5 and accepts
values from 5 through 7. Responses include `pagination: { page, limit, total, totalPages }`. The
final page may contain fewer items. Invalid pagination values return 400 VALIDATION_ERROR.
