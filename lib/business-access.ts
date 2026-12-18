// Shared by server routes and dashboard navigation. Unknown roles fail closed.
const readers: Record<string, readonly string[]> = {
  bookings: ["EMPLOYEE"],
  customers: ["EMPLOYEE", "CASHIER"],
  expenses: ["EMPLOYEE"],
  invoices: ["CASHIER"],
  payments: ["CASHIER"],
  products: ["EMPLOYEE", "CASHIER"],
  purchases: ["EMPLOYEE"],
  refunds: [],
  reports: [],
  "stock-adjustments": ["EMPLOYEE"],
  suppliers: ["EMPLOYEE"],
  staff: [],
};

export function canReadBusinessModule(role: string, module: keyof typeof readers): boolean {
  if (!Object.prototype.hasOwnProperty.call(readers, module)) return false;
  return role === "OWNER" || role === "ADMIN" || readers[module].includes(role);
}

export function canReadProductCosts(role: string): boolean {
  return ["OWNER", "ADMIN", "EMPLOYEE"].includes(role);
}

export const dashboardModules: Record<string, string> = {
  "/bookings": "bookings",
  "/customers": "customers",
  "/expenses": "expenses",
  "/invoices": "invoices",
  "/payments": "payments",
  "/inventory": "stock-adjustments",
  "/purchases": "purchases",
  "/refunds": "refunds",
  "/reports": "reports",
  "/suppliers": "suppliers",
  "/staff": "staff",
};
