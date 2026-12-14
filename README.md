# ReqRes API Automation

Playwright runs one independent API test for each data row in [the users workbook](test-data/users.xlsx).
The [classic Reqres users API](https://reqres.in/fake-users-api) simulates writes. Cases verify the
immediate response and never depend on a previous row creating or deleting a record.

## Run locally

Use Node.js 20 or later and install dependencies with `npm ci`. The API suite uses Playwright's
built-in `request` fixture. Set `BASE_URL` to override the default `https://reqres.in`.

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Check TypeScript |
| `npm run test:users -- --list` | List cases without HTTP calls |
| `npm run test:users` | Run all users operations |
| `npx playwright test tests/users/patch-user.spec.ts` | Run one sheet |
| `npm run test:users -- --grep USR-GET-NEG-001` | Run one case by ID |
| `npm test` | Run all suites |
| `npm run report` | Open the HTML report |

## Add a case in Excel

Choose the operation sheet and append a row below the headers in row 1. Keep the header names.
Give each row a unique text `test_ids` value within the sheet, a descriptive `test_name`, the
request inputs, a numeric `expected_status_code` and an `expected_response_body`. Save before
listing or running tests. Excel filters only change the view. Playwright discovers all populated rows.

| Worksheet | Request | Input columns | Spec in `tests/users/` |
| --- | --- | --- | --- |
| List Users | GET /api/users | page, per_page, delay | list-users.spec.ts |
| Get User | GET /api/users/{id} | user_id | get-user.spec.ts |
| Create User | POST /api/users | name, job | create-user.spec.ts |
| Update User | PUT /api/users/{id} | user_id, name, job | update-user.spec.ts |
| Patch User | PATCH /api/users/{id} | user_id, name, job | patch-user.spec.ts |
| Delete User | DELETE /api/users/{id} | user_id | delete-user.spec.ts |

The `user_id` column supplies the URL path only. A blank input omits that field. To send a JSON
empty string or null in the request body, enter `<empty>` or `<null>` respectively. Excel numbers
and booleans retain their types. Use text formatting for values such as `001`. Use literal
values throughout. The reader returns one plain object per populated row, using the first row as keys.

## Response rules

IDs follow `USR-OPERATION-GROUP-NNN`. POS covers normal inputs, EDGE covers unusual strings,
and NEG covers invalid profiles or missing users. Keep existing IDs when sorting or adding rows.
For arrays and objects, prefix JSON with `<json>`, for example `<json>["QA"]`.

The [demo write routes](https://reqres.in/llm.txt) echo submitted data. NEG rows for POST, PUT
and PATCH assume the same echo behavior for malformed field values. They check the exact
combination of name and job returned, including missing fields. For an empty request, `{}`
means neither field should be returned. Generated IDs and timestamps are checked separately.

The status must match first. Write stable expected fields as a JSON object in a single cell.

| Expected body | What Playwright checks |
| --- | --- |
| `{"data":{"id":2}}` | The nested ID must be the number 2. Extra object fields are allowed. |
| `{"job":"zion resident"}` | The returned job must match the expected text. |
| `{"error":"Missing name"}` | Illustrative error contract. The message must match exactly. No success fields are required. |
| `{}` | For an unknown user, the JSON object must have zero keys. |
| `EMPTY` | The response must contain zero bytes. Required for 204. |

For successful JSON responses, the operation also checks its response fields. GET checks user
fields and formats. List checks pagination and each returned user. POST checks the generated ID
and creation timestamp. PUT and PATCH check the update timestamp. Keep these dynamic values out
of the workbook. For a failure response, enter only the fields the service promises for that case.

## Framework responsibilities

- [UsersClient](src/clients/users.client.ts) owns URLs, HTTP verbs and request construction.
- [Excel reader](src/data/read-excel.ts) reads any sheet with `readExcel(workbook, sheetName)`.
- [Operation specs](tests/users/) build request bodies or query parameters and check responses inside each test.

Add scenarios for existing fields by adding Excel rows. For a new request field, add its column and include it in the relevant spec and client type.
