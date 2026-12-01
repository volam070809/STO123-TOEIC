import { useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "../../services/api";
import { clearPartSevenDraft, clearPartSevenGroupDraft, loadPartSevenDraft,
  loadPartSevenGroupDraft, savePartSevenDraft, savePartSevenGroupDraft } from "./partSevenDraft";
import { alignStudioTranslation, importStudioDocument, makeBlock, moveItem, newId,
  newStudioDocument, parseStudioTranslation, reorderItem, serializeStudioDocument,
  serializeStudioTranslation, studioIssues } from "./partSevenStudioData";
import { serializePart7Translation } from "./partSevenTranslationData";

const blankQuestion = () => ({ _key: newId(), text: "", a: "", b: "", c: "", d: "", correct: "A",
  difficulty: 2, explanation: "" });
const hasBlockContent = block => Boolean(block.text || block.value || block.path || block.caption ||
  block.headers?.some(Boolean) || block.rows?.some(row => row.some(Boolean)));

function initialValue({ token, bank, draftId, unit, source, initialCount }) {
  const draft = unit ? loadPartSevenGroupDraft(token, bank, unit.groupId, source)?.value :
    loadPartSevenDraft(token, bank, draftId);
  const raw = draft?.studio || draft;
  let migrationError = "";
  let migrationRecoverable = true;
  let documents;
  try { documents = (raw?.documents?.length ? raw.documents : unit?.documents?.length ? unit.documents :
    [newStudioDocument()]).map(importStudioDocument); }
  catch { migrationError = "Tài liệu cũ không đọc được. Nội dung gốc được giữ trên máy chủ; chưa thể lưu nhóm này.";
    migrationRecoverable = false;
    documents = [newStudioDocument()]; }
  let previous = null;
  try { previous = raw?.part7Translation ?
    serializePart7Translation(raw.part7Translation, raw.documents) : null; }
  catch { migrationError = "Bản dịch trong bản nháp cũ không hợp lệ."; }
  let translation;
  try { translation = raw?.translation || parseStudioTranslation(previous || unit?.resource?.translation, documents); }
  catch { migrationError = "Bản dịch hiện tại không đọc được; chưa thể lưu an toàn.";
    translation = { legacyText: "", documents: documents.map(doc => alignStudioTranslation(doc)) }; }
  return { documents, translation, migrationError, migrationRecoverable,
    questions: raw?.questions?.length ? raw.questions : unit?.questions?.length ? unit.questions :
      Array.from({ length: Math.max(2, Math.min(5, initialCount || 2)) }, blankQuestion),
    text: raw?.text || unit?.resource?.text || "" };
}

export default function usePartSevenEditor({ token, bank, examId, unit, initialCount, draftScope,
  onClose, onSaved, onPartChange, onBankChange }) {
  const draftId = draftScope || examId;
  const source = useMemo(() => unit ? JSON.stringify({ resource: unit.resource,
    documents: unit.documents, questions: unit.questions }) : "", [unit]);
  const initial = useMemo(() => initialValue({ token, bank, draftId, unit, source, initialCount }),
    [token, bank, draftId, unit, source, initialCount]);
  const [state, setState] = useState(initial);
  const stateRef = useRef(initial);
  const [historyStatus, setHistoryStatus] = useState({ canUndo: false, canRedo: false });
  const history = useRef([initial]);
  const historyIndex = useRef(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [previews, setPreviews] = useState({});
  const imageUrls = useRef([]);
  const dirty = JSON.stringify(state) !== JSON.stringify(initial);
  const issues = studioIssues(state.documents, state.questions);
  const locked = Boolean(unit?.exams?.length);
  const { canUndo, canRedo } = historyStatus;

  function change(next) {
    stateRef.current = next;
    setState(next);
    history.current = history.current.slice(0, historyIndex.current + 1);
    history.current.push(next);
    if (history.current.length > 80) history.current.shift();
    historyIndex.current = history.current.length - 1;
    setHistoryStatus({ canUndo: historyIndex.current > 0, canRedo: false });
  }
  function commit(makeNext) { change(makeNext(stateRef.current)); }
  function updateContext(value) { commit(current => ({ ...current, text: value })); }
  function updateLegacyText(value) { commit(current => ({ ...current, translation: {
    ...current.translation, legacyText: value } })); }
  function undo(direction) {
    const index = historyIndex.current + direction;
    if (index < 0 || index >= history.current.length) return;
    historyIndex.current = index;
    stateRef.current = history.current[index];
    setState(stateRef.current);
    setHistoryStatus({ canUndo: index > 0, canRedo: index < history.current.length - 1 });
  }
  useEffect(() => () => imageUrls.current.forEach(URL.revokeObjectURL), []);
  useEffect(() => {
    if (!dirty) return undefined;
    const timer = window.setTimeout(() => {
      if (unit) savePartSevenGroupDraft(token, bank, unit.groupId, source,
        { studio: state, documents: state.documents }, state.translation);
      else savePartSevenDraft(token, bank, draftId, { studio: state,
        documents: state.documents, questions: state.questions });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [dirty, token, bank, draftId, unit, source, state]);
  useEffect(() => {
    const listener = event => {
      if (event.target.closest?.("input, textarea, select")) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault(); undo(event.shiftKey ? 1 : -1);
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
        event.preventDefault(); undo(1);
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
  useEffect(() => {
    if (!dirty) return undefined;
    const listener = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", listener);
    return () => window.removeEventListener("beforeunload", listener);
  }, [dirty]);

  const updateDoc = (index, nextDoc) => commit(current => {
    const documents = current.documents.map((doc, at) => at === index ? nextDoc : doc);
    return { ...current, documents, translation: { ...current.translation,
      documents: documents.map((doc, at) => alignStudioTranslation(doc, current.translation.documents[at])) } };
  });
  function updateField(docIndex, blockIndex, language, name, value, column, row) {
    commit(current => {
      const currentDoc = language === "en" ? current.documents[docIndex] : current.translation.documents[docIndex];
      const nextBlocks = currentDoc.blocks.map((block, index) => {
        if (index !== blockIndex) return block;
        if (name === "header") { const headers = [...block.headers]; headers[column] = value;
          return { ...block, headers }; }
        if (name === "cell") { const rows = block.rows.map(cells => [...cells]); rows[row][column] = value;
          return { ...block, rows }; }
        return { ...block, [name]: value };
      });
      if (language === "vi") return { ...current, translation: { ...current.translation,
        documents: current.translation.documents.map((doc, at) => at === docIndex ?
          { ...doc, blocks: nextBlocks } : doc) } };
      const documents = current.documents.map((doc, at) => at === docIndex ?
        { ...doc, blocks: nextBlocks } : doc);
      return { ...current, documents, translation: { ...current.translation,
        documents: documents.map((doc, at) => alignStudioTranslation(doc, current.translation.documents[at])) } };
    });
  }
  function addDocument(type) {
    if (stateRef.current.documents.length >= 3) return;
    const doc = newStudioDocument(type);
    commit(current => ({ ...current, documents: [...current.documents, doc],
      translation: { ...current.translation,
        documents: [...current.translation.documents, alignStudioTranslation(doc)] } }));
  }
  function moveDocument(index, direction) {
    commit(current => ({ ...current, documents: moveItem(current.documents, index, direction),
      translation: { ...current.translation,
        documents: moveItem(current.translation.documents, index, direction) } }));
  }
  function removeDocument(index) {
    if (stateRef.current.documents.length <= 1 || !window.confirm("Xóa tài liệu và bản dịch tương ứng?")) return;
    commit(current => ({ ...current, documents: current.documents.filter((_, at) => at !== index),
      translation: { ...current.translation,
        documents: current.translation.documents.filter((_, at) => at !== index) } }));
  }
  function duplicateDocument(index) {
    if (stateRef.current.documents.length >= 3) return;
    commit(current => {
      const original = current.documents[index];
      const ids = new Map(original.blocks.map(block => [block.id, newId()]));
      const copy = { ...original, id: newId(), blocks: original.blocks.map(block =>
        ({ ...block, id: ids.get(block.id) })) };
      const translated = { ...current.translation.documents[index],
        blocks: current.translation.documents[index].blocks.map(block => ({ ...block, id: ids.get(block.id) })) };
      const documents = [...current.documents]; documents.splice(index + 1, 0, copy);
      const translations = [...current.translation.documents]; translations.splice(index + 1, 0, translated);
      return { ...current, documents, translation: { ...current.translation, documents: translations } };
    });
  }
  function changeTemplate(index, type) {
    const doc = stateRef.current.documents[index];
    if (doc.type === type) return;
    const translated = stateRef.current.translation.documents[index];
    if ((doc.blocks.some(hasBlockContent) || translated.blocks.some(hasBlockContent)) &&
      !window.confirm("Đổi mẫu sẽ xóa nội dung và bản dịch của tài liệu này. Tiếp tục?")) return;
    updateDoc(index, newStudioDocument(type));
  }
  function addBlock(docIndex, kind, position) {
    const doc = stateRef.current.documents[docIndex];
    if (doc.blocks.length >= 100) return;
    const blocks = [...doc.blocks]; blocks.splice(position ?? blocks.length, 0, makeBlock(kind));
    updateDoc(docIndex, { ...doc, blocks });
  }
  function moveBlock(docIndex, blockIndex, direction) {
    const doc = stateRef.current.documents[docIndex];
    updateDoc(docIndex, { ...doc, blocks: moveItem(doc.blocks, blockIndex, direction) });
  }
  function removeBlock(docIndex, blockIndex) {
    const doc = stateRef.current.documents[docIndex];
    if (doc.blocks.length <= 1) return;
    const translated = stateRef.current.translation.documents[docIndex].blocks[blockIndex];
    if ((hasBlockContent(doc.blocks[blockIndex]) || hasBlockContent(translated)) &&
      !window.confirm("Xóa mục nội dung và bản dịch tương ứng?")) return;
    updateDoc(docIndex, { ...doc, blocks: doc.blocks.filter((_, at) => at !== blockIndex) });
  }
  function duplicateBlock(docIndex, blockIndex) {
    commit(current => {
      const doc = current.documents[docIndex];
      if (doc.blocks.length >= 100) return current;
      const id = newId();
      const blocks = [...doc.blocks]; blocks.splice(blockIndex + 1, 0, { ...blocks[blockIndex], id });
      const translated = [...current.translation.documents[docIndex].blocks];
      translated.splice(blockIndex + 1, 0, { ...translated[blockIndex], id });
      return { ...current, documents: current.documents.map((item, at) => at === docIndex ?
        { ...item, blocks } : item), translation: { ...current.translation,
        documents: current.translation.documents.map((item, at) => at === docIndex ?
          { ...item, blocks: translated } : item) } };
    });
  }
  function tableChange(docIndex, blockIndex, action, from, to) {
    const current = stateRef.current;
    const sourceBlock = current.documents[docIndex].blocks[blockIndex];
    const translatedBlock = current.translation.documents[docIndex].blocks[blockIndex];
    if (action === "remove-row" && (sourceBlock.rows.at(-1).some(Boolean) ||
      translatedBlock.rows.at(-1).some(Boolean)) && !window.confirm("Xóa dòng cuối và bản dịch?")) return;
    if (action === "remove-column" && (sourceBlock.headers.at(-1) || translatedBlock.headers.at(-1) ||
      sourceBlock.rows.some(row => row.at(-1)) || translatedBlock.rows.some(row => row.at(-1))) &&
      !window.confirm("Xóa cột cuối và bản dịch?")) return;
    const transform = block => {
      if (action === "add-row") return { ...block, rows: [...block.rows, block.headers.map(() => "")] };
      if (action === "remove-row") return { ...block, rows: block.rows.slice(0, -1) };
      if (action === "add-column") return { ...block, headers: [...block.headers, ""],
        rows: block.rows.map(row => [...row, ""]) };
      if (action === "remove-column") return { ...block, headers: block.headers.slice(0, -1),
        rows: block.rows.map(row => row.slice(0, -1)) };
      if (action === "move-row") return { ...block, rows: reorderItem(block.rows, from, to) };
      return { ...block, headers: reorderItem(block.headers, from, to),
        rows: block.rows.map(row => reorderItem(row, from, to)) };
    };
    commit(previous => ({ ...previous,
      documents: previous.documents.map((doc, at) => at === docIndex ? { ...doc,
        blocks: doc.blocks.map((block, atBlock) => atBlock === blockIndex ? transform(block) : block) } : doc),
      translation: { ...previous.translation, documents: previous.translation.documents.map((doc, at) =>
        at === docIndex ? { ...doc, blocks: doc.blocks.map((block, atBlock) =>
          atBlock === blockIndex ? transform(block) : block) } : doc) } }));
  }
  async function uploadImage(file, docIndex, blockIndex) {
    if (!file || busy) return;
    setBusy(true); setError("");
    try {
      const form = new FormData(); form.append("file", file);
      const saved = await apiRequest(`/api/admin/content/media/upload?bank=${bank}`, {
        token, method: "POST", body: form, timeoutMs: 120_000 });
      const doc = stateRef.current.documents[docIndex];
      updateDoc(docIndex, { ...doc, blocks: doc.blocks.map((block, at) => at === blockIndex ?
        { ...block, path: saved.path } : block) });
      const url = URL.createObjectURL(file); imageUrls.current.push(url);
      setPreviews(previous => ({ ...previous, [saved.path]: url }));
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  function updateQuestion(index, key, value) {
    commit(current => ({ ...current, questions: current.questions.map((question, at) =>
      at === index ? { ...question, [key]: value } : question) }));
  }
  function addQuestion() {
    if (locked || stateRef.current.questions.length >= 5) return;
    commit(current => ({ ...current, questions: [...current.questions, blankQuestion()] }));
  }
  function moveQuestion(index, direction) {
    if (locked) return;
    commit(current => ({ ...current, questions: moveItem(current.questions, index, direction) }));
  }
  function removeQuestion(index) {
    if (locked || stateRef.current.questions.length <= 2 || !window.confirm("Xóa câu hỏi này khỏi nhóm?")) return;
    commit(current => ({ ...current, questions: current.questions.filter((_, at) => at !== index) }));
  }
  function payload(current) {
    return { part: 7, bank, text: current.text || null,
      translation: serializeStudioTranslation(current.translation, current.documents),
      audioPath: null, imagePath: null, documents: current.documents.map(serializeStudioDocument),
      questions: current.questions.map(question => ({ id: unit ? question.id || null : null,
        text: question.text, a: question.a, b: question.b, c: question.c, d: question.d,
        correct: question.correct, difficulty: Number(question.difficulty),
        explanation: question.explanation || null })) };
  }
  function focusFirstError() {
    requestAnimationFrame(() => { const target = document.querySelector(
      ".part7-solution-editor [data-invalid='true']");
      target?.scrollIntoView({ block: "center", behavior: "smooth" }); target?.focus(); });
  }
  async function save() {
    if (busy) return;
    const current = stateRef.current;
    const nextIssues = studioIssues(current.documents, current.questions);
    if (current.migrationError || nextIssues.length) {
      setAttempted(true); setError(current.migrationError || nextIssues[0]); focusFirstError(); return;
    }
    setBusy(true); setError("");
    try {
      const result = await apiRequest(unit ? `/api/admin/content/groups/${unit.groupId}/studio` :
        examId ? `/api/admin/content/question-authoring/exam/${examId}` :
          "/api/admin/content/question-authoring", {
        token, method: unit ? "PUT" : "POST", body: payload(current), timeoutMs: 120_000 });
      if (unit) clearPartSevenGroupDraft(token, bank, unit.groupId);
      else clearPartSevenDraft(token, bank, draftId);
      onSaved(result);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  async function duplicate() {
    const current = stateRef.current;
    if (current.migrationError || studioIssues(current.documents, current.questions).length) {
      setAttempted(true); setError("Hoàn thiện nhóm trước khi nhân bản."); focusFirstError(); return;
    }
    setBusy(true); setError("");
    try { const result = await apiRequest("/api/admin/content/question-authoring", {
      token, method: "POST", body: payload(current), timeoutMs: 120_000 });
      setMessage(`Đã tạo nhóm mới #${result.groupId}.`); }
    catch (failure) { setError(failure.message); } finally { setBusy(false); }
  }
  function close() {
    if (busy) return;
    if (dirty) {
      const current = stateRef.current;
      const saved = unit ? savePartSevenGroupDraft(token, bank, unit.groupId, source,
        { studio: current, documents: current.documents }, current.translation) :
        savePartSevenDraft(token, bank, draftId, { studio: current, documents: current.documents,
          questions: current.questions });
      if (!saved && !window.confirm("Không lưu được bản nháp. Đóng và bỏ thay đổi?")) return;
    }
    onClose();
  }
  function switchPart(nextPart) {
    if (nextPart === 7 || !onPartChange) return;
    const current = stateRef.current;
    if (dirty && !savePartSevenDraft(token, bank, draftId, { studio: current,
      documents: current.documents, questions: current.questions }) &&
      !window.confirm("Không lưu được bản nháp Part 7. Chuyển Part và bỏ thay đổi?")) return;
    onPartChange(nextPart);
  }
  function switchBank(nextBank) {
    if (nextBank === bank || !onBankChange) return;
    const current = stateRef.current;
    if (dirty && !savePartSevenDraft(token, bank, draftId, { studio: current,
      documents: current.documents, questions: current.questions }) &&
      !window.confirm("Không lưu được bản nháp Part 7. Đổi ngân hàng và bỏ thay đổi?")) return;
    onBankChange(nextBank);
  }
  function clearMigrationError() {
    if (!stateRef.current.migrationRecoverable) return;
    if (!window.confirm("Bỏ bản dịch cũ không đọc được và tạo bản dịch mới?")) return;
    commit(current => ({ ...current, migrationError: "", translation: { legacyText: "",
      documents: current.documents.map(doc => alignStudioTranslation(doc)) } }));
  }
  return { state, busy, error, message, attempted, issues, dirty, locked,
    updateContext, updateLegacyText,
    previews, canUndo, canRedo, undo, updateField, addDocument, moveDocument, removeDocument,
    duplicateDocument, changeTemplate, addBlock, moveBlock, removeBlock, duplicateBlock,
    tableChange, uploadImage, updateQuestion, addQuestion, moveQuestion, removeQuestion,
    save, duplicate, close, switchPart, switchBank, clearMigrationError };
}
