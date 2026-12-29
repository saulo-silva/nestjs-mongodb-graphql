function required(name: string, minLength: number): string {
  const value = process.env[name];
  if (!value || value.length < minLength) {
    throw new Error(
      `Defina ${name} com pelo menos ${minLength} caracteres (veja .env.example)`,
    );
  }
  return value;
}

export const authConfig = () => ({
  user: required('ADMIN_USER', 3),
  password: required('ADMIN_PASSWORD', 12),
  secret: required('JWT_SECRET', 32),
});

export const SESSION_COOKIE = 'session';
export const SESSION_SECONDS = 60 * 60;
