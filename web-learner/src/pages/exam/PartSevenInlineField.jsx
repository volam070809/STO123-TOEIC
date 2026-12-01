import { useEffect, useRef, useState } from "react";

export default function PartSevenInlineField({ value = "", onChange, label, placeholder,
  multiline = false, invalid = false, maxLength }) {
  const [editing, setEditing] = useState(false);
  const input = useRef(null);
  const original = useRef("");
  useEffect(() => { if (editing) input.current?.focus(); }, [editing]);
  if (!editing) return <button type="button" className={`part7-inline-field${!value ? " is-empty" : ""}${invalid ? " is-invalid" : ""}`}
    aria-label={`Sửa ${label}`} aria-invalid={invalid || undefined} data-invalid={invalid || undefined}
    onClick={() => { original.current = value || ""; setEditing(true); }}>
    {value || placeholder || "Nhấn để nhập nội dung…"}
  </button>;
  const common = { ref: input, value: value || "", "aria-label": label, "aria-invalid": invalid || undefined,
    "data-invalid": invalid || undefined, placeholder, maxLength,
    onChange: event => onChange(event.target.value), onBlur: () => setEditing(false),
    onKeyDown: event => {
      if (event.key === "Escape") { onChange(original.current); setEditing(false); }
      if (!multiline && event.key === "Enter") input.current?.blur();
    } };
  return multiline ? <textarea {...common} className="part7-inline-input" rows={Math.max(2,
    Math.min(10, (value || "").split("\n").length + 1))} /> :
    <input {...common} className="part7-inline-input" />;
}
