export class NotFoundError extends Error {
  override name = "NotFoundError";
}

export class GitHubError extends Error {
  override name = "GitHubError";
}

interface Options {
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  apiUrl?: string;
}

const RETRIES = 3;

/** Minimal GitHub REST and GraphQL client with retries for transient failures. */
export class GitHub {
  private fetchImpl: typeof fetch;
  private sleep: (ms: number) => Promise<void>;
  private api: string;

  constructor(private token: string, o: Options = {}) {
    this.fetchImpl = o.fetch ?? fetch;
    this.sleep = o.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.api = o.apiUrl ?? "https://api.github.com";
  }

  private async request(url: string, init: RequestInit = {}): Promise<Response> {
    let last = "";
    for (let attempt = 1; attempt <= RETRIES; attempt++) {
      const res = await this.fetchImpl(url, {
        ...init,
        headers: {
          authorization: `bearer ${this.token}`,
          accept: "application/vnd.github+json",
          "user-agent": "touchmark",
          "x-github-api-version": "2022-11-28",
          ...(init.headers ?? {}),
        },
      });
      const limited = (res.status === 403 || res.status === 429) && (res.headers.get("retry-after") || res.headers.get("x-ratelimit-remaining") === "0");
      if (res.status < 500 && !limited) return res;
      last = `${res.status} ${await res.text().catch(() => "")}`.trim();
      if (attempt < RETRIES) {
        const retryAfter = Number(res.headers.get("retry-after"));
        await this.sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 1000 * 2 ** (attempt - 1));
      }
    }
    throw new GitHubError(`GitHub request failed after ${RETRIES} attempts: ${url} -> ${last}`);
  }

  async graphql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
    const res = await this.request(`${this.api}/graphql`, { method: "POST", body: JSON.stringify({ query, variables }) });
    if (!res.ok) throw new GitHubError(`GitHub GraphQL ${res.status}: ${await res.text()}`);
    const body = (await res.json()) as { data?: T; errors?: { type?: string; message: string }[] };
    if (body.errors?.length) {
      const first = body.errors[0]!;
      if (first.type === "NOT_FOUND") throw new NotFoundError(first.message);
      throw new GitHubError(`GitHub GraphQL error: ${body.errors.map((e) => e.message).join("; ")}`);
    }
    return body.data as T;
  }

  private async get(pathOrUrl: string): Promise<Response> {
    const url = pathOrUrl.startsWith("http") ? pathOrUrl : `${this.api}${pathOrUrl}`;
    const res = await this.request(url);
    if (res.status === 404) throw new NotFoundError(`not found: ${url}`);
    if (!res.ok) throw new GitHubError(`GitHub ${res.status} for ${url}: ${await res.text()}`);
    return res;
  }

  async rest<T>(path: string): Promise<T> {
    return (await (await this.get(path)).json()) as T;
  }

  async restPaged<T>(path: string, maxPages = 50): Promise<T[]> {
    const out: T[] = [];
    let next: string | undefined = path;
    for (let page = 0; next && page < maxPages; page++) {
      const res = await this.get(next);
      if (res.status === 204) break;
      out.push(...((await res.json()) as T[]));
      next = /<([^>]+)>;\s*rel="next"/.exec(res.headers.get("link") ?? "")?.[1];
    }
    return out;
  }
}
