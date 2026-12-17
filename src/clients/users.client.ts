import { BaseClient, type ApiRequestOptions, type BaseClientConfig } from './base.client';
import type { UserId, UserListQuery, UserPayload } from '../types/user';

const usersPath = '/api/users';
const userPath = (id: UserId) => `${usersPath}/${encodeURIComponent(id)}`;

export class UsersClient extends BaseClient {
  constructor(config: BaseClientConfig) {
    super(config);
  }

  listUsers(params: UserListQuery = {}, options: ApiRequestOptions = {}) {
    return this.get(usersPath, { ...options, params });
  }

  getUser(id: UserId, options: ApiRequestOptions = {}) {
    return this.get(userPath(id), options);
  }

  createUser(data: UserPayload, options: ApiRequestOptions = {}) {
    return this.post(usersPath, data, options);
  }

  updateUser(id: UserId, data: UserPayload, options: ApiRequestOptions = {}) {
    return this.put(userPath(id), data, options);
  }

  patchUser(id: UserId, data: UserPayload, options: ApiRequestOptions = {}) {
    return this.patch(userPath(id), data, options);
  }

  deleteUser(id: UserId, options: ApiRequestOptions = {}) {
    return this.delete(userPath(id), options);
  }
}
