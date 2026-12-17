export const accounts = {
  instagram: "17841453492455891",
  facebook: "1431622363375808",
  youtube: "UC25SIZ3ubsw0XqgJvDI9Kcw",
} as const;
export type Platform = keyof typeof accounts | "tiktok";
export type Rubric = "defi" | "examen" | "chiffre";
export type Source = {
  nature?: "advice" | "law" | "sanction" | "exam";
  statement?: string;
  figure?: { year: number; unit: string; scope: string; value: string };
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
  direction?: {
    competency: "C1" | "C2" | "C3" | "C4";
    hook: string;
    cue: string;
    beats: {
      kind: "question" | "reaction" | "answer" | "advice" | "close";
      gesture: string;
      text: string;
    }[];
  };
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
  created_by: string | null;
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
export type Proposal = {
  id: string;
  monday: string;
  day: string;
  rubric: Rubric;
  state:
    | "queued"
    | "writing"
    | "rendering"
    | "ready"
    | "blocked"
    | "scheduled"
    | "occupied";
  episode_id: string | null;
  version_id: string | null;
  job_id: string | null;
  asset_id: string | null;
  instruction: string;
  attempts: number;
  next_try: string;
  reason: string;
  model: string;
};
export type Snapshot = {
  now: string;
  weeks: { monday: string }[];
  proposals: Proposal[];
  reminders: {
    monday: string;
    ready: number;
    blocked: number;
    message: string;
    email_state: string;
    created_at: string;
  }[];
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
    attested?: boolean;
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
    makePairing?: "ready" | "paired";
    makeConnectUrl?: string;
    worker_login: boolean;
    usage: {
      label: string;
      calls: number;
      tokens: number;
      usd: number;
      voiceEUR: number;
      pendingUSD: number;
      confirmed: number;
      byok: number;
      uncertain: number;
    }[];
    preparation: boolean;
    notifications: boolean;
    prepare_at: string;
    remind_at: string;
    health: {
      component: string;
      checked_at: string;
      success_at: string | null;
      validatedAt?: string | null;
      ok: boolean | null;
      detail: string;
      remedy: string;
    }[];
    costs: {
      provider: string;
      day: number;
      month: number;
      actual: number | null;
      uncertain: number;
      dailyLimit: number | null;
      monthlyLimit: number | null;
      weekEstimate: number | null;
    }[];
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
  | {
      action: "automation";
      preparation: boolean;
      notifications: boolean;
      prepare_at: string;
      remind_at: string;
    }
  | {
      action: "attest";
      versionId: string;
      assetId: string;
      sources: true;
      rights: true;
      youtube: true;
    }
  | {
      action: "program";
      items: { versionId: string; reviewId: string; day: string }[];
    }
  | {
      action: "correct";
      versionId: string;
      assetId: string;
      instruction: string;
    }
  | { action: "replace"; versionId: string; assetId: string }
  | { action: "create"; rubric: Rubric; topic: string }
  | { action: "plan"; count: 7 | 30 }
  | { action: "save"; versionId: string; content: Content }
  | { action: "restore" | "render"; versionId: string }
  | { action: "reconcileStudio" }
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
  results?: {
    versionId: string;
    day: string;
    ok: boolean;
    error?: string;
    suggestion?: string;
  }[];
  snapshot: Snapshot;
  episodeId?: string;
  url?: string;
  poster?: string;
  assetId?: string;
  reviewId?: string;
};
