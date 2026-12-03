/** A team member shown on a project card. */
export interface Person {
  login: string;
  /** Avatar as a data: URI so it renders through GitHub's image proxy; empty when it couldn't be fetched. */
  avatar: string;
}

export async function fetchPerson(login: string, fetchImpl: typeof fetch = fetch): Promise<Person> {
  try {
    const res = await fetchImpl(`https://github.com/${encodeURIComponent(login)}.png?size=64`, { redirect: "follow", signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return { login, avatar: "" };
    const type = res.headers.get("content-type")?.split(";")[0] ?? "image/png";
    return { login, avatar: `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}` };
  } catch {
    return { login, avatar: "" };
  }
}
