import { describe, expect, it, vi } from 'vitest';
import { copyShareText } from './shareCopy';

const input = { title: 'T', text: 'I beat 42% of cats', url: 'https://example.test/game/' };

function abortError() {
  const e = new Error('dismissed');
  e.name = 'AbortError';
  return e;
}

describe('copyShareText (複製失敗時不假裝成功，只有真的成功才送 share_copy)', () => {
  it('desktop clipboard success: outcome copied, event tracked once', async () => {
    const track = vi.fn();
    const writeText = vi.fn().mockResolvedValue(undefined);
    const outcome = await copyShareText(input, { isMobile: false, writeText, track });
    expect(outcome).toBe('copied');
    expect(writeText).toHaveBeenCalledWith('I beat 42% of cats\nhttps://example.test/game/');
    expect(track).toHaveBeenCalledTimes(1);
  });

  it('clipboard permission denied: outcome failed, event NOT tracked', async () => {
    const track = vi.fn();
    const writeText = vi.fn().mockRejectedValue(new Error('NotAllowedError'));
    const outcome = await copyShareText(input, { isMobile: false, writeText, track });
    expect(outcome).toBe('failed');
    expect(track).not.toHaveBeenCalled();
  });

  it('no clipboard API at all: outcome failed, event NOT tracked', async () => {
    const track = vi.fn();
    const outcome = await copyShareText(input, { isMobile: false, track });
    expect(outcome).toBe('failed');
    expect(track).not.toHaveBeenCalled();
  });

  it('mobile native share success: outcome shared, event tracked once', async () => {
    const track = vi.fn();
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn().mockResolvedValue(undefined);
    const outcome = await copyShareText(input, { isMobile: true, share, writeText, track });
    expect(outcome).toBe('shared');
    expect(share).toHaveBeenCalledWith({ title: 'T', text: input.text, url: input.url });
    expect(writeText).not.toHaveBeenCalled();
    expect(track).toHaveBeenCalledTimes(1);
  });

  it('user dismisses the share sheet: cancelled, nothing tracked, no clipboard fallback', async () => {
    const track = vi.fn();
    const share = vi.fn().mockRejectedValue(abortError());
    const writeText = vi.fn().mockResolvedValue(undefined);
    const outcome = await copyShareText(input, { isMobile: true, share, writeText, track });
    expect(outcome).toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
  });

  it('native share breaks for another reason: falls back to clipboard, tracked only if that succeeds', async () => {
    const track = vi.fn();
    const share = vi.fn().mockRejectedValue(new Error('share broke'));
    const writeText = vi.fn().mockResolvedValue(undefined);
    const outcome = await copyShareText(input, { isMobile: true, share, writeText, track });
    expect(outcome).toBe('copied');
    expect(track).toHaveBeenCalledTimes(1);
  });

  it('native share breaks and clipboard also fails: failed, nothing tracked', async () => {
    const track = vi.fn();
    const share = vi.fn().mockRejectedValue(new Error('share broke'));
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    const outcome = await copyShareText(input, { isMobile: true, share, writeText, track });
    expect(outcome).toBe('failed');
    expect(track).not.toHaveBeenCalled();
  });
});
