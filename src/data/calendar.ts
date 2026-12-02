import type { GitHub } from "./github";

export interface Calendar {
  /** Total contributions GitHub reports for the last year. */
  total: number;
  /** Date of the first day in the grid (YYYY-MM-DD). */
  start: string;
  /** One array per week, one level (0-4) per day, as on the GitHub profile graph. */
  weeks: number[][];
}

const LEVEL: Record<string, number> = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

interface CalendarQuery {
  user: {
    contributionsCollection: {
      contributionCalendar: { totalContributions: number; weeks: { contributionDays: { date: string; contributionLevel: string }[] }[] };
    };
  };
}

export async function fetchCalendar(gh: GitHub, login: string): Promise<Calendar> {
  const data = await gh.graphql<CalendarQuery>(
    `query($login: String!) { user(login: $login) { contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { date contributionLevel } } } } } }`,
    { login },
  );
  const cal = data.user.contributionsCollection.contributionCalendar;
  return {
    total: cal.totalContributions,
    start: cal.weeks[0]?.contributionDays[0]?.date ?? "",
    weeks: cal.weeks.map((w) => w.contributionDays.map((d) => LEVEL[d.contributionLevel] ?? 0)),
  };
}
