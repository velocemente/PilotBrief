import ExpoModulesCore
import PDFKit

public class PdfViewerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PdfViewer")

    View(PdfViewerView.self) {
      Events("onPage", "onFail")
      Prop("uri") { (view: PdfViewerView, uri: URL) in view.open(uri) }
      AsyncFunction("goTo") { (view: PdfViewerView, page: Int) in view.goTo(page) }.runOnQueue(.main)
      AsyncFunction("find") { (view: PdfViewerView) in view.find() }.runOnQueue(.main)
    }
  }
}

// PDFView zooms and scrolls inside its own frame, so the rest of the app never changes size.
final class PdfViewerView: ExpoView {
  private let pdf = PDFView()
  private var shown: URL?
  private var fitted: CGSize = .zero
  let onPage = EventDispatcher()
  let onFail = EventDispatcher()

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    pdf.displayMode = .singlePageContinuous
    pdf.displayDirection = .vertical
    pdf.backgroundColor = .systemGroupedBackground
    pdf.isFindInteractionEnabled = true
    addSubview(pdf)
    NotificationCenter.default.addObserver(self, selector: #selector(pageChanged), name: .PDFViewPageChanged, object: pdf)
  }

  deinit { NotificationCenter.default.removeObserver(self) }

  override func layoutSubviews() {
    super.layoutSubviews()
    pdf.frame = bounds
    fit()
  }

  func open(_ url: URL) {
    guard url != shown else { return }
    shown = url
    guard let document = PDFDocument(url: url) else {
      pdf.document = nil
      onFail()
      return
    }
    pdf.document = document
    fitted = .zero
    fit()
  }

  // Fits the width once per size (first show, rotation, Split View). After that the crew's zoom stays.
  private func fit() {
    guard pdf.document != nil, bounds.width > 0, bounds.size != fitted else { return }
    let page = pdf.currentPage
    fitted = bounds.size
    pdf.autoScales = true
    let scale = pdf.scaleFactorForSizeToFit
    guard scale > 0 else { return }
    pdf.minScaleFactor = scale * 0.8
    pdf.maxScaleFactor = scale * 6
    if let page { pdf.go(to: page) }
  }

  func goTo(_ number: Int) {
    guard let page = pdf.document?.page(at: number - 1) else { return }
    pdf.go(to: page)
  }

  func find() { pdf.findInteraction.presentFindNavigator(showingReplace: false) }

  @objc private func pageChanged() {
    guard let document = pdf.document, let page = pdf.currentPage else { return }
    onPage(["page": document.index(for: page) + 1, "of": document.pageCount])
  }
}
