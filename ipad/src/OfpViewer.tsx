// The OFP itself, in Apple's PDFKit (modules/pdf-viewer). Pinching here zooms only the PDF.
import { requireNativeView } from 'expo';
import type { ComponentType, Ref } from 'react';
import type { NativeSyntheticEvent, ViewProps } from 'react-native';

export interface OfpViewerRef { goTo(page: number): Promise<void>; find(): Promise<void> }
export interface OfpViewerProps extends ViewProps {
  ref?: Ref<OfpViewerRef>;
  uri: string;
  onPage?: (e: NativeSyntheticEvent<{ page: number; of: number }>) => void;
  onFail?: () => void;
}
export const OfpViewer: ComponentType<OfpViewerProps> = requireNativeView('PdfViewer');
