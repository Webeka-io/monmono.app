import { Exhausted } from "../access";

// A second device may have spent the final question since the UI read its
// balance. Only this specific refusal can fall back to a new local turn.
// Rate limits, authorization failures and duplicate IDs must still propagate.
export async function chatReservation<T>(
  enabled: boolean,
  reserve: () => Promise<T>,
): Promise<T | null> {
  if (!enabled) return null;
  try {
    return await reserve();
  } catch (error) {
    if (error instanceof Exhausted && error.code === "quota") return null;
    throw error;
  }
}
