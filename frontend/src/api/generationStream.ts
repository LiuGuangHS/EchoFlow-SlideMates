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
  await response.body
    .pipeThrough(new TextDecoderStream())
    .pipeThrough(new EventSourceParserStream())
    .pipeTo(new WritableStream({
      write({ event, data }) {
        let payload;
        try {
          payload = JSON.parse(data);
        } catch {
          // A malformed message must not discard subsequent pages in the stream.
          return;
        }
        if (!payload || typeof payload !== 'object') return;
        if (event === itemEvent) onItem(payload);
        else if (event === 'done') onDone(payload);
        else if (event === 'error' && typeof payload.message === 'string') onError(payload.message);
      },
    }));
}
