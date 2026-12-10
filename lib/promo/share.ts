export function copyPromoText(value: string) {
  return navigator.clipboard.writeText(value);
}

export async function sharePromoLink(data: ShareData, fallback: () => Promise<void>) {
  if (!navigator.share) return fallback();
  try {
    await navigator.share(data);
  } catch (error) {
    if (!(error instanceof Error && error.name === "AbortError")) throw error;
  }
}
