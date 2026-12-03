import { withDbRetry } from "@/lib/db";
import { getEmployeesWithPreferences } from "@/app/actions/employee";
import EmployeeClient from "../EmployeeClient";

export const dynamic = "force-dynamic";

export default async function EmployeesPage({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const resolvedParams = await params;
  const employees = await withDbRetry(() => getEmployeesWithPreferences());

  const selectedSlug = resolvedParams.slug?.[0] || null;

  return (
    <EmployeeClient
      initialEmployees={employees}
      selectedSlug={selectedSlug}
    />
  );
}
