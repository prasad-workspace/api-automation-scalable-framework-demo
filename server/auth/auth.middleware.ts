import type { RequestHandler } from 'express';
import { mockAuth } from '../../shared/mock-auth';

const publicPostPaths = new Set(['/api/auth/login', '/api/users']);

export const requireMockBearerToken: RequestHandler = (request, response, next) => {
  const path = new URL(request.originalUrl, 'http://localhost').pathname.replace(/\/+$/, '') || '/';
  if (request.method === 'POST' && publicPostPaths.has(path)) {
    next();
    return;
  }

  const authorization = request.get('authorization');
  const match = authorization?.match(/^Bearer\s+(\S+)$/i);
  if (match?.[1] === mockAuth.validToken) {
    next();
    return;
  }

  response.set('WWW-Authenticate', match ? 'Bearer error="invalid_token"' : 'Bearer');
  response.status(401).json({
    error: { code: 'UNAUTHORIZED', message: 'A valid bearer token is required.' },
  });
};
