import { NavLink } from "react-router";
import { visibleTabs } from "../runtime/navigation.js";
import logo from "../assets/road-logo.png";

export default function Header({ role }) {
  return (
    <header className="bg-blue-900 text-white sticky top-0 z-[2000] shadow">
      <div className="max-w-7xl mx-auto px-3 py-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <img
              src={logo}
              alt="Đường bộ Việt Nam"
              className="h-12 w-12 rounded-full bg-white shadow"
              style={{ flex: "none" }}
            />
            <div>
              <div className="text-[11px] opacity-80 tracking-wide">KHU QUẢN LÝ ĐƯỜNG BỘ III</div>
              <h1 className="text-lg font-bold leading-tight">
                PHẦN MỀM THEO DÕI TAI NẠN GIAO THÔNG
              </h1>
            </div>
          </div>
        </div>
        <nav className="flex gap-1 mt-2 overflow-x-auto pb-1" id="nav" aria-label="Chức năng">
          {visibleTabs(role).map(([id, label]) => (
            <NavLink
              key={id}
              to={"/" + id}
              data-id={id}
              className={({ isActive }) => (isActive ? "tab-btn active" : "tab-btn")}
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
