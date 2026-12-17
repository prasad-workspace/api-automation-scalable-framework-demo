export const mockAuth = {
  email: 'api.tester@example.test',
  password: 'TestPassword123!',
  validToken: 'valid-jwt',
} as const;

export type RequestHeaders = Record<string, string>;
