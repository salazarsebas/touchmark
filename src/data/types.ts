export interface RepoStats {
  fullName: string;
  url: string;
  description: string;
  stars: number;
  forks: number;
  releases: number;
  /** GitHub logins of commit authors, excluding bots and the profile owner. */
  contributors: string[];
  mergedPrs: number;
  /** Merged PRs authored by someone other than the profile owner (bots excluded). */
  thirdPartyMergedPrs: number;
}

export interface UserStats {
  login: string;
  name: string;
  createdAt: string;
  mergedPrs: number;
  reviewsLifetime: number;
  reviewsLastYear: number;
}
