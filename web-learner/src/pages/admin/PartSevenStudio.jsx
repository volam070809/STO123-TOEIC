import { createContext, useContext, useEffect, useState } from "react";
import { API_BASE_URL } from "../../services/api";
import PartSevenInlineField from "../exam/PartSevenInlineField";
import PartSevenSolutionQuestion from "../exam/PartSevenSolutionQuestion";
import PartSevenSolutionLayout from "../exam/PartSevenSolutionLayout";
import PartSevenEditableDocument, { PartSevenObjectMenu } from "./PartSevenEditableDocument";
import { studioTemplates } from "./partSevenStudioData";
import usePartSevenEditor from "./usePartSevenEditor";
import "../../styles/exam.css";
import "../../styles/part-seven-studio.css";

const MediaContext = createContext(null);

function StudioImage({ endpoint, token, alt }) {
  const { bank, previews } = useContext(MediaContext);
  const preview = previews[endpoint];
  const [loaded, setLoaded] = useState({ endpoint: "", url: "" });
  useEffect(() => {
    if (!endpoint || preview) return undefined;
    const controller = new AbortController();
    let objectUrl = "";
    fetch(`${API_BASE_URL}/api/admin/content/media/file?${new URLSearchParams({ path: endpoint, bank })}`,
      { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error("Ảnh không tồn tại"); return response.blob(); })
      .then(blob => { if (!controller.signal.aborted) { objectUrl = URL.createObjectURL(blob);
        setLoaded({ endpoint, url: objectUrl }); } })
      .catch(() => { if (!controller.signal.aborted) setLoaded({ endpoint, url: "error" }); });
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [endpoint, token, bank, preview]);
  if (!endpoint) return null;
  const url = preview || (loaded.endpoint === endpoint ? loaded.url : "");
  if (url === "error") return <span role="alert">Không tải được ảnh từ Blob.</span>;
  return <img className="exam-image" src={url || undefined} alt={alt} />;
}

function QuestionMenu({ number, index, count, locked, editor }) {
  return <PartSevenObjectMenu label={`Tùy chọn câu ${number}`}>
    <button type="button" disabled={locked || index === 0}
      onClick={() => editor.moveQuestion(index, -1)}>Đưa lên</button>
    <button type="button" disabled={locked || index === count - 1}
      onClick={() => editor.moveQuestion(index, 1)}>Đưa xuống</button>
    <button type="button" disabled={locked || count <= 2}
      onClick={() => editor.removeQuestion(index)}>Xóa câu hỏi</button>
  </PartSevenObjectMenu>;
}

export default function PartSevenStudio({ token, bank = "DE_THI", examId = null, unit = null,
  inline = false, initialCount = null, draftScope = null, onClose, onSaved, onPartChange,
  onBankChange }) {
  const editor = usePartSevenEditor({ token, bank, examId, unit, initialCount, draftScope,
    onClose, onSaved, onPartChange, onBankChange });
  const { state, issues, attempted, locked } = editor;
  const questionErrors = question => attempted ? {
    text: !question.text?.trim(), a: !question.a?.trim(), b: !question.b?.trim(),
    c: !question.c?.trim(), d: !question.d?.trim(),
    explanation: !question.explanation?.trim()
  } : {};
  return <MediaContext.Provider value={{ bank, previews: editor.previews }}>
    <section className={`part7-solution-editor${inline ? " is-inline" : ""}`}
      aria-label="Soạn và xem lời giải TOEIC Part 7">
      <header className="part7-solution-header">
        <div className="part7-solution-title"><small>STO123 · TOEIC PART 7</small>
          <div className="part7-title-row"><h2>{unit ? `Nhóm câu hỏi #${unit.groupId}` : "Nhóm câu hỏi mới"}</h2>
            {unit && <PartSevenObjectMenu label="Tùy chọn nhóm">
              <button type="button" disabled={editor.busy} onClick={editor.duplicate}>Nhân bản nhóm</button>
            </PartSevenObjectMenu>}</div>
          <p>{state.documents.length} tài liệu · {state.questions.length} câu hỏi · {bank === "DE_THI" ?
            "Ngân hàng đề thi" : "Ngân hàng luyện tập"} · {editor.dirty ?
            "Đang tự lưu bản nháp" : "Bản nháp đã đồng bộ"}</p>
          {onPartChange && <label className="part7-part-switch">Chọn Part <select value={7}
            onChange={event => editor.switchPart(Number(event.target.value))}>
            {Array.from({ length: 7 }, (_, index) => <option key={index + 1} value={index + 1}>
              Part {index + 1}</option>)}
          </select></label>}
          {onBankChange && <label className="part7-part-switch">Ngân hàng <select value={bank}
            onChange={event => editor.switchBank(event.target.value)}>
            <option value="DE_THI">Đề thi</option><option value="LUYEN_TAP">Luyện tập</option>
          </select></label>}
        </div>
        <div className="part7-solution-actions">
          <button type="button" onClick={editor.close} disabled={editor.busy}>Đóng</button>
          <button type="button" onClick={() => editor.undo(-1)} disabled={!editor.canUndo || editor.busy}>Hoàn tác</button>
          <button type="button" onClick={() => editor.undo(1)} disabled={!editor.canRedo || editor.busy}>Làm lại</button>
          <button type="button" className="part7-primary" onClick={editor.save} disabled={editor.busy}>
            {editor.busy ? "Đang lưu…" : "Lưu nhóm"}</button>
        </div>
      </header>
      {editor.error && <p role="alert" className="exam-alert exam-alert-error">{editor.error}</p>}
      {state.migrationError && <p role="alert" className="exam-alert exam-alert-error">
        {state.migrationError} Dữ liệu gốc trên máy chủ chưa bị thay đổi.
        {state.migrationRecoverable && <button type="button" onClick={editor.clearMigrationError}>
          Tạo lại bản dịch</button>}</p>}
      {editor.message && <p role="status" className="exam-alert exam-alert-success">{editor.message}</p>}
      <PartSevenSolutionLayout className="part7-editor-content" source={<>
          <div className="part7-column-heading"><h3>Ngữ liệu</h3><span>Nhấn vào nội dung để sửa trực tiếp</span></div>
          <p className="exam-preserve-lines part7-context-line"><PartSevenInlineField
            value={state.text} onChange={editor.updateContext}
            label="lời dẫn ngữ liệu" placeholder="Nhấn để thêm lời dẫn (nếu có)…" multiline /></p>
          {state.documents.map((doc, index) => <PartSevenEditableDocument key={doc.id} doc={doc}
            translation={state.translation.documents[index]} index={index} count={state.documents.length}
            token={token} ImageComponent={StudioImage} busy={editor.busy}
            invalid={attempted && issues.some(issue => issue.startsWith(`Tài liệu ${index + 1}`))}
            onField={editor.updateField} onTemplate={editor.changeTemplate}
            onMove={editor.moveDocument} onDuplicate={editor.duplicateDocument}
            onRemove={editor.removeDocument} onAddBlock={editor.addBlock}
            onMoveBlock={editor.moveBlock} onDuplicateBlock={editor.duplicateBlock}
            onRemoveBlock={editor.removeBlock} onTableChange={editor.tableChange}
            onUpload={editor.uploadImage} onRemoveImage={(docIndex, blockIndex) =>
              editor.updateField(docIndex, blockIndex, "en", "path", "")}
          />)}
          <label className="part7-add-document">Thêm tài liệu <select value=""
            disabled={state.documents.length >= 3} onChange={event => {
              if (event.target.value) editor.addDocument(event.target.value);
            }}><option value="">Chọn trong 25 mẫu…</option>
            {studioTemplates.map(template => <option key={template.type} value={template.type}>
              {template.label}</option>)}</select></label>
          {state.translation.legacyText && <div className="exam-translation-view">
            <h3>Bản dịch ngữ liệu cũ</h3><PartSevenInlineField value={state.translation.legacyText}
              onChange={editor.updateLegacyText} label="bản dịch ngữ liệu cũ" multiline /></div>}
        </>} questions={<><div className="part7-column-heading"><h3>Câu hỏi và lời giải</h3>
          <span>Chọn nút tròn để đánh dấu đáp án đúng</span></div>
          {state.questions.map((question, index) => <PartSevenSolutionQuestion
            key={question.id || question._key || `new-${index}`} question={question} number={index + 1} editable
            questionKey={question.id || question._key || index} invalid={questionErrors(question)}
            onChange={(key, value) => editor.updateQuestion(index, key, value)}
            actions={<QuestionMenu number={index + 1} index={index} count={state.questions.length}
              locked={locked} editor={editor} />} />)}
          <button type="button" className="part7-add-question" disabled={locked || state.questions.length >= 5}
            onClick={editor.addQuestion}>＋ Thêm câu hỏi</button>
          {locked && <p className="part7-link-note">Nhóm đang thuộc đề thi: giữ nguyên số lượng và thứ tự câu hỏi.</p>}
        </>} />
    </section>
  </MediaContext.Provider>;
}
