import type { APIRequestContext } from '@playwright/test';
import type { RequestHeaders } from '../../shared/mock-auth';
import type { UserId, UserListQuery, UserPayload } from '../types/user';

const usersPath = '/api/users';
const userPath = (id: UserId) => `${usersPath}/${encodeURIComponent(id)}`;

export class UsersClient {
  constructor(
    private readonly request: APIRequestContext,
    private readonly getHeaders: () => RequestHeaders,
  ) {}

  listUsers(params: UserListQuery = {}) {
    return this.request.get(usersPath, { params, headers: this.getHeaders() });
  }

  getUser(id: UserId) {
    return this.request.get(userPath(id), { headers: this.getHeaders() });
  }

  createUser(data: UserPayload) {
    return this.request.post(usersPath, { data, headers: this.getHeaders() });
  }

  updateUser(id: UserId, data: UserPayload) {
    return this.request.put(userPath(id), { data, headers: this.getHeaders() });
  }

  patchUser(id: UserId, data: UserPayload) {
    return this.request.patch(userPath(id), { data, headers: this.getHeaders() });
  }

  deleteUser(id: UserId) {
    return this.request.delete(userPath(id), { headers: this.getHeaders() });
  }
}
