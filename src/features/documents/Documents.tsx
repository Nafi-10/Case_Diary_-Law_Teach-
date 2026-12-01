import { formatNumber } from "../../i18n/format";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import type { FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Download,
  Eye,
  FileText,
  Grid2X2,
  Info,
  List,
  Search,
  Upload,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  Panel,
  downloadText,
} from "../../components/ui";
import { useWorkspace, useWorkspaceActions, useAppActions } from "../../store";
import { formatDate, todayISO, uid } from "../../data/demo";
import type { DocumentRecord } from "../../types";
import { validateDocuments } from "../../domain";
import { CaseSelect } from "../../components/CaseSelect";
import { sampleText, sizeLabel } from "./documentUtils";
import { useDocumentPreview } from "./useDocumentPreview";
import { downloadFile } from "./downloadFile";

export function Documents() {
  const { t } = useTranslation("documents");
  const data = useWorkspace("documents", "profile", "cases");
  const { update, log } = useWorkspaceActions();
  const { notify } = useAppActions();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(params.has("upload"));
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [caseId, setCaseId] = useState(params.get("case") || "");
  const [mode, setMode] = useState("grid");
  const [preview, setPreview] = useState<DocumentRecord | null>(null);
  const filePreview = useDocumentPreview(preview);
  const [files, setFiles] = useState<File[]>([]);
  const [uploadCase, setUploadCase] = useState(params.get("case") || "");
  const [uploadCategory, setUploadCategory] = useState("Court Orders");
  const [error, setError] = useState("");
  const [uploader, setUploader] = useState("All");
  const [date, setDate] = useState("");
  const categories = [
    "Court Orders",
    "Petitions",
    "Evidence",
    "Notices",
    "Agreements",
    "Other",
  ];
  const rows = data.documents.filter(
    (d) =>
      (!query || d.name.toLowerCase().includes(query.toLowerCase())) &&
      (category === "All" || d.category === category) &&
      (!caseId || d.caseId === caseId) &&
      (uploader === "All" || d.uploader === uploader) &&
      (!date || d.date === date),
  );
  const close = () => {
    setOpen(false);
    setParams(caseId ? { case: caseId } : {});
  };
  const download = (d: DocumentRecord) => {
    if (d.sample) downloadText(d.name, sampleText(d, t));
    else if (d.file) downloadFile(d.file, d.name);
    else
      notify(
        t(
          "This file is unavailable on this device. Upload the file again to preview or download it.",
        ),
      );
  };
  const upload = (e: FormEvent) => {
    e.preventDefault();
    if (!files.length) {
      setError("Choose at least one document.");
      return;
    }
    const fileError = validateDocuments(files);
    if (fileError) {
      setError(fileError);
      return;
    }
    update((d) => ({
      ...d,
      documents: [
        ...files.map((f) => ({
          id: uid(),
          name: f.name,
          caseId: uploadCase,
          category: uploadCategory,
          size: f.size,
          date: todayISO(),
          uploader: data.profile.name,
          file: f,
          mime: f.type,
        })),
        ...d.documents,
      ],
    }));
    log(
      `${files.length} document${files.length > 1 ? "s" : ""} added to the library`,
    );
    notify(
      t(
        files.length === 1
          ? "{{total}} file added to this demo workspace. Check the storage status for saving progress."
          : "{{total}} files added to this demo workspace. Check the storage status for saving progress.",
        { total: formatNumber(files.length) },
      ),
    );
    setFiles([]);
    setError("");
    close();
  };
  return (
    <>
      <PageHeader
        eyebrow={t("THE RIGHT DOCUMENT, RIGHT HERE")}
        title={t("Document library")}
        description={t(
          "Court orders, evidence, and everything in between. Thoughtfully organized.",
        )}
        actions={
          <Button onClick={() => setOpen(true)}>
            <Upload size={14} />
            {t("Upload document")}
          </Button>
        }
      />
      <div className="notice">
        <Info size={16} />
        {t(
          "Demo documents are labeled samples. Files save on this device when browser storage is available. No files are sent to a server or synced. Browser data can be cleared; use sample documents only.",
        )}
      </div>
      <Panel className="document-library">
        <div className="filters">
          <div className="search-field">
            <Search size={15} />
            <input
              aria-label={t("Search documents")}
              placeholder={t("Search documents…")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            aria-label={t("Document category")}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="All">{t("All categories")}</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {t(c)}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Related case filter")}
            value={caseId}
            onChange={(e) => setCaseId(e.target.value)}
          >
            <option value="">{t("All cases")}</option>
            {data.cases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.number}
              </option>
            ))}
          </select>
          <div className="segmented">
            <button
              aria-label={t("Grid view")}
              aria-pressed={mode === "grid"}
              className={mode === "grid" ? "active" : ""}
              onClick={() => setMode("grid")}
            >
              <Grid2X2 size={14} />
            </button>
            <button
              aria-label={t("List view")}
              aria-pressed={mode === "list"}
              className={mode === "list" ? "active" : ""}
              onClick={() => setMode("list")}
            >
              <List size={14} />
            </button>
          </div>
        </div>
        <div className="filters" style={{ paddingTop: 0 }}>
          <select
            aria-label={t("Uploader filter")}
            value={uploader}
            onChange={(e) => setUploader(e.target.value)}
          >
            <option value="All">{t("All uploaders")}</option>
            {[...new Set(data.documents.map((d) => d.uploader))].map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
          <input
            type="date"
            aria-label={t("Upload date filter")}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          {(query ||
            category !== "All" ||
            caseId ||
            uploader !== "All" ||
            date) && (
            <Button
              variant="ghost"
              onClick={() => {
                setQuery("");
                setCategory("All");
                setCaseId("");
                setUploader("All");
                setDate("");
              }}
            >
              {t("Reset filters")}
            </Button>
          )}
        </div>
        {rows.length ? (
          mode === "grid" ? (
            <div className="document-grid">
              {rows.map((d) => (
                <article
                  className="document-card record-card"
                  key={d.id}
                  data-tone={d.sample ? "pending" : "closed"}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                    }}
                  >
                    <span className="document-icon">
                      <FileText size={24} />
                    </span>
                    <Badge tone={d.sample ? "warning" : "info"}>
                      {d.sample ? t("Sample") : t("Local file")}
                    </Badge>
                  </div>
                  <h3>{d.name}</h3>
                  <p>
                    {data.cases.find((c) => c.id === d.caseId)?.number ||
                      t("General document")}{" "}
                    · {t(d.category)}
                  </p>
                  <p>
                    {formatDate(d.date)} · {d.uploader}
                  </p>
                  <footer>
                    <small>
                      {sizeLabel(
                        d.sample ? new Blob([sampleText(d, t)]).size : d.size,
                        t,
                      )}
                    </small>
                    <span>
                      <button
                        className="icon-button"
                        aria-label={t("Preview {{name}}", { name: d.name })}
                        onClick={() => setPreview(d)}
                      >
                        <Eye size={16} />
                      </button>
                      <button
                        className="icon-button"
                        aria-label={t("Download {{name}}", { name: d.name })}
                        onClick={() => download(d)}
                      >
                        <Download size={16} />
                      </button>
                    </span>
                  </footer>
                </article>
              ))}
            </div>
          ) : (
            <div className="table-wrap document-table-wrap">
              <table className="themed-table document-table">
                <thead>
                  <tr>
                    <th>{t("DOCUMENT")}</th>
                    <th>{t("CATEGORY")}</th>
                    <th>{t("CASE")}</th>
                    <th>{t("UPLOADED")}</th>
                    <th>{t("ACTIONS")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((d) => (
                    <tr key={d.id} data-tone={d.sample ? "pending" : "closed"}>
                      <td data-label={t("Document")}>
                        <span className="case-title">{d.name}</span>
                        <span className="subtext">
                          {d.sample
                            ? t("Sample document")
                            : t("Local file · {{size}}", {
                                size: sizeLabel(d.size, t),
                              })}
                        </span>
                      </td>
                      <td data-label={t("Category")}>{t(d.category)}</td>
                      <td data-label={t("Case")}>
                        {data.cases.find((c) => c.id === d.caseId)?.number ||
                          t("General")}
                      </td>
                      <td data-label={t("Uploaded")}>{formatDate(d.date)}</td>
                      <td data-label={t("Actions")}>
                        <button
                          className="icon-button"
                          aria-label={t("Preview {{name}}", { name: d.name })}
                          onClick={() => setPreview(d)}
                        >
                          <Eye size={15} />
                        </button>
                        <button
                          className="icon-button"
                          aria-label={t("Download {{name}}", { name: d.name })}
                          onClick={() => download(d)}
                        >
                          <Download size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <EmptyState
            title={t("No documents found")}
            description={t(
              "Try another filter, or upload the first document for this case.",
            )}
            action={
              <Button onClick={() => setOpen(true)}>
                {t("Upload a document")}
              </Button>
            }
          />
        )}
      </Panel>
      {open && (
        <Modal
          title={t("Add to your library")}
          description={t(
            "PDF, Word, JPG, PNG, and TXT. Maximum 10 MB per file.",
          )}
          onClose={close}
        >
          <form onSubmit={upload}>
            <div className="dropzone">
              <Upload size={27} />
              <p>{t("Choose the files you’d like to keep together.")}</p>
              <input
                type="file"
                multiple
                required
                aria-label={t("Select documents")}
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.txt"
                onChange={(e) => {
                  setFiles(Array.from(e.target.files || []));
                  setError("");
                }}
              />
              {files.length > 0 && (
                <p style={{ marginTop: 12 }}>
                  {t(
                    files.length === 1
                      ? "{{total}} file selected"
                      : "{{total}} files selected",
                    { total: formatNumber(files.length) },
                  )}
                </p>
              )}
            </div>
            {error && (
              <div className="notice warning" role="alert">
                {t(error)}
              </div>
            )}
            <div className="form-grid">
              <Field label={t("Related case")} className="full">
                <CaseSelect value={uploadCase} onChange={setUploadCase} />
              </Field>
              <Field label={t("Category")} className="full">
                <select
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {t(c)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <p style={{ fontSize: 10, marginTop: 18 }}>
              {t(
                "Files use on-device browser storage. If saving fails, they remain available only in this tab. Use sample documents only.",
              )}
            </p>
            <div className="form-actions">
              <Button variant="secondary" type="button" onClick={close}>
                {t("Cancel")}
              </Button>
              <Button type="submit">
                <Upload size={14} />
                {t("Add files locally")}
              </Button>
            </div>
          </form>
        </Modal>
      )}
      {preview && (
        <Modal
          title={preview.name}
          description={`${t(preview.category)} · ${preview.sample ? t("Sample document") : t("Local preview")}`}
          wide
          onClose={() => setPreview(null)}
        >
          {preview.sample ? (
            <pre
              style={{
                whiteSpace: "pre-wrap",
                font: "12px/1.9 Inter",
                background: "#f6f7f4",
                padding: 20,
                borderRadius: 9,
              }}
            >
              {sampleText(preview, t)}
            </pre>
          ) : !preview.file ? (
            <EmptyState
              title={t("File unavailable")}
              description={t(
                "The document metadata is available, but the uploaded file is missing on this device. Upload the file again to preview or download it.",
              )}
            />
          ) : filePreview.kind === "loading" ? (
            <p role="status">{t("Preparing preview…")}</p>
          ) : filePreview.kind === "image" ? (
            <img
              src={filePreview.url}
              alt={preview.name}
              style={{ maxWidth: "100%", maxHeight: 450, objectFit: "contain" }}
            />
          ) : filePreview.kind === "frame" ? (
            <iframe
              title={preview.name}
              src={filePreview.url}
              sandbox=""
              style={{
                border: "1px solid #e4e8e3",
                width: "100%",
                height: 420,
                borderRadius: 8,
              }}
            />
          ) : (
            <EmptyState
              title={t("Ready to download")}
              description={t(
                "This file format doesn’t have a browser preview. Download it to open it in a compatible application.",
              )}
            />
          )}
          <div className="form-actions">
            <Button variant="secondary" onClick={() => setPreview(null)}>
              <X size={13} />
              {t("Close")}
            </Button>
            <Button
              disabled={!preview.sample && !preview.file}
              onClick={() => download(preview)}
            >
              <Download size={14} />
              {t("Download")}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
