export interface Bindings {
  DB: D1Database;
  ASSETS: Fetcher;
  RATE_LIMIT_SECRET: string;
}
export interface ShareRow {
  content: string;
  expires_at: number;
  one_time: number;
}
