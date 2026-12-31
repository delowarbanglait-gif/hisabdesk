export interface PasswordChecks {
  minLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
}

export function evaluatePasswordStrength(password: string): PasswordChecks {
  return {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
  };
}

export function isStrongPassword(password: string): boolean {
  const c = evaluatePasswordStrength(password);
  return c.minLength && c.hasUpper && c.hasLower && c.hasNumber;
}
