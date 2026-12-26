import { useEffect, useRef } from 'react';
import reader from '../core/generated/reader';
import { startJob, type ReaderJob } from './readerProtocol';

export function PdfReader({ job }: { job: ReaderJob }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const running = useRef<ReturnType<typeof startJob> | null>(null);
  useEffect(() => () => running.current?.stop(), []);
  return (
    <iframe
      ref={frame} srcDoc={reader} style={{ display: 'none' }}
      onLoad={() => {
        const w = frame.current!.contentWindow as any;
        w.ReactNativeWebView = { postMessage: (s: string) => running.current?.message(s) };
        running.current ??= startJob(job, { add: piece => w.pbAdd(piece), read: () => w.pbRead(1) });
      }}
    />
  );
}
