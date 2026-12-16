import { expect, type APIResponse } from '@playwright/test';

export function expectStatus(response: APIResponse, status: number) {
  expect(response.status(), response.url()).toBe(status);
}

export function expectJsonContentType(response: APIResponse) {
  const contentType = response.headers()['content-type'] ?? '';
  expect(contentType, `${response.url()} content-type`).toMatch(/^application\/json(?:\s*;|$)/i);
}

export async function expectEmptyBody(response: APIResponse) {
  expect(await response.body(), `${response.url()} response body`).toHaveLength(0);
}

export function expectTimestamp(value: string) {
  expect(value).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/);
  expect(Date.parse(value)).not.toBeNaN();
}
