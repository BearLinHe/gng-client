import {
  rows,
  withAppTransaction,
  withAppReadOnlyTransaction,
  withSourceReadOnlyTransaction,
} from "@/lib/db";
import type { CustomerVisibilitySettings, DeliveryDetailsRevealRule } from "@/lib/customer-settings";
import { getDeliveryWeekWindowPeriod } from "@/lib/delivery-window";

export type CustomerOption = {
  id: string;
  code: string | null;
  name: string;
  containerCount: number;
};

export type ContainerRecord = {
  sourceOrderId: string;
  containerNumber: string;
  customerId: string | null;
  customerCode: string | null;
  customerName: string;
  orderDate: string | null;
  etaDate: string | null;
  lfdDate: string | null;
  pickupDate: string | null;
  unloadDate: string | null;
  deliveryDetailsRestricted: boolean;
  deliveryDetailsRestrictionLabel: string | null;
  operationMode: string | null;
  operationModeLabel: string;
  destination: string | null;
  warehousePoints: string | null;
  extraChargeResponsibility: string | null;
  appointments: DeliveryAppointment[];
  warehouseDetails: WarehouseDetail[];
  billDocument: AppointmentDocumentMeta;
};

export type DeliveryAppointment = {
  sourceAppointmentId: string;
  warehousePoint: string;
  isaNumber: string | null;
  deliveryTime: string | null;
  palletCount: number | null;
};

export type WarehouseDetail = {
  sourceOrderDetailId: string;
  deliveryNature: string | null;
  warehousePoint: string;
  windowPeriod: string | null;
  volume: string | null;
  estimatedPallets: number | null;
  volumePercentage: string | null;
  warehouseLocation: string | null;
  actualPallets: number | null;
  remainingPallets: number | null;
  deliveryProgress: string | null;
  fba: string | null;
  notes: string | null;
  po: string | null;
  customerNote: string | null;
  appointments: WarehouseAppointment[];
  sourceChangeEvents: SourceChangeEvent[];
};

export type SourceChangeEvent = {
  id: number;
  sourceOrderDetailId: string;
  sourceAppointmentLineId: string | null;
  sourceAppointmentId: string | null;
  warehousePoint: string | null;
  fieldName: string;
  fieldLabel: string;
  oldValue: string | null;
  newValue: string | null;
  changeType: string;
  createdAt: string | null;
  adminAcknowledgedAt: string | null;
  customerVisible: boolean;
  customerReadAt: string | null;
  isUnread: boolean;
};

export type WarehouseAppointment = {
  sourceOrderDetailId: string;
  sourceAppointmentLineId: string;
  sourceAppointmentId: string | null;
  appointmentNumber: string | null;
  deliveryDate: string | null;
  estimatedPallets: number | null;
  rejectedPallets: number | null;
  effectivePallets: number | null;
  isCustomerVisible: boolean;
  podDocument: AppointmentDocumentMeta;
  bolDocument: AppointmentDocumentMeta;
};

export type AppointmentDocumentType = "pod" | "bol";

export type AppointmentDocumentMeta = {
  hasFile: boolean;
  files: AppointmentDocumentFileMeta[];
};

export type AppointmentDocumentFileMeta = {
  id: string;
  fileName: string | null;
  mimeType: string | null;
  fileSize: number | null;
  uploadedAt: string | null;
  downloadCount: number;
  lastDownloadedAt: string | null;
};

export type AppointmentDocumentFile = AppointmentDocumentFileMeta & {
  data: Buffer;
};

export type ContainerQueryResult = {
  containers: ContainerRecord[];
  total: number;
  allContainers: number;
  involvedCustomers: number;
  pendingPickup: number;
  pickedUp: number;
  page: number;
  pageSize: number;
};

export type DateFilterField = "orderDate" | "etaDate" | "lfdDate" | "pickupDate";
export type EditableContainerDateField = DateFilterField;
export type EditableAppointmentField =
  | "warehousePoint"
  | "isaNumber"
  | "deliveryTime"
  | "palletCount";
export type EditableWarehouseAppointmentField =
  | "appointmentNumber"
  | "deliveryDate"
  | "effectivePallets";
export type EditableWarehouseDetailField = "actualPallets";
export type EditableContainerTextField = "extraChargeResponsibility";
export type EditableWarehouseDetailTextField =
  | "customerNote"
  | "windowPeriod";
export type PickupStatus = "pending" | "picked";
export type WarehouseDeliveryProgressStatus = "incomplete" | "complete";

type ContainerRow = {
  source_order_id: string;
  container_number: string;
  customer_id: string | null;
  customer_code: string | null;
  customer_name: string | null;
  order_date: Date | string | null;
  eta_date: Date | string | null;
  lfd_date: Date | string | null;
  pickup_date: Date | string | null;
  source_pickup_date: Date | string | null;
  unload_date: Date | string | null;
  has_source_actual_pallets: boolean | null;
  source_operation_mode: string | null;
  operation_mode: string | null;
  destination: string | null;
  warehouse_points: string | null;
  extra_charge_responsibility: string | null;
  appointments: DeliveryAppointmentRow[] | null;
  warehouse_details: WarehouseDetailRow[] | null;
  appointment_documents: AppointmentDocumentRow[] | null;
  bill_documents: ContainerBillDocumentRow[] | null;
};

type DeliveryAppointmentRow = {
  sourceAppointmentId: string | null;
  warehousePoint: string | null;
  isaNumber: string | null;
  deliveryTime: Date | string | null;
  palletCount: number | string | null;
  isStandalone?: boolean;
};

type WarehouseDetailRow = {
  sourceOrderDetailId: string | null;
  deliveryNature: string | null;
  warehousePoint: string | null;
  windowPeriod: string | null;
  volume: string | number | null;
  estimatedPallets: string | number | null;
  volumePercentage: string | number | null;
  warehouseLocation: string | null;
  actualPallets: string | number | null;
  remainingPallets: string | number | null;
  deliveryProgress: string | number | null;
  fba: string | null;
  notes: string | null;
  po: string | null;
  customerNote: string | null;
  appointments: WarehouseAppointmentRow[] | null;
  sourceChangeEvents?: SourceChangeEventRow[] | null;
};

type SourceChangeEventRow = {
  id: string | number;
  sourceOrderDetailId: string | null;
  sourceAppointmentLineId: string | null;
  sourceAppointmentId: string | null;
  warehousePoint: string | null;
  fieldName: string | null;
  fieldLabel: string | null;
  oldValue: string | null;
  newValue: string | null;
  changeType: string | null;
  createdAt: Date | string | null;
  adminAcknowledgedAt: Date | string | null;
  customerVisible: boolean | null;
  customerReadAt: Date | string | null;
  isUnread: boolean | null;
};

type WarehouseAppointmentRow = {
  sourceOrderDetailId?: string | null;
  sourceAppointmentLineId: string | null;
  sourceAppointmentId: string | null;
  appointmentNumber: string | null;
  deliveryDate: Date | string | null;
  estimatedPallets: string | number | null;
  rejectedPallets: string | number | null;
  effectivePallets: string | number | null;
  isCustomerVisible?: boolean | null;
};

type AppointmentDocumentRow = {
  id: string | number;
  sourceOrderDetailId: string | null;
  sourceAppointmentLineId: string | null;
  documentType: AppointmentDocumentType | string | null;
  hasFile?: boolean | null;
  fileName: string | null;
  mimeType: string | null;
  fileSize: string | number | null;
  uploadedAt: Date | string | null;
  downloadCount?: string | number | null;
  lastDownloadedAt?: Date | string | null;
};

type ContainerBillDocumentRow = {
  id: string | number;
  hasFile?: boolean | null;
  fileName: string | null;
  mimeType: string | null;
  fileSize: string | number | null;
  uploadedAt: Date | string | null;
  downloadCount?: string | number | null;
  lastDownloadedAt?: Date | string | null;
};

type CustomerRow = {
  id: string;
  code: string | null;
  name: string;
  container_count: string | number;
};

type CountRow = {
  total: string | number;
  involved_customers: string | number;
  pending_pickup: string | number;
  picked_up: string | number;
};

const sourceDateFilterColumns: Record<DateFilterField, string> = {
  orderDate: "o.order_date",
  etaDate: "o.eta_date",
  lfdDate: "o.lfd_date",
  pickupDate: "o.pickup_date",
};

const appDateFilterColumns: Record<DateFilterField, string> = {
  orderDate:
    "case when pc.manual_order_date_override then pc.manual_order_date else pc.source_order_date end",
  etaDate:
    "case when pc.manual_eta_date_override then pc.manual_eta_date else pc.source_eta_date end",
  lfdDate:
    "case when pc.manual_lfd_date_override then pc.manual_lfd_date else pc.source_lfd_date end",
  pickupDate:
    "case when pc.manual_pickup_date_override then pc.manual_pickup_date else pc.source_pickup_date end",
};

const editableDateColumns: Record<
  EditableContainerDateField,
  { dateColumn: string; overrideColumn: string }
> = {
  orderDate: {
    dateColumn: "manual_order_date",
    overrideColumn: "manual_order_date_override",
  },
  etaDate: {
    dateColumn: "manual_eta_date",
    overrideColumn: "manual_eta_date_override",
  },
  lfdDate: {
    dateColumn: "manual_lfd_date",
    overrideColumn: "manual_lfd_date_override",
  },
  pickupDate: {
    dateColumn: "manual_pickup_date",
    overrideColumn: "manual_pickup_date_override",
  },
};

const appAppointmentColumns: Record<EditableAppointmentField, string> = {
  warehousePoint:
    "case when pda.manual_warehouse_point_override then pda.manual_warehouse_point else pda.source_warehouse_point end",
  isaNumber:
    "case when pda.manual_isa_number_override then pda.manual_isa_number else pda.source_isa_number end",
  deliveryTime:
    "case when pda.manual_delivery_time_override then pda.manual_delivery_time else pda.source_delivery_time end",
  palletCount:
    "case when pda.manual_pallet_count_override then pda.manual_pallet_count else pda.source_pallet_count end",
};

const editableAppointmentColumns: Record<
  EditableAppointmentField,
  { valueColumn: string; overrideColumn: string; cast: string }
> = {
  warehousePoint: {
    valueColumn: "manual_warehouse_point",
    overrideColumn: "manual_warehouse_point_override",
    cast: "text",
  },
  isaNumber: {
    valueColumn: "manual_isa_number",
    overrideColumn: "manual_isa_number_override",
    cast: "text",
  },
  deliveryTime: {
    valueColumn: "manual_delivery_time",
    overrideColumn: "manual_delivery_time_override",
    cast: "timestamptz",
  },
  palletCount: {
    valueColumn: "manual_pallet_count",
    overrideColumn: "manual_pallet_count_override",
    cast: "integer",
  },
};

const appWarehouseAppointmentColumns: Record<
  EditableWarehouseAppointmentField,
  string
> = {
  appointmentNumber:
    "case when pwa.manual_appointment_number_override then pwa.manual_appointment_number else pwa.source_appointment_number end",
  deliveryDate:
    "case when pwa.manual_delivery_date_override then pwa.manual_delivery_date else pwa.source_delivery_date end",
  effectivePallets:
    "case when pwa.manual_effective_pallets_override then pwa.manual_effective_pallets else pwa.source_effective_pallets end",
};

const editableWarehouseAppointmentColumns: Record<
  EditableWarehouseAppointmentField,
  { valueColumn: string; overrideColumn: string; cast: string }
> = {
  appointmentNumber: {
    valueColumn: "manual_appointment_number",
    overrideColumn: "manual_appointment_number_override",
    cast: "text",
  },
  deliveryDate: {
    valueColumn: "manual_delivery_date",
    overrideColumn: "manual_delivery_date_override",
    cast: "timestamptz",
  },
  effectivePallets: {
    valueColumn: "manual_effective_pallets",
    overrideColumn: "manual_effective_pallets_override",
    cast: "integer",
  },
};

function visibleAppointmentLineIdsSql(detailAlias: string) {
  const column = `${detailAlias}.customer_visible_appointment_line_id`;

  return `
    case
      when ${column} is null or btrim(${column}) = '' then array[]::text[]
      when left(btrim(${column}), 1) = '[' then coalesce(
        (
          select array_agg(visible_line_id.value)
          from jsonb_array_elements_text(${column}::jsonb) visible_line_id(value)
        ),
        array[]::text[]
      )
      else array[${column}]
    end
  `;
}

function appointmentVisibilitySql({
  appointmentAlias,
  detailAlias,
  defaultAppointmentAlias,
}: {
  appointmentAlias: string;
  detailAlias: string;
  defaultAppointmentAlias: string;
}) {
  const visibleColumn = `${detailAlias}.customer_visible_appointment_line_id`;
  const visibleAppointmentLineIds = visibleAppointmentLineIdsSql(detailAlias);
  const pickupDateColumn = appDateFilterColumns.pickupDate;
  const defaultDeliveryDateColumn = `case when ${defaultAppointmentAlias}.manual_delivery_date_override then ${defaultAppointmentAlias}.manual_delivery_date else ${defaultAppointmentAlias}.source_delivery_date end`;
  const hasManualVisibilitySql = `(${visibleColumn} is not null and btrim(${visibleColumn}) <> '')`;

  return `
    and (
      (
        ${hasManualVisibilitySql}
        and ${appointmentAlias}.source_appointment_line_id = any(${visibleAppointmentLineIds})
      )
      or (
        not ${hasManualVisibilitySql}
        and ${appointmentAlias}.source_appointment_line_id = (
          select ${defaultAppointmentAlias}.source_appointment_line_id
          from public.portal_warehouse_appointments ${defaultAppointmentAlias}
          where ${defaultAppointmentAlias}.source_order_id = ${detailAlias}.source_order_id
            and ${defaultAppointmentAlias}.source_order_detail_id = ${detailAlias}.source_order_detail_id
            and ${defaultAppointmentAlias}.source_active = true
          order by
            ${defaultAppointmentAlias}.portal_created asc,
            case
              when ${pickupDateColumn} is not null and ${defaultDeliveryDateColumn} is not null
                then abs(${defaultDeliveryDateColumn}::date - ${pickupDateColumn}::date)
              else 999999
            end asc,
            ${defaultDeliveryDateColumn} asc nulls last,
            ${defaultAppointmentAlias}.source_appointment_number asc nulls last,
            ${defaultAppointmentAlias}.source_appointment_line_id asc
          limit 1
        )
      )
    )
  `;
}

