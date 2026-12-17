import { gatewayRoute } from "./gateway";
import { ProviderIssue } from "./issues";

export function resolveGateway(
  feature: "chat" | "analysis",
  env: Record<string, string | undefined> = process.env,
  runtimeToken?: () => string,
) {
  const route = gatewayRoute(feature, env, "app", runtimeToken);
  if (!route.ok) throw new ProviderIssue(route.code);
  return route;
}
export function gatewaySettings(feature: "chat" | "analysis") {
  const route = gatewayRoute(feature);
  return route.ok ? route : null;
}
