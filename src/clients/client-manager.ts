import type { APIRequestContext } from '@playwright/test';
import { CartsClient } from './carts.client';
import { CategoriesClient } from './categories.client';
import { OrdersClient } from './orders.client';
import { ProductsClient } from './products.client';
import { UsersClient } from './users.client';

export class ClientManager {
  readonly userClient: UsersClient;
  readonly categoryClient: CategoriesClient;
  readonly productClient: ProductsClient;
  readonly cartClient: CartsClient;
  readonly orderClient: OrdersClient;

  constructor(request: APIRequestContext) {
    this.userClient = new UsersClient(request);
    this.categoryClient = new CategoriesClient(request);
    this.productClient = new ProductsClient(request);
    this.cartClient = new CartsClient(request);
    this.orderClient = new OrdersClient(request);
  }
}