function parseVisibleAppointmentLineIds(value: string | null) {
  const trimmed = value?.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        return Array.from(
          new Set(
            parsed
              .filter((item): item is string => typeof item === "string")
              .map((item) => item.trim())
              .filter(Boolean),
          ),
        );
      }
    } catch {
      return [];
    }
  }

  return [trimmed];
}

function serializeVisibleAppointmentLineIds(values: string[]) {
  const uniqueValues = Array.from(
    new Set(values.map((value) => value.trim()).filter(Boolean)),
  );

  return JSON.stringify(uniqueValues);
}

function warehouseDeliveryProgressFilterSql(
  status: WarehouseDeliveryProgressStatus,
) {
  const hasWarehouseDetailSql = `
    exists (
      select 1
      from public.portal_warehouse_details pwd_progress_total
      where pwd_progress_total.source_order_id = pc.source_order_id
        and pwd_progress_total.source_active = true
    )
  `;
  const hasIncompleteWarehousePointSql = `
    exists (
      select 1
      from (
        select
          coalesce(
            nullif(pwd_progress.source_warehouse_point, ''),
            pwd_progress.source_order_detail_id
          ) as warehouse_point_key,
          bool_or(
            exists (
              select 1
              from public.portal_warehouse_appointments pwa_progress
              join public.portal_warehouse_appointment_document_files pod_progress
                on pod_progress.source_order_id = pwa_progress.source_order_id
               and pod_progress.source_order_detail_id = pwa_progress.source_order_detail_id
               and pod_progress.source_appointment_line_id = pwa_progress.source_appointment_line_id
               and pod_progress.document_type = 'pod'
               and pod_progress.file_data is not null
              where pwa_progress.source_order_id = pwd_progress.source_order_id
                and pwa_progress.source_order_detail_id = pwd_progress.source_order_detail_id
                and pwa_progress.source_active = true
            )
          ) as has_pod
        from public.portal_warehouse_details pwd_progress
        where pwd_progress.source_order_id = pc.source_order_id
          and pwd_progress.source_active = true
        group by
          coalesce(
            nullif(pwd_progress.source_warehouse_point, ''),
            pwd_progress.source_order_detail_id
          )
      ) warehouse_progress
      where not warehouse_progress.has_pod
    )
  `;

  if (status === "complete") {
    return `(${hasWarehouseDetailSql} and not ${hasIncompleteWarehousePointSql})`;
  }

  return `(not ${hasWarehouseDetailSql} or ${hasIncompleteWarehousePointSql})`;
}

function deliveryDetailsAvailableSql(
  containerAlias: string,
  revealRuleParameter: string,
) {
  return `(
    ${revealRuleParameter}::text = 'always'
    or (
      ${revealRuleParameter}::text = 'source_pickup'
      and ${containerAlias}.source_pickup_date is not null
    )
    or (
      ${revealRuleParameter}::text = 'source_unload'
      and ${containerAlias}.source_unload_date is not null
    )
    or (
      ${revealRuleParameter}::text = 'actual_pallets'
      and (
        (
          ${containerAlias}.source_operation_mode = 'direct_delivery'
          and ${containerAlias}.source_pickup_date is not null
        )
        or (
          coalesce(${containerAlias}.source_operation_mode, '') <> 'direct_delivery'
          and exists (
            select 1
            from public.portal_warehouse_details pwd_reveal_any
            where pwd_reveal_any.source_order_id = ${containerAlias}.source_order_id
              and pwd_reveal_any.source_active = true
          )
          and not exists (
            select 1
            from public.portal_warehouse_details pwd_reveal_missing
            where pwd_reveal_missing.source_order_id = ${containerAlias}.source_order_id
              and pwd_reveal_missing.source_active = true
              and pwd_reveal_missing.source_has_actual_pallets = false
          )
        )
      )
    )
  )`;
}

function isDeliveryDetailsRestricted(
  revealRule: DeliveryDetailsRevealRule,
  {
    hasSourceActualPallets,
    sourceOperationMode,
    sourcePickupDate,
    sourceUnloadDate,
  }: {
    hasSourceActualPallets: boolean;
    sourceOperationMode: string | null;
    sourcePickupDate: string | null;
    sourceUnloadDate: string | null;
  },
) {
  if (revealRule === "always") return false;
  if (revealRule === "source_pickup") return !sourcePickupDate;
  if (revealRule === "source_unload") return !sourceUnloadDate;
  if (sourceOperationMode === "direct_delivery") return !sourcePickupDate;
  return !hasSourceActualPallets;
}

function getDeliveryDetailsRestrictionLabel(
  revealRule: DeliveryDetailsRevealRule,
  sourceOperationMode: string | null,
) {
  if (revealRule === "source_pickup") return "提柜后开放";
  if (revealRule === "source_unload") return "拆柜后开放";
  if (revealRule === "actual_pallets") {
    return sourceOperationMode === "direct_delivery"
      ? "提柜后开放"
      : "确认拆柜以后";
  }
  return null;
}

const appWarehouseDetailColumns: Record<EditableWarehouseDetailField, string> =
  {
    actualPallets:
      "case when pwd.manual_actual_pallets_override then pwd.manual_actual_pallets else pwd.source_actual_pallets end",
  };

const appWarehouseDetailTextColumns: Record<
  EditableWarehouseDetailTextField,
  string
> = {
  customerNote: "pwd.manual_customer_note",
  windowPeriod:
    "case when pwd.manual_window_period_override then pwd.manual_window_period else pwd.source_window_period end",
};

function warehousePointKeySql(column: string) {
  return `lower(coalesce(nullif(btrim(${column}), ''), '未设置仓点'))`;
}

function warehouseHasLinkedAppointmentSql(detailAlias: string) {
  return `exists (
    select 1
    from public.portal_warehouse_details sibling
    join public.portal_warehouse_appointments appointment
      on appointment.source_order_id = sibling.source_order_id
     and appointment.source_order_detail_id = sibling.source_order_detail_id
     and appointment.source_active = true
    where sibling.source_order_id = ${detailAlias}.source_order_id
      and sibling.source_active = true
      and ${warehousePointKeySql("sibling.source_warehouse_point")}
        = ${warehousePointKeySql(`${detailAlias}.source_warehouse_point`)}
  )`;
}

function isStandaloneAppointmentSql(appointmentAlias: string) {
  return `not exists (
    select 1
    from public.portal_warehouse_appointments linked
    where linked.source_order_id = ${appointmentAlias}.source_order_id
      and linked.source_appointment_id = ${appointmentAlias}.source_appointment_id
      and linked.source_active = true
  )`;
}

let documentTrackingSchemaPromise: Promise<void> | null = null;
let warehouseDetailTextSchemaPromise: Promise<void> | null = null;
let sourceChangeEventsSchemaPromise: Promise<void> | null = null;
let containerReleaseSchemaPromise: Promise<void> | null = null;

async function ensureContainerReleaseSchema() {
  containerReleaseSchemaPromise ??= withAppTransaction(async (client) => {
    await client.query(`
      alter table public.portal_containers
        add column if not exists source_unload_date date;

      alter table public.portal_warehouse_details
        add column if not exists source_has_actual_pallets boolean not null default false;
    `);
  }).catch((error) => {
    containerReleaseSchemaPromise = null;
    throw error;
  });

  return containerReleaseSchemaPromise;
}

async function ensureDocumentTrackingSchema() {
  documentTrackingSchemaPromise ??= withAppTransaction(async (client) => {
    await client.query(`
      alter table public.portal_warehouse_appointment_documents
        add column if not exists download_count integer not null default 0,
        add column if not exists last_downloaded_at timestamptz;
    `);

    await client.query(`
      alter table public.portal_container_bills
        add column if not exists download_count integer not null default 0,
        add column if not exists last_downloaded_at timestamptz;
    `);

    await client.query(`
      create table if not exists public.portal_warehouse_appointment_document_files (
        id bigserial primary key,
        source_order_id text not null references public.portal_containers(source_order_id) on delete cascade,
        source_order_detail_id text not null,
        source_appointment_line_id text not null,
        document_type text not null check (document_type in ('pod', 'bol')),
        file_name text not null,
        mime_type text not null,
        file_size integer not null,
        file_data bytea not null,
        download_count integer not null default 0,
        last_downloaded_at timestamptz,
        migrated_from_legacy boolean not null default false,
        uploaded_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create index if not exists portal_warehouse_document_files_lookup_idx
        on public.portal_warehouse_appointment_document_files(
          source_order_id,
          source_order_detail_id,
          source_appointment_line_id,
          document_type,
          uploaded_at
        );
      create unique index if not exists portal_warehouse_document_files_legacy_idx
        on public.portal_warehouse_appointment_document_files(
          source_order_id,
          source_order_detail_id,
          source_appointment_line_id,
          document_type
        ) where migrated_from_legacy = true;

      create table if not exists public.portal_container_bill_files (
        id bigserial primary key,
        source_order_id text not null references public.portal_containers(source_order_id) on delete cascade,
        file_name text not null,
        mime_type text not null,
        file_size integer not null,
        file_data bytea not null,
        download_count integer not null default 0,
        last_downloaded_at timestamptz,
        migrated_from_legacy boolean not null default false,
        uploaded_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create index if not exists portal_container_bill_files_lookup_idx
        on public.portal_container_bill_files(source_order_id, uploaded_at);
      create unique index if not exists portal_container_bill_files_legacy_idx
        on public.portal_container_bill_files(source_order_id)
        where migrated_from_legacy = true;
    `);

    await client.query(`
      insert into public.portal_warehouse_appointment_document_files (
        source_order_id,
        source_order_detail_id,
        source_appointment_line_id,
        document_type,
        file_name,
        mime_type,
        file_size,
        file_data,
        download_count,
        last_downloaded_at,
        migrated_from_legacy,
        uploaded_at,
        updated_at
      )
      select
        source_order_id,
        source_order_detail_id,
        source_appointment_line_id,
        document_type,
        file_name,
        mime_type,
        file_size,
        file_data,
        download_count,
        last_downloaded_at,
        true,
        uploaded_at,
        updated_at
      from public.portal_warehouse_appointment_documents
      on conflict (
        source_order_id,
        source_order_detail_id,
        source_appointment_line_id,
        document_type
      ) where migrated_from_legacy = true do nothing;

      insert into public.portal_container_bill_files (
        source_order_id,
        file_name,
        mime_type,
        file_size,
        file_data,
        download_count,
        last_downloaded_at,
        migrated_from_legacy,
        uploaded_at,
        updated_at
      )
      select
        source_order_id,
        file_name,
        mime_type,
        file_size,
        file_data,
        download_count,
        last_downloaded_at,
        true,
        uploaded_at,
        updated_at
      from public.portal_container_bills
      on conflict (source_order_id)
        where migrated_from_legacy = true do nothing;
    `);
  }).catch((error) => {
    documentTrackingSchemaPromise = null;
    throw error;
  });

  return documentTrackingSchemaPromise;
}

async function ensureWarehouseDetailTextSchema() {
  warehouseDetailTextSchemaPromise ??= withAppTransaction(async (client) => {
    await client.query(`
      alter table public.portal_warehouse_details
        add column if not exists manual_window_period text,
        add column if not exists manual_window_period_override boolean not null default false;
      alter table public.portal_warehouse_appointments
        add column if not exists portal_created boolean not null default false;
    `);
  }).catch((error) => {
    warehouseDetailTextSchemaPromise = null;
    throw error;
  });

  return warehouseDetailTextSchemaPromise;
}

async function ensureSourceChangeEventsSchema() {
  sourceChangeEventsSchemaPromise ??= withAppTransaction(async (client) => {
    await client.query(`
      create table if not exists public.portal_source_change_events (
        id bigserial primary key,
        source_order_id text not null references public.portal_containers(source_order_id) on delete cascade,
        source_order_detail_id text not null,
        source_appointment_line_id text,
        source_appointment_id text,
        warehouse_point text,
        field_name text not null,
        field_label text not null,
        old_value text,
        new_value text,
        change_type text not null,
        customer_visible boolean not null default false,
        admin_acknowledged_at timestamptz,
        customer_read_at timestamptz,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create index if not exists portal_source_change_events_order_idx
        on public.portal_source_change_events(source_order_id);
      create index if not exists portal_source_change_events_detail_idx
        on public.portal_source_change_events(source_order_detail_id);
      create index if not exists portal_source_change_events_admin_unread_idx
        on public.portal_source_change_events(source_order_id)
        where admin_acknowledged_at is null;
      create index if not exists portal_source_change_events_customer_unread_idx
        on public.portal_source_change_events(source_order_id)
        where customer_visible = true and customer_read_at is null;
      create unique index if not exists portal_source_change_events_unique_idx
        on public.portal_source_change_events(
          source_order_id,
          source_order_detail_id,
          coalesce(source_appointment_line_id, ''),
          field_name,
          coalesce(old_value, ''),
          coalesce(new_value, '')
        );
    `);
  }).catch((error) => {
    sourceChangeEventsSchemaPromise = null;
    throw error;
  });

  return sourceChangeEventsSchemaPromise;
}

