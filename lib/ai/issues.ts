/** The sole diagnostics exposed by the UI and the Preview verification script.
 * Never forward upstream text, request IDs, response bodies or error causes. */
export type IssueCode =
  | "configuration"
  | "identity"
  | "model"
  | "policy"
  | "budget"
  | "rate_limit"
  | "timeout"
  | "invalid_output"
  | "provider";

export class ProviderIssue extends Error {
  constructor(public readonly code: IssueCode) {
    super(code);
  }
}

export function asIssue(error: unknown): ProviderIssue {
  let source = error;
  for (let depth = 0; depth < 4 && source instanceof Error; depth++) {
    if (source instanceof ProviderIssue) return source;
    source = source.cause;
  }
  const { name, message, statusCode } =
    typeof error === "object" && error !== null
      ? (error as { name?: string; message?: string; statusCode?: number })
      : {};
  const hint = [name, message]
    .filter((value) => typeof value === "string")
    .join(" ");
  if (/timeout|timed out|abort/i.test(hint))
    return new ProviderIssue("timeout");
  if (
    statusCode === 402 ||
    /budget|insufficient[_ ]quota|billing|credit balance|credits? (?:are )?exhausted|insufficient funds/i.test(
      hint,
    )
  )
    return new ProviderIssue("budget");
  if (
    /policy|retention|zero.?data|\bzdr\b|prompt.?training|no.{0,30}providers?.{0,40}(?:support|available|satisfy|meet|match)/i.test(
      hint,
    )
  )
    return new ProviderIssue("policy");
  if (
    statusCode === 401 ||
    statusCode === 403 ||
    /authentication|forbidden|oidc|invalid.api.key/i.test(hint)
  )
    return new ProviderIssue("identity");
  if (
    statusCode === 404 ||
    /model.?not.?found|no such model|unsupported model/i.test(hint)
  )
    return new ProviderIssue("model");
  if (statusCode === 429 || /rate.?limit/i.test(hint))
    return new ProviderIssue("rate_limit");
  if (/NoObjectGenerated|NoOutputGenerated|TypeValidation|ZodError/i.test(hint))
    return new ProviderIssue("invalid_output");
  return new ProviderIssue("provider");
}

export function proofHeaders(
  task: "chat" | "analysis" | "transcribe" | "oral",
  model: string,
) {
  return { "x-paco-task": task, "x-paco-model": model };
}
