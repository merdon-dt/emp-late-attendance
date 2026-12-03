"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createEmployee, updateEmployee } from "@/app/actions/employee";
import {
  DRINK_OPTIONS,
  SUGAR_PRESETS,
  clampSugar,
  formatSugarLabel,
  type DrinkType,
  type PreferenceData,
} from "@/lib/preference";
import { toast } from "sonner";
import { Coffee, UserCog, UserPlus, X } from "lucide-react";

type EmployeeType = "REGULAR" | "CLEANER";
type DrinkSelection = DrinkType | "unset";

export type SavedEmployee = {
  id: string;
  empId?: string | null;
  name: string;
  slug: string;
  type: EmployeeType;
  isActive: boolean;
  preference?: PreferenceData | null;
};

type EmployeeInitialData = {
  id: string;
  empId?: string | null;
  name: string;
  type: EmployeeType;
  preference?: PreferenceData | null;
} | null;

type EmployeeModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (emp: SavedEmployee) => void;
  initialData?: EmployeeInitialData;
};

function EmployeeFormBody({
  initialData,
  titleId,
  onClose,
  onSuccess,
  onLoadingChange,
}: {
  initialData?: EmployeeInitialData;
  titleId: string;
  onClose: () => void;
  onSuccess: (emp: SavedEmployee) => void;
  onLoadingChange: (loading: boolean) => void;
}) {
  const [empId, setEmpId] = useState(initialData?.empId || "");
  const [name, setName] = useState(initialData?.name || "");
  const [type, setType] = useState<EmployeeType>(
    initialData?.type ?? "REGULAR",
  );
  const [drinkSelection, setDrinkSelection] = useState<DrinkSelection>(
    initialData?.preference ? initialData.preference.teaOrBlackCoffee : "unset",
  );
  const [sugar, setSugar] = useState<number>(
    initialData?.preference?.sugar ?? 1,
  );
  const [loading, setLoading] = useState(false);

  const baseId = useId();
  const empIdInputId = `${baseId}-emp-id`;
  const nameInputId = `${baseId}-name`;
  const typeSelectId = `${baseId}-type`;
  const sugarInputId = `${baseId}-sugar`;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!name.trim()) {
      toast.error("Employee name is required");
      return;
    }

    const preferencePayload =
      drinkSelection === "unset"
        ? initialData
          ? null
          : undefined
        : {
            teaOrBlackCoffee: drinkSelection,
            sugar: clampSugar(sugar, drinkSelection),
          };

    try {
      setLoading(true);
      onLoadingChange(true);

      let savedEmp;
      if (initialData?.id) {
        savedEmp = await updateEmployee(initialData.id, {
          empId: empId.trim(),
          name: name.trim(),
          type,
          preference: preferencePayload,
        });
      } else {
        savedEmp = await createEmployee({
          empId: empId.trim(),
          name: name.trim(),
          type,
          preference: preferencePayload,
        });
      }

      toast.success(
        `Employee successfully ${initialData ? "updated" : "created"}!`,
      );
      onSuccess(savedEmp);
      onClose();
    } catch (error) {
      console.error(error);
      toast.error(`Failed to ${initialData ? "update" : "create"} employee`);
    } finally {
      setLoading(false);
      onLoadingChange(false);
    }
  }

  return (
    <>
      <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4 bg-gray-50/50">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white border border-gray-100 shadow-sm text-blue-600">
            {initialData ? <UserCog size={20} /> : <UserPlus size={20} />}
          </div>
          <div>
            <h1 id={titleId} className="text-lg font-semibold text-gray-900">
              {initialData ? "Edit Employee" : "Add Employee"}
            </h1>
            <p className="text-xs text-gray-500">
              {initialData
                ? "Update employee details and beverage preference."
                : "Add a new employee to the system."}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          aria-label="Close modal"
          className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors disabled:opacity-50"
        >
          <X size={20} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor={empIdInputId}
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Emp ID
            </label>
            <input
              id={empIdInputId}
              name="empId"
              value={empId}
              onChange={(e) => setEmpId(e.target.value)}
              placeholder="e.g. EMP01"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="w-full rounded-lg border border-gray-200 px-3.5 py-2 text-sm outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              autoFocus
            />
          </div>

          <div>
            <label
              htmlFor={typeSelectId}
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Employee Type
            </label>
            <select
              id={typeSelectId}
              name="type"
              value={type}
              onChange={(e) => setType(e.target.value as EmployeeType)}
              className="w-full rounded-lg border border-gray-200 px-3.5 py-2 text-sm outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 bg-white"
            >
              <option value="REGULAR">Regular</option>
              <option value="CLEANER">Cleaner</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor={nameInputId}
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Name{" "}
            <span className="text-red-500" aria-hidden="true">
              *
            </span>
          </label>
          <input
            id={nameInputId}
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter employee name"
            required
            className="w-full rounded-lg border border-gray-200 px-3.5 py-2 text-sm outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-4 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
            <Coffee size={16} className="text-amber-600" />
            <span>Tea / Coffee Preference</span>
          </div>

          <fieldset>
            <legend className="mb-2 text-xs font-medium text-gray-600">
              Beverage Choice
            </legend>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DRINK_OPTIONS.map((opt) => {
                const inputId = `${baseId}-drink-${opt.value}`;
                return (
                  <div key={opt.value}>
                    <input
                      id={inputId}
                      type="radio"
                      name="drinkChoice"
                      value={opt.value}
                      checked={drinkSelection === opt.value}
                      onChange={() => {
                        setDrinkSelection(opt.value);
                        if (opt.value === "none") {
                          setSugar(0);
                        }
                      }}
                      className="sr-only peer"
                    />
                    <label
                      htmlFor={inputId}
                      className="flex min-h-10 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-xs font-medium text-gray-700 transition-all hover:bg-gray-50 peer-checked:border-blue-600 peer-checked:bg-blue-50 peer-checked:text-blue-700 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue-600"
                    >
                      {opt.label}
                    </label>
                  </div>
                );
              })}

              <div>
                <input
                  id={`${baseId}-drink-unset`}
                  type="radio"
                  name="drinkChoice"
                  value="unset"
                  checked={drinkSelection === "unset"}
                  onChange={() => setDrinkSelection("unset")}
                  className="sr-only peer"
                />
                <label
                  htmlFor={`${baseId}-drink-unset`}
                  className="flex min-h-10 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-xs font-medium text-gray-500 transition-all hover:bg-gray-50 peer-checked:border-gray-500 peer-checked:bg-gray-100 peer-checked:text-gray-800 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue-600"
                >
                  Not Set
                </label>
              </div>
            </div>
          </fieldset>

          {(drinkSelection === "tea" || drinkSelection === "black_coffee") && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor={sugarInputId}
                  className="text-xs font-medium text-gray-600"
                >
                  Sugar Level ({formatSugarLabel(sugar)})
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {SUGAR_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={sugar === preset}
                    onClick={() => setSugar(preset)}
                    className={`min-h-9 min-w-9 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      sugar === preset
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    {preset === 0 ? "0 (None)" : preset}
                  </button>
                ))}
                <input
                  id={sugarInputId}
                  name="sugar"
                  type="number"
                  min={0}
                  max={10}
                  inputMode="numeric"
                  value={sugar}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    setSugar(
                      Number.isNaN(parsed)
                        ? 0
                        : Math.max(0, Math.min(10, parsed)),
                    );
                  }}
                  aria-label="Custom sugar spoons"
                  className="ml-auto w-20 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            </div>
          )}

          {drinkSelection === "none" && (
            <p className="text-xs text-gray-500">
              Marked as taking no tea or black coffee (0 sugar).
            </p>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 shadow-sm disabled:opacity-50 transition-colors cursor-pointer"
          >
            {loading ? "Saving..." : initialData ? "Save Changes" : "Create"}
          </button>
        </div>
      </form>
    </>
  );
}

export default function EmployeeModal({
  isOpen,
  onClose,
  onSuccess,
  initialData,
}: EmployeeModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);
  const isSubmittingRef = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!isSubmittingRef.current) onClose();
      }}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isOutsideDialog(e);
      }}
      onPointerUp={(e) => {
        if (
          pressedOutsideRef.current &&
          isOutsideDialog(e) &&
          !isSubmittingRef.current
        ) {
          onClose();
        }
        pressedOutsideRef.current = false;
      }}
      className="m-auto w-full max-w-lg rounded-2xl bg-white p-0 shadow-xl backdrop:bg-gray-900/40"
    >
      {isOpen && (
        <EmployeeFormBody
          key={initialData?.id ?? "new"}
          initialData={initialData}
          titleId={titleId}
          onClose={onClose}
          onSuccess={onSuccess}
          onLoadingChange={(busy) => {
            isSubmittingRef.current = busy;
          }}
        />
      )}
    </dialog>
  );
}
