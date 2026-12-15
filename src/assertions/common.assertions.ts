import { expect, type APIResponse } from '@playwright/test';

export function expectStatus(response: APIResponse, status: number) {
  expect(response.status(), response.url()).toBe(status);
}

export async function expectResponseBody(
  response: APIResponse,
  expectedBody: string,
) {
  if (expectedBody === 'EMPTY') {
    expect(await response.body()).toHaveLength(0);
    return;
  }

  const body = await response.json();
  const expected = JSON.parse(expectedBody);
  if (Object.keys(expected).length === 0) {
    expect(body).toStrictEqual({});
  } else {
    expect(body).toMatchObject(expected);
  }
  return body;
}

export function expectUserProfile(user: unknown) {
  expect(user).toMatchObject({
    id: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i),
    name: expect.stringMatching(/\S/),
    email: expect.stringMatching(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
    role: expect.stringMatching(/^(user|admin)$/),
    createdAt: expect.any(String),
    updatedAt: expect.any(String),
  });
}

export function expectTimestamp(value: string) {
  expect(value).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/);
  expect(Date.parse(value)).not.toBeNaN();
}
