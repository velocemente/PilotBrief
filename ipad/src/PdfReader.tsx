// Reads the text of an OFP PDF in a hidden page with no network. Mounted only while importing.
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import reader from '../core/generated/reader';
import { startJob, type ReaderJob } from './readerProtocol';

export function PdfReader({ job }: { job: ReaderJob }) {
  const web = useRef<WebView<{}>>(null);
  const running = useRef<ReturnType<typeof startJob> | null>(null);
  useEffect(() => () => running.current?.stop(), []);
  return (
    <View style={styles.hidden} pointerEvents="none" accessibilityElementsHidden>
      <WebView<{}>
        ref={web} source={{ html: reader }} originWhitelist={['*']} javaScriptEnabled incognito
        onShouldStartLoadWithRequest={r => r.url === 'about:blank' || r.url.startsWith('data:')}
        onLoadEnd={() => {
          running.current ??= startJob(job, {
            add: piece => web.current?.injectJavaScript(`pbAdd("${piece}");true;`),
            read: () => web.current?.injectJavaScript('pbRead(1);true;'),
          });
        }}
        onMessage={e => running.current?.message(e.nativeEvent.data)}
        onContentProcessDidTerminate={() => job.reject(new Error('This iPad ran out of memory while reading the PDF. Close other apps and try again.'))}
        onError={() => job.reject(new Error('The PDF reader could not start. Try again.'))}
      />
    </View>
  );
}
// Not display:none, which can pause the page.
const styles = StyleSheet.create({ hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 } });
