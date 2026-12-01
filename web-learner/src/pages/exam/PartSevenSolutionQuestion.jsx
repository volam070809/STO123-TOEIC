import PartSevenInlineField from "./PartSevenInlineField";

const answers = [["A", "a"], ["B", "b"], ["C", "c"], ["D", "d"]];

export default function PartSevenSolutionQuestion({ question, number, editable = false, onChange,
  actions, invalid = {}, questionKey, sourceReadOnly = false }) {
  const correct = String(editable || sourceReadOnly ? question.correct || "A" : question.correctOption || "").toUpperCase();
  const selected = question.selectedOption;
  const change = (key, value) => onChange?.(key, value);
  const Option = editable ? "div" : "label";
  return <section className="exam-question part7-solution-question"
    id={!editable ? `question-${question.attemptQuestionId}` : undefined} tabIndex={!editable ? -1 : undefined}>
    <div className="exam-question-title"><h3>Câu {number}</h3>{editable && actions}</div>
    <p className="exam-preserve-lines part7-question-text">{editable ?
      <PartSevenInlineField value={question.text} onChange={value => change("text", value)}
        label={`nội dung câu ${number}`} placeholder="Nhấn để nhập câu hỏi tiếng Anh…"
        multiline invalid={invalid.text} /> : question.text}</p>
    {invalid.text && <small className="part7-field-error">Nhập nội dung câu hỏi.</small>}
    <div className="exam-options">{answers.map(([letter, key]) =>
      <Option key={letter} className={`exam-option${correct === letter ? " review-correct-option" : ""}${
        !editable && selected === letter && correct !== letter ? " review-selected-wrong" : ""}`}>
        <input type="radio" name={editable ? `part7-correct-${questionKey}` : `answer-${question.attemptQuestionId}`}
          value={letter} checked={editable ? correct === letter : selected === letter}
          disabled={!editable} aria-label={editable ? `Chọn đáp án ${letter} đúng cho câu ${number}` : undefined}
          onChange={editable ? () => change("correct", letter) : undefined} />
        <span><strong>{letter}.</strong> {editable ?
          <PartSevenInlineField value={question[key]} onChange={value => change(key, value)}
            label={`đáp án ${letter} câu ${number}`} placeholder={`Nhấn để nhập đáp án ${letter}…`}
            maxLength={512} invalid={invalid[key]} /> : question[key]}
          {!editable && !sourceReadOnly && correct === letter && selected === letter &&
            <em className="review-option-tag">Bạn chọn · Đáp án đúng</em>}
          {!editable && !sourceReadOnly && selected === letter && correct !== letter &&
            <em className="review-option-tag">Bạn chọn</em>}
          {!editable && correct === letter && (sourceReadOnly || selected !== letter) &&
            <em className="review-option-tag">Đáp án đúng</em>}</span>
      </Option>)}
    </div>
    {editable && answers.some(([, key]) => invalid[key]) &&
      <small className="part7-field-error">Nhập đủ bốn phương án A–D.</small>}
    {editable && <label className="part7-difficulty">Độ khó <select value={question.difficulty || 2}
      onChange={event => change("difficulty", Number(event.target.value))}>
      <option value={1}>Dễ</option><option value={2}>Trung bình</option><option value={3}>Khó</option>
    </select></label>}
    <div className={`exam-review-status ${editable || sourceReadOnly ? "part7-explanation" : question.status?.toLowerCase()}`}>
      <strong>{editable || sourceReadOnly ? "Giải thích" : question.status === "CORRECT" ? "Đúng" :
        question.status === "INCORRECT" ? "Sai" : "Chưa trả lời"}</strong>
      {!editable && !sourceReadOnly && !selected && <p>Bạn chưa trả lời câu này.</p>}
      <p className="exam-preserve-lines">{editable ?
        <PartSevenInlineField value={question.explanation} onChange={value => change("explanation", value)}
          label={`giải thích câu ${number}`} placeholder="Nhấn để nhập giải thích…" multiline
          invalid={invalid.explanation} /> : question.explanation}</p>
      {editable && invalid.explanation && <small className="part7-field-error">Nhập giải thích.</small>}
    </div>
  </section>;
}
