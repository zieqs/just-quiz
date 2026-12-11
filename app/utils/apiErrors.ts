// app/utils/apiErrors.ts
// Turns a failed API call into a list of messages the UI can display.

/** Read the `errors` list from an API error, falling back to one generic message. */
export const extractApiErrors = (error: unknown, fallback: string): string[] => {
  const list = (error as any)?.data?.errors ?? (error as any)?.data?.data?.errors;
  if (Array.isArray(list) && list.length > 0) return list;
  return [fallback];
};
