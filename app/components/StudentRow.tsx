import { Student } from "../types";
import { money } from "../utils";

export default function StudentRow({ student, open }: { student: Student; open: () => void }) {
  return (
    <button onClick={open} className="due-row">
      <div className="student-avatar">
        {student.name.slice(0, 2).toUpperCase()}
      </div>
      <div className="due-name">
        <b>{student.name}</b>
        <small>
          {student.student_number} · {student.year} · {student.group}
        </small>
      </div>
      <div>
        <strong>{money(student.due)}</strong>
        <small>outstanding</small>
      </div>
      <span>›</span>
    </button>
  );
}