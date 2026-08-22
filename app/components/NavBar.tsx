import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

export default function NavBar({screen="dashboard", setScreen=() => {}}) {
    const router = useRouter();
    return (
        <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">F</div>
          <span>
            Fee<span>Desk</span>-SKJC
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
    )
}

