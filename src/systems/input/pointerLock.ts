/**
 * Safely requests pointer lock while handling both synchronous exceptions
 * and async Promise rejections (e.g., WrongDocumentError / NotAllowedError in modern Chromium).
 */
export function safeRequestPointerLock(element?: HTMLElement | null): void {
  const target = element ?? document.querySelector('canvas');
  if (!target || typeof target.requestPointerLock !== 'function') return;
  try {
    const result = target.requestPointerLock() as unknown as Promise<void> | undefined;
    if (result && typeof result.catch === 'function') {
      result.catch(() => {
        // Gracefully ignore when browser/iframe denies pointer lock
      });
    }
  } catch {
    // Gracefully ignore synchronous denial
  }
}
