import { randomUUID } from 'node:crypto';
import { ApiError } from '../../errors/api-error.js';

export interface Category {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export class CategoriesStore {
  private readonly categories = new Map<string, Category>();

  constructor(private readonly hasProducts: (categoryId: string) => boolean = () => false) {}

  list() { return [...this.categories.values()]; }

  get(id: string) {
    const category = this.categories.get(id);
    if (!category) throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'Category was not found.');
    return category;
  }

  create(input: unknown) {
    const data = this.validate(input, ['name']);
    this.ensureUniqueName(data.name as string);
    const now = new Date().toISOString();
    const category: Category = {
      id: randomUUID(), name: (data.name as string).trim(),
      ...(data.description !== undefined && { description: (data.description as string).trim() }),
      createdAt: now, updatedAt: now,
    };
    this.categories.set(category.id, category);
    return category;
  }

  replace(id: string, input: unknown) {
    const current = this.get(id);
    const data = this.validate(input, ['name']);
    this.ensureUniqueName(data.name as string, id);
    const category = {
      ...current, name: (data.name as string).trim(),
      description: data.description === undefined ? undefined : (data.description as string).trim(),
      updatedAt: new Date().toISOString(),
    };
    this.categories.set(id, category);
    return category;
  }

  patch(id: string, input: unknown) {
    const current = this.get(id);
    const data = this.validate(input, []);
    if (!Object.keys(data).length) throw new ApiError(400, 'VALIDATION_ERROR', 'Provide at least one field to update.');
    if (data.name !== undefined) this.ensureUniqueName(data.name as string, id);
    const category = {
      ...current, ...data,
      ...(data.name !== undefined && { name: (data.name as string).trim() }),
      ...(data.description !== undefined && { description: (data.description as string).trim() }),
      updatedAt: new Date().toISOString(),
    };
    this.categories.set(id, category);
    return category;
  }

  delete(id: string) {
    this.get(id);
    if (this.hasProducts(id)) throw new ApiError(409, 'CATEGORY_IN_USE', 'Category cannot be deleted while products reference it.');
    this.categories.delete(id);
  }

  private validate(input: unknown, required: string[]) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new ApiError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
    const body = input as Record<string, unknown>;
    const fields: Record<string, string> = {};
    for (const key of Object.keys(body)) if (!['name', 'description'].includes(key)) fields[key] = 'is not allowed';
    for (const key of required) if (!(key in body)) fields[key] = 'is required';
    if ('name' in body && (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 60)) fields.name = 'must be a string containing 2 to 60 characters';
    if ('description' in body && (typeof body.description !== 'string' || body.description.length > 300)) fields.description = 'must be a string of at most 300 characters';
    if (Object.keys(fields).length) throw new ApiError(400, 'VALIDATION_ERROR', 'One or more fields are invalid.', fields);
    return body;
  }

  private ensureUniqueName(name: string, exceptId?: string) {
    if ([...this.categories.values()].some(item => item.id !== exceptId && item.name.toLowerCase() === name.trim().toLowerCase())) {
      throw new ApiError(409, 'CATEGORY_NAME_EXISTS', 'Category name is already in use.', { name: 'must be unique' });
    }
  }
}
