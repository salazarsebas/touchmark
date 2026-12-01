export interface Route {
  match: (url: string, body: string) => boolean;
  respond: (url: string, body: string) => Response | Promise<Response>;
}

export function json(data: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(data), { status: 200, headers: { "content-type": "application/json" }, ...init });
}

/** A fetch double that serves routes in order and records every call. */
export function fakeFetch(routes: Route[]) {
  const calls: { url: string; body: string }[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push({ url, body });
    const route = routes.find((r) => r.match(url, body));
    if (!route) return new Response(`no route for ${url} ${body.slice(0, 120)}`, { status: 599 });
    return route.respond(url, body);
  }) as typeof fetch;
  return { impl, calls };
}

export const gql = (needle: string, data: unknown): Route => ({
  match: (url, body) => url.endsWith("/graphql") && body.includes(needle),
  respond: () => json({ data }),
});

export const rest = (path: string, data: unknown, headers: Record<string, string> = {}): Route => ({
  match: (url) => url.startsWith(`https://api.github.com${path}`),
  respond: () => json(data, { headers: { "content-type": "application/json", ...headers } }),
});
