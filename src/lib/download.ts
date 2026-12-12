/** Hand the listener a file to save.
 *
 *  On iPhone, Safari shows a JSON blob inline instead of downloading it, and a
 *  web app added to the home screen has no downloads at all. There the share
 *  sheet is the way a file reaches Files, another app, or the Sleepcast app's
 *  restore. Anywhere the share sheet can't take files, the download link does. */
export async function downloadFile(blob: Blob, name: string): Promise<void> {
  if (await shareFile(blob, name)) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  // Revoking in the same tick as click() can race the browser's own
  // download handoff and cancel it — hold the URL alive a beat longer.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** True when the share sheet took the file (or the listener dismissed it). */
export async function shareFile(blob: Blob, name: string, nav: Navigator = navigator): Promise<boolean> {
  if (typeof File === "undefined" || typeof nav.canShare !== "function" || typeof nav.share !== "function") return false;
  const file = new File([blob], name, { type: blob.type });
  if (!nav.canShare({ files: [file] })) return false;
  try {
    await nav.share({ files: [file], title: name });
    return true;
  } catch (e) {
    // Dismissed: nothing more to do. Anything else: fall back to the link.
    return (e as { name?: string })?.name === "AbortError";
  }
}
