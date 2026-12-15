# User API Automation Framework

This project contains an Express API and Playwright API automation. Server code lives in the root-level server folder and is organized by entity under server/modules.

## User entity

See [User API contract](docs/user-api-contract.md) for fields, validation boundaries, routes and error codes.

## Server layout

```text
server/
  app.ts
  index.ts
  errors/
    api-error.ts
  modules/
    users/
      users.routes.ts
      users.store.ts
    categories/
      categories.routes.ts
      categories.store.ts
    products/
      products.routes.ts
      products.store.ts
    carts/
      carts.routes.ts
      carts.store.ts
    orders/
      orders.routes.ts
      orders.store.ts
```

Each entity module owns its routes and data rules. The app wires shared stores so cross-entity checks use the same in-memory data.

## API contracts

- [Users](docs/user-api-contract.md)
- [Categories](docs/category-api-contract.md)
- [Products](docs/product-api-contract.md)
- [Carts](docs/cart-api-contract.md)
- [Orders](docs/order-api-contract.md)

The API includes five entity modules: users, categories, products, carts, and orders. Product creation requires an existing category. Carts require existing users and products. Orders are created from carts and reserve product stock.

## Run

Use Node.js 20 or later and run `npm ci`.

| Command | Purpose |
|---|---|
| `npm run start:api` | Start server on port 3000 |
| `npm run dev:api` | Restart server when TypeScript files change |
| `npm run typecheck` | Check TypeScript |
| `npm run test:users` | Start server automatically and run Excel-driven user API tests |

Set `API_PORT` to change the server port. The data store is in memory and resets when the server stops.

User cases use `name`, `email`, and `role` request fields. The operation sheets cover create,
read, update, partial update, delete, validation failures, duplicate emails, and invalid IDs.
Each mutating spec creates its own user data so it does not depend on fixed records.
