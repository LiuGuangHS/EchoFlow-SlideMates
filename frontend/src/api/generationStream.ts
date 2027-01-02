import { EventSourceParserStream } from 'eventsource-parser/stream';
import { getBaseURL } from './client';

interface GenerationStream<Item, Result> {
  onItem: (item: Item) => void;
  onDone: (result: Result) => void;
  onError: (message: string) => void;
}

export async function streamGeneration<Item, Result>(
  projectId: string,
  stage: 'outline' | 'descriptions',
  params: Record<string, unknown>,
  { onItem, onDone, onError }: GenerationStream<Item, Result>,
) {
  const accessCode = localStorage.getItem('banana-access-code');
  const response = await fetch(`${getBaseURL()}/api/projects/${projectId}/generate/${stage}/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(accessCode ? { 'X-Access-Code': accessCode } : {}),
    },
    body: JSON.stringify(params),
  });
  if (!response.ok || !response.body) {
    onError(`HTTP ${response.status}`);
    return;
  }

  const itemEvent = stage === 'outline' ? 'page' : 'description';
  const reader = response.body
    .pipeThrough(new TextDecoderStream())
    .pipeThrough(new EventSourceParserStream())
    .getReader();
  try {
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      const { event, data } = chunk.value;
      let payload;
      try {
        payload = JSON.parse(data);
      } catch {
        // A malformed message must not discard subsequent pages in the stream.
        continue;
      }
      if (!payload || typeof payload !== 'object') continue;
      if (event === 'done') {
        onDone(payload);
        return;
      }
      if (event === itemEvent) onItem(payload);
      else if (event === 'error' && typeof payload.message === 'string') onError(payload.message);
    }
  } finally {
    // A provider can leave the connection open after sending the final snapshot.
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
