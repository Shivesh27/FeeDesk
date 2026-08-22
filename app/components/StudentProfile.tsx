import { Student } from "../types";
import { money } from "../utils";

export default function StudentProfile({
  student,
  onCollect,
}: {
  student: Student;
  onCollect: () => void;
}) {
  return (
    <div className="profile-pane">
      <div className="profile-top">
        <div className="profile-person">
          <div className="person-avatar">
            {student.name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h1>{student.name}</h1>
            <p>
              {student.student_number} · {student.year} · <b>{student.group}</b>
            </p>
          </div>
        </div>
        <button className="primary" onClick={onCollect} disabled={!student.due}>
          ₹ Collect fee
        </button>
      </div>
      <div className="contact-line">
        <span>⌕ {student.phone || "No phone number"}</span>
        <span>
          ● {student.due ? `${money(student.due)} pending` : "Fees paid"}
        </span>
      </div>
      <div className="summary">
        <div>
          <small>TOTAL PAYABLE</small>
          <b>{money(student.total)}</b>
        </div>
        <div>
          <small>PAID</small>
          <b className="green-text">{money(student.paid)}</b>
        </div>
        <div>
          <small>OUTSTANDING</small>
          <b className={student.due ? "orange-text" : "green-text"}>
            {money(student.due)}
          </b>
        </div>
      </div>
      <div className="profile-section">
        <div className="panel-title">
          <div>
            <h2>Fee details</h2>
            <p>Current amounts after concessions.</p>
          </div>
        </div>
        <table className="fee-table">
          <thead>
            <tr>
              <th>CHARGE</th>
              <th>OUTSTANDING</th>
            </tr>
          </thead>
          <tbody>
            {student.items.map((i) => (
              <tr key={i.id}>
                <td>
                  <b>{i.name}</b>
                </td>
                <td className={i.due ? "due-amount" : "paid-label"}>
                  {i.due ? money(i.due) : "Paid"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}