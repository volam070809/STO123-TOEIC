import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/AuthState";
import { apiRequest } from "../../services/api";
import "../../styles/admin-exams.css";

const counts = [6, 25, 39, 30, 30, 16, 54];
const fresh = () => ({ name: "", parts: counts.map((count, index) =>
  ({ part: index + 1, easy: 0, medium: count, hard: 0 })) });
const partTotal = part => Number(part.easy) + Number(part.medium) + Number(part.hard);
const examTotal = parts => parts.reduce((sum, part) => sum + partTotal(part), 0);
const root = "/api/admin/content/exam-criteria";

export default function AdminExamCriteriaPage() {
  const { token } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [form, setForm] = useState(fresh);
  const [nameTouched, setNameTouched] = useState(false);
  const [initial, setInitial] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const viewTrigger = useRef(null);
  const viewClose = useRef(null);
  const dirty = editing !== null && JSON.stringify(form) !== initial;
  const reload = useCallback(() => { setLoading(true); setRevision(value => value + 1); }, []);

  useEffect(() => {
    let live = true;
    apiRequest(root, { token }).then(data => { if (live) setItems(data.items || []); })
      .catch(e => { if (live) setError(e.message); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [token, revision]);

  useEffect(() => {
    if (!viewing) return undefined;
    viewClose.current?.focus();
    const escape = event => { if (event.key === "Escape") setViewing(null); };
    window.addEventListener("keydown", escape);
    return () => { window.removeEventListener("keydown", escape); viewTrigger.current?.focus(); };
  }, [viewing]);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function open(item) {
    if (dirty && !window.confirm("Bỏ thay đổi chưa lưu để mở cấu hình khác?")) return;
    const value = item ? { name: item.name, parts: counts.map((count, index) =>
      item.parts.find(p => p.part === index + 1) || { part: index + 1, easy: 0, medium: count, hard: 0 }) } : fresh();
    setEditing(item?.id || "new"); setForm(value); setInitial(JSON.stringify(value));
    setNameTouched(false); setError("");
  }

  function close() {
    if (pending) return;
    if (dirty && !window.confirm("Bỏ những thay đổi chưa lưu?")) return;
    setEditing(null);
  }

  function changePart(index, key, value) {
    setForm(old => ({ ...old, parts: old.parts.map((part, at) => at === index ?
      { ...part, [key]: value === "" ? "" : Number(value) } : part) }));
  }

  const valid = form.name.trim().length > 0 && form.name.trim().length <= 64 &&
    form.parts.every((part, index) => [part.easy, part.medium, part.hard].every(n => Number.isInteger(n) && n >= 0) &&
      partTotal(part) === counts[index]);

  async function save(event) {
    event.preventDefault();
    if (!valid) { setError("Mỗi Part phải đúng số câu quy định; tổng toàn đề là 200 câu."); return; }
    setPending(true); setError("");
    try {
      await apiRequest(editing === "new" ? root : `${root}/${editing}`, {
        method: editing === "new" ? "POST" : "PUT", token, body: form
      });
      setEditing(null); setNotice("Đã lưu cấu hình sinh đề vào Azure SQL."); reload();
    } catch (e) { setError(e.message); }
    finally { setPending(false); }
  }

  async function clone(item) {
    setPending(true); setError("");
    try { await apiRequest(`${root}/${item.id}/clone`, { method: "POST", token });
      setNotice("Đã nhân bản cấu hình."); reload(); }
    catch (e) { setError(e.message); } finally { setPending(false); }
  }

  async function remove(item) {
    if (!window.confirm(`Xóa vĩnh viễn cấu hình “${item.name}”?`)) return;
    setPending(true); setError("");
    try { await apiRequest(`${root}/${item.id}`, { method: "DELETE", token });
      setNotice("Đã xóa cấu hình."); reload(); }
    catch (e) { setError(e.message); } finally { setPending(false); }
  }

  async function generate(item) {
    if (!window.confirm(`Sinh đề mới từ cấu hình “${item.name}”? Hệ thống sẽ kiểm tra ngân hàng nguồn trước khi lưu.`)) return;
    setPending(true); setError("");
    try {
      const result = await apiRequest("/api/admin/mock-exams/generate", {
        method: "POST", token, body: { criteriaId: item.id }, timeoutMs: 120_000
      });
      setNotice(`Đã sinh đề ${result.examCode || result.examId} gồm ${result.questionCount} câu. Mở Quản lý đề thi để xem và xuất bản.`);
      reload();
    } catch (e) {
      const missing = e.data?.shortages?.map(row => `Part ${row.part}: thiếu dễ ${row.easyMissing}, trung bình ${row.mediumMissing}, khó ${row.hardMissing}`).join("; ");
      setError(missing ? `${e.message} ${missing}.` : e.message);
    } finally { setPending(false); }
  }

  return <div className="admin-page admin-exams exam-criteria-page"><div className="admin-page-header"><div><h1>Cấu hình sinh đề</h1><p>Phân bố độ khó cho 7 Part, đủ 200 câu TOEIC.</p></div><div className="exam-unit-actions"><button type="button" className="admin-button" onClick={() => open(null)}>Thêm cấu hình</button><Link className="admin-button admin-button-secondary" to="/admin/content/exams">Quản lý đề thi</Link></div></div>
    {notice && <p role="status" className="exam-alert exam-alert-success">{notice}</p>}
    {error && <p role="alert" className="exam-alert exam-alert-error">{error} <button type="button" onClick={reload}>Thử lại</button></p>}
    {pending && <p role="status" className="exam-working">Đang xử lý…</p>}
    <section className="admin-panel exam-criteria-list" aria-label="Danh sách cấu hình sinh đề">
      {loading && <p role="status" className="exam-criteria-empty">Đang tải cấu hình…</p>}
      {!loading && items.map(item => <article key={item.id} className="exam-criteria-card">
        <div className="exam-criteria-card-info"><h2>{item.name}</h2>
          <div className="exam-criteria-meta"><span>Mã #{item.id}</span><span>{examTotal(item.parts)} câu</span>
            <span>{item.examCount} đề đang sử dụng</span></div></div>
        <div className="exam-criteria-actions"><button type="button" className="admin-button" disabled={pending}
          onClick={() => generate(item)}>Sinh đề</button>
          <button type="button" className="admin-button admin-button-secondary" onClick={event => {
            viewTrigger.current = event.currentTarget; setViewing(item); }}>Xem chi tiết</button>
          <button type="button" className="admin-button admin-button-secondary" disabled={pending || item.examCount > 0}
            title={item.examCount > 0 ? "Cấu hình đã dùng; hãy nhân bản để chỉnh" : undefined}
            onClick={() => open(item)}>Sửa</button>
          <button type="button" className="admin-button admin-button-secondary" disabled={pending}
            onClick={() => clone(item)}>Nhân bản</button>
          <button type="button" className="admin-button admin-button-danger" disabled={pending || item.examCount > 0}
            onClick={() => remove(item)}>Xóa</button></div>
      </article>)}
      {!loading && items.length === 0 && !error && <p className="exam-criteria-empty">Chưa có cấu hình. Chọn “Thêm cấu hình” để bắt đầu.</p>}
    </section>
    {editing !== null && <section className="admin-panel exam-criteria-editor" aria-label="Cấu hình sinh đề"><div className="exam-drawer-head"><div><h2>{editing === "new" ? "Thêm cấu hình" : "Sửa cấu hình"}</h2><p>Nhập số câu dễ, trung bình và khó cho từng Part.</p></div><button type="button" onClick={close} disabled={pending}>Đóng</button></div>
      <form onSubmit={save} className="exam-author-form"><label>Tên cấu hình<input required maxLength={64} value={form.name}
        aria-invalid={nameTouched && !form.name.trim() ? "true" : undefined}
        onBlur={() => setNameTouched(true)} onChange={event => setForm(old => ({ ...old, name: event.target.value }))}/>
        {nameTouched && !form.name.trim() && <small className="exam-field-error">Nhập tên cấu hình.</small>}</label>
        <div className="exam-criteria-table-wrap"><table className="exam-criteria-table"><thead><tr>
          <th scope="col">Part</th><th scope="col">Dễ</th><th scope="col">Trung bình</th>
          <th scope="col">Khó</th><th scope="col">Tổng câu</th></tr></thead><tbody>
          {form.parts.map((part, index) => { const invalid = partTotal(part) !== counts[index];
            return <tr key={part.part} className={invalid ? "is-invalid" : undefined}><th scope="row">Part {part.part}
              {invalid && <small className="exam-field-error" id={`criteria-part-${part.part}-error`}>
                Cần đúng {counts[index]} câu</small>}</th>
              {[ ["easy", "Dễ"], ["medium", "Trung bình"], ["hard", "Khó"] ].map(([key, label]) =>
                <td key={key}><input type="number" min="0" max={counts[index]} inputMode="numeric"
                  aria-label={`Part ${part.part} ${label}`} aria-invalid={invalid ? "true" : undefined}
                  aria-describedby={invalid ? `criteria-part-${part.part}-error` : undefined}
                  value={part[key]} onChange={event => changePart(index, key, event.target.value)} /></td>)}
              <td><strong className={invalid ? "exam-criteria-invalid" : undefined}>{partTotal(part)} / {counts[index]}</strong></td>
            </tr>; })}</tbody></table></div>
        <output className={valid ? "exam-criteria-total" : "exam-criteria-total is-invalid"} aria-live="polite">
          Tổng toàn đề: <strong>{examTotal(form.parts)} / 200 câu</strong>
        </output>
        <div className="exam-editor-actions"><button type="button" className="admin-button admin-button-secondary" onClick={close} disabled={pending}>Hủy</button><button type="submit" className="admin-button" disabled={pending || !valid}>{pending ? "Đang lưu…" : "Lưu"}</button></div>
      </form></section>}
    {viewing && <div className="exam-criteria-backdrop" onMouseDown={event => {
      if (event.target === event.currentTarget) setViewing(null); }}>
      <section className="admin-panel exam-criteria-detail" role="dialog" aria-modal="true"
        aria-labelledby="criteria-detail-title" onKeyDown={event => {
          if (event.key === "Tab") { event.preventDefault(); viewClose.current?.focus(); } }}>
        <div className="exam-drawer-head"><div><h2 id="criteria-detail-title">{viewing.name}</h2>
          <p>Mã #{viewing.id} · {viewing.examCount} đề đang sử dụng</p></div>
          <button ref={viewClose} type="button" className="admin-button admin-button-secondary"
            onClick={() => setViewing(null)}>Đóng</button></div>
        <div className="exam-criteria-table-wrap"><table className="exam-criteria-table"><thead><tr>
          <th scope="col">Part</th><th scope="col">Dễ</th><th scope="col">Trung bình</th>
          <th scope="col">Khó</th><th scope="col">Tổng câu</th></tr></thead><tbody>
          {counts.map((_, index) => { const part = viewing.parts.find(row => row.part === index + 1);
            return <tr key={index}><th scope="row">Part {index + 1}</th><td>{part?.easy ?? 0}</td>
              <td>{part?.medium ?? 0}</td><td>{part?.hard ?? 0}</td><td><strong>{part ? partTotal(part) : 0}</strong></td></tr>; })}
          </tbody><tfoot><tr><th scope="row">Toàn đề</th><td colSpan={3}>7 Part</td>
            <td><strong>{examTotal(viewing.parts)} / 200</strong></td></tr></tfoot></table></div>
      </section></div>}
  </div>;
}
