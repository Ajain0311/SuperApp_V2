export const defaultStoreTimeZone = "Asia/Kolkata";

export function supportsStoreTimeZone(value: string) {
  if (!value) return false;
  try {
    new Intl.DateTimeFormat("en-IN", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function storeTimeZone(value?: string | null) {
  return value && supportsStoreTimeZone(value) ? value : defaultStoreTimeZone;
}
