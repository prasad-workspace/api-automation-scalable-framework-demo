import type { APIRequestContext } from '@playwright/test';
import type { RequestHeaders } from '../../shared/mock-auth';

export type LoginPayload = { email: string; password: string };

export class AuthClient {
  constructor(
    private readonly request: APIRequestContext,
    private readonly getHeaders: () => RequestHeaders,
  ) {}

  login(data: LoginPayload) {
    return this.request.post('/api/auth/login', { data, headers: this.getHeaders() });
  }
}
