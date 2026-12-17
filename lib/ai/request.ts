export class InvalidInput extends Error {}
export class Busy extends Error {}
export class ForgottenTurn extends Error {}

export async function boundedBody(
  request: Request,
  limit: number,
  mediaType: string,
) {
  const mime = request.headers.get("content-type")?.split(";")[0];
  if (
    mime !== mediaType ||
    !request.body ||
    Number(request.headers.get("content-length")) > limit
  ) {
    throw new InvalidInput();
  }
  const bytes = new Uint8Array(limit);
  const reader = request.body.getReader();
  let offset = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value.length > limit - offset) {
      await reader.cancel();
      throw new InvalidInput();
    }
    bytes.set(value, offset);
    offset += value.length;
  }
  return new Response(bytes.subarray(0, offset), {
    headers: { "content-type": request.headers.get("content-type")! },
  });
}

export async function readJson(request: Request, max: number) {
  const body = await boundedBody(request, max, "application/json");
  try {
    return await body.json();
  } catch {
    throw new InvalidInput();
  }
}
