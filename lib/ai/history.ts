import "server-only";
import { admin } from "../server";
import type { Account } from "./server";
import type { Message } from "./context";
import { Busy, ForgottenTurn } from "./request";
import { DuplicateUsage } from "../access";
import { goalDecision, type GoalConclusion } from "../journal/goals";

export async function recent(
  { db, userId }: Account,
  limit = 30,
): Promise<Message[]> {
  const { data, error } = await db
    .from("messages")
    .select("*")
    .eq("user_id", userId)
    .eq("conversation_id", userId)
    .order("created_at", { ascending: false })
    .order("role")
    .limit(limit);
  if (error) throw new Error("history_read");
  return data.reverse();
}

export async function lookup(
  { db, userId }: Account,
  id: string,
  text: string,
) {
  const { data, error } = await db
    .from("messages")
    .select("*")
    .eq("user_id", userId)
    .eq("conversation_id", userId)
    .eq("id", id);
  if (error) throw new Error("history_read");
  if (!data.length) return null;
  const answer = data.find((m) => m.role === "assistant");
  if (!answer || data.find((m) => m.role === "user")?.content !== text)
    throw new DuplicateUsage(true);
  if (
    answer.status === "pending" &&
    Date.parse(answer.created_at) > Date.now() - 120_000
  )
    throw new Busy();
  return answer;
}

// One server-owned question/answer pair per student and client UUID. A retry
// claims only a failed or stale turn via compare-and-swap.
export async function claim(
  userId: string,
  id: string,
  text: string,
  revision: number,
  prior: Message | null,
) {
  const client = admin();
  const key = { user_id: userId, conversation_id: userId, id };
  const created_at = new Date().toISOString();
  if (!prior) {
    const conversation = await client
      .from("conversations")
      .upsert(
        { id: userId, user_id: userId },
        { onConflict: "id", ignoreDuplicates: true },
      );
    if (conversation.error) throw new Error("conversation_write");
    const { error } = await client.from("messages").insert([
      {
        ...key,
        created_at,
        revision,
        role: "user",
        status: "complete",
        content: text,
      },
      {
        ...key,
        created_at,
        revision,
        role: "assistant",
        status: "pending",
        content: "",
      },
    ]);
    if (error?.code === "PT409" && error.message === "paco_forgotten_turn")
      throw new ForgottenTurn();
    if (error?.code === "23505") throw new Busy();
    if (error) throw new Error("turn_write");
  } else {
    const { data, error } = await client
      .from("messages")
      .update({ created_at, status: "pending", content: "", revision })
      .match({
        ...key,
        role: "assistant",
        status: prior.status,
        created_at: prior.created_at,
      })
      .select("id")
      .maybeSingle();
    if (error || !data) throw new Busy();
  }
  return async function finish(
    content: string,
    status: "complete" | "interrupted",
    conclusion?: GoalConclusion,
  ) {
    if (status === "complete" && conclusion) {
      const event = goalDecision(conclusion, created_at, crypto.randomUUID());
      if (event) {
        const { data, error } = await client.rpc("paco_goal_action", {
          p_user: userId,
          p_action: "finish",
          p_input: {
            turn: id,
            at: created_at,
            answer: content,
            epoch: conclusion.epoch,
            event,
          },
        });
        if (error || !data) throw new Error("turn_update");
        return;
      }
    }
    const { data, error } = await client
      .from("messages")
      .update({ content, status })
      .match({ ...key, role: "assistant", status: "pending", created_at })
      .select("id")
      .maybeSingle();
    if (error || !data) throw new Error("turn_update");
  };
}
