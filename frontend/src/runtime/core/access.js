let CURRENT_USER, IS_ADMIN, IS_EMPLOYEE, IS_GUEST;
const EMPLOYEE_HIDDEN_TABS = new Set(["routes", "settings"]);
const GUEST_HIDDEN_TABS = new Set(["entry", "routes", "settings"]);

function hiddenTabs(role) {
  if (role === "ADMIN") return new Set();
  return role === "EMPLOYEE" ? EMPLOYEE_HIDDEN_TABS : GUEST_HIDDEN_TABS;
}

function configureAccess(user) {
  CURRENT_USER = user;
  IS_ADMIN = user.role === "ADMIN";
  IS_EMPLOYEE = user.role === "EMPLOYEE";
  IS_GUEST = !IS_ADMIN && !IS_EMPLOYEE;
}
export { CURRENT_USER, IS_ADMIN, IS_EMPLOYEE, IS_GUEST, configureAccess, hiddenTabs };
