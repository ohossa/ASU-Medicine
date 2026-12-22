type GetToken = (options?: { skipCache?: boolean }) => Promise<string | null | undefined>;

/** Retry a rejected session token once while the request still belongs to the original account. */
export async function fetchWithSession(
  url: string,
  init: Omit<RequestInit, "headers"> & { headers?: Record<string, string> },
  getToken: GetToken,
  isCurrent: () => boolean,
): Promise<Response> {
  const send = async (skipCache = false) => {
    if (!isCurrent()) throw new Error("Account changed.");
    const token = await getToken(skipCache ? { skipCache: true } : undefined);
    if (!isCurrent()) throw new Error("Account changed.");
    if (!token) throw new Error("Sign in to sync your progress.");
    return fetch(url, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${token}` },
    });
  };
  const response = await send();
  return response.status === 401 ? send(true) : response;
}
