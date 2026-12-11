export const FULL_NAME_REGEX = /^[a-zA-Z\u00C0-\u024F\s.'-]+$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_ALLOWED_CHARS_REGEX = /^\d+$/;

export function validateFullName(raw: string): string | null {
  const val = raw.trim();
  if (val.length < 2) {
    return "Full name must be at least 2 characters.";
  }
  if (val.length > 80) {
    return "Full name cannot exceed 80 characters.";
  }
  if (!FULL_NAME_REGEX.test(val) || !/[a-zA-Z\u00C0-\u024F]{2,}/.test(val)) {
    return "Please enter a valid full name (letters only, no numbers or special symbols).";
  }
  return null;
}

export function validatePhoneNumber(raw: string): string | null {
  const val = raw.trim();
  if (!val) {
    return "Phone / WhatsApp number is required.";
  }
  if (!PHONE_ALLOWED_CHARS_REGEX.test(val)) {
    return "Phone number can only contain digits (0-9).";
  }
  if (val.length !== 10) {
    return "Please enter a valid 10-digit phone or WhatsApp number.";
  }
  if (/^(\d)\1+$/.test(val)) {
    return "Please enter a valid phone or WhatsApp number.";
  }
  return null;
}

export function validateEmailAddress(raw: string): string | null {
  const val = raw.trim();
  if (!val) {
    return "Email address is required.";
  }
  if (!EMAIL_REGEX.test(val)) {
    return "Please enter a valid email address (e.g. name@example.com).";
  }
  return null;
}
