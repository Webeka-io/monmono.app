export type PracticeKind =
  | "oral"
  | "programme"
  | "manoeuvre"
  | "examen"
  | "settings";
export type PracticeSession = {
  id: string;
  kind: PracticeKind;
  revision: number;
  state: Record<string, unknown>;
  complete: boolean;
  updatedAt: string;
};

export type PracticeAttempt = {
  id: string;
  kind: PracticeKind;
  sessionId: string | null;
  itemId: string;
  version: string;
  objectiveId: string | null;
  correct: boolean | null;
  assisted: boolean;
  details: Record<string, unknown>;
  createdAt: string;
};

export type Reminder = {
  itemId: string;
  kind: PracticeKind;
  objectiveId: string | null;
  due: string;
  level: number;
};

export type Practice = {
  sessions: PracticeSession[];
  attempts: PracticeAttempt[];
  reminders: Reminder[];
};
