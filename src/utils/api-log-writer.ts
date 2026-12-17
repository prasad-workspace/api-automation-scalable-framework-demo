import type { TestInfo } from '@playwright/test';

const secretFieldPattern = /password|authorization|token|secret|api[_-]?key/i;
const secretHeaderPattern = /^(authorization|proxy-authorization|cookie|set-cookie|x-api-key)$/i;
const redacted = '[REDACTED]';

function redactValue(value: unknown, key = ''): unknown {
  if (secretFieldPattern.test(key)) return value == null || value === '' ? value : redacted;
  if (key.toLowerCase() === 'headers' && value && typeof value === 'object') {
    return redactHeaders(value as Array<{ name: string; value: string }> | Record<string, string>);
  }
  if (Array.isArray(value)) return value.map(item => redactValue(item));
  if (value && typeof value === 'object' && !Buffer.isBuffer(value)) {
    return Object.fromEntries(Object.entries(value).map(([childKey, childValue]) => [childKey, redactValue(childValue, childKey)]));
  }
  if (Buffer.isBuffer(value)) return `[binary body: ${value.byteLength} bytes]`;
  if (typeof value === 'string') {
    try {
      return redactValue(JSON.parse(value));
    } catch {
      return value;
    }
  }
  return value;
}

function redactHeaders(headers: Array<{ name: string; value: string }> | Record<string, string>) {
  if (Array.isArray(headers)) {
    return headers.map(({ name, value }) => ({
      name,
      value: secretHeaderPattern.test(name) ? redacted : value,
    }));
  }
  return Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [name, secretHeaderPattern.test(name) ? redacted : value]),
  );
}

export class ApiLogWriter {
  constructor(private readonly testInfo: TestInfo) {}

  async writeExchange(method: string, exchange: unknown) {
    const formatted = JSON.stringify(redactValue(exchange), null, 2);
    try {
      await this.testInfo.attach(`API ${method.toUpperCase()} exchange`, {
        body: Buffer.from(formatted, 'utf8'),
        contentType: 'application/json',
      });
    } catch {
      // Report attachment failures must not mask API behavior or assertions.
    }
  }
}
