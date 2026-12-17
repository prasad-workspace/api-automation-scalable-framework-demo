import { Router } from 'express';
import { mockAuth } from '../../shared/mock-auth';

export function createAuthRouter() {
  const router = Router();

  router.post('/login', (request, response) => {
    const { email, password } = request.body ?? {};

    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      const fields: Record<string, string> = {};
      if (typeof email !== 'string' || !email.trim()) fields.email = 'is required';
      if (typeof password !== 'string' || !password) fields.password = 'is required';
      response.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Email and password are required.',
          fields,
        },
      });
      return;
    }

    if (email.trim().toLowerCase() !== mockAuth.email || password !== mockAuth.password) {
      response.status(401).json({
        error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' },
      });
      return;
    }

    response.json({ data: { accessToken: mockAuth.validToken, tokenType: 'Bearer' } });
  });

  return router;
}
