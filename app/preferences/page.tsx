import { withDbRetry } from "@/lib/db";
import { getEmployeesWithPreferences } from "@/app/actions/employee";
import { getTodayStart } from "@/lib/date";
import PreferencesClient from "./PreferencesClient";

export const dynamic = "force-dynamic";

export default async function PreferencesPage() {
  const employees = await withDbRetry(() => getEmployeesWithPreferences());

  const todayStr = getTodayStart().toString();

  return (
    <PreferencesClient
      initialEmployees={employees}
      initialTodayStr={todayStr}
    />
  );
}
