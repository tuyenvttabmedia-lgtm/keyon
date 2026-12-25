export async function shutdownWorkerRuntime(input: {
  stopAccepting: Array<(() => void) | void>;
  closeWorkers: () => Promise<void>;
  closeResources: () => Promise<void>;
  timeoutMs: number;
  exit: (code: number) => void;
}) {
  for (const stop of input.stopAccepting) {
    if (typeof stop === "function") stop();
  }

  let finished = false;
  const timer = setTimeout(() => {
    if (!finished) input.exit(1);
  }, input.timeoutMs);
  timer.unref?.();

  try {
    await input.closeWorkers();
    await input.closeResources();
    finished = true;
    clearTimeout(timer);
    input.exit(0);
  } catch {
    finished = true;
    clearTimeout(timer);
    input.exit(1);
  }
}
