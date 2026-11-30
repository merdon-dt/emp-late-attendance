"use server";

import { db } from "@/lib/db";

export async function getEmployees() {
  const employees = await db.orm.public.Employee.all();
  return employees.sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
  );
}

export async function createEmployee(data: {
  empId: string;
  name: string;
  type: "REGULAR" | "CLEANER";
}) {
  const name = data.name.trim();
  const empId = data.empId.trim();

  let baseSlug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  if (!baseSlug) baseSlug = "employee";

  let slug = baseSlug;
  let counter = 1;
  while (true) {
    const existing = await db.orm.public.Employee.where({ slug }).first();
    if (!existing) break;
    counter++;
    slug = `${baseSlug}-${counter}`;
  }

  const emp = await db.orm.public.Employee.create({
    empId,
    name,
    slug,
    type: data.type,
  });

  if (!emp) {
    throw new Error("Failed to create employee");
  }

  return {
    id: emp.id,
    empId: emp.empId ?? null,
    name: emp.name,
    slug: emp.slug,
    type: emp.type,
    isActive: emp.isActive,
  };
}

export async function updateEmployee(
  id: string,
  data: {
    empId: string;
    name: string;
    type: "REGULAR" | "CLEANER";
  },
) {
  const emp = await db.orm.public.Employee.where({ id }).update({
    empId: data.empId.trim(),
    name: data.name.trim(),
    type: data.type,
  });

  if (!emp) {
    throw new Error("Employee not found or update failed");
  }

  return {
    id: emp.id,
    empId: emp.empId ?? null,
    name: emp.name,
    slug: emp.slug,
    type: emp.type,
    isActive: emp.isActive,
  };
}

export async function setEmployeeStatus(id: string, isActive: boolean) {
  const emp = await db.orm.public.Employee.where({ id }).update({
    isActive,
  });

  if (!emp) {
    throw new Error("Employee not found or status update failed");
  }

  return {
    id: emp.id,
    empId: emp.empId ?? null,
    name: emp.name,
    slug: emp.slug,
    type: emp.type,
    isActive: emp.isActive,
  };
}

export async function getEmployeeReport(employeeId: string) {
  const [attendance, cleaning] = await Promise.all([
    db.orm.public.Attendance.where({ employeeId }).all(),
    db.orm.public.CleaningRecord.where({ employeeId }).all(),
  ]);
  return {
    attendance: attendance.map((a) => ({
      id: a.id,
      date: a.date.toString(),
      checkIn: a.checkIn ? a.checkIn.toString() : null,
      checkOut: a.checkOut ? a.checkOut.toString() : null,
    })),
    cleaning: cleaning.map((c) => ({
      id: c.id,
      date: c.date.toString(),
      came: c.came,
      cleaned: c.cleaned,
      onLeave: c.onLeave,
      officeLeave: c.officeLeave ?? false,
      grannyLeave: c.grannyLeave ?? false,
      comment: c.comment ?? null,
    })),
  };
}
