import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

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

// Vai no token e muda com o usuário ou a senha, o que invalida sessões antigas.
// O HMAC impede testar senhas a partir do token, que é legível.
export function credentialFingerprint(): string {
  const { user, password, secret } = authConfig();
  return createHmac('sha256', secret)
    .update(JSON.stringify([user, password]))
    .digest('base64url');
}

// Compara hashes de tamanho fixo em tempo constante.
export function safeEqual(a: string, b: string): boolean {
  const hash = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}
