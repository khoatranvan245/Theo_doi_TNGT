import { useEffect, useState } from "react";
import { accountApi, loadAccounts } from "../../runtime/accounts.js";
import { CURRENT_USER } from "../../runtime/core/access.js";
import { $ } from "../../runtime/core/format.js";

export default function AccountManagement() {
  const [users, setUsers] = useState([]);
  const [revision, refresh] = useState(0);
  const [message, setMessage] = useState({});
  function setAccountMessage(text, isError = false) {
    setMessage({ text, isError });
  }
  useEffect(() => {
    let current = true;
    loadAccounts()
      .then((data) => {
        if (current) setUsers(data);
      })
      .catch((e) => {
        if (current) setAccountMessage("Không tải được tài khoản: " + e.message, true);
      });
    return () => {
      current = false;
    };
  }, [revision]);
  function loadUserAccounts() {
    refresh((n) => n + 1);
  }
  async function createAccount(event) {
    event.preventDefault();
    try {
      await accountApi({
        action: "createUser",
        data: {
          name: $("newAccountName").value,
          email: $("newAccountEmail").value,
          password: $("newAccountPassword").value,
          role: $("newAccountRole").value,
        },
      });
      event.target.reset();
      loadUserAccounts();
      setAccountMessage("Đã tạo tài khoản");
    } catch (error) {
      setAccountMessage(`Không tạo được tài khoản: ${error.message}`, true);
    }
  }
  async function handleAccount(event) {
    const button = event.currentTarget;
    if (!button) return;
    const row = button.closest("tr");
    const id = row.dataset.accountId;
    try {
      if (button.dataset.accountAction === "delete") {
        if (!confirm("Xóa tài khoản này? Các phiên đăng nhập của tài khoản cũng sẽ bị thu hồi.")) {
          return;
        }
        await accountApi({ action: "deleteUser", id });
        setAccountMessage("Đã xóa tài khoản");
      } else {
        const password = row.querySelector('[data-field="password"]').value;
        const user = await accountApi({
          action: "updateUser",
          id,
          data: {
            name: row.querySelector('[data-field="name"]').value,
            email: row.querySelector('[data-field="email"]').value,
            role: row.querySelector('[data-field="role"]').value,
            active: row.querySelector('[data-field="active"]').value === "true",
            password,
          },
        });
        if (user.id === CURRENT_USER.id) {
          CURRENT_USER.name = user.name;
          const display = $("authUserDisplay");
          if (display) display.textContent = user.name;
        }
        setAccountMessage("Đã cập nhật tài khoản");
      }
      loadUserAccounts();
    } catch (error) {
      setAccountMessage(`Không lưu được tài khoản: ${error.message}`, true);
    }
  }
  return (
    <div id="accountManagementCard" className="card mt-3">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div>
          <h2 className="font-bold">Quản lý tài khoản</h2>
          <p className="text-xs text-slate-500">
            Khách chỉ xem dữ liệu; Nhân viên được xem và thêm vụ TNGT; Quản trị viên có toàn quyền.
            Mật khẩu mới cần ít nhất 8 ký tự.
          </p>
        </div>
        <button type="button" className="btn gray" id="reloadAccounts" onClick={loadUserAccounts}>
          Tải lại danh sách
        </button>
      </div>
      <form
        id="createAccountForm"
        onSubmit={createAccount}
        className="grid md:grid-cols-5 gap-2 items-end"
      >
        <label>
          <span className="lbl">Họ tên</span>
          <input id="newAccountName" className="inp" maxLength="120" required />
        </label>
        <label>
          <span className="lbl">Email đăng nhập</span>
          <input id="newAccountEmail" type="email" className="inp" required />
        </label>
        <label>
          <span className="lbl">Mật khẩu tạm thời</span>
          <input
            id="newAccountPassword"
            type="password"
            className="inp"
            minLength="8"
            maxLength="1024"
            autoComplete="new-password"
            required
          />
        </label>
        <label>
          <span className="lbl">Vai trò</span>
          <select id="newAccountRole" className="inp">
            <option value="GUEST">Khách</option>
            <option value="EMPLOYEE">Nhân viên</option>
            <option value="ADMIN">Quản trị viên</option>
          </select>
        </label>
        <button type="submit" className="btn green">
          Thêm tài khoản
        </button>
      </form>
      <p
        id="accountMessage"
        className={"text-sm mt-2 " + (message.isError ? "text-red-700" : "text-green-700")}
        role="status"
      >
        {message.text}
      </p>
      <div className="scroll mt-2">
        <table className="t" id="accountTable">
          <thead>
            <tr>
              <th>Email</th>
              <th>Họ tên</th>
              <th>Vai trò</th>
              <th>Trạng thái</th>
              <th>Đặt lại mật khẩu (để trống để giữ nguyên)</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {users.map((user, index) => (
              <tr key={user.id + ":" + revision} data-account-id={user.id}>
                <td>
                  <input
                    className="inp"
                    data-field="email"
                    type="email"
                    defaultValue={user.email}
                    required
                  />
                </td>
                <td>
                  <input
                    className="inp"
                    data-field="name"
                    defaultValue={user.name}
                    maxLength="120"
                    required
                  />
                </td>
                <td>
                  <select
                    className="inp"
                    data-field="role"
                    defaultValue={user.role}
                    disabled={user.id === CURRENT_USER.id}
                  >
                    <option value="GUEST">Khách</option>
                    <option value="EMPLOYEE">Nhân viên</option>
                    <option value="ADMIN">Quản trị viên</option>
                  </select>
                </td>
                <td>
                  <select
                    className="inp"
                    data-field="active"
                    defaultValue={String(user.active)}
                    disabled={user.id === CURRENT_USER.id}
                  >
                    <option value="true">Hoạt động</option>
                    <option value="false">Đã khóa</option>
                  </select>
                </td>
                <td>
                  <input
                    className="inp"
                    data-field="password"
                    type="password"
                    minLength="8"
                    maxLength="1024"
                    autoComplete="new-password"
                    placeholder="Bỏ trống để giữ nguyên"
                  />
                </td>
                <td className="whitespace-nowrap">
                  <button
                    type="button"
                    className="btn green"
                    onClick={handleAccount}
                    data-account-action="save"
                  >
                    Lưu
                  </button>
                  <button
                    type="button"
                    className="btn red"
                    onClick={handleAccount}
                    data-account-action="delete"
                    disabled={user.id === CURRENT_USER.id}
                  >
                    Xóa
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
