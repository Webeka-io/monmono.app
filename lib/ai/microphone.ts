export type RecordingPermission =
  | { ok: true; stream: MediaStream; mimeType: string }
  | { ok: false; message: string };

export async function acquireMicrophone(
  devices: Pick<MediaDevices, "getUserMedia"> | undefined,
  recorder: Pick<typeof MediaRecorder, "isTypeSupported"> | undefined,
): Promise<RecordingPermission> {
  if (!devices?.getUserMedia || !recorder?.isTypeSupported) {
    return {
      ok: false,
      message: "Ce navigateur ne permet pas l’enregistrement. Écris ton récit.",
    };
  }
  const mimeType = [
    "audio/webm;codecs=opus",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ].find((t) => recorder.isTypeSupported(t));
  if (!mimeType)
    return { ok: false, message: "Aucun format compatible. Écris ton récit." };
  try {
    return {
      ok: true,
      stream: await devices.getUserMedia({ audio: true }),
      mimeType,
    };
  } catch {
    return {
      ok: false,
      message:
        "Micro inaccessible. Vérifie ton autorisation ou écris ton récit.",
    };
  }
}
