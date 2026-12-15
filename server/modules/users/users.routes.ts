import { Router } from 'express';
import { ApiError } from '../../errors/api-error.js';
import { UsersStore } from './users.store.js';

export function createUsersRouter(store = new UsersStore()) {
  const router = Router();

  router.get('/', (request, response) => {
    const role = request.query.role;
    if (role !== undefined && (typeof role !== 'string' || !['user', 'admin'].includes(role))) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Role filter is invalid.', {
        role: 'must be either "user" or "admin"',
      });
    }
    response.json({ data: store.list(role as string | undefined) });
  });

  router.get('/:id', (request, response) => {
    response.json({ data: store.get(request.params.id) });
  });

  router.post('/', (request, response) => {
    response.status(201).json({ data: store.create(request.body) });
  });

  router.put('/:id', (request, response) => {
    response.json({ data: store.replace(request.params.id, request.body) });
  });

  router.patch('/:id', (request, response) => {
    response.json({ data: store.patch(request.params.id, request.body) });
  });

  router.delete('/:id', (request, response) => {
    store.delete(request.params.id);
    response.status(204).end();
  });

  return router;
}
