export const accounts = {
  instagram: "17841453492455891",
  facebook: "1431622363375808",
  youtube: "UC25SIZ3ubsw0XqgJvDI9Kcw",
} as const;
export type Platform = keyof typeof accounts | "tiktok";
export type Rubric = "defi" | "examen" | "chiffre";
export type Source = {
  url: string;
  article: string;
  excerpt: string;
  checkedOn: string;
  effectiveFrom: string;
  validUntil: string;
  context: string;
  reviewer: string;
  status: "pending" | "verified" | "disputed";
};
export type Content = {
  topic: string;
  objective: string;
  level: string;
  question: string;
  answer: string;
  explanation: string;
  scene: string;
  transcript: string;
  visuals: string;
  subtitles: string;
  voice: string;
  music: string;
  thumbnail: string;
  hashtags: string;
  claim: "advice" | "law" | "exam";
  rights: "pending" | "cleared" | "denied";
  rightsUntil: string;
  sources: Source[];
  instagram: { caption: string };
  facebook: { title: string; description: string };
  youtube: {
    title: string;
    description: string;
    made_for_kids: boolean | null;
    contains_synthetic_media: boolean | null;
  };
};
export type MetricInput = {
  platform: Platform;
  external_id: string;
  collected_at: string;
  views: number | null;
  retention: number | null;
  reactions: number | null;
  shares: number | null;
  comments: number | null;
  clicks: number | null;
};
export type Role = "admin" | "editor";
export type Version = {
  id: string;
  episode_id: string;
  revision: number;
  content: Content;
  fingerprint: string;
  created_by: string;
  created_at: string;
};
export type Episode = {
  id: string;
  rubric: Rubric;
  current_version_id: string;
  created_at: string;
};
export type Asset = {
  id: string;
  version_id: string;
  sha256: string;
  duration_ms: number;
  technical: Record<string, unknown>;
  verified: boolean;
  test_only: boolean;
  created_at: string;
  srt: string | null;
  vtt: string | null;
};
export type Job = {
  id: string;
  version_id: string;
  kind: "import" | "render";
  progress: number;
  state: "queued" | "running" | "cancelled" | "failed" | "done";
  error: string | null;
  cost: number;
  created_at: string;
  attempts: number;
};
export type Approval = {
  review_id: string;
  id: string;
  version_id: string;
  asset_id: string;
  sha256: string;
  user_id: string;
  created_at: string;
  revoked_at: string | null;
  fingerprint: string;
};
export type Slot = {
  id: string;
  day: string;
  version_id: string;
  approval_id: string;
  scheduled_at: string;
  frozen_at: string | null;
  paused: boolean;
};
export type Delivery = {
  rearmed_at: string | null;
  id: string;
  slot_id: string;
  platform: Platform;
  account_id: string;
  state:
    | "pending"
    | "claimed"
    | "submitted"
    | "published"
    | "unknown"
    | "failed_before_send"
    | "cancelled";
  external_id: string | null;
  link: string | null;
  error: string | null;
};
export type Snapshot = {
  userId: string;
  role: Role;
  today: string;
  episodes: Episode[];
  versions: Version[];
  assets: Asset[];
  jobs: Job[];
  approvals: Approval[];
  slots: Slot[];
  deliveries: Delivery[];
  attempts: {
    id: string;
    delivery_id: string;
    created_at: string;
    received_at: string | null;
    outcome: string | null;
    external_id: string | null;
  }[];
  reviews: {
    id: string;
    version_id: string;
    asset_id: string;
    user_id: string;
    created_at: string;
  }[];
  metrics: (MetricInput & { source: string })[];
  events: {
    kind: string;
    detail: string;
    created_at: string;
    delivery_id: string | null;
  }[];
  settings: {
    enabled: boolean;
    paused: boolean;
    live: boolean;
    missing: string[];
    kit: boolean;
    daily: number;
    monthly: number;
    retention: number;
    lastCheck: { created_at: string; checks: Record<string, unknown> } | null;
    lastRun: string | null;
  };
};
export type Command =
  | { action: "create"; rubric: Rubric; topic: string }
  | { action: "plan"; count: 7 | 30 }
  | { action: "save"; versionId: string; content: Content }
  | { action: "restore" | "render"; versionId: string }
  | { action: "generate"; versionId: string; part: "scene" | "phrase" | "all" }
  | { action: "upload"; versionId: string; size: number }
  | { action: "import"; assetId: string }
  | { action: "cancel"; jobId: string }
  | { action: "preview" | "review"; versionId: string; assetId: string }
  | { action: "approve"; reviewIds: string[] }
  | { action: "revoke"; approvalId: string }
  | { action: "schedule"; approvalId: string; day: string }
  | { action: "pauseSlot"; slotId: string; paused: boolean }
  | { action: "settings"; paused: boolean; enabled: boolean }
  | {
      action: "verify";
      deliveryId: string;
      result: "published" | "absent" | "unknown";
      link: string;
      externalId: string;
    }
  | { action: "rearm"; deliveryId: string }
  | { action: "metrics"; csv: string }
  | { action: "member"; userId: string; role: Role | "remove" };
export type Reply = {
  snapshot: Snapshot;
  episodeId?: string;
  url?: string;
  poster?: string;
  assetId?: string;
  reviewId?: string;
};
