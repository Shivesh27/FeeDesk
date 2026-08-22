export default function Dashboard({setScreen, }) {
    return (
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
    )
}