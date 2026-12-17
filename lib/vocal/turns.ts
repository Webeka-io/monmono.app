type MessagePayload = {
  message: string;
  role: "user" | "agent";
  event_id: number;
  response_id?: string;
};

export type CallTurn = {
  id: string;
  role: "user" | "agent";
  text: string;
  interrupted: boolean;
};

// Les événements intermédiaires ne rentrent pas dans ce flux. Une correction
// remplace la ligne existante, y compris si une nouvelle réponse a commencé.
export function transcript(publish: (turn: CallTurn) => void) {
  const turns = new Map<string, CallTurn>();
  const byEvent = new Map<number, string>();
  let current: string | undefined;
  function put(turn: CallTurn) {
    const prior = turns.get(turn.id);
    if (prior?.text === turn.text && prior.interrupted === turn.interrupted)
      return;
    turns.set(turn.id, turn);
    publish(turn);
  }
  return {
    message({
      message,
      role,
      event_id,
      response_id,
    }: Pick<MessagePayload, "message" | "role" | "event_id" | "response_id">) {
      const id = role + "-" + (response_id ?? event_id);
      if (role === "agent") {
        byEvent.set(event_id, id);
        if (turns.has(id)) return;
        current = id;
      }
      put({ id, role, text: message, interrupted: false });
    },
    correction({
      corrected_agent_response,
      response_id,
      event_id,
      original_agent_response,
    }: {
      corrected_agent_response: string;
      response_id?: string;
      event_id: number;
      original_agent_response: string;
    }) {
      const id = response_id
        ? "agent-" + response_id
        : (byEvent.get(event_id) ??
          [...turns.values()]
            .reverse()
            .find(
              (t) => t.role === "agent" && t.text === original_agent_response,
            )?.id ??
          "agent-" + event_id);
      put({
        id,
        role: "agent",
        text: corrected_agent_response,
        interrupted: true,
      });
      if (current === id) current = undefined;
    },
    interrupt() {
      const turn = current && turns.get(current);
      if (turn) put({ ...turn, interrupted: true });
      current = undefined;
    },
    completed() {
      current = undefined;
    },
  };
}
