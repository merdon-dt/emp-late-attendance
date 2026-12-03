"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import {
  clampSugar,
  normalizeDrink,
  type PreferenceData,
  type PreferenceInput,
} from "@/lib/preference";

async function requireSession() {
  const session = await auth();
  if (!session?.user) {
    throw new Error("Unauthorized");
  }
}

async function upsertPreferenceRow(
  employeeId: string,
  preference: PreferenceInput | null,
): Promise<PreferenceData | null> {
  if (preference === null) {
    await db.orm.public.Preference.where({ employeeId }).delete();
    return null;
  }

  const teaOrBlackCoffee = normalizeDrink(preference.teaOrBlackCoffee);
  const sugar = clampSugar(preference.sugar, teaOrBlackCoffee);

  const saved = await db.orm.public.Preference.upsert({
    create: {
      employeeId,
      teaOrBlackCoffee,
      sugar,
    },
    update: {
      teaOrBlackCoffee,
      sugar,
    },
    conflictOn: { employeeId },
  });

  return {
    id: saved.id,
    teaOrBlackCoffee: normalizeDrink(saved.teaOrBlackCoffee),
    sugar: saved.sugar,
  };
}

export async function getEmployees() {
  const employees = await db.orm.public.Employee.all();
  return employees.sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
  );
}

export async function getEmployeesWithPreferences() {
  const employees = await db.orm.public.Employee.include("preference").all();
  return employees
    .sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    )
    .map((emp) => ({
      id: emp.id,
      empId: emp.empId ?? null,
      name: emp.name,
      slug: emp.slug,
      type: emp.type,
      isActive: emp.isActive,
      preference: emp.preference
        ? {
            id: emp.preference.id,
            teaOrBlackCoffee: normalizeDrink(emp.preference.teaOrBlackCoffee),
            sugar: emp.preference.sugar,
          }
        : null,
    }));
}

export async function createEmployee(data: {
  empId: string;
  name: string;
  type: "REGULAR" | "CLEANER";
  preference?: PreferenceInput | null;
}) {
  await requireSession();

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

  let savedPreference: PreferenceData | null = null;
  if (data.preference) {
    savedPreference = await upsertPreferenceRow(emp.id, data.preference);
  }

  revalidatePath("/employees");
  revalidatePath("/preferences");

  return {
    id: emp.id,
    empId: emp.empId ?? null,
    name: emp.name,
    slug: emp.slug,
    type: emp.type,
    isActive: emp.isActive,
    preference: savedPreference,
  };
}

export async function updateEmployee(
  id: string,
  data: {
    empId: string;
    name: string;
    type: "REGULAR" | "CLEANER";
    preference?: PreferenceInput | null;
  },
) {
  await requireSession();

  const emp = await db.orm.public.Employee.where({ id }).update({
    empId: data.empId.trim(),
    name: data.name.trim(),
    type: data.type,
  });

  if (!emp) {
    throw new Error("Employee not found or update failed");
  }

  let savedPreference: PreferenceData | null = null;
  if (data.preference !== undefined) {
    savedPreference = await upsertPreferenceRow(id, data.preference);
  } else {
    const existingPref = await db.orm.public.Preference.where({
      employeeId: id,
    }).first();
    savedPreference = existingPref
      ? {
          id: existingPref.id,
          teaOrBlackCoffee: normalizeDrink(existingPref.teaOrBlackCoffee),
          sugar: existingPref.sugar,
        }
      : null;
  }

  revalidatePath("/employees");
  revalidatePath("/preferences");

  return {
    id: emp.id,
    empId: emp.empId ?? null,
    name: emp.name,
    slug: emp.slug,
    type: emp.type,
    isActive: emp.isActive,
    preference: savedPreference,
  };
}

export async function upsertEmployeePreference(
  employeeId: string,
  preference: PreferenceInput | null,
) {
  await requireSession();

  const savedPreference = await upsertPreferenceRow(employeeId, preference);
  revalidatePath("/employees");
  revalidatePath("/preferences");
  return savedPreference;
}

export async function setEmployeeStatus(id: string, isActive: boolean) {
  await requireSession();

  const emp = await db.orm.public.Employee.where({ id }).update({
    isActive,
  });

  if (!emp) {
    throw new Error("Employee not found or status update failed");
  }

  revalidatePath("/employees");
  revalidatePath("/preferences");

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
      isAbsent: a.isAbsent,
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