const editableWarehouseDetailColumns: Record<
  EditableWarehouseDetailField,
  { valueColumn: string; overrideColumn: string; cast: string }
> = {
  actualPallets: {
    valueColumn: "manual_actual_pallets",
    overrideColumn: "manual_actual_pallets_override",
    cast: "integer",
  },
};

const baseFrom = `
  from public.orders o
  left join public.customers c
    on c.id = o.customer_id
  left join public.locations order_location
    on order_location.location_id = o.delivery_location_id
  left join lateral (
    select ir.planned_unload_at
    from wms.inbound_receipt ir
    where ir.order_id = o.order_id
    order by
      (ir.planned_unload_at is not null) desc,
      ir.updated_at desc nulls last,
      ir.inbound_receipt_id desc
    limit 1
  ) inbound_schedule on true
  left join lateral (
    select string_agg(
      distinct coalesce(
        nullif(
          case
            when detail_location.location_code is not null
              and detail_location.name is not null
              and detail_location.location_code <> detail_location.name
              then detail_location.location_code || ' - ' || detail_location.name
            else coalesce(detail_location.location_code, detail_location.name)
          end,
          ''
        ),
        nullif(od.private_warehouse_info, ''),
        od.delivery_location_id::text
      ),
      ', '
      order by coalesce(
        nullif(
          case
            when detail_location.location_code is not null
              and detail_location.name is not null
              and detail_location.location_code <> detail_location.name
              then detail_location.location_code || ' - ' || detail_location.name
            else coalesce(detail_location.location_code, detail_location.name)
          end,
          ''
        ),
        nullif(od.private_warehouse_info, ''),
        od.delivery_location_id::text
      )
    ) as warehouse_points
    from public.order_detail od
    left join public.locations detail_location
      on detail_location.location_id = od.delivery_location_id
    where od.order_id = o.order_id
  ) detail_points on true
  left join lateral (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'sourceAppointmentId', appointment_rows.appointment_id::text,
          'warehousePoint', appointment_rows.warehouse_point,
          'isaNumber', appointment_rows.reference_number,
          'deliveryTime', appointment_rows.confirmed_start,
          'palletCount', appointment_rows.pallet_count
        )
        order by
          appointment_rows.warehouse_point asc,
          appointment_rows.confirmed_start asc nulls last,
          appointment_rows.reference_number asc nulls last
      ),
      '[]'::jsonb
    ) as appointments
    from (
      select
        coalesce(
          nullif(
            case
              when appointment_location.location_code is not null
                and appointment_location.name is not null
                and appointment_location.location_code <> appointment_location.name
                then appointment_location.location_code || ' - ' || appointment_location.name
              else coalesce(appointment_location.location_code, appointment_location.name)
            end,
            ''
          ),
          detail_match.warehouse_point,
          da.location_id::text,
          '未设置仓点'
        ) as warehouse_point,
        da.appointment_id,
        da.reference_number,
        da.confirmed_start,
        coalesce(
          nullif(sum(coalesce(adl_all.estimated_pallets, 0)), 0)::int,
          da.total_pallets
        ) as pallet_count
      from oms.delivery_appointments da
      left join public.locations appointment_location
        on appointment_location.location_id = da.location_id
      left join oms.appointment_detail_lines adl_all
        on adl_all.appointment_id = da.appointment_id
      left join lateral (
        select coalesce(
          nullif(
            case
              when detail_location.location_code is not null
                and detail_location.name is not null
                and detail_location.location_code <> detail_location.name
                then detail_location.location_code || ' - ' || detail_location.name
              else coalesce(detail_location.location_code, detail_location.name)
            end,
            ''
          ),
          nullif(od.private_warehouse_info, ''),
          od.delivery_location_id::text
        ) as warehouse_point
        from oms.appointment_detail_lines adl_match
        join public.order_detail od
          on od.id = adl_match.order_detail_id
        left join public.locations detail_location
          on detail_location.location_id = od.delivery_location_id
        where adl_match.appointment_id = da.appointment_id
          and od.order_id = o.order_id
        order by od.id
        limit 1
      ) detail_match on true
      where da.appointment_id is not null
        and (
          da.order_id = o.order_id
          or exists (
            select 1
            from oms.appointment_detail_lines adl_exists
            join public.order_detail od_exists
              on od_exists.id = adl_exists.order_detail_id
            where adl_exists.appointment_id = da.appointment_id
              and od_exists.order_id = o.order_id
          )
        )
      group by
        appointment_location.location_code,
        appointment_location.name,
        detail_match.warehouse_point,
        da.location_id,
        da.appointment_id,
        da.reference_number,
        da.confirmed_start,
        da.total_pallets
    ) appointment_rows
  ) appointment_points on true
  where o.order_number is not null
    and btrim(o.order_number) <> ''
`;

export async function getCustomers(): Promise<CustomerOption[]> {
  return withAppReadOnlyTransaction(async (client) => {
    const result = await client.query<CustomerRow>(`
      select
        c.source_customer_id as id,
        nullif(c.code, '') as code,
        coalesce(nullif(c.name, ''), c.code, '未命名客户') as name,
        count(pc.source_order_id)::int as container_count
      from public.portal_customers c
      left join public.portal_containers pc
        on pc.source_customer_id = c.source_customer_id
        and pc.source_active = true
      where c.source_active = true
      group by c.source_customer_id, c.code, c.name
      order by c.code asc nulls last, c.name asc
    `);

    return rows(result).map((customer) => ({
      id: customer.id,
      code: customer.code,
      name: customer.name,
      containerCount: Number(customer.container_count),
    }));
  });
}

