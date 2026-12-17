import type { APIRequestContext, TestInfo } from '@playwright/test';
import { ApiLogWriter } from '../utils/api-log-writer';
import { AuthClient } from './auth.client';
import type { BaseClientConfig } from './base.client';
import { CartsClient } from './carts.client';
import { CategoriesClient } from './categories.client';
import { OrdersClient } from './orders.client';
import { ProductsClient } from './products.client';
import { UsersClient } from './users.client';

export class ClientManager {
  private readonly clients = new Map<Function, object>();
  private readonly clientConfig: BaseClientConfig;

  constructor(request: APIRequestContext, testInfo: TestInfo, baseURL: string) {
    this.clientConfig = {
      request,
      testInfo,
      baseURL,
      logWriter: new ApiLogWriter(testInfo),
    };
  }

  get authClient(): AuthClient {
    return this.resolve(AuthClient);
  }

  get userClient(): UsersClient {
    return this.resolve(UsersClient);
  }

  get categoryClient(): CategoriesClient {
    return this.resolve(CategoriesClient);
  }

  get productClient(): ProductsClient {
    return this.resolve(ProductsClient);
  }

  get cartClient(): CartsClient {
    return this.resolve(CartsClient);
  }

  get orderClient(): OrdersClient {
    return this.resolve(OrdersClient);
  }

  private resolve<T extends object>(ClientType: new (config: BaseClientConfig) => T): T {
    const cachedClient = this.clients.get(ClientType);
    if (cachedClient) return cachedClient as T;

    const client = new ClientType(this.clientConfig);
    this.clients.set(ClientType, client);
    return client;
  }
}
