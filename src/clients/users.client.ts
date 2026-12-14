import type { APIRequestContext } from '@playwright/test';
import type { UserId, UserListQuery, UserPayload } from '../types/user.js';

const usersPath = '/api/users';
const userPath = (id: UserId) => `${usersPath}/${encodeURIComponent(id)}`;

export class UsersClient {
  constructor(private readonly request: APIRequestContext) {}

  listUsers(params: UserListQuery = {}) {
    return this.request.get(usersPath, { params });
  }

  getUser(id: UserId) {
    return this.request.get(userPath(id));
  }

  createUser(data: UserPayload) {
    return this.request.post(usersPath, { data });
  }

  updateUser(id: UserId, data: UserPayload) {
    return this.request.put(userPath(id), { data });
  }

  patchUser(id: UserId, data: UserPayload) {
    return this.request.patch(userPath(id), { data });
  }

  deleteUser(id: UserId) {
    return this.request.delete(userPath(id));
  }
}