export async function getContainers({
  customerId,
  showAllWarehouseAppointments = false,
  operationMode,
  search,
  dateField,
  dateFrom,
  dateTo,
  warehouseDeliveryProgressStatus,
  pickupStatus,
  sourceChangeEventView = "none",
  deliveryDetailsRevealRule = "always",
  visibilitySettings,
  page = 1,
  pageSize = 100,
}: {
  customerId?: string | null;
  showAllWarehouseAppointments?: boolean;
  operationMode?: string | null;
  search?: string | null;
  dateField?: DateFilterField | null;
  dateFrom?: string | null;
  dateTo?: string | null;
  warehouseDeliveryProgressStatus?: WarehouseDeliveryProgressStatus | null;
  pickupStatus?: PickupStatus | null;
  sourceChangeEventView?: "admin" | "customer" | "none";
  deliveryDetailsRevealRule?: DeliveryDetailsRevealRule;
  visibilitySettings?: CustomerVisibilitySettings | null;
  page?: number;
  pageSize?: number;
}): Promise<ContainerQueryResult> {
  await ensureDocumentTrackingSchema();
  await ensureWarehouseDetailTextSchema();
  await ensureSourceChangeEventsSchema();
  await ensureContainerReleaseSchema();

  const params: string[] = [];
  const baseFilters: string[] = ["pc.source_active = true"];
  const safePage = Math.max(1, Math.floor(page));
  const safePageSize = Math.min(200, Math.max(25, Math.floor(pageSize)));
  const offset = (safePage - 1) * safePageSize;
  const appointmentVisibilityFilter = showAllWarehouseAppointments
    ? ""
    : appointmentVisibilitySql({
        appointmentAlias: "pwa",
        detailAlias: "pwd",
        defaultAppointmentAlias: "pwa_default",
      });
  const appointmentSearchVisibilityJoin = showAllWarehouseAppointments
    ? ""
    : `
        join public.portal_warehouse_details pwd_search_visibility
          on pwd_search_visibility.source_order_id = pwa_search.source_order_id
         and pwd_search_visibility.source_order_detail_id = pwa_search.source_order_detail_id
         and pwd_search_visibility.source_active = true
      `;
  const appointmentSearchVisibilityFilter = showAllWarehouseAppointments
    ? ""
    : appointmentVisibilitySql({
        appointmentAlias: "pwa_search",
        detailAlias: "pwd_search_visibility",
        defaultAppointmentAlias: "pwa_search_default",
      });
  const detailVisibleAppointmentLineIds =
    visibleAppointmentLineIdsSql("pwd");
  const sourceChangeEventsJoin =
    sourceChangeEventView === "none"
      ? `
        left join lateral (
          select '[]'::jsonb as change_events
        ) source_change_events on true
      `
      : `
        left join lateral (
          select coalesce(
            jsonb_agg(
              jsonb_build_object(
                'id', sce.id,
                'sourceOrderDetailId', sce.source_order_detail_id,
                'sourceAppointmentLineId', sce.source_appointment_line_id,
                'sourceAppointmentId', sce.source_appointment_id,
                'warehousePoint', sce.warehouse_point,
                'fieldName', sce.field_name,
                'fieldLabel', sce.field_label,
                'oldValue', sce.old_value,
                'newValue', sce.new_value,
                'changeType', sce.change_type,
                'createdAt', sce.created_at,
                'adminAcknowledgedAt', sce.admin_acknowledged_at,
                'customerVisible', sce.customer_visible,
                'customerReadAt', sce.customer_read_at,
                'isUnread', ${
                  sourceChangeEventView === "admin"
                    ? "sce.admin_acknowledged_at is null"
                    : "sce.customer_read_at is null"
                }
              )
              order by sce.created_at desc, sce.id desc
            ),
            '[]'::jsonb
          ) as change_events
          from public.portal_source_change_events sce
          where sce.source_order_id = pwd.source_order_id
            and sce.source_order_detail_id = pwd.source_order_detail_id
            and ${
              sourceChangeEventView === "admin"
                ? "sce.admin_acknowledged_at is null"
                : "sce.customer_visible = true"
            }
        ) source_change_events on true
      `;

  if (customerId) {
    params.push(customerId);
    baseFilters.push(`pc.source_customer_id = $${params.length}`);
  }

  if (operationMode === "direct_delivery" || operationMode === "unload") {
    params.push(operationMode);
    baseFilters.push(
      `coalesce(pc.manual_operation_mode, pc.source_operation_mode) = $${params.length}`,
    );
  }

  if (search) {
    params.push(`%${search.trim()}%`);
    baseFilters.push(`(
      pc.container_number ilike $${params.length}
      or coalesce(pc.manual_warehouse_points, pc.source_warehouse_points, '') ilike $${params.length}
      or coalesce(pc.manual_destination, pc.source_destination, '') ilike $${params.length}
      or coalesce(c.code, '') ilike $${params.length}
      or coalesce(c.name, '') ilike $${params.length}
      or exists (
        select 1
        from public.portal_warehouse_details pwd_search
        where pwd_search.source_order_id = pc.source_order_id
          and pwd_search.source_active = true
          and (
            coalesce(pwd_search.source_warehouse_point, '') ilike $${params.length}
            or coalesce(pwd_search.source_window_period, '') ilike $${params.length}
            or coalesce(pwd_search.source_warehouse_location, '') ilike $${params.length}
            or coalesce(pwd_search.source_fba, '') ilike $${params.length}
            or coalesce(pwd_search.source_notes, '') ilike $${params.length}
            or coalesce(pwd_search.source_po, '') ilike $${params.length}
          )
      )
      or exists (
        select 1
        from public.portal_warehouse_appointments pwa_search
        ${appointmentSearchVisibilityJoin}
        where pwa_search.source_order_id = pc.source_order_id
          and pwa_search.source_active = true
          ${appointmentSearchVisibilityFilter}
          and coalesce(pwa_search.manual_appointment_number, pwa_search.source_appointment_number, '') ilike $${params.length}
      )
    )`);
  }

  if (dateField && appDateFilterColumns[dateField]) {
    const dateColumn = appDateFilterColumns[dateField];

    if (isDateInput(dateFrom)) {
      params.push(dateFrom);
      baseFilters.push(`${dateColumn}::date >= $${params.length}::date`);
    }

    if (isDateInput(dateTo)) {
      params.push(dateTo);
      baseFilters.push(`${dateColumn}::date <= $${params.length}::date`);
    }
  }

  if (
    warehouseDeliveryProgressStatus === "incomplete" ||
    warehouseDeliveryProgressStatus === "complete"
  ) {
    baseFilters.push(
      warehouseDeliveryProgressFilterSql(warehouseDeliveryProgressStatus),
    );
  }

  const dataFilters = [...baseFilters];
  if (pickupStatus === "pending") {
    dataFilters.push(`${appDateFilterColumns.pickupDate} is null`);
  } else if (pickupStatus === "picked") {
    dataFilters.push(`${appDateFilterColumns.pickupDate} is not null`);
  }

  return withAppReadOnlyTransaction(async (client) => {
    const countWhereClause = baseFilters.length
      ? `where ${baseFilters.join(" and ")}`
      : "";
    const dataWhereClause = dataFilters.length
      ? `where ${dataFilters.join(" and ")}`
      : "";

    const countResult = await client.query<CountRow>(
      `
        select
          count(*)::int as total,
          count(distinct pc.source_customer_id)::int as involved_customers,
          count(*) filter (
            where ${appDateFilterColumns.pickupDate} is null
          )::int as pending_pickup,
          count(*) filter (
            where ${appDateFilterColumns.pickupDate} is not null
          )::int as picked_up
        from public.portal_containers pc
        left join public.portal_customers c
          on c.source_customer_id = pc.source_customer_id
        ${countWhereClause}
      `,
      params,
    );

    const dataCountResult = await client.query<{ total: string | number }>(
      `
        select count(*)::int as total
        from public.portal_containers pc
        left join public.portal_customers c
          on c.source_customer_id = pc.source_customer_id
        ${dataWhereClause}
      `,
      params,
    );

    const pagedParams = [...params, safePageSize, offset];
    const result = await client.query<ContainerRow>(
      `
        select
          pc.source_order_id,
          pc.container_number,
          pc.source_customer_id as customer_id,
          nullif(c.code, '') as customer_code,
          coalesce(nullif(c.name, ''), '未分配客户') as customer_name,
          ${appDateFilterColumns.orderDate} as order_date,
          ${appDateFilterColumns.etaDate} as eta_date,
          ${appDateFilterColumns.lfdDate} as lfd_date,
          ${appDateFilterColumns.pickupDate} as pickup_date,
          pc.source_pickup_date,
          pc.source_unload_date as unload_date,
          exists (
            select 1
            from public.portal_warehouse_details pwd_reveal_any
            where pwd_reveal_any.source_order_id = pc.source_order_id
              and pwd_reveal_any.source_active = true
          )
          and not exists (
            select 1
            from public.portal_warehouse_details pwd_reveal_missing
            where pwd_reveal_missing.source_order_id = pc.source_order_id
              and pwd_reveal_missing.source_active = true
              and pwd_reveal_missing.source_has_actual_pallets = false
          ) as has_source_actual_pallets,
          pc.source_operation_mode,
          coalesce(pc.manual_operation_mode, pc.source_operation_mode) as operation_mode,
          coalesce(pc.manual_destination, pc.source_destination) as destination,
          coalesce(pc.manual_warehouse_points, pc.source_warehouse_points) as warehouse_points,
          pc.manual_extra_charge_responsibility as extra_charge_responsibility,
          coalesce(appointment_points.appointments, '[]'::jsonb) as appointments,
          coalesce(warehouse_detail_points.warehouse_details, '[]'::jsonb) as warehouse_details,
          coalesce(document_points.appointment_documents, '[]'::jsonb) as appointment_documents,
          bill_document.bill_documents as bill_documents
        from public.portal_containers pc
        left join public.portal_customers c
          on c.source_customer_id = pc.source_customer_id
        left join lateral (
          select jsonb_agg(
            jsonb_build_object(
              'sourceAppointmentId', pda.source_appointment_id,
              'warehousePoint', ${appAppointmentColumns.warehousePoint},
              'isaNumber', ${appAppointmentColumns.isaNumber},
              'deliveryTime', ${appAppointmentColumns.deliveryTime},
              'palletCount', ${appAppointmentColumns.palletCount},
              'isStandalone', ${isStandaloneAppointmentSql("pda")}
            )
            order by
              ${appAppointmentColumns.warehousePoint} asc,
              ${appAppointmentColumns.deliveryTime} asc nulls last,
              ${appAppointmentColumns.isaNumber} asc nulls last
          ) as appointments
          from public.portal_delivery_appointments pda
          where pda.source_order_id = pc.source_order_id
            and pda.source_active = true
        ) appointment_points on true
        left join lateral (
          select jsonb_agg(
            jsonb_build_object(
              'sourceOrderDetailId', pwd.source_order_detail_id,
              'deliveryNature', pwd.source_delivery_nature,
              'warehousePoint', pwd.source_warehouse_point,
              'windowPeriod', ${appWarehouseDetailTextColumns.windowPeriod},
              'volume', pwd.source_volume,
              'estimatedPallets', pwd.source_estimated_pallets,
              'volumePercentage', pwd.source_volume_percentage,
              'warehouseLocation', pwd.source_warehouse_location,
              'actualPallets', ${appWarehouseDetailColumns.actualPallets},
              'remainingPallets', pwd.source_remaining_pallets,
              'deliveryProgress', pwd.source_delivery_progress,
              'fba', pwd.source_fba,
              'notes', pwd.source_notes,
              'po', pwd.source_po,
              'customerNote', pwd.manual_customer_note,
              'appointments', coalesce(warehouse_appointments.appointments, '[]'::jsonb),
              'sourceChangeEvents', coalesce(source_change_events.change_events, '[]'::jsonb)
            )
            order by
              pwd.source_warehouse_point asc nulls last,
              pwd.source_order_detail_id asc
          ) as warehouse_details
          from public.portal_warehouse_details pwd
          left join lateral (
            select jsonb_agg(
              jsonb_build_object(
                'sourceOrderDetailId', pwa.source_order_detail_id,
                'sourceAppointmentLineId', pwa.source_appointment_line_id,
                'sourceAppointmentId', pwa.source_appointment_id,
                'appointmentNumber', ${appWarehouseAppointmentColumns.appointmentNumber},
                'deliveryDate', ${appWarehouseAppointmentColumns.deliveryDate},
                'estimatedPallets', pwa.source_estimated_pallets,
                'rejectedPallets', pwa.source_rejected_pallets,
                'effectivePallets', ${appWarehouseAppointmentColumns.effectivePallets},
                'isCustomerVisible', pwa.source_appointment_line_id = any(${detailVisibleAppointmentLineIds})
              )
              order by
                ${appWarehouseAppointmentColumns.deliveryDate} asc nulls last,
                ${appWarehouseAppointmentColumns.appointmentNumber} asc nulls last,
                pwa.source_appointment_line_id asc
            ) as appointments
            from public.portal_warehouse_appointments pwa
            where pwa.source_order_id = pc.source_order_id
              and pwa.source_order_detail_id = pwd.source_order_detail_id
              and pwa.source_active = true
              ${appointmentVisibilityFilter}
          ) warehouse_appointments on true
          ${sourceChangeEventsJoin}
          where pwd.source_order_id = pc.source_order_id
            and pwd.source_active = true
        ) warehouse_detail_points on true
        left join lateral (
          select jsonb_agg(
            jsonb_build_object(
              'id', pwd_doc.id,
              'sourceOrderDetailId', pwd_doc.source_order_detail_id,
              'sourceAppointmentLineId', pwd_doc.source_appointment_line_id,
              'documentType', pwd_doc.document_type,
              'hasFile', pwd_doc.file_data is not null,
              'fileName', pwd_doc.file_name,
              'mimeType', pwd_doc.mime_type,
              'fileSize', pwd_doc.file_size,
              'uploadedAt', pwd_doc.uploaded_at,
              'downloadCount', pwd_doc.download_count,
              'lastDownloadedAt', pwd_doc.last_downloaded_at
            )
            order by
              pwd_doc.source_order_detail_id asc,
              pwd_doc.source_appointment_line_id asc,
              pwd_doc.document_type asc
          ) as appointment_documents
          from public.portal_warehouse_appointment_document_files pwd_doc
          where pwd_doc.source_order_id = pc.source_order_id
        ) document_points on true
        left join lateral (
          select coalesce(
            jsonb_agg(
              jsonb_build_object(
                'id', pcb.id,
                'hasFile', pcb.file_data is not null,
                'fileName', pcb.file_name,
                'mimeType', pcb.mime_type,
                'fileSize', pcb.file_size,
                'uploadedAt', pcb.uploaded_at,
                'downloadCount', pcb.download_count,
                'lastDownloadedAt', pcb.last_downloaded_at
              )
              order by pcb.uploaded_at asc, pcb.id asc
            ),
            '[]'::jsonb
          ) as bill_documents
          from public.portal_container_bill_files pcb
          where pcb.source_order_id = pc.source_order_id
        ) bill_document on true
        ${dataWhereClause}
        order by
          ${appDateFilterColumns.orderDate} desc nulls last,
          ${appDateFilterColumns.etaDate} desc nulls last,
          pc.container_number asc
        limit $${pagedParams.length - 1}
        offset $${pagedParams.length}
      `,
      pagedParams,
    );

    return {
      containers: rows(result).map((row) =>
        toContainerRecord(row, {
          showAllWarehouseAppointments,
          deliveryDetailsRevealRule,
          visibilitySettings,
        }),
      ),
      total: Number(rows(dataCountResult)[0]?.total ?? 0),
      allContainers: Number(rows(countResult)[0]?.total ?? 0),
      involvedCustomers: Number(rows(countResult)[0]?.involved_customers ?? 0),
      pendingPickup: Number(rows(countResult)[0]?.pending_pickup ?? 0),
      pickedUp: Number(rows(countResult)[0]?.picked_up ?? 0),
      page: safePage,
      pageSize: safePageSize,
    };
  });
}

export async function updateContainerDate({
  customerId,
  sourceOrderId,
  field,
  value,
}: {
  customerId: string;
  sourceOrderId: string;
  field: EditableContainerDateField;
  value: string | null;
}): Promise<Pick<ContainerRecord, "orderDate" | "etaDate" | "lfdDate" | "pickupDate"> | null> {
  const column = editableDateColumns[field];
  const normalizedValue = normalizeEditableDate(value);

  return withAppTransaction(async (client) => {
    const result = await client.query<{
      order_date: Date | string | null;
      eta_date: Date | string | null;
      lfd_date: Date | string | null;
      pickup_date: Date | string | null;
    }>(
      `
        update public.portal_containers pc
        set ${column.dateColumn} = $3::date,
            ${column.overrideColumn} = true,
            updated_at = now()
        where source_order_id = $1
          and source_customer_id = $2
          and source_active = true
        returning
          ${appDateFilterColumns.orderDate} as order_date,
          ${appDateFilterColumns.etaDate} as eta_date,
          ${appDateFilterColumns.lfdDate} as lfd_date,
          ${appDateFilterColumns.pickupDate} as pickup_date
      `,
      [sourceOrderId, customerId, normalizedValue],
    );
    const updated = rows(result)[0];

    if (!updated) return null;

    return {
      orderDate: formatDate(updated.order_date),
      etaDate: formatDate(updated.eta_date),
      lfdDate: formatDate(updated.lfd_date),
      pickupDate: formatDate(updated.pickup_date),
    };
  });
}

export async function updateContainerText({
  customerId,
  sourceOrderId,
  field,
  value,
}: {
  customerId: string;
  sourceOrderId: string;
  field: EditableContainerTextField;
  value: string | null;
}): Promise<Pick<ContainerRecord, "sourceOrderId" | "extraChargeResponsibility"> | null> {
  if (field !== "extraChargeResponsibility") return null;
  const normalizedValue = normalizeTextValue(value);

  return withAppTransaction(async (client) => {
    const result = await client.query<{
      sourceOrderId: string;
      extraChargeResponsibility: string | null;
    }>(
      `
        update public.portal_containers
        set manual_extra_charge_responsibility = $3,
            updated_at = now()
        where source_order_id = $1
          and source_customer_id = $2
          and source_active = true
        returning
          source_order_id as "sourceOrderId",
          manual_extra_charge_responsibility as "extraChargeResponsibility"
      `,
      [sourceOrderId, customerId, normalizedValue],
    );

    return rows(result)[0] ?? null;
  });
}

export async function updateAppointmentDetail({
  customerId,
  sourceOrderId,
  sourceAppointmentId,
  field,
  value,
}: {
  customerId: string;
  sourceOrderId: string;
  sourceAppointmentId: string;
  field: EditableAppointmentField;
  value: string | null;
}): Promise<DeliveryAppointment | null> {
  const column = editableAppointmentColumns[field];
  const normalizedValue = normalizeAppointmentValue(field, value);

  return withAppTransaction(async (client) => {
    const result = await client.query<DeliveryAppointmentRow>(
      `
        update public.portal_delivery_appointments pda
        set ${column.valueColumn} = $4::${column.cast},
            ${column.overrideColumn} = true,
            updated_at = now()
        from public.portal_containers pc
        where pda.source_order_id = pc.source_order_id
          and pda.source_order_id = $1
          and pda.source_appointment_id = $2
          and pda.source_active = true
          and pc.source_customer_id = $3
          and pc.source_active = true
        returning
          pda.source_appointment_id as "sourceAppointmentId",
          ${appAppointmentColumns.warehousePoint} as "warehousePoint",
          ${appAppointmentColumns.isaNumber} as "isaNumber",
          ${appAppointmentColumns.deliveryTime} as "deliveryTime",
          ${appAppointmentColumns.palletCount} as "palletCount"
      `,
      [sourceOrderId, sourceAppointmentId, customerId, normalizedValue],
    );
    const updated = rows(result)[0];

    if (!updated) return null;

    return toDeliveryAppointment(updated);
  });
}

export async function updateWarehouseDetail({
  customerId,
  sourceOrderId,
  sourceOrderDetailId,
  field,
  value,
}: {
  customerId: string;
  sourceOrderId: string;
  sourceOrderDetailId: string;
  field: EditableWarehouseDetailField;
  value: string | null;
}): Promise<Pick<WarehouseDetail, "sourceOrderDetailId" | "actualPallets"> | null> {
  const column = editableWarehouseDetailColumns[field];
  const normalizedValue = normalizeWarehouseDetailValue(field, value);
  const sourceOrderDetailIds = sourceOrderDetailId
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  if (!sourceOrderDetailIds.length) return null;

  return withAppTransaction(async (client) => {
    let updatedRows = 0;

    for (const [index, detailId] of sourceOrderDetailIds.entries()) {
      const valueForRow =
        sourceOrderDetailIds.length > 1 && index > 0 && normalizedValue !== null
          ? 0
          : normalizedValue;
      const result = await client.query(
        `
          update public.portal_warehouse_details pwd
          set ${column.valueColumn} = $4::${column.cast},
              ${column.overrideColumn} = true,
              updated_at = now()
          from public.portal_containers pc
          where pwd.source_order_id = pc.source_order_id
            and pwd.source_order_id = $1
            and pwd.source_order_detail_id = $2
            and pc.source_customer_id = $3
            and pwd.source_active = true
            and pc.source_active = true
        `,
        [sourceOrderId, detailId, customerId, valueForRow],
      );
      updatedRows += result.rowCount ?? 0;
    }

    if (!updatedRows) return null;

    return {
      sourceOrderDetailId,
      actualPallets: normalizedValue,
    };
  });
}

