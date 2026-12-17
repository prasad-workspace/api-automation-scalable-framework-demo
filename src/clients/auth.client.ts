import { BaseClient, type ApiRequestOptions, type BaseClientConfig } from './base.client';

export type LoginPayload = { email: string; password: string };

export class AuthClient extends BaseClient {
  constructor(config: BaseClientConfig) {
    super(config);
  }

  login(data: LoginPayload, options: ApiRequestOptions = {}) {
    return this.post('/api/auth/login', data, options);
  }
}
