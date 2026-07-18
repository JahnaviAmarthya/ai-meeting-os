import { Download, FileStack, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { documentsApi } from "../../api/documents";

const DOC_TYPES = [
  { value: "brd", label: "Business Requirement Doc" },
  { value: "user_stories", label: "User Stories" },
  { value: "risk_report", label: "Risk Report" },
  { value: "stakeholder_summary", label: "Stakeholder Summary" },
];

export default function BusinessAnalystPanel({ meetingId, canGenerate }) {
  const [documents, setDocuments] = useState([]);
  const [activeDoc, setActiveDoc] = useState(null);
  const [generating, setGenerating] = useState(null);
  const [exporting, setExporting] = useState(null);

  useEffect(() => {
    documentsApi.list(meetingId).then(setDocuments);
  }, [meetingId]);

  const generate = async (docType) => {
    setGenerating(docType);
    try {
      const doc = await documentsApi.generate(meetingId, docType);
      setDocuments((prev) => [doc, ...prev.filter((d) => d.doc_type !== docType)]);
      setActiveDoc(doc);
    } finally {
      setGenerating(null);
    }
  };

  const openExisting = async (doc) => {
    if (doc.content) {
      setActiveDoc(doc);
      return;
    }
    const full = await documentsApi.get(meetingId, doc.id);
    setActiveDoc(full);
  };

  const exportPdf = async (docType, e) => {
    e.stopPropagation();
    setExporting(docType);
    try {
      const { document_id } = await documentsApi.export(meetingId, docType);
      await documentsApi.download(meetingId, document_id, `${docType}.pdf`);
    } finally {
      setExporting(null);
    }
  };

  if (!canGenerate) return null;

  return (
    <div className="glass-card mt-5 p-5">
      <div className="mb-4 flex items-center gap-2">
        <FileStack size={16} className="text-accent-hover" />
        <h2 className="text-sm font-semibold text-text-primary">Business Analyst Mode</h2>
      </div>

      <div className="flex flex-wrap gap-2">
        {DOC_TYPES.map((dt) => {
          const existing = documents.find((d) => d.doc_type === dt.value);
          return (
            <div key={dt.value} className="flex items-center gap-1">
              <button
                onClick={() => (existing ? openExisting(existing) : generate(dt.value))}
                disabled={generating !== null}
                className="btn-ghost !px-3 !py-1.5 text-xs disabled:opacity-50"
              >
                {generating === dt.value && <Loader2 size={12} className="animate-spin" />}
                {existing ? dt.label : `Generate ${dt.label}`}
              </button>
              {existing && (
                <button
                  onClick={(e) => exportPdf(dt.value, e)}
                  disabled={exporting !== null}
                  title="Download PDF"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-white/[0.06] hover:text-accent-hover disabled:opacity-50"
                >
                  {exporting === dt.value ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {activeDoc && (
        <div className="mt-4 max-h-96 overflow-y-auto rounded-xl border border-border-subtle bg-bg-secondary/60 p-4">
          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-text-primary">{activeDoc.content}</pre>
        </div>
      )}
    </div>
  );
}
