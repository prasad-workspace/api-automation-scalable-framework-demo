export const testDataMapping = {
  users: {
    create: { fileName: 'users.xlsx', sheetName: 'Create User' },
    list: { fileName: 'users.xlsx', sheetName: 'List Users' },
    get: { fileName: 'users.xlsx', sheetName: 'Get User' },
    update: { fileName: 'users.xlsx', sheetName: 'Update User' },
    patch: { fileName: 'users.xlsx', sheetName: 'Patch User' },
    delete: { fileName: 'users.xlsx', sheetName: 'Delete User' },
  },
} as const;
