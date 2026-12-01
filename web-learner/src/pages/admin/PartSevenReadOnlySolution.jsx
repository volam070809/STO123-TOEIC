import { useEffect, useState } from "react";
import { API_BASE_URL } from "../../services/api";
import DocumentRenderer from "../exam/DocumentRenderer";
import PartSevenTranslationView from "../exam/PartSevenTranslationView";
import PartSevenSolutionLayout from "../exam/PartSevenSolutionLayout";
import PartSevenSolutionQuestion from "../exam/PartSevenSolutionQuestion";
import "../../styles/exam.css";
import "../../styles/part-seven-studio.css";

function AdminImage({ endpoint, token, alt, bank }) {
  const [loaded, setLoaded] = useState({ endpoint: "", url: "" });
  useEffect(() => {
    if (!endpoint) return undefined;
    const controller = new AbortController();
    let objectUrl = "";
    fetch(`${API_BASE_URL}/api/admin/content/media/file?${new URLSearchParams({ path: endpoint, bank })}`,
      { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error("Không tải được ảnh"); return response.blob(); })
      .then(blob => { if (!controller.signal.aborted) { objectUrl = URL.createObjectURL(blob);
        setLoaded({ endpoint, url: objectUrl }); } })
      .catch(() => { if (!controller.signal.aborted) setLoaded({ endpoint, url: "error" }); });
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [endpoint, token, bank]);
  if (!endpoint) return null;
  const url = loaded.endpoint === endpoint ? loaded.url : "";
  return url === "error" ? <span role="alert">Không tải được ảnh từ Blob.</span> :
    <img className="exam-image" src={url || undefined} alt={alt} />;
}

function decodeDocument(doc, order) {
  let content = doc.content;
  if (typeof content === "string") {
    try {
      const parsed = JSON.parse(content);
      if (parsed?.version === 2 || (doc.type !== "TEXT" && doc.type !== "IMAGE"))
        content = parsed;
    } catch {
      if (doc.type !== "TEXT" && doc.type !== "IMAGE") content = null;
    }
  }
  if (content?.version === 2) content = { ...content, blocks: content.blocks.map(block =>
    block.kind === "IMAGE" ? { ...block, imageUrl: block.path || block.imageUrl } : block) };
  return { type: doc.type, order, content, imageUrl: doc.image || doc.imagePath || null };
}

export default function PartSevenReadOnlySolution({ unit, token }) {
  const bank = unit.bank || "DE_THI";
  const documents = (unit.documents || []).map((doc, index) => decodeDocument(doc, index + 1));
  const ImageComponent = props => <AdminImage {...props} bank={bank} />;
  return <PartSevenSolutionLayout className="part7-admin-readonly" source={<>
    <div className="part7-column-heading"><h3>Ngữ liệu</h3></div>
    {unit.resource?.text && <p className="exam-preserve-lines">{unit.resource.text}</p>}
    {documents.map(document => <DocumentRenderer key={document.order} document={document}
      token={token} ImageComponent={ImageComponent} />)}
    <PartSevenTranslationView translation={unit.resource?.translation} documents={documents}
      token={token} ImageComponent={ImageComponent} />
  </>} questions={<>
    <div className="part7-column-heading"><h3>Câu hỏi và lời giải</h3></div>
    {(unit.questions || []).map((question, index) => <PartSevenSolutionQuestion
      key={question.id || index} question={question} number={index + 1} sourceReadOnly />)}
  </>} />;
}
