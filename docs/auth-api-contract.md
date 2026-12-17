# Authentication API Contract

This API uses deterministic mock bearer tokens for local API automation. It does not sign or cryptographically validate JWTs.

## Login

`POST /api/auth/login` is public and accepts JSON credentials:

```json
{
  "email": "api.tester@example.test",
  "password": "TestPassword123!"
}
```

Valid credentials return `200`:

```json
{
  "data": {
    "accessToken": "valid-jwt",
    "tokenType": "Bearer"
  }
}
```

Missing credentials return `400 VALIDATION_ERROR`; incorrect credentials return `401 INVALID_CREDENTIALS`.

## Protected resources

Send the returned token as `Authorization: Bearer valid-jwt`. All `/api` resource routes require it, except `POST /api/users`, which remains public. `/health` and the login route are also public.

Missing, malformed, invalid, and expired tokens return `401` with:

```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "A valid bearer token is required."
  }
}
```

The server sends `WWW-Authenticate: Bearer` for missing credentials and `WWW-Authenticate: Bearer error="invalid_token"` for invalid or expired tokens. The automation workbook uses `invalid-jwt` and `expired-jwt` as deterministic rejected tokens.
