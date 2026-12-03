"use client";

import { useState, useMemo } from "react";
import { Temporal } from "temporal-polyfill";
import { Download } from "lucide-react";
import React from "react";
import { ATTENDANCE_LATE_TIME } from "@/lib/date";

type Employee = {
  id: string;
  name: string;
  type: string;
  isActive: boolean;
};

type Attendance = {
  id: string;
  employeeId: string;
  date: string;
  checkIn: string;
  checkOut: string | null;
  isAbsent?: boolean;
};

type Cleaning = {
  id: string;
  employeeId: string;
  date: string;
  came: boolean;
  cleaned: boolean;
  onLeave?: boolean;
  officeLeave?: boolean;
  grannyLeave?: boolean;
  comment?: string | null;
};

export default function ReportsClient({
  employees,
  attendance,
  cleaning,
}: {
  employees: Employee[];
  attendance: Attendance[];
  cleaning: Cleaning[];
}) {
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const today = Temporal.Now.plainDateISO();
    return `${today.year}-${today.month.toString().padStart(2, "0")}`;
  });

  const [activeTab, setActiveTab] = useState<"EMPLOYEE" | "CLEANER">(
    "EMPLOYEE",
  );

  // Get days in month
  const { year, month } = useMemo(() => {
    const [y, m] = selectedMonth.split("-");
    return { year: parseInt(y, 10), month: parseInt(m, 10) };
  }, [selectedMonth]);

  const daysInMonth = useMemo(() => {
    try {
      const date = Temporal.PlainYearMonth.from({ year, month });
      return date.daysInMonth;
    } catch {
      return 31;
    }
  }, [year, month]);

  const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const daysInfo = useMemo(() => {
    const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    return daysArray.map((day) => {
      let dayName = "";
      let isSunday = false;
      try {
        const d = Temporal.PlainDate.from({ year, month, day });
        dayName = weekdays[d.dayOfWeek - 1] ?? "";
        isSunday = d.dayOfWeek === 7;
      } catch {
        // ignore
      }
      return { day, dayName, isSunday };
    });
  }, [year, month, daysArray]);

  const formattedMonthName = useMemo(() => {
    const monthNames = [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ];
    const name = monthNames[month - 1] ?? "";
    return `${name} ${year}`;
  }, [year, month]);

  // Is a specific day in the past or today? (for determining absent vs just future)
  const todayDate = Temporal.Now.plainDateISO();
  const getIsPastOrToday = (day: number) => {
    try {
      const date = Temporal.PlainDate.from({ year, month, day });
      return Temporal.PlainDate.compare(date, todayDate) <= 0;
    } catch {
      return false;
    }
  };

  const activeEmployees = useMemo(
    () =>
      employees
        .filter((e) => e.isActive && e.type !== "CLEANER")
        .sort((a, b) =>
          a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
        ),
    [employees],
  );
  const activeCleaners = useMemo(
    () =>
      employees
        .filter((e) => e.isActive && e.type === "CLEANER")
        .sort((a, b) =>
          a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
        ),
    [employees],
  );
  console.log({ activeEmployees, attendance });

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-full overflow-hidden print:p-0 print:m-0 print:space-y-2 print:overflow-visible print:max-w-none">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:gap-1">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 print:text-lg">
              Overall Report
            </h1>
            <span className="hidden print:inline-block text-xs font-semibold text-gray-700 bg-gray-100 px-2 py-0.5 rounded border border-gray-300">
              {formattedMonthName} &bull; {activeTab === "EMPLOYEE" ? "Regular Staff" : "Cleaning Staff"}
            </span>
          </div>
          <p className="mt-1 text-sm sm:text-base text-gray-500 print:hidden">
            Excel-style monthly attendance grid.
          </p>
        </div>
        <div className="flex gap-3 print:hidden">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 shadow-sm"
          />
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 shadow-sm transition-all cursor-pointer"
          >
            <Download size={16} /> Print / PDF
          </button>
        </div>
      </div>

      <div className="border-b border-gray-200 print:hidden">
        <nav className="-mb-px flex gap-6">
          <button
            onClick={() => setActiveTab("EMPLOYEE")}
            className={`border-b-2 px-1 pb-3 text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === "EMPLOYEE"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700"
            }`}
          >
            Employees
          </button>
          <button
            onClick={() => setActiveTab("CLEANER")}
            className={`border-b-2 px-1 pb-3 text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === "CLEANER"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700"
            }`}
          >
            Cleaners
          </button>
        </nav>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden print:border-none print:shadow-none print:rounded-none print:overflow-visible">
        <div className="overflow-x-auto print:overflow-visible">
          <table className="w-full text-left text-xs border-collapse print:text-[8px] print:w-full print:border print:border-gray-300">
            <thead className="bg-gray-50/80 text-gray-600 border-b border-gray-200 print:bg-gray-100 print:border-gray-300">
              <tr>
                <th className="px-4 py-3 font-semibold min-w-[140px] sticky left-0 bg-gray-50/80 border-r border-gray-200 z-10 shadow-[1px_0_0_0_#e5e7eb] print:static print:shadow-none print:bg-gray-100 print:border print:border-gray-300 print:min-w-0 print:w-28 print:px-1 print:py-1">
                  Name
                </th>
                {activeTab === "EMPLOYEE" ? (
                  <>
                    <th className="px-3 py-3 font-semibold text-center bg-gray-50/80 border-r border-gray-100 text-amber-700 min-w-[70px] print:static print:border print:border-gray-300 print:min-w-0 print:w-9 print:px-0.5 print:py-1 print:text-[7.5px] leading-tight">
                      Late Days
                    </th>
                    <th className="px-3 py-3 font-semibold text-center bg-gray-50/80 border-r border-gray-200 text-orange-700 min-w-[85px] print:static print:border print:border-gray-300 print:min-w-0 print:w-11 print:px-0.5 print:py-1 print:text-[7.5px] leading-tight">
                      Total Late Mins
                    </th>
                  </>
                ) : (
                  <>
                    <th
                      className="px-3 py-3 font-semibold text-center bg-gray-50/80 border-r border-gray-100 text-green-700 min-w-[45px] print:static print:border print:border-gray-300 print:min-w-0 print:w-5 print:px-0.5 print:py-1 print:text-[8px]"
                      title="Days Present"
                    >
                      P
                    </th>
                    <th
                      className="px-3 py-3 font-semibold text-center bg-gray-50/80 border-r border-gray-100 text-blue-700 min-w-[45px] print:static print:border print:border-gray-300 print:min-w-0 print:w-5 print:px-0.5 print:py-1 print:text-[8px]"
                      title="Days Cleaned"
                    >
                      C
                    </th>
                    <th
                      className="px-3 py-3 font-semibold text-center bg-gray-50/80 border-r border-gray-100 text-indigo-700 min-w-[45px] print:static print:border print:border-gray-300 print:min-w-0 print:w-5 print:px-0.5 print:py-1 print:text-[8px]"
                      title="Office Leaves"
                    >
                      OL
                    </th>
                    <th
                      className="px-3 py-3 font-semibold text-center bg-gray-50/80 border-r border-gray-100 text-rose-700 min-w-[45px] print:static print:border print:border-gray-300 print:min-w-0 print:w-5 print:px-0.5 print:py-1 print:text-[8px]"
                      title="Granny Leaves"
                    >
                      GL
                    </th>
                    <th
                      className="px-3 py-3 font-semibold text-center bg-gray-50/80 border-r border-gray-200 text-red-700 min-w-[45px] print:static print:border print:border-gray-300 print:min-w-0 print:w-5 print:px-0.5 print:py-1 print:text-[8px]"
                      title="Absent"
                    >
                      A
                    </th>
                  </>
                )}
                {daysInfo.map(({ day, dayName, isSunday }) => (
                  <th
                    key={day}
                    className={`px-1 py-2.5 font-medium text-center min-w-[36px] border-r border-gray-100 print:border print:border-gray-300 print:min-w-0 print:w-auto print:px-0.5 print:py-0.5 ${
                      isSunday ? "bg-rose-50/50" : ""
                    }`}
                  >
                    <div className="flex flex-col items-center justify-center leading-tight gap-0.5">
                      <span className="font-bold text-gray-800 print:text-[8px]">{day}</span>
                      <span
                        className={`text-[9.5px] font-medium uppercase print:text-[6.5px] ${
                          isSunday ? "text-rose-600 font-semibold" : "text-gray-400"
                        }`}
                      >
                        {dayName}
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 print:divide-gray-300">
              {activeTab === "EMPLOYEE" ? (
                activeEmployees.length === 0 ? (
                  <tr>
                    <td
                      colSpan={daysInMonth + 3}
                      className="p-8 text-center text-gray-500"
                    >
                      No employees found.
                    </td>
                  </tr>
                ) : (
                  activeEmployees.map((emp) => {
                    let lateDaysCount = 0;
                    let totalLateMins = 0;

                    const dayCells = daysArray.map((day) => {
                      const dateStr = `${year}-${month.toString().padStart(2, "0")}-${day.toString().padStart(2, "0")}`;
                      const record = attendance.find(
                        (a) =>
                          a.employeeId === emp.id && a.date === dateStr,
                      );

                      let display = "-";
                      let cellClass = "text-gray-300";

                      if (record?.isAbsent) {
                        display = "A";
                        cellClass = "bg-red-50 text-red-700 font-bold";
                      } else if (record?.checkIn) {
                        try {
                          const zdtIn = Temporal.Instant.from(
                            record.checkIn,
                          ).toZonedDateTimeISO("Asia/Kolkata");
                          const cutoff =
                            zdtIn.withPlainTime(ATTENDANCE_LATE_TIME);
                          const diffMs =
                            zdtIn.epochMilliseconds -
                            cutoff.epochMilliseconds;

                          if (diffMs > 0) {
                            const lateMins = Math.floor(diffMs / 60000);
                            display = `${lateMins}m`;
                            cellClass =
                              "bg-orange-50 text-orange-700 font-bold";
                            totalLateMins += lateMins;
                            lateDaysCount += 1;
                          } else {
                            display = "✓";
                            cellClass = "text-green-500 font-bold";
                          }
                        } catch {
                          // ignore invalid date strings
                        }
                      }

                      return (
                        <td
                          key={day}
                          className={`px-1 py-2 text-center border-r border-gray-100 print:border print:border-gray-300 print:px-0.5 print:py-0.5 print:text-[7.5px] ${cellClass}`}
                        >
                          {display}
                        </td>
                      );
                    });

                    return (
                      <tr
                        key={emp.id}
                        className="hover:bg-gray-50/50 transition-colors"
                      >
                        <td className="px-4 py-2 font-medium text-gray-900 sticky left-0 bg-white border-r border-gray-200 shadow-[1px_0_0_0_#e5e7eb] print:static print:shadow-none print:border print:border-gray-300 print:px-1.5 print:py-0.5 whitespace-nowrap print:text-[8.5px]">
                          {emp.name}
                        </td>
                        <td className="px-3 py-2 text-center font-bold text-amber-700 bg-amber-50/30 border-r border-gray-100 print:border print:border-gray-300 print:px-0.5 print:py-0.5 print:text-[8px]">
                          {lateDaysCount}
                        </td>
                        <td className="px-3 py-2 text-center font-bold text-orange-700 bg-orange-50/30 border-r border-gray-200 print:border print:border-gray-300 print:px-0.5 print:py-0.5 print:text-[8px]">
                          {totalLateMins}m
                        </td>
                        {dayCells}
                      </tr>
                    );
                  })
                )
              ) : activeCleaners.length === 0 ? (
                <tr>
                  <td
                    colSpan={daysInMonth + 6}
                    className="p-8 text-center text-gray-500"
                  >
                    No cleaners found.
                  </td>
                </tr>
              ) : (
                activeCleaners.map((emp) => {
                  let totalP = 0;
                  let totalC = 0;
                  let totalOL = 0;
                  let totalGL = 0;
                  let totalA = 0;

                  const dayCells = daysArray.map((day) => {
                    const dateStr = `${year}-${month.toString().padStart(2, "0")}-${day.toString().padStart(2, "0")}`;
                    const record = cleaning.find(
                      (a) => a.employeeId === emp.id && a.date === dateStr,
                    );

                    let status = "";
                    let cellClass = "";
                    let tooltip = "";

                    if (record) {
                      if (record.officeLeave) {
                        status = "OL";
                        cellClass =
                          "bg-indigo-50 text-indigo-700 font-bold";
                        tooltip =
                          "Office Leave" +
                          (record.comment ? `: ${record.comment}` : "");
                        totalOL++;
                      } else if (record.grannyLeave) {
                        status = "GL";
                        cellClass = "bg-rose-50 text-rose-700 font-bold";
                        tooltip =
                          "Granny Leave" +
                          (record.comment ? `: ${record.comment}` : "");
                        totalGL++;
                      } else if (record.came) {
                        status = record.cleaned ? "C" : "P";
                        cellClass = record.cleaned
                          ? "bg-blue-50 text-blue-700 font-bold"
                          : "bg-green-50 text-green-700 font-bold";
                        tooltip = record.cleaned
                          ? "Came & Cleaned"
                          : "Came (Not Cleaned)";
                        if (record.comment)
                          tooltip += `: ${record.comment}`;
                        totalP++;
                        if (record.cleaned) totalC++;
                      } else {
                        status = "A";
                        cellClass = "bg-red-50 text-red-700 font-bold";
                        tooltip =
                          "Absent" +
                          (record.comment ? `: ${record.comment}` : "");
                        totalA++;
                      }
                    } else {
                      if (getIsPastOrToday(day)) {
                        status = "A";
                        cellClass = "bg-red-50 text-red-700 font-bold";
                        tooltip = "Absent (No Record)";
                        totalA++;
                      }
                    }

                    return (
                      <td
                        key={day}
                        className={`px-1 py-2 text-center border-r border-gray-100 print:border print:border-gray-300 print:px-0.5 print:py-0.5 print:text-[7.5px] ${cellClass}`}
                        title={tooltip}
                      >
                        {status}
                      </td>
                    );
                  });

                  return (
                    <tr
                      key={emp.id}
                      className="hover:bg-gray-50/50 transition-colors"
                    >
                      <td className="px-4 py-2 font-medium text-gray-900 sticky left-0 bg-white border-r border-gray-200 shadow-[1px_0_0_0_#e5e7eb] print:static print:shadow-none print:border print:border-gray-300 print:px-1.5 print:py-0.5 whitespace-nowrap print:text-[8.5px]">
                        {emp.name}
                      </td>
                      <td className="px-2 py-2 text-center font-bold text-green-700 bg-green-50/30 border-r border-gray-100 print:border print:border-gray-300 print:px-0.5 print:py-0.5 print:text-[8px]">
                        {totalP}
                      </td>
                      <td className="px-2 py-2 text-center font-bold text-blue-700 bg-blue-50/30 border-r border-gray-100 print:border print:border-gray-300 print:px-0.5 print:py-0.5 print:text-[8px]">
                        {totalC}
                      </td>
                      <td className="px-2 py-2 text-center font-bold text-indigo-700 bg-indigo-50/30 border-r border-gray-100 print:border print:border-gray-300 print:px-0.5 print:py-0.5 print:text-[8px]">
                        {totalOL}
                      </td>
                      <td className="px-2 py-2 text-center font-bold text-rose-700 bg-rose-50/30 border-r border-gray-100 print:border print:border-gray-300 print:px-0.5 print:py-0.5 print:text-[8px]">
                        {totalGL}
                      </td>
                      <td className="px-2 py-2 text-center font-bold text-red-700 bg-red-50/30 border-r border-gray-200 print:border print:border-gray-300 print:px-0.5 print:py-0.5 print:text-[8px]">
                        {totalA}
                      </td>
                      {dayCells}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="text-xs text-gray-500 flex gap-4 p-2 bg-gray-50 rounded-lg mt-4 flex-wrap print:mt-1.5 print:text-[7.5px] print:p-1 print:gap-3 print:bg-transparent print:border print:border-gray-200">
        <span className="font-semibold text-gray-700">Legend:</span>
        {activeTab === "EMPLOYEE" ? (
          <>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 bg-orange-200 inline-block rounded-sm"></span>{" "}
              Xm = Late Minutes
            </span>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 bg-white border border-gray-200 inline-block rounded-sm flex items-center justify-center text-green-500 text-[10px]">
                ✓
              </span>{" "}
              = On Time
            </span>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 bg-white border border-gray-200 inline-block rounded-sm flex items-center justify-center text-gray-300 text-[10px]">
                -
              </span>{" "}
              = Missing / No Record
            </span>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 bg-red-200 inline-block rounded-sm"></span>{" "}
              A = Absent
            </span>
          </>
        ) : (
          <>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 bg-green-200 inline-block rounded-sm"></span>{" "}
              P = Present
            </span>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 bg-blue-200 inline-block rounded-sm"></span>{" "}
              C = Came & Cleaned
            </span>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 bg-indigo-200 inline-block rounded-sm"></span>{" "}
              OL = Office Leave
            </span>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 bg-rose-200 inline-block rounded-sm"></span>{" "}
              GL = Granny Leave
            </span>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 bg-red-200 inline-block rounded-sm"></span>{" "}
              A = Absent
            </span>
          </>
        )}
      </div>
    </div>
  );
}
