// Space out events delivered in a single network chunk. Idle connections do not need a polling timer.
export function createStreamRenderer<T>(interval: number, render: (event: T) => void) {
  let pending = Promise.resolve();
  let active = true;

  return {
    push(event: T) {
      pending = pending.then(async () => {
        if (!active) return;
        render(event);
        await new Promise(resolve => setTimeout(resolve, interval));
      });
    },
    finish: () => pending,
    cancel() {
      active = false;
    },
  };
}