export async function updateWarehouseDetailText({
  customerId,
  sourceOrderId,
  sourceOrderDetailId,
  field,
  value,
}: {
  customerId: string;
  sourceOrderId: string;
  sourceOrderDetailId: string;
  field: EditableWarehouseDetailTextField;
  value: string | null;
}): Promise<
  (Pick<WarehouseDetail, "sourceOrderDetailId"> &
    Partial<Pick<WarehouseDetail, EditableWarehouseDetailTextField>>) | null
> {
  const normalizedValue = normalizeTextValue(value);
  const updateConfig =
    field === "customerNote"
      ? {
          valueColumn: "manual_customer_note",
          overrideColumn: null,
        }
      : field === "windowPeriod"
        ? {
            valueColumn: "manual_window_period",
            overrideColumn: "manual_window_period_override",
          }
        : null;

  if (!updateConfig) return null;

  const sourceOrderDetailIds = sourceOrderDetailId
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  if (!sourceOrderDetailIds.length) return null;

  await ensureWarehouseDetailTextSchema();

  return withAppTransaction(async (client) => {
    let updatedRows = 0;

    for (const detailId of sourceOrderDetailIds) {
      const result = await client.query(
        `
          update public.portal_warehouse_details pwd
          set ${updateConfig.valueColumn} = $4,
              ${
                updateConfig.overrideColumn
                  ? `${updateConfig.overrideColumn} = true,`
                  : ""
              }
              updated_at = now()
          from public.portal_containers pc
          where pwd.source_order_id = pc.source_order_id
            and pwd.source_order_id = $1
            and pwd.source_order_detail_id = $2
            and pc.source_customer_id = $3
            and pwd.source_active = true
            and pc.source_active = true
        `,
        [sourceOrderId, detailId, customerId, normalizedValue],
      );
      updatedRows += result.rowCount ?? 0;
    }

    if (!updatedRows) return null;

    return {
      sourceOrderDetailId,
      customerNote: field === "customerNote" ? normalizedValue : null,
      windowPeriod: field === "windowPeriod" ? normalizedValue : null,
    };
  });
}

export async function createWarehouseAppointment({
  customerId,
  sourceOrderId,
  sourceOrderDetailId,
  appointmentNumber,
  deliveryDate,
  effectivePallets,
}: {
  customerId: string;
  sourceOrderId: string;
  sourceOrderDetailId: string;
  appointmentNumber: string | null;
  deliveryDate: string;
  effectivePallets: string | null;
}) {
  const date = normalizeEditableDate(deliveryDate);
  if (!date) throw new Error("INVALID_DATE");
  const pallets = normalizeWarehouseAppointmentValue("effectivePallets", effectivePallets);
  if (typeof pallets === "number" && pallets > 2147483647) throw new Error("INVALID_PALLET_COUNT");
  const anchorDetailId = sourceOrderDetailId.split(",")[0]?.trim();
  if (!anchorDetailId) return null;

  await ensureWarehouseDetailTextSchema();

  return withAppTransaction(async (client) => {
    // Serialize competing submissions for the same container. The following
    // statement then sees any appointment committed while this one waited.
    const lock = await client.query(
      `select 1 from public.portal_containers
       where source_order_id = $1 and source_customer_id = $2 and source_active
       for update`,
      [sourceOrderId, customerId],
    );
    if (!lock.rows.length) return null;
    const result = await client.query<WarehouseAppointmentRow>(
      `
        insert into public.portal_warehouse_appointments (
          source_order_id, source_order_detail_id, source_appointment_line_id, portal_created,
          manual_appointment_number, manual_delivery_date, manual_effective_pallets,
          manual_appointment_number_override, manual_delivery_date_override, manual_effective_pallets_override
        )
        select anchor.source_order_id, anchor.source_order_detail_id, $3, true,
               $4, $5::timestamptz, $6::integer, true, true, true
        from public.portal_warehouse_details anchor
        where anchor.source_order_id = $1
          and anchor.source_order_detail_id = $2
          and anchor.source_active = true
          and not ${warehouseHasLinkedAppointmentSql("anchor")}
          and not exists (
            select 1
            from public.portal_delivery_appointments pda
            where pda.source_order_id = anchor.source_order_id
              and pda.source_active = true
              and ${warehousePointKeySql(appAppointmentColumns.warehousePoint)}
                = ${warehousePointKeySql("anchor.source_warehouse_point")}
              and ${isStandaloneAppointmentSql("pda")}
          )
        returning source_order_detail_id as "sourceOrderDetailId",
          source_appointment_line_id as "sourceAppointmentLineId", source_appointment_id as "sourceAppointmentId",
          manual_appointment_number as "appointmentNumber", manual_delivery_date as "deliveryDate",
          manual_effective_pallets as "effectivePallets", null as "estimatedPallets",
          null as "rejectedPallets", false as "isCustomerVisible"
      `,
      [sourceOrderId, anchorDetailId, crypto.randomUUID(), appointmentNumber?.trim() || null, `${date}T00:00:00Z`, pallets],
    );

    return result.rows[0] ? toWarehouseAppointment(result.rows[0]) : null;
  });
}

export async function updateWarehouseAppointmentDetail({
  customerId,
  sourceOrderId,
  sourceOrderDetailId,
  sourceAppointmentLineId,
  field,
  value,
}: {
  customerId: string;
  sourceOrderId: string;
  sourceOrderDetailId: string;
  sourceAppointmentLineId: string;
  field: EditableWarehouseAppointmentField;
  value: string | null;
}): Promise<WarehouseAppointment | null> {
  const column = editableWarehouseAppointmentColumns[field];
  const normalizedValue = normalizeWarehouseAppointmentValue(field, value);

  return withAppTransaction(async (client) => {
    const result = await client.query<WarehouseAppointmentRow>(
      `
        update public.portal_warehouse_appointments pwa
        set ${column.valueColumn} = $5::${column.cast},
            ${column.overrideColumn} = true,
            updated_at = now()
        from public.portal_containers pc
        where pwa.source_order_id = pc.source_order_id
          and pwa.source_order_id = $1
          and pwa.source_order_detail_id = $2
          and pwa.source_appointment_line_id = $3
          and pc.source_customer_id = $4
          and pwa.source_active = true
          and pc.source_active = true
        returning
          pwa.source_appointment_line_id as "sourceAppointmentLineId",
          pwa.source_appointment_id as "sourceAppointmentId",
          ${appWarehouseAppointmentColumns.appointmentNumber} as "appointmentNumber",
          ${appWarehouseAppointmentColumns.deliveryDate} as "deliveryDate",
          pwa.source_estimated_pallets as "estimatedPallets",
          pwa.source_rejected_pallets as "rejectedPallets",
          ${appWarehouseAppointmentColumns.effectivePallets} as "effectivePallets",
          exists (
            select 1
            from public.portal_warehouse_details pwd
            where pwd.source_order_id = pwa.source_order_id
              and pwd.source_order_detail_id = pwa.source_order_detail_id
              and pwa.source_appointment_line_id = any(${visibleAppointmentLineIdsSql("pwd")})
          ) as "isCustomerVisible"
      `,
      [
        sourceOrderId,
        sourceOrderDetailId,
        sourceAppointmentLineId,
        customerId,
        normalizedValue,
      ],
    );
    const updated = rows(result)[0];

    if (!updated) return null;

    return toWarehouseAppointment(updated);
  });
}

export async function updateWarehouseAppointmentVisibility({
  customerId,
  sourceOrderId,
  sourceOrderDetailId,
  sourceAppointmentLineId,
  isCustomerVisible,
}: {
  customerId: string;
  sourceOrderId: string;
  sourceOrderDetailId: string;
  sourceAppointmentLineId: string;
  isCustomerVisible: boolean;
}): Promise<{
  sourceOrderDetailId: string;
  visibleSourceAppointmentLineIds: string[];
} | null> {
  const normalizedAppointmentLineId = sourceAppointmentLineId.trim();
  if (!normalizedAppointmentLineId) return null;

  return withAppTransaction(async (client) => {
    const currentResult = await client.query<{
      sourceOrderDetailId: string;
      customerVisibleAppointmentLineId: string | null;
    }>(
      `
        select
          pwd.source_order_detail_id as "sourceOrderDetailId",
          pwd.customer_visible_appointment_line_id as "customerVisibleAppointmentLineId"
        from public.portal_warehouse_details pwd
        join public.portal_containers pc
          on pc.source_order_id = pwd.source_order_id
        where pwd.source_order_id = $1
          and pwd.source_order_detail_id = $2
          and pc.source_customer_id = $3
          and pwd.source_active = true
          and pc.source_active = true
          and exists (
            select 1
            from public.portal_warehouse_appointments pwa
            where pwa.source_order_id = pwd.source_order_id
              and pwa.source_order_detail_id = pwd.source_order_detail_id
              and pwa.source_appointment_line_id = $4
              and pwa.source_active = true
          )
      `,
      [
        sourceOrderId,
        sourceOrderDetailId,
        customerId,
        normalizedAppointmentLineId,
      ],
    );

    const current = rows(currentResult)[0];
    if (!current) return null;

    const visibleIds = parseVisibleAppointmentLineIds(
      current.customerVisibleAppointmentLineId,
    );
    const nextVisibleIds = isCustomerVisible
      ? [...visibleIds, normalizedAppointmentLineId]
      : visibleIds.filter((id) => id !== normalizedAppointmentLineId);
    const nextValue = serializeVisibleAppointmentLineIds(nextVisibleIds);

    const updateResult = await client.query<{
      sourceOrderDetailId: string;
      customerVisibleAppointmentLineId: string | null;
    }>(
      `
        update public.portal_warehouse_details
        set customer_visible_appointment_line_id = $3,
            updated_at = now()
        where source_order_id = $1
          and source_order_detail_id = $2
        returning
          source_order_detail_id as "sourceOrderDetailId",
          customer_visible_appointment_line_id as "customerVisibleAppointmentLineId"
      `,
      [sourceOrderId, sourceOrderDetailId, nextValue],
    );

    const updated = rows(updateResult)[0];
    if (!updated) return null;

    return {
      sourceOrderDetailId: updated.sourceOrderDetailId,
      visibleSourceAppointmentLineIds: parseVisibleAppointmentLineIds(
        updated.customerVisibleAppointmentLineId,
      ),
    };
  });
}

export async function acknowledgeSourceChangeEvents({
  customerId,
  eventIds,
  notifyCustomer,
}: {
  customerId: string;
  eventIds: number[];
  notifyCustomer: boolean;
}): Promise<number[]> {
  const safeEventIds = normalizeEventIds(eventIds);
  if (!safeEventIds.length) return [];

  await ensureSourceChangeEventsSchema();

  return withAppTransaction(async (client) => {
    const result = await client.query<{ id: string | number }>(
      `
        update public.portal_source_change_events sce
        set admin_acknowledged_at = now(),
            customer_visible = case when $3 then true else customer_visible end,
            updated_at = now()
        from public.portal_containers pc
        where pc.source_order_id = sce.source_order_id
          and pc.source_customer_id = $1
          and pc.source_active = true
          and sce.id = any($2::bigint[])
        returning sce.id
      `,
      [customerId, safeEventIds, notifyCustomer],
    );

    return rows(result).map((row) => Number(row.id));
  });
}

export async function saveWarehouseAppointmentDocument({
  customerId,
  sourceOrderId,
  sourceOrderDetailId,
  sourceAppointmentLineId,
  documentType,
  fileName,
  mimeType,
  fileSize,
  data,
}: {
  customerId: string;
  sourceOrderId: string;
  sourceOrderDetailId: string;
  sourceAppointmentLineId: string;
  documentType: AppointmentDocumentType;
  fileName: string;
  mimeType: string;
  fileSize: number;
  data: Buffer;
}): Promise<AppointmentDocumentFileMeta | null> {
  await ensureDocumentTrackingSchema();

  return withAppTransaction(async (client) => {
    const result = await client.query<{
      id: string | number;
      hasFile: boolean;
      fileName: string | null;
      mimeType: string | null;
      fileSize: string | number | null;
      uploadedAt: Date | string | null;
      downloadCount: string | number | null;
      lastDownloadedAt: Date | string | null;
    }>(
      `
        insert into public.portal_warehouse_appointment_document_files (
          source_order_id,
          source_order_detail_id,
          source_appointment_line_id,
          document_type,
          file_name,
          mime_type,
          file_size,
          file_data,
          download_count,
          last_downloaded_at,
          uploaded_at,
          updated_at
        )
        select
          $1,
          $2,
          $3,
          $4,
          $5,
          $6,
          $7,
          $8,
          0,
          null,
          now(),
          now()
        where exists (
          select 1
          from public.portal_containers pc
          join public.portal_warehouse_appointments pwa
            on pwa.source_order_id = pc.source_order_id
           and pwa.source_order_detail_id = $2
           and pwa.source_appointment_line_id = $3
           and pwa.source_active = true
          where pc.source_order_id = $1
            and pc.source_customer_id = $9
            and pc.source_active = true
        )
        returning
          id,
          true as "hasFile",
          file_name as "fileName",
          mime_type as "mimeType",
          file_size as "fileSize",
          uploaded_at as "uploadedAt",
          download_count as "downloadCount",
          last_downloaded_at as "lastDownloadedAt"
      `,
      [
        sourceOrderId,
        sourceOrderDetailId,
        sourceAppointmentLineId,
        documentType,
        fileName,
        mimeType,
        fileSize,
        data,
        customerId,
      ],
    );
    const document = rows(result)[0];

    if (!document) return null;

    return toAppointmentDocumentFileMeta({
      id: document.id,
      sourceOrderDetailId,
      sourceAppointmentLineId,
      documentType,
      hasFile: document.hasFile,
      fileName: document.fileName,
      mimeType: document.mimeType,
      fileSize: document.fileSize,
      uploadedAt: document.uploadedAt,
      downloadCount: document.downloadCount,
      lastDownloadedAt: document.lastDownloadedAt,
    });
  });
}

