import { useQuery } from "@tanstack/react-query";
import { maintenanceScheduleApi as api } from "../api/maintenanceSchedule.service.js";
import { atPlantMidnight, shiftDay } from "../components/workOrderModel.js";

export const PAGE_SIZE = 25;

async function weeklyOrders(fromDay, getOrders, signal) {
  const range = {
    period: "ALL",
    from: atPlantMidnight(fromDay),
    to: atPlantMidnight(shiftDay(fromDay, 7)),
    limit: 100,
  };
  const orders = new Map();
  for (let page = 1; ; page += 1) {
    signal.throwIfAborted();
    const rows = await getOrders({ ...range, page });
    for (const row of rows) orders.set(row.maintenance_id, row);
    if (rows.length < range.limit) return [...orders.values()];
  }
}

export function useScheduleData({ tab, start, filters, page }) {
  const access = useQuery({
    queryKey: ["maintenance-schedule", "access"],
    queryFn: api.access,
  });
  const permissions = access.data || {};
  const getOrders = permissions.view ? api.workOrders : api.myWorkOrders;
  const source = permissions.view ? "company" : "department";
  const canList = Boolean(permissions.view || permissions.execute);
  const options = { refetchInterval: 60000 };
  const calendar = useQuery({
    ...options,
    queryKey: ["maintenance-schedule", "calendar", source, start],
    queryFn: ({ signal }) => weeklyOrders(start, getOrders, signal),
    enabled: tab === "calendar" && canList,
  });
  const list = useQuery({
    ...options,
    queryKey: ["maintenance-schedule", "list", source, filters, page],
    queryFn: () => getOrders({ ...filters, limit: PAGE_SIZE, page }),
    enabled: tab === "orders" && canList,
  });
  const lookups = useQuery({
    queryKey: ["maintenance-schedule", "lookups"],
    queryFn: api.lookups,
    enabled: Boolean(permissions.view),
  });
  const dashboard = useQuery({
    ...options,
    queryKey: ["maintenance-schedule", "dashboard"],
    queryFn: api.dashboard,
    enabled: permissions.view === true && ["orders", "activity"].includes(tab),
  });
  return { access, permissions, calendar, list, lookups, dashboard };
}
