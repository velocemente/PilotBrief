Pod::Spec.new do |s|
  s.name           = 'PdfViewer'
  s.version        = '1.0.0'
  s.summary        = 'OFP viewer for PilotBrief'
  s.description    = 'Shows a PDF in Apple PDFKit, with its own zoom'
  s.author         = 'PilotBrief'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.{h,m,mm,swift}'
end
