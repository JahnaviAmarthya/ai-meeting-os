import { Download, FileDown, Loader2 } from "lucide-react";
import { useState } from "react";
import { documentsApi } from "../../api/documents";

const EXPORTS = [
  { type: "summary", label: "Summary" },
  { type: "action_items", label: "Action Items" },
  { type: "executive_report", label: "Executive Report" },
];

export default function ExportPanel({ meetingId, canExport }) {
  const [exporting, setExporting] = useState(null);

  const handleExport = async (exportType) => {
    setExporting(exportType);
    try {
      const { document_id } = await documentsApi.export(meetingId, exportType);
      await documentsApi.download(meetingId, document_id, `${exportType}.pdf`);
    } finally {
      setExporting(null);
    }
  };

  if (!canExport) return null;

  return (
    <div className="glass-card mt-5 p-5">
      <div className="mb-4 flex items-center gap-2">
        <FileDown size={16} className="text-accent-hover" />
        <h2 className="text-sm font-semibold text-text-primary">Export</h2>
      </div>
      <div className="flex flex-wrap gap-2">
        {EXPORTS.map((e) => (
          <button
            key={e.type}
            onClick={() => handleExport(e.type)}
            disabled={exporting !== null}
            className="btn-ghost !px-3 !py-1.5 text-xs disabled:opacity-50"
          >
            {exporting === e.type ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
            {e.label} PDF
          </button>
        ))}
      </div>
    </div>
  );
}
