"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";
import { NavBar } from "./components";
import { Stat } from "./components";
import { PlanDialog } from "./components";
import { PaymentDialog } from "./components";
import { Empty } from "./components";
import { StudentRow } from "./components";
import { Plan, Student } from "./types";
import { money, yearName } from "./utils";
import { StudentProfile } from "./components";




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
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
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
  
  const handleCreateNew = () => {
  setSelectedPlan(null);
  setPlanOpen(true);
};

  const handleEditPlan = (plan: Plan) => {
  setSelectedPlan(plan);
  setPlanOpen(true);
};
  if (loading)
    return (
      <div className="loading-screen">
        <div className="brand-mark">F</div>
        <p>Loading FeeDesk…</p>
      </div>
    );
  return (
    <main className="app-shell">
      <NavBar screen={screen} setScreen={setScreen}/>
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
              <button className="primary" onClick={() => handleCreateNew()}>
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
                  onClick={() => handleEditPlan(p)}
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
          initialData={selectedPlan}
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
