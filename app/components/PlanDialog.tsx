import { useState } from "react";
import { supabase } from "../../lib/supabase";
import { yearName } from "../utils";

export default function PlanDialog({ close, done }: { close: () => void; done: () => void }) {
  const [group, setGroup] = useState("MPC");
  const [year, setYear] = useState("FIRST_YEAR");
  const [charges, setCharges] = useState([
    { id: "1", name: "Tuition Fee", amount: "" }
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
            <div className="charge-row" key={c.id}>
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
              <button 
              className="del-button"
              onClick={() => setCharges((charges) => charges.filter((it) => it.id != c.id))}
              > 
                🗑️
              </button>
            </div>
          ))}
          <button
            className="text-button"
            onClick={() => setCharges([...charges, {id: `${charges.length + 1}`, name: "", amount: "" }])}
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