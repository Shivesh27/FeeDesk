import { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";
import { yearName } from "../utils";
import { Plan } from "../types";

export interface ChargeItem {
  id?: string;
  name: string;
  amount: string | number;
}


interface PlanDialogProps {
  close: () => void;
  done: () => void;
  initialData?: Plan | null; // Pass plan object when editing
}

export default function PlanDialog({ close, done, initialData }: PlanDialogProps) {
  const isEditing = Boolean(initialData?.id);
  console.log("intialData", initialData)

  const [group, setGroup] = useState(initialData?.group ?? "MPC");
  const [year, setYear] = useState(initialData?.year ?? "FIRST_YEAR");
  const [charges, setCharges] = useState<ChargeItem[]>(
    initialData?.items && initialData.items.length > 0
      ? initialData.items.map((c, i) => ({
          id: c.id || `${Date.now()}-${i}`,
          name: c.name,
          amount: String(c.amount),
        }))
      : [{ id: "1", name: "Tuition Fee", amount: "" }]
  );

  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Sync state if initialData changes dynamically while open
  useEffect(() => {
    if (initialData) {
      setGroup(initialData.group ?? "MPC");
      setYear(initialData.year ?? "FIRST_YEAR");
      setCharges(
        initialData.items?.map((c, i) => ({
          id: c.id || `${Date.now()}-${i}`,
          name: c.name,
          amount: String(c.amount),
        })) ?? [{ id: "1", name: "Tuition Fee", amount: "" }]
      );
    }
  }, [initialData]);

  async function save() {
    if (!supabase) return;
    setError("");
    setSaving(true);

    const formattedItems = charges
      .filter((c) => c.name && Number(c.amount) > 0)
      .map((c) => ({ name: c.name, amount: Number(c.amount) }));

    const planName = `${yearName(year)} ${group}`;

    let rpcError;

    if (isEditing && initialData?.id) {
      // Supabase call for Editing an existing plan
      const { error: err } = await supabase.rpc("update_fee_plan", {
        p_plan_id: initialData.id,
        p_name: planName,
        p_year_of_study: year,
        p_group_code: group,
        p_items: formattedItems,
      });
      rpcError = err;
    } else {
      // Supabase call for Creating a new plan
      const { error: err } = await supabase.rpc("create_fee_plan", {
        p_name: planName,
        p_year_of_study: year,
        p_group_code: group,
        p_items: formattedItems,
      });
      rpcError = err;
    }

    setSaving(false);

    if (rpcError) {
      setError(rpcError.message);
    } else {
      done();
    }
  }

  return (
    <div className="overlay">
      <div className="modal">
        <div className="modal-head">
          <div>
            <span className="eyebrow">FEE PLAN</span>
            <h2>{isEditing ? "Edit fee plan" : "Create a fee plan"}</h2>
            <p>
              {isEditing
                ? "Update the charges for this student group."
                : "Add the charges for one student group."}
            </p>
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
                      n === i ? { ...x, name: e.target.value } : x
                    )
                  )
                }
                placeholder="Charge Name"
              />
              <input
                value={c.amount}
                onChange={(e) =>
                  setCharges(
                    charges.map((x, n) =>
                      n === i ? { ...x, amount: e.target.value } : x
                    )
                  )
                }
                placeholder="Amount"
                inputMode="numeric"
              />
              <button
                className="del-button"
                onClick={() =>
                  setCharges((prev) => prev.filter((it) => it.id !== c.id))
                }
              >
                🗑️
              </button>
            </div>
          ))}
          <button
            className="text-button"
            onClick={() =>
              setCharges((prev) => [
                ...prev,
                { id: `${Date.now()}`, name: "", amount: "" },
              ])
            }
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
            {saving ? "Saving…" : isEditing ? "Update fee plan" : "Save fee plan"}
          </button>
        </div>
      </div>
    </div>
  );
}