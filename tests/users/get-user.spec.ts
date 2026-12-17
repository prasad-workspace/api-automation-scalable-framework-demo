import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.users.get;
const testCases = await readExcelFile(fileName, sheetName);
const testCasesById = new Map(testCases.map((row) => [String(row.test_ids), row]));
const getTestCase = (testId: string | undefined) => {
  const row = testId ? testCasesById.get(testId) : undefined;
  if (!row) throw new Error(`No get-user test data found for test ID "${testId ?? 'missing'}".`);
  return row;
};

test.describe('Get User API Test Suite', () => {
  let requestHeaders: RequestHeaders;
  let userId: string;
  let createdUser: any;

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
    userId = String(row.user_id);
    createdUser = undefined;

    if (userId === '<created>') {
      const email = `get-${randomUUID()}@example.test`;
      const response = await client.userClient.createUser(
        {
          name: 'Get Setup User',
          email,
        },
        { headers: requestHeaders },
      );
      expect(response.status()).toBe(201);
      createdUser = (await response.json()).data;
      userId = createdUser.id;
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
        const response = await client.userClient.getUser(userId, { headers: requestHeaders });
        expectStatus(response, row.expected_status_code);
        expectJsonContentType(response);

        const body: any = await response.json();
        const responseBody = JSON.parse(String(row.expected_response_body));

        if (response.status() === 200) {
          expect(createdUser.name).toBe(responseBody.data.name);
          expect(body).toEqual({ data: createdUser });
        } else {
          expect(body).toEqual(responseBody);
        }
      },
    );
  }
});
