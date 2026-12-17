import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus, expectTimestamp } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.users.create;
const testCases = await readExcelFile(fileName, sheetName);
const testCasesById = new Map(testCases.map((row) => [String(row.test_ids), row]));
const getTestCase = (testId: string | undefined) => {
  const row = testId ? testCasesById.get(testId) : undefined;
  if (!row) throw new Error(`No create-user test data found for test ID "${testId ?? 'missing'}".`);
  return row;
};

test.describe('Create User API Test Suite', () => {
  let requestHeaders: RequestHeaders;
  let email: string;
  let requestBody: string;

  test.beforeEach(async ({ client }, testInfo) => {
    const testId = testInfo.annotations.find((annotation) => annotation.type === 'test-id')?.description;
    const row = getTestCase(testId);
    requestHeaders = {};
    if (String(row.setup ?? '').includes('login')) {
      requestHeaders = await loginAndGetAuthHeaders(client);
    }
    if (row.headers && typeof row.headers === 'object' && !Array.isArray(row.headers)) {
      requestHeaders = { ...requestHeaders, ...(row.headers as RequestHeaders) };
    }
    email = `user-${randomUUID()}@example.test`;
    requestBody = String(row.request_body).replaceAll('<email>', email);
    requestBody = requestBody.replaceAll('<long_name>', 'A'.repeat(81));

    if (row.setup === 'duplicate') {
      const seed = await client.userClient.createUser({ name: 'Existing User', email }, { headers: requestHeaders });
      expect(seed.status()).toBe(201);
      requestBody = requestBody.replaceAll('<duplicate_email>', email);
    }
  });

  for (const row of testCases) {
    test(
      row.test_name,
      {
        tag: parseTestTags(row.test_tags),
        annotation: { type: 'test-id', description: String(row.test_ids) },
      },
      async ({ client }) => {
        const response = await client.userClient.createUser(JSON.parse(requestBody), { headers: requestHeaders });
        expectStatus(response, row.expected_status_code);
        expectJsonContentType(response);
        const body: any = await response.json();
        const responseBody = JSON.parse(String(row.expected_response_body).replaceAll('<email>', email));

        if (response.status() === 201) {
          expect(body).toEqual({
            data: {
              ...responseBody.data,
              id: expect.any(String),
              createdAt: expect.any(String),
              updatedAt: expect.any(String),
            },
          });
          expectTimestamp(body.data.createdAt);
          expectTimestamp(body.data.updatedAt);
        } else {
          expect(body).toEqual(responseBody);
        }
      },
    );
  }
});
