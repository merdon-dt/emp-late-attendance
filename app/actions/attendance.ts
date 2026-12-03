"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { Temporal } from "temporal-polyfill";
import { getTodayStart } from "@/lib/date";

async function requireSession() {
  const session = await auth();
  if (!session?.user) {
    throw new Error("Unauthorized");
  }
}

export async function checkIn(employeeId: string) {
  await requireSession();
  const date = getTodayStart();

  const existing = await db.orm.public.Attendance.where({
    employeeId,
    date,
  }).all();

  if (existing.length > 0) {
    const row = existing[0];
    if (row.isAbsent) {
      const updated = await db.orm.public.Attendance.where({ id: row.id }).update(
        {
          isAbsent: false,
          checkIn: Temporal.Now.instant(),
          checkOut: null,
        },
      );
      revalidatePath("/");
      revalidatePath("/attendance");
      revalidatePath("/preferences");
      revalidatePath("/reports");
      return {
        id: updated?.id ?? row.id,
        employeeId: updated?.employeeId ?? employeeId,
        date: updated?.date.toString() ?? date.toString(),
        checkIn: updated?.checkIn ? updated.checkIn.toString() : null,
        checkOut: updated?.checkOut ? updated.checkOut.toString() : null,
        isAbsent: updated?.isAbsent ?? false,
      };
    }
    throw new Error("Employee already checked in today.");
  }

  const record = await db.orm.public.Attendance.create({
    employeeId,
    date,
    checkIn: Temporal.Now.instant(),
    isAbsent: false,
  });

  revalidatePath("/");
  revalidatePath("/attendance");
  revalidatePath("/preferences");
  revalidatePath("/reports");

  return {
    id: record.id,
    employeeId: record.employeeId,
    date: record.date.toString(),
    checkIn: record.checkIn ? record.checkIn.toString() : null,
    checkOut: record.checkOut ? record.checkOut.toString() : null,
    isAbsent: record.isAbsent,
  };
}

export async function checkOut(employeeId: string) {
  await requireSession();
  const date = getTodayStart();

  const attendance = await db.orm.public.Attendance.where({
    employeeId,
    date,
  }).all();

  const record = attendance[0];

  if (!record || record.isAbsent) {
    throw new Error("Employee has not checked in today.");
  }

  if (record.checkOut) {
    throw new Error("Employee already checked out.");
  }

  const updated = await db.orm.public.Attendance.where({
    employeeId,
    date,
  }).update({
    checkOut: date
      .toZonedDateTime("Asia/Kolkata")
      .withPlainTime("18:45")
      .toInstant(),
  });

  revalidatePath("/");
  revalidatePath("/attendance");

  return {
    id: updated?.id,
    employeeId: updated?.employeeId,
    date: updated?.date.toString(),
    checkIn: updated?.checkIn ? updated?.checkIn.toString() : null,
    checkOut: updated?.checkOut ? updated?.checkOut.toString() : null,
    isAbsent: updated?.isAbsent ?? false,
  };
}

export async function setEmployeeAbsentStatus(
  employeeId: string,
  dateStr: string | null,
  isAbsent: boolean,
) {
  await requireSession();
  const date = dateStr ? Temporal.PlainDate.from(dateStr) : getTodayStart();

  const existing = await db.orm.public.Attendance.where({
    employeeId,
    date,
  }).all();

  if (isAbsent) {
    if (existing.length > 0) {
      const updated = await db.orm.public.Attendance.where({
        id: existing[0].id,
      }).update({
        isAbsent: true,
        checkIn: null,
        checkOut: null,
      });

      revalidatePath("/");
      revalidatePath("/attendance");
      revalidatePath("/preferences");
      revalidatePath("/reports");

      return {
        id: updated?.id ?? existing[0].id,
        employeeId,
        date: date.toString(),
        checkIn: null,
        checkOut: null,
        isAbsent: true,
      };
    }

    const created = await db.orm.public.Attendance.create({
      employeeId,
      date,
      checkIn: null,
      checkOut: null,
      isAbsent: true,
    });

    revalidatePath("/");
    revalidatePath("/attendance");
    revalidatePath("/preferences");
    revalidatePath("/reports");

    return {
      id: created.id,
      employeeId: created.employeeId,
      date: created.date.toString(),
      checkIn: null,
      checkOut: null,
      isAbsent: true,
    };
  }

  // Marking Present
  if (existing.length > 0) {
    const row = existing[0];
    if (!row.checkIn && !row.checkOut) {
      await db.orm.public.Attendance.where({ id: row.id }).delete();
      revalidatePath("/");
      revalidatePath("/attendance");
      revalidatePath("/preferences");
      revalidatePath("/reports");
      return null;
    }
    const updated = await db.orm.public.Attendance.where({
      id: row.id,
    }).update({ isAbsent: false });

    revalidatePath("/");
    revalidatePath("/attendance");
    revalidatePath("/preferences");
    revalidatePath("/reports");

    return {
      id: updated?.id ?? row.id,
      employeeId,
      date: date.toString(),
      checkIn: updated?.checkIn ? updated.checkIn.toString() : null,
      checkOut: updated?.checkOut ? updated.checkOut.toString() : null,
      isAbsent: false,
    };
  }

  return null;
}

export async function getTodayAttendance() {
  const date = getTodayStart();

  const records = await db.orm.public.Attendance.where({
    date,
  }).all();

  return records.map((a) => ({
    id: a.id,
    employeeId: a.employeeId,
    date: a.date.toString(),
    checkIn: a.checkIn ? a.checkIn.toString() : null,
    checkOut: a.checkOut ? a.checkOut.toString() : null,
    isAbsent: a.isAbsent,
  }));
}

