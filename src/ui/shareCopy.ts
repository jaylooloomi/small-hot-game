export type ShareCopyOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

export interface ShareCopyInput {
  title: string;
  text: string;
  url: string;
}

export interface ShareCopyDeps {
  /** True on phones; the native share sheet is only offered there. */
  isMobile: boolean;
  /** Native share sheet, when the platform has one. */
  share?: (data: { title: string; text: string; url: string }) => Promise<void>;
  /** Clipboard write, when the platform has one. */
  writeText?: (text: string) => Promise<void>;
  /** Called ONLY when the share or copy really succeeded (drives the share_copy event). */
  track: () => void;
}

function isUserCancel(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { name?: string }).name === 'AbortError';
}

/**
 * Shares or copies the result text. Outcomes:
 * - 'shared' / 'copied': really succeeded; `track` was called exactly once.
 * - 'cancelled': the user dismissed the native share sheet; nothing is tracked or reported as copied.
 * - 'failed': no working share/clipboard path; the caller should offer manual copy. Nothing is tracked.
 */
export async function copyShareText(input: ShareCopyInput, deps: ShareCopyDeps): Promise<ShareCopyOutcome> {
  let outcome: 'shared' | 'copied' | null = null;

  if (deps.isMobile && deps.share) {
    try {
      await deps.share({ title: input.title, text: input.text, url: input.url });
      outcome = 'shared';
    } catch (error) {
      if (isUserCancel(error)) return 'cancelled';
      // Native share failed for another reason: fall through to the clipboard.
    }
  }

  if (!outcome && deps.writeText) {
    try {
      await deps.writeText(`${input.text}\n${input.url}`);
      outcome = 'copied';
    } catch {
      return 'failed';
    }
  }

  if (!outcome) return 'failed';
  deps.track();
  return outcome;
}
