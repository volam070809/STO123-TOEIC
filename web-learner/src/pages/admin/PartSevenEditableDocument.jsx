import DocumentRenderer from "../exam/DocumentRenderer";
import PartSevenInlineField from "../exam/PartSevenInlineField";
import { studioTemplates } from "./partSevenStudioData";

const blockKinds = [["HEADING", "Tiêu đề"], ["PARAGRAPH", "Đoạn văn"],
  ["BULLET", "Gạch đầu dòng"], ["NUMBERED", "Danh sách số"],
  ["META", "Trường thông tin"], ["TABLE", "Bảng"],
  ["IMAGE", "Hình ảnh"], ["SEPARATOR", "Đường phân cách"]];
const imageTypes = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";

export function PartSevenObjectMenu({ label, children }) {
  return <details className="part7-object-menu"><summary aria-label={label} title={label}>⋯</summary>
    <div className="part7-object-menu-content" onClick={event => {
      if (event.target.closest("button")) event.currentTarget.parentElement.open = false;
    }}>{children}</div>
  </details>;
}

export default function PartSevenEditableDocument({ doc, translation, index, count, token,
  ImageComponent, invalid, busy, onField, onTemplate, onMove, onDuplicate, onRemove,
  onAddBlock, onMoveBlock, onDuplicateBlock, onRemoveBlock, onTableChange, onUpload,
  onRemoveImage }) {
  const label = studioTemplates.find(template => template.type === doc.type)?.label || doc.type;
  const field = language => ({ block, index: blockIndex, name, value, column, row }) => {
    const required = language === "en" && invalid && (
      block.kind === "IMAGE" && name === "caption" ? false :
        block.kind === "META" && name === "value" ? !block.value?.trim() :
          block.kind === "TABLE" && name === "header" ? !value?.trim() : false);
    return <PartSevenInlineField value={value} onChange={next =>
      onField(index, blockIndex, language, name, next, column, row)}
      label={`${language === "vi" ? "bản dịch " : ""}${name} tài liệu ${index + 1}, mục ${blockIndex + 1}`}
      placeholder={language === "vi" ? "Nhấn để thêm bản dịch…" :
        name === "label" ? "Nhãn…" : name === "value" ? "Nhập giá trị…" :
          name === "header" ? `Cột ${column + 1}…` : name === "cell" ? "Nhập ô…" :
            name === "caption" ? "Chú thích ảnh (nếu có)…" : "Nhấn để nhập nội dung…"}
      multiline={name === "text" && block.kind !== "HEADING"} invalid={required} />;
  };
  const blockActions = (block, blockIndex) => <PartSevenObjectMenu label={`Tùy chọn mục ${blockIndex + 1} tài liệu ${index + 1}`}>
    <label>Thêm phía dưới <select value="" disabled={doc.blocks.length >= 100}
      onChange={event => { if (event.target.value) onAddBlock(index, event.target.value, blockIndex + 1); }}>
      <option value="">Chọn nội dung…</option>
      {blockKinds.map(([kind, name]) => <option key={kind} value={kind}>{name}</option>)}
    </select></label>
    <button type="button" disabled={blockIndex === 0} onClick={() => onMoveBlock(index, blockIndex, -1)}>Đưa lên</button>
    <button type="button" disabled={blockIndex === doc.blocks.length - 1}
      onClick={() => onMoveBlock(index, blockIndex, 1)}>Đưa xuống</button>
    <button type="button" disabled={doc.blocks.length >= 100}
      onClick={() => onDuplicateBlock(index, blockIndex)}>Nhân đôi</button>
    <button type="button" disabled={doc.blocks.length <= 1}
      onClick={() => onRemoveBlock(index, blockIndex)}>Xóa mục</button>
  </PartSevenObjectMenu>;
  const imageActions = (block, blockIndex) => <div className="part7-image-actions">
    <label className="part7-image-upload">{block.path ? "Thay ảnh" : "Tải ảnh từ máy"}
      <input type="file" accept={imageTypes} disabled={busy} onChange={event => {
        onUpload(event.target.files?.[0], index, blockIndex); event.target.value = "";
      }} /></label>
    {block.path && <button type="button" onClick={() => onRemoveImage(index, blockIndex)}>Gỡ ảnh</button>}
    <details className="part7-image-format"><summary>Căn chỉnh ảnh</summary>
      <label>Độ rộng <input type="range" min="20" max="100" value={block.width || 100}
        onChange={event => onField(index, blockIndex, "en", "width", Number(event.target.value))} />
        {block.width || 100}%</label>
      <label>Vị trí <select value={block.align || "center"}
        onChange={event => onField(index, blockIndex, "en", "align", event.target.value)}>
        <option value="left">Trái</option><option value="center">Giữa</option>
        <option value="right">Phải</option></select></label>
    </details>
  </div>;
  const tableActions = (block, blockIndex) => <details className="part7-table-actions"><summary>Chỉnh cấu trúc bảng</summary>
    <div className="part7-table-action-grid">
      <button type="button" disabled={block.headers.length >= 12}
        onClick={() => onTableChange(index, blockIndex, "add-column")}>Thêm cột</button>
      <button type="button" disabled={block.headers.length <= 1}
        onClick={() => onTableChange(index, blockIndex, "remove-column")}>Xóa cột cuối</button>
      <button type="button" disabled={block.rows.length >= 100}
        onClick={() => onTableChange(index, blockIndex, "add-row")}>Thêm dòng</button>
      <button type="button" disabled={block.rows.length <= 1}
        onClick={() => onTableChange(index, blockIndex, "remove-row")}>Xóa dòng cuối</button>
      {block.headers.map((_, column) => <div key={column}>Cột {column + 1}
        <button type="button" disabled={column === 0} onClick={() => onTableChange(index, blockIndex, "move-column", column, column - 1)}>←</button>
        <button type="button" disabled={column === block.headers.length - 1}
          onClick={() => onTableChange(index, blockIndex, "move-column", column, column + 1)}>→</button></div>)}
      {block.rows.map((_, row) => <div key={row}>Dòng {row + 1}
        <button type="button" disabled={row === 0} onClick={() => onTableChange(index, blockIndex, "move-row", row, row - 1)}>↑</button>
        <button type="button" disabled={row === block.rows.length - 1}
          onClick={() => onTableChange(index, blockIndex, "move-row", row, row + 1)}>↓</button></div>)}
    </div>
  </details>;
  return <section className="part7-editable-document" data-document={index + 1}
    data-invalid={invalid || undefined} tabIndex={invalid ? -1 : undefined}>
    <div className="part7-document-heading"><strong>Tài liệu {index + 1} · {label}</strong>
      <PartSevenObjectMenu label={`Tùy chọn tài liệu ${index + 1}`}>
        <label>Đổi mẫu <select value={doc.type} onChange={event => onTemplate(index, event.target.value)}>
          {studioTemplates.map(template => <option key={template.type} value={template.type}>{template.label}</option>)}
        </select></label>
        <button type="button" disabled={index === 0} onClick={() => onMove(index, -1)}>Đưa lên</button>
        <button type="button" disabled={index === count - 1} onClick={() => onMove(index, 1)}>Đưa xuống</button>
        <button type="button" disabled={count >= 3} onClick={() => onDuplicate(index)}>Nhân bản</button>
        <button type="button" disabled={count <= 1} onClick={() => onRemove(index)}>Xóa tài liệu</button>
      </PartSevenObjectMenu>
    </div>
    <DocumentRenderer token={token} heading={`Tài liệu ${index + 1}`} ImageComponent={ImageComponent}
      document={{ type: doc.type, order: index + 1, content: { version: 2,
        blocks: doc.blocks.map(block => block.kind === "IMAGE" ? { ...block, imageUrl: block.path } : block) } }}
      renderField={field("en")} renderBlockActions={blockActions} renderImageActions={imageActions}
      renderTableActions={tableActions} />
    {invalid && <small className="part7-field-error">Tài liệu cần nội dung hợp lệ để lưu.</small>}
    <label className="part7-add-block">Thêm nội dung vào tài liệu <select value="" disabled={doc.blocks.length >= 100}
      onChange={event => { if (event.target.value) onAddBlock(index, event.target.value); }}>
      <option value="">Chọn loại nội dung…</option>
      {blockKinds.map(([kind, name]) => <option key={kind} value={kind}>{name}</option>)}
    </select></label>
    <section className="exam-translation-view part7-translation-document" aria-label={`Bản dịch tài liệu ${index + 1}`}>
      <h3>Bản dịch tiếng Việt</h3>
      <DocumentRenderer token={token} heading={`Bản dịch tài liệu ${index + 1}`}
        document={{ type: doc.type, order: index + 1, content: { version: 2,
          blocks: translation.blocks } }} renderField={field("vi")} />
    </section>
  </section>;
}
