import type { APIRequestContext, TestInfo } from '@playwright/test';
import { ApiLogWriter } from '../utils/api-log-writer';

type FetchOptions = NonNullable<Parameters<APIRequestContext['fetch']>[1]>;
export type ApiRequestOptions = Omit<FetchOptions, 'method' | 'headers'> & {
  headers?: Record<string, string>;
  params?: Record<string, string | number | boolean> | URLSearchParams | string;
};

export type BaseClientConfig = {
  request: APIRequestContext;
  logWriter: ApiLogWriter;
  testInfo: TestInfo;
  baseURL: string;
};

export const defaultApiHeaders = { Accept: 'application/json' };

function mergeHeaders(...sources: Array<Record<string, string>>): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const source of sources) {
    for (const [name, value] of Object.entries(source)) {
      const existingName = Object.keys(merged).find(current => current.toLowerCase() === name.toLowerCase());
      if (existingName) delete merged[existingName];
      merged[name] = value;
    }
  }
  return merged;
}

function resolveUrl(url: string, baseURL: string, params?: ApiRequestOptions['params']): string {
  const resolved = new URL(url, baseURL);
  if (params instanceof URLSearchParams) {
    params.forEach((value, key) => resolved.searchParams.set(key, value));
  } else if (typeof params === 'string') {
    new URLSearchParams(params).forEach((value, key) => resolved.searchParams.set(key, value));
  } else if (params) {
    Object.entries(params).forEach(([key, value]) => resolved.searchParams.set(key, String(value)));
  }
  return resolved.toString();
}

async function readResponseBody(response: Awaited<ReturnType<APIRequestContext['fetch']>>) {
  try {
    const body = await response.body();
    if (body.byteLength === 0) return null;

    const text = body.toString('utf8');
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  } catch {
    return '[response body unavailable]';
  }
}

export abstract class BaseClient {
  protected readonly request: APIRequestContext;
  private readonly logWriter: ApiLogWriter;
  private readonly testInfo: TestInfo;
  private readonly baseURL: string;

  protected constructor(config: BaseClientConfig) {
    this.request = config.request;
    this.logWriter = config.logWriter;
    this.testInfo = config.testInfo;
    this.baseURL = config.baseURL;
  }

  protected get(url: string, options: ApiRequestOptions = {}) {
    return this.send('GET', url, options);
  }

  protected post(url: string, data?: unknown, options: ApiRequestOptions = {}) {
    return this.send('POST', url, { ...options, data });
  }

  protected put(url: string, data?: unknown, options: ApiRequestOptions = {}) {
    return this.send('PUT', url, { ...options, data });
  }

  protected patch(url: string, data?: unknown, options: ApiRequestOptions = {}) {
    return this.send('PATCH', url, { ...options, data });
  }

  protected delete(url: string, options: ApiRequestOptions = {}) {
    return this.send('DELETE', url, options);
  }

  protected async send(method: string, url: string, options: ApiRequestOptions = {}) {
    const requestUrl = resolveUrl(url, this.baseURL, options.params);
    const { params: _params, ...fetchOptions } = options;
    const headers = mergeHeaders(defaultApiHeaders, options.headers ?? {});
    const hasContentType = Object.keys(headers).some(name => name.toLowerCase() === 'content-type');
    if (fetchOptions.data !== undefined && !hasContentType) {
      headers['Content-Type'] =
        typeof fetchOptions.data === 'object' && !Buffer.isBuffer(fetchOptions.data)
          ? 'application/json'
          : 'application/octet-stream';
    }

    const requestLog = {
      url: requestUrl,
      method: method.toUpperCase(),
      headers,
      body: fetchOptions.data ?? null,
    };

    try {
      const response = await this.request.fetch(requestUrl, { ...fetchOptions, method, headers });
      await this.logWriter.writeExchange(method, {
        request: requestLog,
        response: {
          status: response.status(),
          statusText: response.statusText(),
          headers: response.headersArray(),
          body: await readResponseBody(response),
        },
      });
      return response;
    } catch (error) {
      await this.logWriter.writeExchange(method, {
        request: requestLog,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }
}
