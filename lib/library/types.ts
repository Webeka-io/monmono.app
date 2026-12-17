import type { Brief, Dossier } from "./catalogue";
export type Clip = {
  path: string;
  sha256: string;
  durationMs: number;
  vtt: string;
  transcript: string;
};
export type Media = {
  master: Clip;
  question?: Clip;
  correction?: Clip;
  poster: string;
  chapters: { title: string; ms: number }[];
  technical: Record<string, unknown>;
};
export type LibraryVersion = {
  id: string;
  episode_id: string;
  revision: number;
  dossier: Dossier;
  model: string;
  media: Media;
  fingerprint: string;
  test_only: boolean;
  created_at: string;
};
export type LibraryRow = {
  brief: Brief;
  state:
    | "idle"
    | "queued"
    | "writing"
    | "rendering"
    | "ready"
    | "blocked"
    | "approved"
    | "demo";
  reason: string;
  attempts: number;
  instruction: string;
  published_at: string | null;
  published_id: string | null;
  version:
    | (Omit<LibraryVersion, "media"> & {
        durationMs: number;
        chapters: Media["chapters"];
      })
    | null;
  approvals: { id: string; revision: number }[];
  reviewed: boolean;
};
export type LibrarySnapshot = {
  limits: { usd: number; credits: number };
  credits: number;
  appLive: boolean;
  active: boolean;
  enabled: boolean;
  notice: string | null;
  items: LibraryRow[];
  estimate: {
    characters: number;
    requests: number;
    searches: number;
    minutes: number;
    voice: number | null;
    usd: number | null;
  };
  spent: number;
  spentUSD: number;
  pending: number;
};
