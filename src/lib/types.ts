/* ============================================================
   NDEIS — مدل داده سامانه کنترل روزانه تجهیزات NIPCO
   معادل Entityهای دیتابیس (ERD)
   ============================================================ */

export type ID = string;

export interface BaseEntity {
  id: ID;
  code: string;
  name: string;
  status: "active" | "inactive";
  sortOrder: number;
  createdAt: string;
  createdBy: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface Unit extends BaseEntity {
  description: string;
  parentId: ID | null;
  manager: string;
}

export interface Shift extends BaseEntity {
  start: string; // "06:00"
  end: string; // "14:00"
}

export interface WorkGroup extends BaseEntity {
  description: string;
}

export interface EquipGroup extends BaseEntity {
  icon: string;
}

export interface EquipType extends BaseEntity {
  description: string;
}

export interface FailureLocation extends BaseEntity {}

export interface Priority extends BaseEntity {
  level: 1 | 2 | 3 | 4;
}

export interface Person {
  id: ID;
  code: string;
  firstName: string;
  lastName: string;
  personnelCode: string;
  mobile: string;
  email: string;
  unitId: ID | null;
  position: string;
  specialty: string;
  workGroupIds: ID[];
  shiftId: ID | null;
  status: "active" | "inactive";
  skills: string;
  notes: string;
  pinHash: string; // هش رمز شناسایی تکنسین — هرگز Plain ذخیره نمی‌شود
  createdAt: string;
  createdBy: string;
}

export interface Role {
  id: ID;
  code: string;
  name: string;
  description: string;
  perms: string[];
}

export interface User {
  id: ID;
  username: string;
  passwordHash: string; // هش — هرگز Plain Text ذخیره نمی‌شود
  personId: ID | null;
  roleId: ID;
  status: "active" | "inactive";
  lastLogin: string | null;
  failedLogins: number;
  passwordChangedAt: string;
  createdAt: string;
}

export interface Equipment {
  id: ID;
  code: string;
  name: string;
  serialNumber: string;
  assetNumber: string;
  manufacturer: string;
  model: string;
  capacity: string;
  unitId: ID | null;
  location: string;
  groupId: ID;
  typeId: ID;
  criticality: "low" | "medium" | "high" | "critical";
  status: "active" | "inactive" | "maintenance";
  installDate: string; // شمسی YYYY-MM-DD
  barcode: string;
  meterEnabled: boolean;
  meterUnit: string;
  meterHours: number;
  checklistId: ID | null;
  description: string;
  createdAt: string;
  createdBy: string;
}

export interface ChecklistCategory extends BaseEntity {}

export type RespType = "oknok" | "yesno" | "numeric" | "text";

export interface ChecklistItem {
  id: ID;
  title: string;
  categoryId: ID;
  type: RespType;
  required: boolean;
  sortOrder: number;
  unit?: string;
  min?: number;
  max?: number;
  warnMin?: number;
  warnMax?: number;
  photoOnNok: boolean;
}

export interface Checklist {
  id: ID;
  code: string;
  name: string;
  description: string;
  status: "active" | "inactive";
  requiresSignature: boolean;
  requiresMeter: boolean;
  items: ChecklistItem[];
  createdAt: string;
  createdBy: string;
  updatedAt: string;
}

export type ControlStatus = "draft" | "inprogress" | "completed" | "cancelled";

export interface Resp {
  value: string; // ok | nok | yes | no | عدد | متن
  description?: string;
  failureLocationId?: ID;
  priorityId?: ID;
  photo?: string; // dataURL فشرده
  numericStatus?: "normal" | "warning" | "critical";
  answeredAt: string;
}

export interface DailyControl {
  id: ID;
  controlNo: string;
  equipmentId: ID;
  checklistId: ID;
  actualDate: string; // تاریخ واقعی کنترل — شمسی (می‌تواند گذشته باشد)
  shiftId: ID | null;
  inspectorId: ID | null; // شخص (Person) شناسایی‌شده
  userId: ID;
  status: ControlStatus;
  responses: Record<ID, Resp>;
  notes: string;
  signature?: string;
  meterPrev?: number | null;
  meterCurrent?: number | null;
  meterNote?: string;
  result?: "ok" | "nok" | null;
  progress: number; // 0..100
  createdAt: string;
  updatedAt: string;
  completedAt?: string | null;
  createdBy: string;
}

export interface Problem {
  id: ID;
  code: string;
  controlId: ID;
  equipmentId: ID;
  itemId: ID;
  itemTitle: string;
  actualDate: string;
  shiftId: ID | null;
  personId: ID | null;
  userId: ID;
  description: string;
  failureLocationId: ID | null;
  priorityId: ID;
  photo?: string;
  status: "open" | "inprogress" | "resolved";
  mrId?: ID | null;
  createdAt: string;
  resolvedAt?: string | null;
}

export interface MaintRequest {
  id: ID;
  code: string;
  controlId: ID;
  equipmentId: ID;
  problemIds: ID[];
  priorityId: ID;
  actualDate: string;
  requesterId: ID;
  status: "open" | "assigned" | "closed";
  createdAt: string;
}

export interface AuditEntry {
  id: ID;
  at: string;
  userId: ID | null;
  username: string;
  action: string;
  entity: string;
  entityId: string;
  details: string;
  oldValue?: string;
  newValue?: string;
}

export interface AppLog {
  id: ID;
  at: string;
  level: "info" | "warn" | "error";
  message: string;
}

export interface Session {
  userId: ID;
  at: string;
}

export interface DB {
  version: number;
  seededAt: string;
  company: { name: string; site: string };
  units: Unit[];
  shifts: Shift[];
  workGroups: WorkGroup[];
  equipGroups: EquipGroup[];
  equipTypes: EquipType[];
  failureLocations: FailureLocation[];
  priorities: Priority[];
  persons: Person[];
  roles: Role[];
  users: User[];
  equipment: Equipment[];
  categories: ChecklistCategory[];
  checklists: Checklist[];
  controls: DailyControl[];
  problems: Problem[];
  requests: MaintRequest[];
  audit: AuditEntry[];
  logs: AppLog[];
  session: Session | null;
  rules: { autoMaintenanceRequest: boolean };
  dashboardPrefs: Record<string, string[]>;
}

/* ---------------- دسترسی‌ها (RBAC) ---------------- */
export const PERMS = [
  "dashboard.view",
  "control.create",
  "control.complete",
  "equipment.view",
  "equipment.manage",
  "checklist.manage",
  "master.manage",
  "people.manage",
  "reports.view",
  "reports.export",
  "problems.manage",
  "audit.view",
  "backup.manage",
] as const;
export type Perm = (typeof PERMS)[number];

/* ---------------- برچسب‌های فارسی ---------------- */
export const STATUS_FA: Record<string, string> = {
  draft: "پیش‌نویس",
  inprogress: "در حال انجام",
  completed: "تکمیل‌شده",
  cancelled: "لغوشده",
  active: "فعال",
  inactive: "غیرفعال",
  maintenance: "توقف تعمیراتی",
  open: "باز",
  inprogress_p: "در حال رسیدگی",
  resolved: "رفع شده",
  assigned: "ارجاع شده",
  closed: "بسته شده",
};

export const RESULT_FA: Record<string, string> = { ok: "سالم (OK)", nok: "دارای مشکل (NOK)" };

export const CRIT_FA: Record<string, string> = {
  low: "کم",
  medium: "متوسط",
  high: "زیاد",
  critical: "بحرانی",
};

export const RESP_TYPE_FA: Record<RespType, string> = {
  oknok: "سالم / دارای مشکل (OK/NOK)",
  yesno: "بله / خیر",
  numeric: "مقدار عددی",
  text: "توضیح متنی",
};
