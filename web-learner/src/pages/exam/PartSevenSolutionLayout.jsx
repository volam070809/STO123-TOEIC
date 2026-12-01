export default function PartSevenSolutionLayout({ source, questions, className = "" }) {
  return <div className={`exam-content exam-content-grouped exam-part7-content ${className}`}>
    <div className="exam-source"><div className="exam-context is-open">{source}</div></div>
    <div className="exam-group-questions">{questions}</div>
  </div>;
}
