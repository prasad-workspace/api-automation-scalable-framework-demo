import express, { type ErrorRequestHandler } from 'express';
import { ApiError } from './errors/api-error';
import { requireMockBearerToken } from './auth/auth.middleware';
import { createAuthRouter } from './auth/auth.routes';
import { createUsersRouter } from './modules/users/users.routes';
import { UsersStore } from './modules/users/users.store';
import { CategoriesStore } from './modules/categories/categories.store';
import { createCategoriesRouter } from './modules/categories/categories.routes';
import { ProductsStore } from './modules/products/products.store';
import { createProductsRouter } from './modules/products/products.routes';
import { CartsStore } from './modules/carts/carts.store';
import { createCartsRouter } from './modules/carts/carts.routes';
import { OrdersStore } from './modules/orders/orders.store';
import { createOrdersRouter } from './modules/orders/orders.routes';

export function createApp() {
  const app = express();
  const users = new UsersStore();
  let products: ProductsStore;
  let carts: CartsStore;
  let orders: OrdersStore;
  const categories = new CategoriesStore(id => products?.hasCategory(id) ?? false);
  products = new ProductsStore(categories, id => carts?.hasProduct(id) || orders?.hasProduct(id));
  carts = new CartsStore(users, products);
  orders = new OrdersStore(carts, products);

  app.get('/health', (_request, response) => response.json({ status: 'ok' }));

  app.use('/api', requireMockBearerToken);
  app.use('/api', (request, response, next) => {
    if (['POST', 'PUT', 'PATCH'].includes(request.method) && !request.is('application/json')) {
      response.status(415).json({
        error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Content-Type must be application/json.' },
      });
      return;
    }
    next();
  });
  app.use(express.json({ limit: '16kb' }));

  app.use('/api/auth', createAuthRouter());
  app.use('/api/users', createUsersRouter(users));
  app.use('/api/categories', createCategoriesRouter(categories));
  app.use('/api/products', createProductsRouter(products));
  app.use('/api/carts', createCartsRouter(carts));
  app.use('/api/orders', createOrdersRouter(orders));

  app.use((_request, response) => {
    response.status(404).json({
      error: { code: 'ROUTE_NOT_FOUND', message: 'The requested route was not found.' },
    });
  });

  const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
    if (error instanceof SyntaxError) {
      response.status(400).json({
        error: { code: 'MALFORMED_JSON', message: 'Request body contains invalid JSON.' },
      });
      return;
    }
    if (error instanceof ApiError) {
      response.status(error.status).json({
        error: { code: error.code, message: error.message, ...(error.fields && { fields: error.fields }) },
      });
      return;
    }
    response.status(500).json({
      error: { code: 'INTERNAL_ERROR', message: 'An unexpected server error occurred.' },
    });
  };
  app.use(errorHandler);

  return app;
}