export async function getWarehouseAppointmentDocument({
  customerId,
  documentId,
  sourceOrderId,
  sourceOrderDetailId,
  sourceAppointmentLineId,
  documentType,
  deliveryDetailsRevealRule = "always",
  onlyCustomerVisible = false,
}: {
  customerId: string;
  documentId: string;
  sourceOrderId: string;
  sourceOrderDetailId: string;
  sourceAppointmentLineId: string;
  documentType: AppointmentDocumentType;
  deliveryDetailsRevealRule?: DeliveryDetailsRevealRule;
  onlyCustomerVisible?: boolean;
}): Promise<AppointmentDocumentFile | null> {
  await ensureDocumentTrackingSchema();
  await ensureContainerReleaseSchema();
  await ensureWarehouseDetailTextSchema();

  return withAppReadOnlyTransaction(async (client) => {
    const result = await client.query<{
      id: string | number;
      fileName: string | null;
      mimeType: string | null;
      fileSize: string | number | null;
      uploadedAt: Date | string | null;
      downloadCount: string | number | null;
      lastDownloadedAt: Date | string | null;
      data: Buffer;
    }>(
      `
        select
          pwd.id,
          pwd.file_name as "fileName",
          pwd.mime_type as "mimeType",
          pwd.file_size as "fileSize",
          pwd.uploaded_at as "uploadedAt",
          pwd.download_count as "downloadCount",
          pwd.last_downloaded_at as "lastDownloadedAt",
          pwd.file_data as data
        from public.portal_warehouse_appointment_document_files pwd
        join public.portal_containers pc
          on pc.source_order_id = pwd.source_order_id
        join public.portal_warehouse_appointments pwa
          on pwa.source_order_id = pwd.source_order_id
         and pwa.source_order_detail_id = pwd.source_order_detail_id
         and pwa.source_appointment_line_id = pwd.source_appointment_line_id
         and pwa.source_active = true
        join public.portal_warehouse_details detail
          on detail.source_order_id = pwa.source_order_id
         and detail.source_order_detail_id = pwa.source_order_detail_id
         and detail.source_active
        where pwd.id = $1::bigint
          and pwd.source_order_id = $2
          and pwd.source_order_detail_id = $3
          and pwd.source_appointment_line_id = $4
          and pwd.document_type = $5
          and pc.source_customer_id = $6
          and pc.source_active = true
          and ${deliveryDetailsAvailableSql("pc", "$7")}
          ${onlyCustomerVisible ? appointmentVisibilitySql({
            appointmentAlias: "pwa", detailAlias: "detail", defaultAppointmentAlias: "candidate",
          }) : ""}
        limit 1
      `,
      [
        documentId,
        sourceOrderId,
        sourceOrderDetailId,
        sourceAppointmentLineId,
        documentType,
        customerId,
        deliveryDetailsRevealRule,
      ],
    );
    const document = rows(result)[0];

    if (!document) return null;

    return {
      id: String(document.id),
      fileName: document.fileName,
      mimeType: document.mimeType,
      fileSize: toNullableNumber(document.fileSize),
      uploadedAt: formatDateTime(document.uploadedAt),
      downloadCount: toNullableNumber(document.downloadCount) ?? 0,
      lastDownloadedAt: formatDateTime(document.lastDownloadedAt),
      data: document.data,
    };
  });
}

export async function deleteWarehouseAppointmentDocument({
  customerId,
  documentId,
  sourceOrderId,
  sourceOrderDetailId,
  sourceAppointmentLineId,
  documentType,
}: {
  customerId: string;
  documentId: string;
  sourceOrderId: string;
  sourceOrderDetailId: string;
  sourceAppointmentLineId: string;
  documentType: AppointmentDocumentType;
}) {
  await ensureDocumentTrackingSchema();

  return withAppTransaction(async (client) => {
    const result = await client.query<{ id: string | number }>(
      `
        delete from public.portal_warehouse_appointment_document_files pwd
        using public.portal_containers pc
        where pwd.id = $1::bigint
          and pwd.source_order_id = $2
          and pwd.source_order_detail_id = $3
          and pwd.source_appointment_line_id = $4
          and pwd.document_type = $5
          and pc.source_order_id = pwd.source_order_id
          and pc.source_customer_id = $6
          and pc.source_active = true
          and exists (
            select 1
            from public.portal_warehouse_appointments pwa
            where pwa.source_order_id = pwd.source_order_id
              and pwa.source_order_detail_id = pwd.source_order_detail_id
              and pwa.source_appointment_line_id = pwd.source_appointment_line_id
              and pwa.source_active = true
          )
        returning pwd.id
      `,
      [
        documentId,
        sourceOrderId,
        sourceOrderDetailId,
        sourceAppointmentLineId,
        documentType,
        customerId,
      ],
    );

    return rows(result).length > 0;
  });
}

export async function recordWarehouseAppointmentDocumentDownload({
  customerId,
  documentId,
  sourceOrderId,
  sourceOrderDetailId,
  sourceAppointmentLineId,
  documentType,
}: {
  customerId: string;
  documentId: string;
  sourceOrderId: string;
  sourceOrderDetailId: string;
  sourceAppointmentLineId: string;
  documentType: AppointmentDocumentType;
}) {
  await ensureDocumentTrackingSchema();

  await withAppTransaction(async (client) => {
    await client.query(
      `
        update public.portal_warehouse_appointment_document_files pwd
        set download_count = pwd.download_count + 1,
            last_downloaded_at = now(),
            updated_at = now()
        from public.portal_containers pc
        join public.portal_warehouse_appointments pwa
          on pwa.source_order_id = pc.source_order_id
         and pwa.source_order_detail_id = $3
         and pwa.source_appointment_line_id = $4
         and pwa.source_active = true
        where pwd.source_order_id = pc.source_order_id
          and pwd.id = $1::bigint
          and pwd.source_order_id = $2
          and pwd.source_order_detail_id = $3
          and pwd.source_appointment_line_id = $4
          and pwd.document_type = $5
          and pc.source_customer_id = $6
          and pc.source_active = true
      `,
      [
        documentId,
        sourceOrderId,
        sourceOrderDetailId,
        sourceAppointmentLineId,
        documentType,
        customerId,
      ],
    );
  });
}

export async function saveContainerBillDocument({
  customerId,
  sourceOrderId,
  fileName,
  mimeType,
  fileSize,
  data,
}: {
  customerId: string;
  sourceOrderId: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  data: Buffer;
}): Promise<AppointmentDocumentFileMeta | null> {
  await ensureDocumentTrackingSchema();

  return withAppTransaction(async (client) => {
    const result = await client.query<ContainerBillDocumentRow>(
      `
        insert into public.portal_container_bill_files (
          source_order_id,
          file_name,
          mime_type,
          file_size,
          file_data,
          download_count,
          last_downloaded_at,
          uploaded_at,
          updated_at
        )
        select
          $1,
          $2,
          $3,
          $4,
          $5,
          0,
          null,
          now(),
          now()
        where exists (
          select 1
          from public.portal_containers pc
          where pc.source_order_id = $1
            and pc.source_customer_id = $6
            and pc.source_active = true
        )
        returning
          id,
          true as "hasFile",
          file_name as "fileName",
          mime_type as "mimeType",
          file_size as "fileSize",
          uploaded_at as "uploadedAt",
          download_count as "downloadCount",
          last_downloaded_at as "lastDownloadedAt"
      `,
      [sourceOrderId, fileName, mimeType, fileSize, data, customerId],
    );
    const document = rows(result)[0];

    if (!document) return null;

    return toContainerBillDocumentFileMeta(document);
  });
}

export async function getContainerBillDocument({
  customerId,
  documentId,
  sourceOrderId,
}: {
  customerId: string;
  documentId: string;
  sourceOrderId: string;
  deliveryDetailsRevealRule?: DeliveryDetailsRevealRule;
}): Promise<AppointmentDocumentFile | null> {
  await ensureDocumentTrackingSchema();
  await ensureContainerReleaseSchema();

  return withAppReadOnlyTransaction(async (client) => {
    const result = await client.query<
      ContainerBillDocumentRow & { data: Buffer }
    >(
      `
        select
          pcb.id,
          true as "hasFile",
          pcb.file_name as "fileName",
          pcb.mime_type as "mimeType",
          pcb.file_size as "fileSize",
          pcb.uploaded_at as "uploadedAt",
          pcb.download_count as "downloadCount",
          pcb.last_downloaded_at as "lastDownloadedAt",
          pcb.file_data as data
        from public.portal_container_bill_files pcb
        join public.portal_containers pc
          on pc.source_order_id = pcb.source_order_id
        where pcb.id = $1::bigint
          and pcb.source_order_id = $2
          and pc.source_customer_id = $3
          and pc.source_active = true
        limit 1
      `,
      [documentId, sourceOrderId, customerId],
    );
    const document = rows(result)[0];

    if (!document) return null;

    return {
      ...toContainerBillDocumentFileMeta(document),
      data: document.data,
    };
  });
}

export async function deleteContainerBillDocument({
  customerId,
  documentId,
  sourceOrderId,
}: {
  customerId: string;
  documentId: string;
  sourceOrderId: string;
}) {
  await ensureDocumentTrackingSchema();

  return withAppTransaction(async (client) => {
    const result = await client.query<{ id: string | number }>(
      `
        delete from public.portal_container_bill_files pcb
        using public.portal_containers pc
        where pcb.id = $1::bigint
          and pcb.source_order_id = $2
          and pc.source_order_id = pcb.source_order_id
          and pc.source_customer_id = $3
          and pc.source_active = true
        returning pcb.id
      `,
      [documentId, sourceOrderId, customerId],
    );

    return rows(result).length > 0;
  });
}

export async function recordContainerBillDocumentDownload({
  customerId,
  documentId,
  sourceOrderId,
}: {
  customerId: string;
  documentId: string;
  sourceOrderId: string;
}) {
  await ensureDocumentTrackingSchema();

  await withAppTransaction(async (client) => {
    await client.query(
      `
        update public.portal_container_bill_files pcb
        set download_count = pcb.download_count + 1,
            last_downloaded_at = now(),
            updated_at = now()
        from public.portal_containers pc
        where pcb.source_order_id = pc.source_order_id
          and pcb.id = $1::bigint
          and pcb.source_order_id = $2
          and pc.source_customer_id = $3
          and pc.source_active = true
      `,
      [documentId, sourceOrderId, customerId],
    );
  });
}

export async function getSourceCustomers(): Promise<CustomerOption[]> {
  return withSourceReadOnlyTransaction(async (client) => {
    const result = await client.query<CustomerRow>(`
      select
        c.id::text as id,
        nullif(c.code, '') as code,
        coalesce(nullif(c.name, ''), '未命名客户') as name,
        count(o.order_id)::int as container_count
      ${baseFrom}
        and c.id is not null
      group by c.id, c.code, c.name
      order by c.code asc nulls last, c.name asc
    `);

    return rows(result).map((customer) => ({
      id: customer.id,
      code: customer.code,
      name: customer.name,
      containerCount: Number(customer.container_count),
    }));
  });
}