export async function getAttendanceHistory() {
  const [attendance, employees] = await Promise.all([
    db.orm.public.Attendance.all(),
    db.orm.public.Employee.where({ type: "REGULAR" }).all(),
  ]);

  return attendance
    .map((a) => {
      const emp = employees.find((e) => e.id === a.employeeId);
      return {
        id: a.id,
        employeeId: a.employeeId,
        date: a.date.toString(),
        checkIn: a.checkIn ? a.checkIn.toString() : null,
        checkOut: a.checkOut ? a.checkOut.toString() : null,
        isAbsent: a.isAbsent,
        employeeName: emp?.name || "Unknown",
      };
    })
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        a.employeeName.localeCompare(b.employeeName, undefined, {
          sensitivity: "base",
        }),
    );
}

export async function updateAttendanceTimes(
  recordId: string,
  checkInInstantStr: string | null,
  checkOutInstantStr: string | null,
) {
  await requireSession();
  const updated = await db.orm.public.Attendance.where({ id: recordId }).update(
    {
      checkIn: checkInInstantStr
        ? Temporal.Instant.from(checkInInstantStr)
        : null,
      checkOut: checkOutInstantStr
        ? Temporal.Instant.from(checkOutInstantStr)
        : null,
      isAbsent: false,
    },
  );

  revalidatePath("/");
  revalidatePath("/attendance");
  revalidatePath("/preferences");
  revalidatePath("/reports");

  return {
    id: updated?.id,
    employeeId: updated?.employeeId,
    date: updated?.date.toString(),
    checkIn: updated?.checkIn ? updated.checkIn.toString() : null,
    checkOut: updated?.checkOut ? updated.checkOut.toString() : null,
    isAbsent: updated?.isAbsent ?? false,
  };
}

export async function saveTodayAttendanceTime(
  employeeId: string,
  checkInTimeStr: string | null,
  checkOutTimeStr: string | null,
) {
  await requireSession();
  const date = getTodayStart();

  const existing = await db.orm.public.Attendance.where({
    employeeId,
    date,
  }).all();

  // If user clears both times, delete the record if it exists
  if (!checkInTimeStr && !checkOutTimeStr) {
    if (existing.length > 0) {
      await db.orm.public.Attendance.where({ id: existing[0].id }).delete();
    }
    revalidatePath("/");
    revalidatePath("/attendance");
    revalidatePath("/preferences");
    revalidatePath("/reports");
    return {
      id: null,
      employeeId,
      date: date.toString(),
      checkIn: null,
      checkOut: null,
      isAbsent: false,
    };
  }

  const checkInInstant = checkInTimeStr
    ? date
        .toZonedDateTime("Asia/Kolkata")
        .withPlainTime(checkInTimeStr)
        .toInstant()
    : null;

  const checkOutInstant = checkOutTimeStr
    ? date
        .toZonedDateTime("Asia/Kolkata")
        .withPlainTime(checkOutTimeStr)
        .toInstant()
    : null;

  if (existing.length > 0) {
    const updated = await db.orm.public.Attendance.where({
      id: existing[0].id,
    }).update({
      checkIn: checkInInstant,
      checkOut: checkOutInstant,
      isAbsent: false,
    });

    revalidatePath("/");
    revalidatePath("/attendance");
    revalidatePath("/preferences");
    revalidatePath("/reports");

    return {
      id: updated?.id ?? existing[0].id,
      employeeId: updated?.employeeId ?? employeeId,
      date: updated?.date.toString() ?? date.toString(),
      checkIn: updated?.checkIn ? updated.checkIn.toString() : null,
      checkOut: updated?.checkOut ? updated.checkOut.toString() : null,
      isAbsent: updated?.isAbsent ?? false,
    };
  } else {
    const record = await db.orm.public.Attendance.create({
      employeeId,
      date,
      checkIn: checkInInstant,
      checkOut: checkOutInstant,
      isAbsent: false,
    });

    revalidatePath("/");
    revalidatePath("/attendance");
    revalidatePath("/preferences");
    revalidatePath("/reports");

    return {
      id: record.id,
      employeeId: record.employeeId,
      date: record.date.toString(),
      checkIn: record.checkIn ? record.checkIn.toString() : null,
      checkOut: record.checkOut ? record.checkOut.toString() : null,
      isAbsent: record.isAbsent,
    };
  }
}

export async function addPastAttendance(
  employeeId: string,
  dateStr: string,
  checkInStr: string,
  checkOutStr: string,
) {
  await requireSession();
  const date = Temporal.PlainDate.from(dateStr);
  const existing = await db.orm.public.Attendance.where({
    employeeId,
    date,
  }).all();

  if (existing.length > 0) {
    throw new Error("Attendance record already exists for this date.");
  }

  const checkInInstant = checkInStr
    ? date.toZonedDateTime("Asia/Kolkata").withPlainTime(checkInStr).toInstant()
    : null;

  const checkOutInstant = checkOutStr
    ? date
        .toZonedDateTime("Asia/Kolkata")
        .withPlainTime(checkOutStr)
        .toInstant()
    : null;

  const record = await db.orm.public.Attendance.create({
    employeeId,
    date,
    checkIn: checkInInstant,
    checkOut: checkOutInstant,
    isAbsent: false,
  });

  revalidatePath("/");
  revalidatePath("/attendance");
  revalidatePath("/preferences");
  revalidatePath("/reports");

  return {
    id: record.id,
    employeeId: record.employeeId,
    date: record.date.toString(),
    checkIn: record.checkIn ? record.checkIn.toString() : null,
    checkOut: record.checkOut ? record.checkOut.toString() : null,
    isAbsent: record.isAbsent,
  };
}
