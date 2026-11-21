import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintPreviewPageGuides } from "@/components/print-preview-page-guides";
import { PrintPreviewToolbar } from "@/components/print-preview-toolbar";
import {
  isPrintPreviewEnabled,
  type PrintPreviewDocId,
  resolvePrintPreviewDoc,
  resolvePrintPreviewGuides,
  resolvePrintPreviewSimulate,
} from "@/lib/print-preview";
import IndustrialCaseStudyPage from "../(site)/casos/analitica-industrial/page";
import CartografiaMineraPage from "../(site)/casos/cartografia-minera/page";
import CvPage from "../(site)/cv/page";
import MiningIndicatorsPage from "../(site)/indicadores-mineros/page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Print Preview (Desarrollo)",
  description:
    "Vista previa de ancho completo para probar estilos CSS @media print de CV y casos de estudio.",
  robots: { index: false, follow: false },
};

function renderPreviewDocument(docId: PrintPreviewDocId) {
  switch (docId) {
    case "analitica-industrial":
      return <IndustrialCaseStudyPage />;
    case "indicadores-mineros":
      return <MiningIndicatorsPage />;
    case "cartografia-minera":
      return <CartografiaMineraPage />;
    default:
      return <CvPage />;
  }
}

export default async function PrintPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{
    doc?: string | string[];
    mode?: string | string[];
    simulate?: string | string[];
    guides?: string | string[];
  }>;
}) {
  if (!isPrintPreviewEnabled()) {
    notFound();
  }

  const resolved = await searchParams;
  const docId = resolvePrintPreviewDoc(resolved.doc);
  const simulatePrint = resolvePrintPreviewSimulate(resolved.mode, resolved.simulate);
  const showGuides = resolvePrintPreviewGuides(resolved.guides);

  return (
    <main id="print-preview-main" className="min-h-screen w-full bg-bg text-ink">
      <PrintPreviewToolbar docId={docId} simulatePrint={simulatePrint} showGuides={showGuides} />
      <div
        data-print-preview-container
        data-simulate-print={simulatePrint ? "true" : "false"}
        data-page-guides={showGuides ? "true" : "false"}
        className="print-preview-container w-full"
      >
        {renderPreviewDocument(docId)}
        <PrintPreviewPageGuides enabled={showGuides} />
      </div>
    </main>
  );
}