export async function getSourceContainers({
  customerId,
  operationMode,
  search,
  dateField,
  dateFrom,
  dateTo,
  pickupStatus,
  page = 1,
  pageSize = 100,
}: {
  customerId?: string | null;
  operationMode?: string | null;
  search?: string | null;
  dateField?: DateFilterField | null;
  dateFrom?: string | null;
  dateTo?: string | null;
  pickupStatus?: PickupStatus | null;
  page?: number;
  pageSize?: number;
}): Promise<ContainerQueryResult> {
  const params: string[] = [];
  const baseFilters: string[] = [];
  const safePage = Math.max(1, Math.floor(page));
  const safePageSize = Math.min(200, Math.max(25, Math.floor(pageSize)));
  const offset = (safePage - 1) * safePageSize;

  if (customerId) {
    params.push(customerId);
    baseFilters.push(`c.id::text = $${params.length}`);
  }

  if (operationMode === "direct_delivery" || operationMode === "unload") {
    params.push(operationMode);
    baseFilters.push(`o.operation_mode = $${params.length}`);
  }

  if (search) {
    params.push(`%${search.trim()}%`);
    baseFilters.push(`(
      o.order_number ilike $${params.length}
      or coalesce(detail_points.warehouse_points, '') ilike $${params.length}
      or coalesce(o.delivery_location, '') ilike $${params.length}
      or coalesce(order_location.location_code, '') ilike $${params.length}
      or coalesce(order_location.name, '') ilike $${params.length}
    )`);
  }

  if (dateField && sourceDateFilterColumns[dateField]) {
    const dateColumn = sourceDateFilterColumns[dateField];

    if (isDateInput(dateFrom)) {
      params.push(dateFrom);
      baseFilters.push(`${dateColumn}::date >= $${params.length}::date`);
    }

    if (isDateInput(dateTo)) {
      params.push(dateTo);
      baseFilters.push(`${dateColumn}::date <= $${params.length}::date`);
    }
  }

  const dataFilters = [...baseFilters];
  if (pickupStatus === "pending") {
    dataFilters.push("o.pickup_date is null");
  } else if (pickupStatus === "picked") {
    dataFilters.push("o.pickup_date is not null");
  }

  return withSourceReadOnlyTransaction(async (client) => {
    const countWhereClause = baseFilters.length
      ? `and ${baseFilters.join(" and ")}`
      : "";
    const dataWhereClause = dataFilters.length
      ? `and ${dataFilters.join(" and ")}`
      : "";
    const countResult = await client.query<CountRow>(
      `
        select
          count(*)::int as total,
          count(distinct c.id)::int as involved_customers,
          count(*) filter (where o.pickup_date is null)::int as pending_pickup,
          count(*) filter (where o.pickup_date is not null)::int as picked_up
        ${baseFrom}
          ${countWhereClause}
      `,
      params,
    );

    const dataCountResult = await client.query<{ total: string | number }>(
      `
        select count(*)::int as total
        ${baseFrom}
          ${dataWhereClause}
      `,
      params,
    );

    const pagedParams = [...params, safePageSize, offset];
    const result = await client.query<ContainerRow>(
      `
        select
          o.order_id::text as source_order_id,
          o.order_number as container_number,
          c.id::text as customer_id,
          nullif(c.code, '') as customer_code,
          coalesce(nullif(c.name, ''), '未分配客户') as customer_name,
          o.order_date,
          o.eta_date,
          o.lfd_date,
          o.pickup_date,
          o.pickup_date as source_pickup_date,
          inbound_schedule.planned_unload_at as unload_date,
          o.operation_mode as source_operation_mode,
          o.operation_mode,
          coalesce(
            nullif(
              case
                when order_location.location_code is not null
                  and order_location.name is not null
                  and order_location.location_code <> order_location.name
                  then order_location.location_code || ' - ' || order_location.name
                else coalesce(order_location.location_code, order_location.name)
              end,
              ''
            ),
            nullif(o.delivery_location, '')
          ) as destination,
          detail_points.warehouse_points,
          null::text as extra_charge_responsibility,
          appointment_points.appointments,
          null::jsonb as warehouse_details,
          null::jsonb as appointment_documents,
          null::jsonb as bill_documents
        ${baseFrom}
          ${dataWhereClause}
        order by
          o.order_date desc nulls last,
          o.eta_date desc nulls last,
          o.order_number asc
        limit $${pagedParams.length - 1}
        offset $${pagedParams.length}
      `,
      pagedParams,
    );

    return {
      containers: rows(result).map((row) => toContainerRecord(row)),
      total: Number(rows(dataCountResult)[0]?.total ?? 0),
      allContainers: Number(rows(countResult)[0]?.total ?? 0),
      involvedCustomers: Number(rows(countResult)[0]?.involved_customers ?? 0),
      pendingPickup: Number(rows(countResult)[0]?.pending_pickup ?? 0),
      pickedUp: Number(rows(countResult)[0]?.picked_up ?? 0),
      page: safePage,
      pageSize: safePageSize,
    };
  });
}

function toContainerRecord(
  row: ContainerRow,
  {
    showAllWarehouseAppointments = false,
    deliveryDetailsRevealRule = "always",
    visibilitySettings,
  }: {
    showAllWarehouseAppointments?: boolean;
    deliveryDetailsRevealRule?: DeliveryDetailsRevealRule;
    visibilitySettings?: CustomerVisibilitySettings | null;
  } = {},
): ContainerRecord {
  const sourcePickupDate = formatDate(row.source_pickup_date);
  const sourceUnloadDate = formatDate(row.unload_date);
  const deliveryDetailsRestricted = isDeliveryDetailsRestricted(
    deliveryDetailsRevealRule,
    {
      hasSourceActualPallets: Boolean(row.has_source_actual_pallets),
      sourceOperationMode: row.source_operation_mode,
      sourcePickupDate,
      sourceUnloadDate,
    },
  );
  const deliveryDetailsRestrictionLabel = deliveryDetailsRestricted
    ? getDeliveryDetailsRestrictionLabel(
        deliveryDetailsRevealRule,
        row.source_operation_mode,
      )
    : null;
  const appointments = (row.appointments ?? []).map(toDeliveryAppointment);
  const appointmentDocuments = buildAppointmentDocumentMap(
    row.appointment_documents ?? [],
  );
  const warehouseDetails = buildWarehouseDetails(
    (row.warehouse_details ?? []).map(toWarehouseDetail),
    appointments,
    appointmentDocuments,
    {
      showAllWarehouseAppointments,
      pickupDate: formatDate(row.pickup_date),
      standaloneAppointmentIds: new Set(
        (row.appointments ?? [])
          .filter((appointment) => appointment.isStandalone)
          .map((appointment) => appointment.sourceAppointmentId),
      ),
    },
  );
  const visibleWarehouseDetails = warehouseDetails.map((detail) => {
    if (deliveryDetailsRestricted) {
      return {
        ...detail,
        windowPeriod: null,
        actualPallets: null,
        appointments: [],
        sourceChangeEvents: [],
      };
    }

    if (!visibilitySettings) return detail;
    return {
      ...detail,
      appointments: detail.appointments.map((a) => ({
        ...a,
        appointmentNumber: visibilitySettings.showAppointmentNumber ? a.appointmentNumber : null,
        deliveryDate: visibilitySettings.showDeliveryDate ? a.deliveryDate : null,
        effectivePallets: visibilitySettings.showEffectivePallets ? a.effectivePallets : null,
        podDocument: visibilitySettings.showPod ? a.podDocument : { hasFile: a.podDocument.hasFile, files: [] },
        bolDocument: visibilitySettings.showBol ? a.bolDocument : emptyAppointmentDocument(),
      })),
    };
  });

  return {
    sourceOrderId: row.source_order_id,
    containerNumber: row.container_number,
    customerId: row.customer_id,
    customerCode: row.customer_code,
    customerName: row.customer_name ?? "未分配客户",
    orderDate: formatDate(row.order_date),
    etaDate: formatDate(row.eta_date),
    lfdDate: formatDate(row.lfd_date),
    pickupDate:
      deliveryDetailsRevealRule === "source_pickup" ||
      (deliveryDetailsRevealRule === "actual_pallets" &&
        row.source_operation_mode === "direct_delivery")
        ? sourcePickupDate
        : formatDate(row.pickup_date),
    unloadDate: deliveryDetailsRestricted ? null : sourceUnloadDate,
    deliveryDetailsRestricted,
    deliveryDetailsRestrictionLabel,
    operationMode: row.operation_mode,
    operationModeLabel: formatOperationMode(row.operation_mode),
    destination: row.destination,
    warehousePoints: row.warehouse_points,
    extraChargeResponsibility: row.extra_charge_responsibility,
    appointments: deliveryDetailsRestricted || visibilitySettings ? [] : appointments,
    warehouseDetails: visibleWarehouseDetails,
    billDocument: toContainerBillDocumentMeta(row.bill_documents ?? []),
  };
}

function toDeliveryAppointment(
  appointment: DeliveryAppointmentRow,
): DeliveryAppointment {
  return {
    sourceAppointmentId: appointment.sourceAppointmentId ?? "",
    warehousePoint: appointment.warehousePoint ?? "",
    isaNumber: appointment.isaNumber,
    deliveryTime: formatDateTime(appointment.deliveryTime),
    palletCount:
      appointment.palletCount === null ? null : Number(appointment.palletCount),
  };
}

function toWarehouseDetail(detail: WarehouseDetailRow): WarehouseDetail {
  return {
    sourceOrderDetailId: detail.sourceOrderDetailId ?? "",
    deliveryNature: detail.deliveryNature,
    warehousePoint: detail.warehousePoint ?? "未设置仓点",
    windowPeriod: detail.windowPeriod,
    volume: formatDecimal(detail.volume),
    estimatedPallets: toNullableNumber(detail.estimatedPallets),
    volumePercentage: formatDecimal(detail.volumePercentage),
    warehouseLocation: detail.warehouseLocation,
    actualPallets: toNullableNumber(detail.actualPallets),
    remainingPallets: toNullableNumber(detail.remainingPallets),
    deliveryProgress: formatDecimal(detail.deliveryProgress),
    fba: detail.fba,
    notes: detail.notes,
    po: detail.po,
    customerNote: detail.customerNote,
    appointments: (detail.appointments ?? []).map(toWarehouseAppointment),
    sourceChangeEvents: (detail.sourceChangeEvents ?? []).map(
      toSourceChangeEvent,
    ),
  };
}

function toSourceChangeEvent(event: SourceChangeEventRow): SourceChangeEvent {
  return {
    id: Number(event.id),
    sourceOrderDetailId: event.sourceOrderDetailId ?? "",
    sourceAppointmentLineId: event.sourceAppointmentLineId,
    sourceAppointmentId: event.sourceAppointmentId,
    warehousePoint: event.warehousePoint,
    fieldName: event.fieldName ?? "",
    fieldLabel: event.fieldLabel ?? "变动",
    oldValue: event.oldValue,
    newValue: event.newValue,
    changeType: event.changeType ?? "updated",
    createdAt: formatDateTime(event.createdAt),
    adminAcknowledgedAt: formatDateTime(event.adminAcknowledgedAt),
    customerVisible: Boolean(event.customerVisible),
    customerReadAt: formatDateTime(event.customerReadAt),
    isUnread: Boolean(event.isUnread),
  };
}

function toWarehouseAppointment(
  appointment: WarehouseAppointmentRow,
): WarehouseAppointment {
  return {
    sourceOrderDetailId: appointment.sourceOrderDetailId ?? "",
    sourceAppointmentLineId: appointment.sourceAppointmentLineId ?? "",
    sourceAppointmentId: appointment.sourceAppointmentId,
    appointmentNumber: appointment.appointmentNumber,
    deliveryDate: formatDate(appointment.deliveryDate),
    estimatedPallets: toNullableNumber(appointment.estimatedPallets),
    rejectedPallets: toNullableNumber(appointment.rejectedPallets),
    effectivePallets: toNullableNumber(appointment.effectivePallets),
    isCustomerVisible: Boolean(appointment.isCustomerVisible),
    podDocument: emptyAppointmentDocument(),
    bolDocument: emptyAppointmentDocument(),
  };
}

function buildAppointmentDocumentMap(documents: AppointmentDocumentRow[]) {
  const documentMap = new Map<string, AppointmentDocumentFileMeta[]>();

  for (const document of documents) {
    if (
      !document.sourceOrderDetailId ||
      !document.sourceAppointmentLineId ||
      (document.documentType !== "pod" && document.documentType !== "bol")
    ) {
      continue;
    }

    const key = getAppointmentDocumentMapKey(
      document.sourceOrderDetailId,
      document.sourceAppointmentLineId,
      document.documentType,
    );
    const current = documentMap.get(key) ?? [];
    current.push(toAppointmentDocumentFileMeta(document));
    documentMap.set(key, current);
  }

  return documentMap;
}

function buildWarehouseDetails(
  details: WarehouseDetail[],
  appointments: DeliveryAppointment[],
  documentMap: Map<string, AppointmentDocumentFileMeta[]>,
  {
    showAllWarehouseAppointments = false,
    pickupDate = null,
    standaloneAppointmentIds = new Set(),
  }: {
    showAllWarehouseAppointments?: boolean;
    pickupDate?: string | null;
    standaloneAppointmentIds?: Set<string | null>;
  } = {},
): WarehouseDetail[] {
  const appointmentById = new Map(
    appointments.map((appointment) => [
      appointment.sourceAppointmentId,
      appointment,
    ]),
  );
  const groupedDetails = new Map<string, WarehouseDetail>();
  const existingAppointmentIds = new Set<string>();

  for (const detail of details) {
    const detailAppointments = detail.appointments.map((appointment) => {
      if (appointment.sourceAppointmentId) {
        existingAppointmentIds.add(appointment.sourceAppointmentId);
      }
      return attachAppointmentDocuments(
        detail.sourceOrderDetailId,
        appointment,
        documentMap,
      );
    });
    const fallbackPoint = detailAppointments
      .map((appointment) =>
        appointment.sourceAppointmentId
          ? appointmentById.get(appointment.sourceAppointmentId)?.warehousePoint
          : null,
      )
      .find((warehousePoint) => isMeaningfulWarehousePoint(warehousePoint));
    const warehousePoint = isMeaningfulWarehousePoint(detail.warehousePoint)
      ? detail.warehousePoint
      : fallbackPoint || "未设置仓点";
    const key = warehousePoint.trim().toLowerCase();
    const existing = groupedDetails.get(key);
    const normalizedDetail = {
      ...detail,
      warehousePoint,
      appointments: detailAppointments,
    };

    if (!existing) {
      groupedDetails.set(key, normalizedDetail);
      continue;
    }

    groupedDetails.set(key, mergeWarehouseDetails(existing, normalizedDetail));
  }

  const selectedWarehousePoints = new Set(
    [...groupedDetails.values()]
      .filter((detail) =>
        detail.appointments.some((appointment) => appointment.isCustomerVisible),
      )
      .map((detail) => detail.warehousePoint.trim().toLowerCase()),
  );

  for (const appointment of appointments) {
    if (existingAppointmentIds.has(appointment.sourceAppointmentId)) continue;
    if (!isMeaningfulWarehousePoint(appointment.warehousePoint)) continue;

    const warehousePoint = appointment.warehousePoint;
    const key = warehousePoint.trim().toLowerCase();
    const existing = groupedDetails.get(key);
    const standalone = standaloneAppointmentIds.has(appointment.sourceAppointmentId);
    if (
      !showAllWarehouseAppointments &&
      (selectedWarehousePoints.has(key) || (existing && !standalone))
    ) {
      continue;
    }

    const warehouseAppointment = legacyAppointmentToWarehouseAppointment(
      appointment,
    );
    if (!existing) {
      groupedDetails.set(key, {
        sourceOrderDetailId: `legacy:${appointment.sourceAppointmentId}`,
        deliveryNature: null,
        warehousePoint,
        windowPeriod: null,
        volume: null,
        estimatedPallets: appointment.palletCount,
        volumePercentage: null,
        warehouseLocation: null,
        actualPallets: appointment.palletCount,
        remainingPallets: null,
        deliveryProgress: null,
        fba: null,
        notes: null,
        po: null,
        customerNote: null,
        sourceChangeEvents: [],
        appointments: [
          attachAppointmentDocuments(
            `legacy:${appointment.sourceAppointmentId}`,
            warehouseAppointment,
            documentMap,
          ),
        ],
      });
      continue;
    }

    groupedDetails.set(key, {
      ...existing,
      appointments: [
        ...existing.appointments,
        attachAppointmentDocuments(
          existing.sourceOrderDetailId,
          warehouseAppointment,
          documentMap,
        ),
      ],
    });
  }

  return [...groupedDetails.values()].map((detail) => {
    const sortedAppointments = detail.appointments.sort(compareWarehouseAppointments);
    const hasManualSelection = sortedAppointments.some(
      (appointment) => appointment.isCustomerVisible,
    );
    const displayedAppointments =
      showAllWarehouseAppointments || hasManualSelection
        ? sortedAppointments
        : pickDefaultWarehouseAppointments(sortedAppointments, pickupDate);

    return {
      ...detail,
      windowPeriod:
        normalizeOptionalText(detail.windowPeriod) ??
        getDefaultWindowPeriod(sortedAppointments, pickupDate),
      appointments: displayedAppointments,
    };
  });
}

