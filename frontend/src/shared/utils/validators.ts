export function sanitizePhone(phone: string): string {
  let clean = phone.replace(/[^\d+]/g, '');
  if (clean.startsWith('+')) {
    clean = '+' + clean.replace(/\+/g, '');
  }
  const digits = clean.replace(/\D/g, '');
  // If 11 digits starting with 0 (e.g. 09876543210), strip 0 and add +91
  if (digits.length === 11 && digits.startsWith('0')) {
    return '+91' + digits.substring(1);
  }
  // If 10 digits (e.g. 9876543210), default to India +91
  if (digits.length === 10 && !clean.startsWith('+')) {
    return '+91' + digits;
  }
  if (!clean.startsWith('+') && digits.length > 0) {
    return '+' + digits;
  }
  return clean;
}

export function isValidPhone(phone: string): boolean {
  const normalized = sanitizePhone(phone);
  const digits = normalized.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15 && normalized.startsWith('+');
}

export function isValidTemplateName(name: string): boolean {
  return /^[a-zA-Z0-9_]{1,512}$/.test(name);
}

export function isValidVariableFormat(text: string): boolean {
  // Detects {{var_name}} placeholders in template body.
  return !/\{\{[\s]*(?!name|order_id|phone|email|amount|date|coupon|url|first_name|last_name)[\s]*/.test(text);
}

export function validateWebhookUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function passwordStrength(password: string): 'weak' | 'medium' | 'strong' {
  if (password.length < 8) return 'weak';
  const checks = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z0-9]/].filter((re) => re.test(password)).length;
  if (checks >= 4 && password.length >= 12) return 'strong';
  if (checks >= 2) return 'medium';
  return 'weak';
}