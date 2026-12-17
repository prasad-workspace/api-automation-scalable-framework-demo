// Negative cases can omit a field or send a value of the wrong JSON type.
type FieldValue = string | number | boolean | null | unknown[] | Record<string, unknown>;
export type UserPayload = Partial<Record<'name' | 'email' | 'role', FieldValue>>;
export type UserId = string | number;
export type UserListQuery = { role?: string; page?: number; limit?: number };