function attachAppointmentDocuments(
  sourceOrderDetailId: string,
  appointment: WarehouseAppointment,
  documentMap: Map<string, AppointmentDocumentFileMeta[]>,
): WarehouseAppointment {
  return {
    ...appointment,
    sourceOrderDetailId,
    podDocument: toDocumentCollection(
      documentMap.get(
        getAppointmentDocumentMapKey(
          sourceOrderDetailId,
          appointment.sourceAppointmentLineId,
          "pod",
        ),
      ) ?? [],
    ),
    bolDocument: toDocumentCollection(
      documentMap.get(
        getAppointmentDocumentMapKey(
          sourceOrderDetailId,
          appointment.sourceAppointmentLineId,
          "bol",
        ),
      ) ?? [],
    ),
  };
}

function mergeWarehouseDetails(
  current: WarehouseDetail,
  next: WarehouseDetail,
): WarehouseDetail {
  return {
    ...current,
    sourceOrderDetailId: `${current.sourceOrderDetailId},${next.sourceOrderDetailId}`,
    deliveryNature: mergeText(current.deliveryNature, next.deliveryNature),
    windowPeriod: mergeText(current.windowPeriod, next.windowPeriod),
    volume: sumDecimalStrings(current.volume, next.volume),
    estimatedPallets: sumNullable(
      current.estimatedPallets,
      next.estimatedPallets,
    ),
    volumePercentage: sumDecimalStrings(
      current.volumePercentage,
      next.volumePercentage,
    ),
    warehouseLocation: mergeText(
      current.warehouseLocation,
      next.warehouseLocation,
    ),
    actualPallets: sumNullable(current.actualPallets, next.actualPallets),
    remainingPallets: sumNullable(
      current.remainingPallets,
      next.remainingPallets,
    ),
    deliveryProgress: current.deliveryProgress ?? next.deliveryProgress,
    fba: mergeText(current.fba, next.fba),
    notes: mergeText(current.notes, next.notes),
    po: mergeText(current.po, next.po),
    customerNote: mergeText(current.customerNote, next.customerNote),
    sourceChangeEvents: [
      ...current.sourceChangeEvents,
      ...next.sourceChangeEvents,
    ],
    appointments: [...current.appointments, ...next.appointments],
  };
}

function legacyAppointmentToWarehouseAppointment(
  appointment: DeliveryAppointment,
): WarehouseAppointment {
  return {
    sourceOrderDetailId: "",
    sourceAppointmentLineId: `legacy:${appointment.sourceAppointmentId}`,
    sourceAppointmentId: appointment.sourceAppointmentId,
    appointmentNumber: appointment.isaNumber,
    deliveryDate: appointment.deliveryTime?.slice(0, 10) ?? null,
    estimatedPallets: appointment.palletCount,
    rejectedPallets: 0,
    effectivePallets: appointment.palletCount,
    isCustomerVisible: false,
    podDocument: emptyAppointmentDocument(),
    bolDocument: emptyAppointmentDocument(),
  };
}

function toAppointmentDocumentFileMeta(
  document: AppointmentDocumentRow,
): AppointmentDocumentFileMeta {
  return {
    id: String(document.id),
    fileName: document.fileName,
    mimeType: document.mimeType,
    fileSize: toNullableNumber(document.fileSize),
    uploadedAt: formatDateTime(document.uploadedAt),
    downloadCount: toNullableNumber(document.downloadCount ?? null) ?? 0,
    lastDownloadedAt: formatDateTime(document.lastDownloadedAt ?? null),
  };
}

function emptyAppointmentDocument(): AppointmentDocumentMeta {
  return {
    hasFile: false,
    files: [],
  };
}

function toContainerBillDocumentMeta(
  documents: ContainerBillDocumentRow[],
): AppointmentDocumentMeta {
  return toDocumentCollection(documents.map(toContainerBillDocumentFileMeta));
}

function toContainerBillDocumentFileMeta(
  document: ContainerBillDocumentRow,
): AppointmentDocumentFileMeta {
  return {
    id: String(document.id),
    fileName: document.fileName,
    mimeType: document.mimeType,
    fileSize: toNullableNumber(document.fileSize),
    uploadedAt: formatDateTime(document.uploadedAt),
    downloadCount: toNullableNumber(document.downloadCount ?? null) ?? 0,
    lastDownloadedAt: formatDateTime(document.lastDownloadedAt ?? null),
  };
}

function toDocumentCollection(
  files: AppointmentDocumentFileMeta[],
): AppointmentDocumentMeta {
  return {
    hasFile: files.length > 0,
    files,
  };
}

function getAppointmentDocumentMapKey(
  sourceOrderDetailId: string,
  sourceAppointmentLineId: string,
  documentType: AppointmentDocumentType,
) {
  return `${sourceOrderDetailId}:${sourceAppointmentLineId}:${documentType}`;
}

function pickDefaultWarehouseAppointments(
  appointments: WarehouseAppointment[],
  pickupDate: string | null,
) {
  if (appointments.length <= 1) return appointments;

  return [
    [...appointments].sort((left, right) => {
      const leftDistance = getDateDistanceDays(left.deliveryDate, pickupDate);
      const rightDistance = getDateDistanceDays(right.deliveryDate, pickupDate);

      return (
        Number(!left.sourceAppointmentId) - Number(!right.sourceAppointmentId) ||
        leftDistance - rightDistance ||
        compareWarehouseAppointments(left, right) ||
        left.sourceAppointmentLineId.localeCompare(right.sourceAppointmentLineId)
      );
    })[0],
  ];
}

function getDefaultWindowPeriod(
  appointments: WarehouseAppointment[],
  pickupDate: string | null,
) {
  const visibleAppointments = appointments.filter(
    (appointment) => appointment.isCustomerVisible,
  );
  const selectedAppointment = visibleAppointments.length
    ? [...visibleAppointments].sort(compareWarehouseAppointments)[0]
    : pickDefaultWarehouseAppointments(appointments, pickupDate)[0];

  return getDeliveryWeekWindowPeriod(selectedAppointment?.deliveryDate);
}

function normalizeOptionalText(value: string | null | undefined) {
  const trimmedValue = value?.trim();
  return trimmedValue ? trimmedValue : null;
}

function getDateDistanceDays(
  leftDate: string | null | undefined,
  rightDate: string | null | undefined,
) {
  if (!leftDate || !rightDate) return Number.MAX_SAFE_INTEGER;

  const leftTime = Date.parse(`${leftDate}T00:00:00Z`);
  const rightTime = Date.parse(`${rightDate}T00:00:00Z`);

  if (Number.isNaN(leftTime) || Number.isNaN(rightTime)) {
    return Number.MAX_SAFE_INTEGER;
  }

  return Math.abs(leftTime - rightTime) / 86_400_000;
}

function compareWarehouseAppointments(
  left: WarehouseAppointment,
  right: WarehouseAppointment,
) {
  return (
    (left.deliveryDate ?? "").localeCompare(right.deliveryDate ?? "") ||
    (left.appointmentNumber ?? "").localeCompare(right.appointmentNumber ?? "")
  );
}

function isMeaningfulWarehousePoint(value: string | null | undefined): value is string {
  return Boolean(value && value.trim() && value !== "未设置仓点");
}

function sumNullable(
  left: number | null,
  right: number | null,
): number | null {
  if (left === null && right === null) return null;
  return (left ?? 0) + (right ?? 0);
}

function sumDecimalStrings(
  left: string | null,
  right: string | null,
): string | null {
  if (!left && !right) return null;
  const leftValue = left ? Number(left.replace(/,/g, "")) : 0;
  const rightValue = right ? Number(right.replace(/,/g, "")) : 0;
  if (Number.isNaN(leftValue) || Number.isNaN(rightValue)) {
    return mergeText(left, right);
  }

  return formatDecimal(leftValue + rightValue);
}

function mergeText(left: string | null, right: string | null): string | null {
  const values = [left, right]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value && value !== "—"));
  if (!values.length) return null;

  return [...new Set(values)].join(", ");
}

function formatOperationMode(value: string | null): string {
  if (value === "direct_delivery") return "直送";
  if (value === "unload") return "拆柜";
  return value ?? "未设置";
}

function formatDate(value: Date | string | null): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function formatDecimal(value: string | number | null): string | null {
  if (value === null || value === undefined || value === "") return null;
  const numberValue = Number(value);
  if (Number.isNaN(numberValue)) return String(value);

  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(numberValue);
}

function toNullableNumber(value: string | number | null): number | null {
  if (value === null || value === undefined || value === "") return null;
  const numberValue = Number(value);
  return Number.isNaN(numberValue) ? null : numberValue;
}

function isDateInput(value: string | null | undefined): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

function normalizeEditableDate(value: string | null | undefined): string | null {
  const normalized = value?.trim() ?? "";
  if (!normalized) return null;
  if (!isDateInput(normalized)) {
    throw new Error("INVALID_DATE");
  }

  const parsed = new Date(`${normalized}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || formatDate(parsed) !== normalized) {
    throw new Error("INVALID_DATE");
  }

  return normalized;
}

function normalizeAppointmentValue(
  field: EditableAppointmentField,
  value: string | null | undefined,
): string | number | null {
  const normalized = value?.trim() ?? "";

  if (field === "palletCount") {
    if (!normalized) return null;
    if (!/^\d+$/.test(normalized)) throw new Error("INVALID_PALLET_COUNT");
    return Number(normalized);
  }

  if (field === "deliveryTime") {
    if (!normalized) return null;
    const match = normalized.match(
      /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})$/,
    );
    if (!match) throw new Error("INVALID_DATETIME");

    const parsed = new Date(`${match[1]}T${match[2]}:00Z`);
    if (Number.isNaN(parsed.getTime())) throw new Error("INVALID_DATETIME");

    return `${match[1]} ${match[2]}:00+00`;
  }

  return normalized || null;
}

function normalizeWarehouseAppointmentValue(
  field: EditableWarehouseAppointmentField,
  value: string | null | undefined,
): string | number | null {
  const normalized = value?.trim() ?? "";

  if (field === "effectivePallets") {
    if (!normalized) return null;
    if (!/^\d+$/.test(normalized)) throw new Error("INVALID_PALLET_COUNT");
    return Number(normalized);
  }

  if (field === "deliveryDate") {
    if (!normalized) return null;
    if (!isDateInput(normalized)) throw new Error("INVALID_DATE");

    const parsed = new Date(`${normalized}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime()) || formatDate(parsed) !== normalized) {
      throw new Error("INVALID_DATE");
    }

    return `${normalized} 00:00:00+00`;
  }

  return normalized || null;
}

function normalizeWarehouseDetailValue(
  field: EditableWarehouseDetailField,
  value: string | null | undefined,
): number | null {
  const normalized = value?.trim() ?? "";

  if (field === "actualPallets") {
    if (!normalized) return null;
    if (!/^\d+$/.test(normalized)) throw new Error("INVALID_PALLET_COUNT");
    return Number(normalized);
  }

  return null;
}

function normalizeTextValue(value: string | null | undefined): string | null {
  const normalized = value?.trim() ?? "";
  if (!normalized) return null;
  return normalized.slice(0, 2000);
}

function normalizeEventIds(eventIds: number[]) {
  return Array.from(
    new Set(
      eventIds
        .map((eventId) => Math.trunc(Number(eventId)))
        .filter((eventId) => Number.isSafeInteger(eventId) && eventId > 0),
    ),
  );
}

function formatDateTime(value: Date | string | null): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );

  return `${values.year}-${values.month}-${values.day} ${values.hour}:${values.minute}`;
}
