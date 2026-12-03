"use client";

import { useState, useMemo } from "react";
import { Temporal } from "temporal-polyfill";
import {
  checkIn,
  checkOut,
  saveTodayAttendanceTime,
  setEmployeeAbsentStatus,
} from "@/app/actions/attendance";
import { toast } from "sonner";
import {
  Calendar as CalendarIcon,
  Clock,
  CheckCircle2,
  Search,
  Filter,
  Edit2,
  X,
  Trash2,
  Save,
  UserX,
  UserCheck,
} from "lucide-react";
import { ATTENDANCE_LATE_TIME } from "@/lib/date";

type Employee = {
  id: string;
  name: string;
  type: string;
  isActive: boolean;
};

type AttendanceRecord = {
  id: string;
  employeeId: string;
  checkIn: string | null;
  checkOut: string | null;
  isAbsent: boolean;
};

type EmployeeWithAttendance = Employee & {
  attendance: AttendanceRecord | null;
};

type HistoryRecord = {
  id: string;
  employeeId: string;
  employeeName: string;
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  isAbsent?: boolean;
};

export default function AttendanceClient({
  initialData,
  initialHistory,
}: {
  initialData: EmployeeWithAttendance[];
  initialHistory: HistoryRecord[];
}) {
  const [data, setData] = useState(initialData);
  const [activeTab, setActiveTab] = useState<"TODAY" | "HISTORY">("TODAY");

  // State for Edit Time Modal
  const [editingEmployee, setEditingEmployee] = useState<EmployeeWithAttendance | null>(null);
  const [editCheckInTime, setEditCheckInTime] = useState("");
  const [editCheckOutTime, setEditCheckOutTime] = useState("");
  const [isSavingTime, setIsSavingTime] = useState(false);

  // Sorted A-Z lists
  const sortedData = useMemo(
    () =>
      [...data].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      ),
    [data],
  );

  const sortedHistory = useMemo(
    () =>
      [...initialHistory].sort(
        (a, b) =>
          b.date.localeCompare(a.date) ||
          a.employeeName.localeCompare(b.employeeName, undefined, {
            sensitivity: "base",
          }),
      ),
    [initialHistory],
  );

  // Status computation for Today
  const getStatus = (record: AttendanceRecord | null) => {
    if (record?.isAbsent)
      return {
        label: "Absent",
        color: "bg-red-50 text-red-700 ring-red-600/20",
      };

    if (!record || !record.checkIn)
      return {
        label: "Assumed On Time",
        color: "bg-green-50 text-green-700 ring-green-600/20",
      };

    const checkInZdt = Temporal.Instant.from(record.checkIn).toZonedDateTimeISO(
      "Asia/Kolkata",
    );
    const threshold = checkInZdt.withPlainTime(ATTENDANCE_LATE_TIME);
    const diffInMs = checkInZdt.epochMilliseconds - threshold.epochMilliseconds;
    const lateMins = diffInMs > 0 ? Math.floor(diffInMs / 60000) : 0;
    const isLate = lateMins > 0;

    if (!isLate) {
      if (record.checkOut)
        return {
          label: "Completed (On Time)",
          color: "bg-green-50 text-green-700 ring-green-600/20",
        };
      return {
        label: "On Time (Recorded)",
        color: "bg-green-50 text-green-700 ring-green-600/20",
      };
    }

    if (record.checkOut)
      return {
        label: "Completed (Late)",
        color: "bg-blue-50 text-blue-700 ring-blue-600/20",
      };
    return {
      label: "Late (Checked In)",
      color: "bg-amber-50 text-amber-700 ring-amber-600/20",
    };
  };

  const getLateDuration = (isoStr: string | null) => {
    if (!isoStr) return null;
    const checkInZdt =
      Temporal.Instant.from(isoStr).toZonedDateTimeISO("Asia/Kolkata");
    const threshold = checkInZdt.withPlainTime(ATTENDANCE_LATE_TIME);
    if (Temporal.ZonedDateTime.compare(checkInZdt, threshold) <= 0) return null;

    // Calculate difference
    const diff = checkInZdt.since(threshold);
    const totalMinutes = Math.floor(diff.total({ unit: "minute" }));
    return `${totalMinutes} min late`;
  };

  const handleCheckIn = async (employeeId: string) => {
    try {
      const result = await checkIn(employeeId);
      setData((prev) =>
        prev.map((emp) => {
          if (emp.id === employeeId) {
            return {
              ...emp,
              attendance: {
                id: result.id || "temp-id",
                employeeId,
                checkIn: result.checkIn || Temporal.Now.instant().toString(),
                checkOut: null,
                isAbsent: false,
              },
            };
          }
          return emp;
        }),
      );
      toast.success("Marked as late");
    } catch {
      toast.error("Failed to mark late");
    }
  };

  const openEditModal = (emp: EmployeeWithAttendance) => {
    setEditingEmployee(emp);
    if (emp.attendance?.checkIn) {
      try {
        const timeStr = Temporal.Instant.from(emp.attendance.checkIn)
          .toZonedDateTimeISO("Asia/Kolkata")
          .toPlainTime()
          .toString({ smallestUnit: "minute" })
          .substring(0, 5);
        setEditCheckInTime(timeStr);
      } catch {
        setEditCheckInTime("");
      }
    } else {
      // Default to current time in Asia/Kolkata
      const nowTimeStr = Temporal.Now.zonedDateTimeISO("Asia/Kolkata")
        .toPlainTime()
        .toString({ smallestUnit: "minute" })
        .substring(0, 5);
      setEditCheckInTime(nowTimeStr);
    }

    if (emp.attendance?.checkOut) {
      try {
        const timeStr = Temporal.Instant.from(emp.attendance.checkOut)
          .toZonedDateTimeISO("Asia/Kolkata")
          .toPlainTime()
          .toString({ smallestUnit: "minute" })
          .substring(0, 5);
        setEditCheckOutTime(timeStr);
      } catch {
        setEditCheckOutTime("");
      }
    } else {
      setEditCheckOutTime("");
    }
  };

  const handleSaveEditTime = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmployee) return;

    setIsSavingTime(true);
    try {
      const result = await saveTodayAttendanceTime(
        editingEmployee.id,
        editCheckInTime || null,
        editCheckOutTime || null,
      );

      setData((prev) =>
        prev.map((emp) => {
          if (emp.id === editingEmployee.id) {
            return {
              ...emp,
              attendance: result.checkIn
                ? {
                    id: result.id || "temp-id",
                    employeeId: editingEmployee.id,
                    checkIn: result.checkIn,
                    checkOut: result.checkOut,
                    isAbsent: false,
                  }
                : null,
            };
          }
          return emp;
        }),
      );

      toast.success("Attendance time saved successfully");
      setEditingEmployee(null);
    } catch (err: unknown) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Failed to save time");
    } finally {
      setIsSavingTime(false);
    }
  };

  const handleResetAttendance = async () => {
    if (!editingEmployee) return;
    if (
      !confirm(
        `Are you sure you want to reset ${editingEmployee.name}'s attendance to "Assumed On Time"?`,
      )
    )
      return;

    setIsSavingTime(true);
    try {
      await saveTodayAttendanceTime(editingEmployee.id, null, null);
      setData((prev) =>
        prev.map((emp) =>
          emp.id === editingEmployee.id ? { ...emp, attendance: null } : emp,
        ),
      );
      toast.success("Attendance reset to Assumed On Time");
      setEditingEmployee(null);
    } catch (err) {
      console.error(err);
      toast.error("Failed to reset attendance");
    } finally {
      setIsSavingTime(false);
    }
  };

  const handleCheckOut = async (employeeId: string) => {
    try {
      const result = await checkOut(employeeId);
      setData((prev) =>
        prev.map((emp) => {
          if (emp.id === employeeId && emp.attendance) {
            return {
              ...emp,
              attendance: {
                ...emp.attendance,
                checkOut: result.checkOut,
              },
            };
          }
          return emp;
        }),
      );
      toast.success("Successfully checked out");
    } catch {
      toast.error("Failed to check out");
    }
  };

  const formatTime = (isoStr: string | null) => {
    if (!isoStr) return "—";
    const instant = Temporal.Instant.from(isoStr);
    return instant
      .toZonedDateTimeISO("Asia/Kolkata")
      .toPlainTime()
      .toLocaleString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });
  };

  const handleToggleAbsent = async (
    emp: EmployeeWithAttendance,
    makeAbsent: boolean,
  ) => {
    try {
      const result = await setEmployeeAbsentStatus(emp.id, null, makeAbsent);
      setData((prev) =>
        prev.map((item) => {
          if (item.id !== emp.id) return item;
          return {
            ...item,
            attendance: result
              ? {
                  id: result.id,
                  employeeId: emp.id,
                  checkIn: result.checkIn,
                  checkOut: result.checkOut,
                  isAbsent: result.isAbsent,
                }
              : null,
          };
        }),
      );
      toast.success(
        makeAbsent
          ? `${emp.name} marked as Absent`
          : `${emp.name} marked as Present`,
      );
    } catch {
      toast.error("Failed to update absent status");
    }
  };

  const onTimeCount = data.filter((e) => {
    if (e.attendance?.isAbsent) return false;
    if (!e.attendance?.checkIn) return true; // Assumed on time
    const checkInZdt = Temporal.Instant.from(
      e.attendance.checkIn,
    ).toZonedDateTimeISO("Asia/Kolkata");
    const threshold = checkInZdt.withPlainTime(ATTENDANCE_LATE_TIME);
    const diffInMs = checkInZdt.epochMilliseconds - threshold.epochMilliseconds;
    const lateMins = diffInMs > 0 ? Math.floor(diffInMs / 60000) : 0;
    return lateMins === 0;
  }).length;

  const lateCount = data.filter((e) => {
    if (e.attendance?.isAbsent || !e.attendance?.checkIn) return false;
    const checkInZdt = Temporal.Instant.from(
      e.attendance.checkIn,
    ).toZonedDateTimeISO("Asia/Kolkata");
    const threshold = checkInZdt.withPlainTime(ATTENDANCE_LATE_TIME);
    const diffInMs = checkInZdt.epochMilliseconds - threshold.epochMilliseconds;
    const lateMins = diffInMs > 0 ? Math.floor(diffInMs / 60000) : 0;
    return lateMins > 0;
  }).length;
  const absentCount = data.filter((e) => e.attendance?.isAbsent).length;
  const checkedOutCount = data.filter(
    (e) => !e.attendance?.isAbsent && e.attendance?.checkOut,
  ).length;

  return (
    <div className="p-4 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900">
            Late Attendance Tracker
          </h1>
          <p className="mt-1 text-sm sm:text-base text-gray-500">
            Record and manage employees who arrived late.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex gap-6">
          <button
            onClick={() => setActiveTab("TODAY")}
            className={`whitespace-nowrap border-b-2 py-4 px-1 text-sm font-medium transition-colors ${
              activeTab === "TODAY"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700"
            }`}
          >
            Today&apos;s Late Tracker
          </button>
          <button
            onClick={() => setActiveTab("HISTORY")}
            className={`whitespace-nowrap border-b-2 py-4 px-1 text-sm font-medium transition-colors ${
              activeTab === "HISTORY"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700"
            }`}
          >
            History View
          </button>
        </nav>
      </div>

      {activeTab === "TODAY" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-gray-400" />
                <h3 className="text-sm font-semibold text-gray-500">
                  Total Staff
                </h3>
              </div>
              <p className="mt-2 text-3xl font-bold text-gray-900">
                {data.length}
              </p>
            </div>
            <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-green-500" />
                <h3 className="text-sm font-semibold text-gray-500">
                  On Time (Assumed)
                </h3>
              </div>
              <p className="mt-2 text-3xl font-bold text-green-600">
                {onTimeCount}
              </p>
            </div>
            <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <Clock size={16} className="text-amber-500" />
                <h3 className="text-sm font-semibold text-gray-500">
                  Late Staff
                </h3>
              </div>
              <p className="mt-2 text-3xl font-bold text-amber-600">
                {lateCount}
              </p>
            </div>
            <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <UserX size={16} className="text-red-500" />
                <h3 className="text-sm font-semibold text-gray-500">
                  Absent
                </h3>
              </div>
              <p className="mt-2 text-3xl font-bold text-red-600">
                {absentCount}
              </p>
            </div>
            <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <CalendarIcon size={16} className="text-gray-400" />
                <h3 className="text-sm font-semibold text-gray-500">
                  Checked Out
                </h3>
              </div>
              <p className="mt-2 text-3xl font-bold text-gray-900">
                {checkedOutCount}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-gray-100 bg-white shadow-sm overflow-hidden flex flex-col">
            <div className="flex-1 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50/50 text-gray-500 border-b border-gray-100">
                  <tr>
                    <th className="px-6 py-3 font-medium">Employee</th>
                    <th className="px-6 py-3 font-medium">Check In</th>
                    <th className="px-6 py-3 font-medium">Check Out</th>
                    <th className="px-6 py-3 font-medium">Status</th>
                    <th className="px-6 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {sortedData.map((emp) => {
                    const status = getStatus(emp.attendance);
                    return (
                      <tr
                        key={emp.id}
                        className="hover:bg-gray-50/50 transition-colors"
                      >
                        <td className="px-6 py-4 font-medium text-gray-900">
                          {emp.name}
                        </td>
                        <td className="px-6 py-4 text-gray-600">
                          {formatTime(emp.attendance?.checkIn ?? null)}
                        </td>
                        <td className="px-6 py-4 text-gray-600">
                          {formatTime(emp.attendance?.checkOut ?? null)}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset ${status.color}`}
                          >
                            {status.label}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {emp.attendance?.isAbsent ? (
                              <button
                                type="button"
                                onClick={() => handleToggleAbsent(emp, false)}
                                className="inline-flex items-center gap-1 rounded-md border border-green-200 bg-green-50 px-2.5 py-2 text-xs font-medium text-green-700 hover:bg-green-100 shadow-xs transition-colors cursor-pointer"
                              >
                                <UserCheck size={13} />
                                Mark Present
                              </button>
                            ) : (
                              <>
                                {!emp.attendance?.checkIn && (
                                  <button
                                    type="button"
                                    onClick={() => handleCheckIn(emp.id)}
                                    className="inline-flex items-center rounded-md bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700 shadow-sm transition-colors cursor-pointer"
                                  >
                                    Late
                                  </button>
                                )}
                                {emp.attendance?.checkIn &&
                                  !emp.attendance?.checkOut && (
                                    <button
                                      type="button"
                                      onClick={() => handleCheckOut(emp.id)}
                                      className="inline-flex items-center rounded-md bg-white px-3 py-2 text-xs font-medium text-gray-700 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 shadow-sm transition-colors cursor-pointer"
                                    >
                                      Check Out
                                    </button>
                                  )}
                                {emp.attendance?.checkOut && (
                                  <span className="text-xs font-medium text-gray-400">
                                    Completed
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleToggleAbsent(emp, true)}
                                  className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50/70 px-2.5 py-2 text-xs font-medium text-red-700 hover:bg-red-100 shadow-xs transition-colors cursor-pointer"
                                  title="Mark Absent"
                                >
                                  <UserX size={13} />
                                  Absent
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditModal(emp)}
                              className="inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900 shadow-xs transition-colors cursor-pointer"
                              title="Edit Time"
                            >
                              <Edit2 size={13} className="text-gray-500" />
                              Edit Time
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === "HISTORY" && (
        <div className="rounded-xl border border-gray-100 bg-white shadow-sm overflow-hidden flex flex-col">
          <div className="border-b border-gray-100 bg-white p-4 sm:p-6 flex flex-col gap-4 sm:flex-row sm:items-center justify-between">
            <div className="relative max-w-md flex-1">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={18}
              />
              <input
                type="text"
                placeholder="Search employee history..."
                className="w-full rounded-lg border border-gray-200 pl-10 pr-4 py-2 text-sm outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            <button className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
              <Filter size={16} />
              Filter Month
            </button>
          </div>

          <div className="flex-1 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50/50 text-gray-500 border-b border-gray-100">
                <tr>
                  <th className="px-6 py-3 font-medium">Date</th>
                  <th className="px-6 py-3 font-medium">Employee</th>
                  <th className="px-6 py-3 font-medium">Check In</th>
                  <th className="px-6 py-3 font-medium">Check Out</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium">Late Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {sortedHistory.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-8 text-center text-gray-500"
                    >
                      No historical records found.
                    </td>
                  </tr>
                ) : (
                  sortedHistory.map((record) => {
                    let status = {
                      label: "On Time",
                      color: "bg-blue-50 text-blue-700 ring-blue-600/20",
                    };
                    const lateDuration = getLateDuration(record.checkIn);

                    if (record.isAbsent) {
                      status = {
                        label: "Absent",
                        color: "bg-red-50 text-red-700 ring-red-600/20",
                      };
                    } else if (lateDuration) {
                      status = {
                        label: "Late",
                        color: "bg-amber-50 text-amber-700 ring-amber-600/20",
                      };
                    }

                    return (
                      <tr
                        key={record.id}
                        className="hover:bg-gray-50/50 transition-colors"
                      >
                        <td className="px-6 py-4 font-medium text-gray-900">
                          {record.date}
                        </td>
                        <td className="px-6 py-4 text-gray-700">
                          {record.employeeName}
                        </td>
                        <td className="px-6 py-4 text-gray-600">
                          {formatTime(record.checkIn)}
                        </td>
                        <td className="px-6 py-4 text-gray-600">
                          {formatTime(record.checkOut)}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset ${status.color}`}
                          >
                            {status.label}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-gray-500 text-sm">
                          {lateDuration || "—"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {editingEmployee && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-200"
          onClick={() => !isSavingTime && setEditingEmployee(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-5 bg-gray-50/50">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
                  <Clock size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900">
                    Edit Attendance Time
                  </h3>
                  <p className="text-xs font-medium text-gray-500">
                    {editingEmployee.name} &bull; Today
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingEmployee(null)}
                disabled={isSavingTime}
                className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSaveEditTime} className="p-6 space-y-5">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Check In Time (Late)
                  </label>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setEditCheckInTime(
                          Temporal.Now.zonedDateTimeISO("Asia/Kolkata")
                            .toPlainTime()
                            .toString({ smallestUnit: "minute" })
                            .substring(0, 5),
                        )
                      }
                      className="text-[11px] text-blue-600 hover:text-blue-800 font-medium px-1.5 py-0.5 rounded hover:bg-blue-50 transition-colors cursor-pointer"
                    >
                      Now
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditCheckInTime(ATTENDANCE_LATE_TIME)}
                      className="text-[11px] text-amber-600 hover:text-amber-800 font-medium px-1.5 py-0.5 rounded hover:bg-amber-50 transition-colors cursor-pointer"
                    >
                      9:45 AM
                    </button>
                  </div>
                </div>
                <input
                  type="time"
                  value={editCheckInTime}
                  onChange={(e) => setEditCheckInTime(e.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all bg-gray-50/50"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Check Out Time (Optional)
                  </label>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditCheckOutTime("18:45")}
                      className="text-[11px] text-blue-600 hover:text-blue-800 font-medium px-1.5 py-0.5 rounded hover:bg-blue-50 transition-colors cursor-pointer"
                    >
                      6:45 PM
                    </button>
                    {editCheckOutTime && (
                      <button
                        type="button"
                        onClick={() => setEditCheckOutTime("")}
                        className="text-[11px] text-gray-500 hover:text-gray-700 font-medium px-1.5 py-0.5 rounded hover:bg-gray-100 transition-colors cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="time"
                  value={editCheckOutTime}
                  onChange={(e) => setEditCheckOutTime(e.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all bg-gray-50/50"
                />
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-between pt-4 border-t border-gray-100 gap-2">
                {editingEmployee.attendance?.checkIn ? (
                  <button
                    type="button"
                    onClick={handleResetAttendance}
                    disabled={isSavingTime}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700 px-2 py-1.5 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <Trash2 size={14} />
                    Reset to On Time
                  </button>
                ) : (
                  <div />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingEmployee(null)}
                    disabled={isSavingTime}
                    className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingTime || !editCheckInTime}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 transition-colors disabled:opacity-50 shadow-sm cursor-pointer"
                  >
                    <Save size={14} />
                    {isSavingTime ? "Saving..." : "Save Time"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
