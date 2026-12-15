import { randomUUID } from 'node:crypto';
import { ApiError } from '../../errors/api-error.js';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  createdAt: string;
  updatedAt: string;
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const validRoles = ['user', 'admin'] as const;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class UsersStore {
  private readonly users = new Map<string, User>();

  list(role?: string) {
    if (role === undefined) return [...this.users.values()];
    return [...this.users.values()].filter(user => user.role === role);
  }

  get(id: string) {
    this.validateId(id);
    const user = this.users.get(id);
    if (!user) throw new ApiError(404, 'USER_NOT_FOUND', `User "${id}" was not found.`);
    return user;
  }

  create(input: unknown) {
    const data = this.validate(input, ['name', 'email']);
    this.ensureUniqueEmail(data.email as string);
    const now = new Date().toISOString();
    const user: User = {
      id: randomUUID(),
      name: data.name as string,
      email: (data.email as string).trim().toLowerCase(),
      role: (data.role as User['role'] | undefined) ?? 'user',
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(user.id, user);
    return user;
  }

  replace(id: string, input: unknown) {
    const current = this.get(id);
    const data = this.validate(input, ['name', 'email', 'role']);
    this.ensureUniqueEmail(data.email as string, id);
    const updated: User = {
      ...current,
      name: data.name as string,
      email: (data.email as string).trim().toLowerCase(),
      role: data.role as User['role'],
      updatedAt: new Date().toISOString(),
    };
    this.users.set(id, updated);
    return updated;
  }

  patch(id: string, input: unknown) {
    const current = this.get(id);
    const data = this.validate(input, []);
    if (Object.keys(data).length === 0) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Provide at least one field to update.');
    }
    const email = (data.email as string | undefined) ?? current.email;
    this.ensureUniqueEmail(email, id);
    const updated: User = {
      ...current,
      ...data,
      email: email.trim().toLowerCase(),
      updatedAt: new Date().toISOString(),
    };
    this.users.set(id, updated);
    return updated;
  }

  delete(id: string) {
    this.get(id);
    this.users.delete(id);
  }

  private validateId(id: string) {
    if (!uuidPattern.test(id)) {
      throw new ApiError(400, 'INVALID_USER_ID', 'User ID must be a UUID.');
    }
  }

  private validate(input: unknown, required: string[]) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
    }
    const body = input as Record<string, unknown>;
    const fields: Record<string, string> = {};
    for (const key of Object.keys(body)) {
      if (!['name', 'email', 'role'].includes(key)) fields[key] = 'is not allowed';
    }
    for (const key of required) {
      if (!(key in body)) fields[key] = 'is required';
    }
    if ('name' in body) {
      if (typeof body.name !== 'string') fields.name = 'must be a string';
      else if (body.name.trim().length < 2 || body.name.trim().length > 80) {
        fields.name = 'must contain 2 to 80 characters';
      }
    }
    if ('email' in body) {
      if (typeof body.email !== 'string') fields.email = 'must be a string';
      else if (body.email.length > 254 || !emailPattern.test(body.email.trim())) {
        fields.email = 'must be a valid email address';
      }
    }
    if ('role' in body) {
      if (typeof body.role !== 'string' || !validRoles.includes(body.role as 'user' | 'admin')) {
        fields.role = 'must be either "user" or "admin"';
      }
    }
    if (Object.keys(fields).length) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'One or more fields are invalid.', fields);
    }
    return { ...body };
  }

  private ensureUniqueEmail(email: string, excludedId?: string) {
    const normalized = email.trim().toLowerCase();
    const duplicate = [...this.users.values()].some(
      user => user.id !== excludedId && user.email === normalized,
    );
    if (duplicate) {
      throw new ApiError(409, 'EMAIL_ALREADY_EXISTS', 'Email is already in use.', {
        email: 'must be unique',
      });
    }
  }
}
