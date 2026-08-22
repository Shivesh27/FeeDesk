import { useState } from "react";
import { supabase } from "../../lib/supabase";
import { money } from "../utils";
import { Student } from "../types";

export default function PaymentDialog({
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