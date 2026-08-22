"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";

type Student = {
  id: string;
  name: string;
  student_number: string;
  phone: string | null;
  year: string;
  group: string;
  total: number;
  paid: number;
  due: number;
  items: { id: string; name: string; due: number }[];
};
type Plan = {
  id: string;
  year: string;
  group: string;
  total: number;
  items: string[];
};
const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
const yearName = (value: string) =>
  value === "FIRST_YEAR" ? "1st Year (+1)" : "2nd Year (+2)";

export default function FeeDesk() {
  const router = useRouter();
  const [screen, setScreen] = useState<
    "dashboard" | "students" | "plans" | "reports"
  >("dashboard");
  const [students, setStudents] = useState<Student[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selected, setSelected] = useState<Student | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  async function load() {
    if (!supabase) {
      setError(
        "Supabase is not configured. Add the project URL and anon key to .env.local.",
      );
      setLoading(false);
      return;
    }
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.replace("/login");
      return;
    }
    const [
      { data: studentRows, error: studentError },
      { data: allocations },
      { data: planRows, error: planError },
    ] = await Promise.all([
      supabase
        .from("students")
        .select(
          "id,name,student_number,phone,year_of_study,student_groups(name),student_fee_assignments(student_fee_items(id,adjusted_amount,fee_types(name)))",
        )
        .eq("status", "ACTIVE")
        .order("name"),
      supabase
        .from("payment_allocations")
        .select("student_fee_item_id,amount,payments!inner(status)")
        .eq("payments.status", "POSTED"),
      supabase
        .from("fee_structures")
        .select(
          "id,year_of_study,student_groups(name),fee_structure_items(amount,fee_types(name))",
        )
        .eq("is_active", true),
    ]);
    if (studentError || planError)
      setError(
        studentError?.message ||
          planError?.message ||
          "Unable to load records.",
      );
    const paid = new Map<string, number>();
    ((allocations || []) as any[]).forEach((a) =>
      paid.set(
        a.student_fee_item_id,
        (paid.get(a.student_fee_item_id) || 0) + Number(a.amount),
      ),
    );
    const list = ((studentRows || []) as any[]).map((row) => {
      const items = (
        row.student_fee_assignments?.flatMap(
          (a: any) => a.student_fee_items || [],
        ) || []
      ).map((i: any) => ({
        id: i.id,
        name: i.fee_types?.name || "Fee",
        due: Math.max(0, Number(i.adjusted_amount) - (paid.get(i.id) || 0)),
      }));
      const total = items.reduce(
        (s: number, i: any) => s + i.due + (paid.get(i.id) || 0),
        0,
      );
      const paidTotal = items.reduce(
        (s: number, i: any) => s + (paid.get(i.id) || 0),
        0,
      );
      return {
        id: row.id,
        name: row.name,
        student_number: row.student_number,
        phone: row.phone,
        year: yearName(row.year_of_study),
        group: row.student_groups?.name || "—",
        total,
        paid: paidTotal,
        due: Math.max(0, total - paidTotal),
        items,
      };
    });
    setStudents(list);
    setSelected((s) => list.find((x) => x.id === s?.id) || list[0] || null);
    setPlans(
      ((planRows || []) as any[]).map((row) => ({
        id: row.id,
        year: yearName(row.year_of_study),
        group: row.student_groups?.name || "—",
        total: (row.fee_structure_items || []).reduce(
          (s: number, i: any) => s + Number(i.amount),
          0,
        ),
        items: (row.fee_structure_items || []).map(
          (i: any) =>
            `${i.fee_types?.name || "Fee"} ${money(Number(i.amount))}`,
        ),
      })),
    );
    setLoading(false);
  }
  useEffect(() => {
    load();
  }, []);
  const filtered = useMemo(
    () =>
      students.filter((s) =>
        `${s.name} ${s.student_number} ${s.phone || ""}`
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [students, search],
  );
  const totalDue = students.reduce((s, x) => s + x.due, 0),
    totalPaid = students.reduce((s, x) => s + x.paid, 0),
    total = students.reduce((s, x) => s + x.total, 0);
  if (loading)
    return (
      <div className="loading-screen">
        <div className="brand-mark">F</div>
        <p>Loading FeeDesk…</p>
      </div>
    );
  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">F</div>
          <span>
            Fee<span>Desk</span>
          </span>
        </div>
        <div className="college fixed-college">
          <span className="mini-building">▦</span>
          <div>
            <b>Sri Kakatiya Junior College</b>
            <small>Fee management</small>
          </div>
        </div>
        <nav>
          <p>MAIN MENU</p>
          {[
            ["▦", "Dashboard", "dashboard"],
            ["⌕", "Students", "students"],
            ["◫", "Fee plans", "plans"],
            ["▤", "Reports", "reports"],
          ].map(([icon, label, key]) => (
            <button
              key={key}
              className={screen === key ? "active" : ""}
              onClick={() => setScreen(key as typeof screen)}
            >
              <i>{icon}</i>
              {label}
            </button>
          ))}
        </nav>
        <div className="profile">
          <div className="avatar">✓</div>
          <div>
            <b>Signed in securely</b>
            <small>College staff</small>
          </div>
          <button
            onClick={async () => {
              await supabase?.auth.signOut();
              router.replace("/login");
            }}
          >
            ↪
          </button>
        </div>
      </aside>
      <section className="content">
        <header>
          <div className="crumb">
            {
              {
                dashboard: "Dashboard",
                students: "Students",
                plans: "Fee plans",
                reports: "Reports",
              }[screen]
            }
          </div>
          <div className="avatar small">FD</div>
        </header>
        {error && <div className="app-error">{error}</div>}
        {screen === "dashboard" && (
          <>
            <div className="welcome">
              <div>
                <h1>Fee overview</h1>
                <p>A clear view of your current college fee records.</p>
              </div>
              <button className="primary" onClick={() => setScreen("students")}>
                Collect fee
              </button>
            </div>
            <div className="simple-context">
              <span className="context-dot" />
              Live data from your college database
            </div>
            <div className="stat-grid">
              <Stat
                label="ACTIVE STUDENTS"
                value={String(students.length)}
                color="blue"
              />
              <Stat label="TOTAL PAYABLE" value={money(total)} color="violet" />
              <Stat label="COLLECTED" value={money(totalPaid)} color="green" />
              <Stat
                label="OUTSTANDING"
                value={money(totalDue)}
                color="orange"
              />
            </div>
            <div className="panel dues">
              <div className="panel-title">
                <div>
                  <h2>Students with dues</h2>
                  <p>Select a student to collect a payment.</p>
                </div>
                <button
                  className="text-button"
                  onClick={() => setScreen("reports")}
                >
                  View report →
                </button>
              </div>
              {students
                .filter((s) => s.due > 0)
                .slice(0, 6)
                .map((s) => (
                  <StudentRow
                    key={s.id}
                    student={s}
                    open={() => {
                      setSelected(s);
                      setScreen("students");
                    }}
                  />
                ))}
              {students.length === 0 && (
                <Empty text="No students have been added yet." />
              )}
            </div>
          </>
        )}
        {screen === "students" && (
          <div className="student-layout">
            <div className="student-list">
              <div className="list-head">
                <div>
                  <h1>Students</h1>
                  <p>Find a student quickly.</p>
                </div>
              </div>
              <div className="search">
                <span>⌕</span>
                <input
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Name, student no. or phone"
                />
              </div>
              {filtered.map((s) => (
                <button
                  className={`student-card ${selected?.id === s.id ? "chosen" : ""}`}
                  key={s.id}
                  onClick={() => setSelected(s)}
                >
                  <div className="student-avatar">
                    {s.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <b>{s.name}</b>
                    <small>
                      {s.student_number} · {s.year} · {s.group}
                    </small>
                  </div>
                  <strong className={s.due ? "due-amount" : "paid-label"}>
                    {s.due ? `${money(s.due)} due` : "Paid"}
                  </strong>
                </button>
              ))}
              {filtered.length === 0 && (
                <Empty text="No matching students found." />
              )}
            </div>
            {selected ? (
              <StudentProfile
                student={selected}
                onCollect={() => setPaymentOpen(true)}
              />
            ) : (
              <div className="profile-pane">
                <Empty text="Select a student to see their fee record." />
              </div>
            )}
          </div>
        )}
        {screen === "plans" && (
          <>
            <div className="welcome fee-plan-header">
              <div>
                <h1>Fee plans</h1>
                <p>One clear plan for each year and student group.</p>
              </div>
              <button className="primary" onClick={() => setPlanOpen(true)}>
                ＋ Create fee plan
              </button>
            </div>
            <div className="simple-tip">
              <span>✦</span>
              <div>
                <b>Keep it simple.</b>
                <p>
                  Add charges directly inside a fee plan—no separate fee-type
                  setup.
                </p>
              </div>
            </div>
            <div className="plan-grid">
              {plans.map((p) => (
                <button
                  className="plan-card"
                  key={p.id}
                  onClick={() => setPlanOpen(true)}
                >
                  <div className="plan-card-head">
                    <div>
                      <span>{p.year}</span>
                      <h2>{p.group}</h2>
                    </div>
                    <b>
                      {money(p.total)}
                      <small>Total fee</small>
                    </b>
                  </div>
                  <div className="plan-items">
                    {p.items.map((i) => (
                      <span key={i}>{i}</span>
                    ))}
                  </div>
                  <div className="plan-footer">
                    <span>Active plan</span>
                    <strong>View / edit →</strong>
                  </div>
                </button>
              ))}
            </div>
            {plans.length === 0 && (
              <div className="panel">
                <Empty text="No fee plans yet. Create one for each student group." />
              </div>
            )}
          </>
        )}
        {screen === "reports" && (
          <>
            <div className="welcome">
              <div>
                <h1>Outstanding report</h1>
                <p>Students who still have a balance to pay.</p>
              </div>
            </div>
            <div className="panel report-table">
              <table>
                <thead>
                  <tr>
                    <th>STUDENT</th>
                    <th>YEAR & GROUP</th>
                    <th>PAYABLE</th>
                    <th>PAID</th>
                    <th>OUTSTANDING</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {students
                    .filter((s) => s.due > 0)
                    .map((s) => (
                      <tr key={s.id}>
                        <td>
                          <div className="table-student">
                            <span className="student-avatar">
                              {s.name.slice(0, 2).toUpperCase()}
                            </span>
                            <div>
                              <b>{s.name}</b>
                              <small>{s.student_number}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          {s.year} · {s.group}
                        </td>
                        <td>{money(s.total)}</td>
                        <td>{money(s.paid)}</td>
                        <td className="due-amount">{money(s.due)}</td>
                        <td>
                          <button
                            className="row-arrow"
                            onClick={() => {
                              setSelected(s);
                              setScreen("students");
                            }}
                          >
                            →
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
              {students.filter((s) => s.due > 0).length === 0 && (
                <Empty text="No outstanding balances." />
              )}
            </div>
          </>
        )}
      </section>
      {paymentOpen && selected && (
        <PaymentDialog
          student={selected}
          close={() => setPaymentOpen(false)}
          done={() => {
            setPaymentOpen(false);
            load();
          }}
        />
      )}
      {planOpen && (
        <PlanDialog
          close={() => setPlanOpen(false)}
          done={() => {
            setPlanOpen(false);
            load();
          }}
        />
      )}
    </main>
  );
}
function Stat({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className={`stat ${color}`}>
      <div className="stat-icon">
        {color === "green"
          ? "↗"
          : color === "orange"
            ? "◷"
            : color === "violet"
              ? "▤"
              : "♙"}
      </div>
      <p>{label}</p>
      <h2>{value}</h2>
      <small>Live college records</small>
    </div>
  );
}
function Empty({ text }: { text: string }) {
  return (
    <div className="empty">
      <span>◌</span>
      <p>{text}</p>
    </div>
  );
}
function StudentRow({ student, open }: { student: Student; open: () => void }) {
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
function StudentProfile({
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
function PaymentDialog({
  student,
  close,
  done,
}: {
  student: Student;
  close: () => void;
  done: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState("UPI");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const value = Number(amount.replace(/,/g, ""));
  const allocation = student.items.find((i) => i.due > 0);
  async function save() {
    if (!supabase || !allocation || !value || value > allocation.due)
      return setError("Enter an amount up to the next outstanding charge.");
    setSaving(true);
    const year = (
      await supabase
        .from("academic_years")
        .select("id")
        .eq("is_active", true)
        .single()
    ).data;
    const { error: rpcError } = await supabase.rpc("record_payment", {
      p_student_id: student.id,
      p_academic_year_id: year?.id,
      p_receipt_number: `REC-${Date.now()}`,
      p_amount: value,
      p_mode: mode,
      p_reference: null,
      p_notes: null,
      p_allocations: [{ student_fee_item_id: allocation.id, amount: value }],
    });
    setSaving(false);
    if (rpcError) setError(rpcError.message);
    else done();
  }
  return (
    <div className="overlay">
      <div className="modal">
        <div className="modal-head">
          <div>
            <span className="eyebrow">RECORD PAYMENT</span>
            <h2>Collect fee</h2>
            <p>
              {student.name} · {student.student_number}
            </p>
          </div>
          <button onClick={close}>×</button>
        </div>
        <div className="modal-due">
          <span>Outstanding</span>
          <b>{money(student.due)}</b>
        </div>
        <label>
          Amount received
          <div className="amount-input">
            <span>₹</span>
            <input
              value={amount}
              onChange={(e) =>
                setAmount(e.target.value.replace(/[^0-9,]/g, ""))
              }
              placeholder="0"
              autoFocus
            />
          </div>
        </label>
        <div className="payment-mode">
          <span>Payment mode</span>
          <div>
            {["UPI", "CASH", "BANK_TRANSFER"].map((i) => (
              <button
                key={i}
                className={mode === i ? "selected" : ""}
                onClick={() => setMode(i)}
              >
                {i.replace("_", " ")}
              </button>
            ))}
          </div>
        </div>
        <div className="allocation">
          <b>Payment will be applied to</b>
          <div className="allocation-row">
            <span>{allocation?.name || "No outstanding fee"}</span>
            <b>{money(Math.min(value || 0, allocation?.due || 0))}</b>
          </div>
        </div>
        {error && <p className="form-error">{error}</p>}
        <div className="modal-actions">
          <button className="outline" onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={saving} onClick={save}>
            {saving ? "Saving…" : "Confirm payment"}
          </button>
        </div>
      </div>
    </div>
  );
}
function PlanDialog({ close, done }: { close: () => void; done: () => void }) {
  const [group, setGroup] = useState("MPC");
  const [year, setYear] = useState("FIRST_YEAR");
  const [charges, setCharges] = useState([
    { name: "Tuition Fee", amount: "" },
    { name: "Material Fee", amount: "" },
  ]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  async function save() {
    if (!supabase) return;
    setSaving(true);
    const { error: rpcError } = await supabase.rpc("create_fee_plan", {
      p_name: `${yearName(year)} ${group}`,
      p_year_of_study: year,
      p_group_code: group,
      p_items: charges
        .filter((c) => c.name && Number(c.amount) > 0)
        .map((c) => ({ name: c.name, amount: Number(c.amount) })),
    });
    setSaving(false);
    if (rpcError) setError(rpcError.message);
    else done();
  }
  return (
    <div className="overlay">
      <div className="modal">
        <div className="modal-head">
          <div>
            <span className="eyebrow">FEE PLAN</span>
            <h2>Create a fee plan</h2>
            <p>Add the charges for one student group.</p>
          </div>
          <button onClick={close}>×</button>
        </div>
        <div className="form-grid">
          <label>
            Year
            <select value={year} onChange={(e) => setYear(e.target.value)}>
              <option value="FIRST_YEAR">1st Year (+1)</option>
              <option value="SECOND_YEAR">2nd Year (+2)</option>
            </select>
          </label>
          <label>
            Group code
            <input
              value={group}
              onChange={(e) => setGroup(e.target.value.toUpperCase())}
            />
          </label>
        </div>
        <div className="charges">
          <b>Charges</b>
          {charges.map((c, i) => (
            <div className="charge-row" key={i}>
              <input
                value={c.name}
                onChange={(e) =>
                  setCharges(
                    charges.map((x, n) =>
                      n === i ? { ...x, name: e.target.value } : x,
                    ),
                  )
                }
              />
              <input
                value={c.amount}
                onChange={(e) =>
                  setCharges(
                    charges.map((x, n) =>
                      n === i ? { ...x, amount: e.target.value } : x,
                    ),
                  )
                }
                placeholder="Amount"
                inputMode="numeric"
              />
            </div>
          ))}
          <button
            className="text-button"
            onClick={() => setCharges([...charges, { name: "", amount: "" }])}
          >
            ＋ Add another charge
          </button>
        </div>
        {error && <p className="form-error">{error}</p>}
        <div className="modal-actions">
          <button className="outline" onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={saving} onClick={save}>
            {saving ? "Saving…" : "Save fee plan"}
          </button>
        </div>
      </div>
    </div>
  );
}
