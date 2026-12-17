import type { APIRequestContext } from '@playwright/test';
import type { RequestHeaders } from '../../shared/mock-auth';
import { AuthClient } from './auth.client';
import { CartsClient } from './carts.client';
import { CategoriesClient } from './categories.client';
import { OrdersClient } from './orders.client';
import { ProductsClient } from './products.client';
import { UsersClient } from './users.client';

export class ClientManager {
  readonly authClient: AuthClient;
  readonly userClient: UsersClient;
  readonly categoryClient: CategoriesClient;
  readonly productClient: ProductsClient;
  readonly cartClient: CartsClient;
  readonly orderClient: OrdersClient;
  private headers: RequestHeaders = {};

  constructor(request: APIRequestContext) {
    const getHeaders = () => this.headers;
    this.authClient = new AuthClient(request, getHeaders);
    this.userClient = new UsersClient(request, getHeaders);
    this.categoryClient = new CategoriesClient(request, getHeaders);
    this.productClient = new ProductsClient(request, getHeaders);
    this.cartClient = new CartsClient(request, getHeaders);
    this.orderClient = new OrdersClient(request, getHeaders);
  }

  setHeaders(headers: RequestHeaders) {
    this.headers = { ...headers };
  }

  getHeaders() {
    return { ...this.headers };
  }
}
