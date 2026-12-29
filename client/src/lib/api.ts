let onSessionExpired = (_message: string) => {};

// Um único lugar trata a sessão expirada, seja qual for a chamada.
export const whenSessionExpires = (handler: (message: string) => void) => (onSessionExpired = handler);

const post = (url: string, body?: unknown) =>
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

export async function hasSession(): Promise<boolean> {
  const response = await fetch('/auth/me');
  if (response.status === 401) return false;
  if (!response.ok) throw new Error('Não foi possível verificar a sessão.');
  return true;
}

// O cookie é HttpOnly: só o servidor o apaga, então uma falha aqui mantém a sessão.
export async function logout() {
  const response = await post('/auth/logout');
  if (!response.ok) throw new Error('Não foi possível encerrar a sessão.');
}

export async function login(username: string, password: string) {
  const response = await post('/auth/login', { username, password });
  if (response.status === 429) throw new Error('Muitas tentativas. Aguarde alguns minutos.');
  if (!response.ok) throw new Error('Usuário ou senha inválidos.');
}

export async function graphql<T = unknown>(query: string, variables?: object): Promise<T> {
  const response = await post('/graphql', { query, variables });
  if (response.status === 429) throw new Error('Muitas requisições. Aguarde alguns minutos.');
  const { data, errors } = await response.json();
  if (errors) {
    if (errors.some((e: any) => e.extensions?.code === 'UNAUTHENTICATED')) {
      const message = 'Sessão expirada. Entre novamente.';
      onSessionExpired(message);
      throw new Error(message);
    }
    const detail = errors[0].extensions?.originalError?.message;
    throw new Error([detail ?? errors[0].message].flat().join('; '));
  }
  return data;
}

export const setLessonArchived = (id: string, archived: boolean) =>
  graphql(`mutation ($id: ID!, $archived: Boolean!) { setLessonArchived(id: $id, archived: $archived) { id } }`, { id, archived });
