export async function cancelBriefingRun(
  runId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = await fetch(`/api/runs/${runId}/cancel`, {
    method: "POST",
    headers: { Origin: window.location.origin },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    return { ok: false, error: body.error ?? `Could not stop (HTTP ${res.status})` };
  }
  return { ok: true };
}