import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateDescriptionsStream, generateOutlineStream } from '@/api/endpoints';

function streamResponse(text: string) {
  const bytes = new TextEncoder().encode(text);
  return new Response(new ReadableStream({
    start(controller) {
      // Split both UTF-8 characters and CRLF boundaries across network packets.
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  }));
}

describe('generation streams', () => {
  afterEach(() => {
    localStorage.removeItem('banana-access-code');
    vi.restoreAllMocks();
  });

  it('delivers multiline outline events and completion after a malformed message', async () => {
    localStorage.setItem('banana-access-code', 'test-code');
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(streamResponse(
      ': heartbeat\r\n\r\nevent:page\r\ndata:invalid\r\n\r\n' +
      'event:page\r\ndata:{"index":0,\r\ndata:"title":"封面","points":[]}\r\n\r\n' +
      'event: done\ndata: {"total":1,"pages":[],"complete":true}\n\n'
    ));
    const callbacks = { onPage: vi.fn(), onDone: vi.fn(), onError: vi.fn() };
    await generateOutlineStream('deck', callbacks, 'zh', true);
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/projects\/deck\/generate\/outline\/stream$/), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Access-Code': 'test-code' },
      body: JSON.stringify({ language: 'zh', lock_page_count: true }),
    });
    expect(callbacks.onPage).toHaveBeenCalledTimes(1);
    expect(callbacks.onPage).toHaveBeenCalledWith({ index: 0, title: '封面', points: [] });
    expect(callbacks.onDone).toHaveBeenCalledWith({ total: 1, pages: [], complete: true });
    expect(callbacks.onError).not.toHaveBeenCalled();
  });

  it.each(['outline', 'descriptions'])('stops the %s reader at the first done event', async stage => {
    const cancel = vi.fn();
    const response = new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(
          'event:done\ndata:{"total":0,"pages":[]}\n\nevent:error\ndata:{"message":"late"}\n\n'
        ));
      },
      cancel,
    }));
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);
    const callbacks = { onPage: vi.fn(), onDescription: vi.fn(), onDone: vi.fn(), onError: vi.fn() };
    const generation = stage === 'outline'
      ? generateOutlineStream('deck', callbacks, 'zh')
      : generateDescriptionsStream('deck', callbacks, 'zh');
    await vi.waitFor(() => expect(cancel).toHaveBeenCalledOnce());
    await generation;
    expect(callbacks.onDone).toHaveBeenCalledOnce();
    expect(callbacks.onError).not.toHaveBeenCalled();
  });

  it('routes descriptions, server errors and completion warnings to their callbacks', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(streamResponse(
      'event:description\ndata:{"page_index":0,"page_id":"a","text":"正文"}\n\n' +
      'event:error\ndata:{"message":"Missing page"}\n\n' +
      'event:done\ndata:{"total":1,"pages":[],"warning":"Incomplete"}\n\n'
    ));
    const callbacks = { onDescription: vi.fn(), onDone: vi.fn(), onError: vi.fn() };
    await generateDescriptionsStream('deck', callbacks, 'en', 'detailed');
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/descriptions\/stream$/), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: 'en', detail_level: 'detailed' }),
    });
    expect(callbacks.onDescription).toHaveBeenCalledWith({ page_index: 0, page_id: 'a', text: '正文' });
    expect(callbacks.onError).toHaveBeenCalledWith('Missing page');
    expect(callbacks.onDone).toHaveBeenCalledWith({ total: 1, pages: [], warning: 'Incomplete' });
  });
});
