export const topics = [
  "exam",
  "lesson",
  "progress",
  "video",
  "return",
  "daily",
] as const;
export type Topic = (typeof topics)[number];
export type PushSettings = {
  topics: Topic[];
  time: string;
  timezone: string;
  detailed: boolean;
};
export type PushStatus = {
  settings: PushSettings;
  mode: "off" | "dry-run" | "test" | "live";
  active: boolean;
  primary: "here" | "elsewhere" | null;
  publicKey: string | null;
  videoAvailable: boolean;
  denied: boolean;
  deferUntil: string | null;
  chosenAt?: string | null;
  testAccepted?: true;
  error?: string;
};
