export function getSession() {
  const stored = localStorage.getItem('session');
  if (!stored) return null;

  try {
    const session = JSON.parse(stored);
    if (
      typeof session?.token === 'string'
      && typeof session.user?.id === 'string'
      && typeof session.user.name === 'string'
      && ['admin', 'student'].includes(session.user.role)
    ) return session;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }

  localStorage.removeItem('session');
  return null;
}

export async function api(path, { method = 'GET', body } = {}) {
  const token = getSession()?.token;
  const res = await fetch(`/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) {
    localStorage.removeItem('session');
    location.reload();
  }
  if (!res.ok) throw new Error(data.message || 'Cannot reach the server. Is the API running?');
  return data;
}
