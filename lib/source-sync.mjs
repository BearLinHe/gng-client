import { readFile } from "node:fs/promises";
import path from "node:path";

import pg from "pg";

const { Client } = pg;

const orderQuery = `
  select
    o.order_id::text as source_order_id,
    o.order_number as container_number,
    c.id::text as source_customer_id,
    nullif(c.code, '') as customer_code,
    coalesce(nullif(c.name, ''), '未分配客户') as customer_name,
    o.order_date::text as order_date,
    o.eta_date::text as eta_date,
    o.lfd_date::text as lfd_date,
    o.pickup_date::text as pickup_date,
    inbound_schedule.planned_unload_at::text as unload_date,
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
    detail_points.warehouse_points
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
  where o.order_number is not null
    and btrim(o.order_number) <> ''
    and coalesce(o.status, '') not in ('archived', 'cancelled')
  order by o.order_date desc nulls last, o.eta_date desc nulls last, o.order_number asc
`;

const appointmentQuery = `
  with order_scope as (
    select o.order_id, o.order_id::text as source_order_id
    from public.orders o
    where o.order_id = any($1::bigint[])
      and o.order_number is not null
      and btrim(o.order_number) <> ''
      and coalesce(o.status, '') not in ('archived', 'cancelled')
  ),
  detail_scope as (
    select
      os.source_order_id,
      od.id as order_detail_id,
      coalesce(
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
    from order_scope os
    join public.order_detail od
      on od.order_id = os.order_id
    left join public.locations detail_location
      on detail_location.location_id = od.delivery_location_id
  ),
  appointment_links as (
    select
      os.source_order_id,
      da.appointment_id,
      null::text as detail_warehouse_point
    from order_scope os
    join oms.delivery_appointments da
      on da.order_id = os.order_id
    where da.appointment_id is not null

    union

    select
      ds.source_order_id,
      da.appointment_id,
      ds.warehouse_point as detail_warehouse_point
    from detail_scope ds
    join oms.appointment_detail_lines adl
      on adl.order_detail_id = ds.order_detail_id
    join oms.delivery_appointments da
      on da.appointment_id = adl.appointment_id
    where da.appointment_id is not null
  ),
  appointment_scope as (
    select distinct on (source_order_id, appointment_id)
      source_order_id,
      appointment_id,
      detail_warehouse_point
    from appointment_links
    order by
      source_order_id,
      appointment_id,
      detail_warehouse_point nulls last
  )
  select
    aps.source_order_id,
    da.appointment_id::text as source_appointment_id,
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
      aps.detail_warehouse_point,
      da.location_id::text,
      '未设置仓点'
    ) as warehouse_point,
    da.reference_number,
    da.confirmed_start::text as delivery_time,
    coalesce(
      nullif(sum(coalesce(adl_all.estimated_pallets, 0)), 0)::int,
      da.total_pallets
    ) as pallet_count
  from appointment_scope aps
  join oms.delivery_appointments da
    on da.appointment_id = aps.appointment_id
  left join public.locations appointment_location
    on appointment_location.location_id = da.location_id
  left join oms.appointment_detail_lines adl_all
    on adl_all.appointment_id = da.appointment_id
  group by
    aps.source_order_id,
    da.appointment_id,
    appointment_location.location_code,
    appointment_location.name,
    aps.detail_warehouse_point,
    da.location_id,
    da.reference_number,
    da.confirmed_start,
    da.total_pallets
  order by warehouse_point asc, da.confirmed_start asc nulls last, da.reference_number asc nulls last
`;

const warehouseDetailQuery = `
  with order_scope as (
    select o.order_id, o.order_id::text as source_order_id
    from public.orders o
    where o.order_id = any($1::bigint[])
      and o.order_number is not null
      and btrim(o.order_number) <> ''
      and coalesce(o.status, '') not in ('archived', 'cancelled')
  )
  select
    os.source_order_id,
    od.id::text as source_order_detail_id,
    od.delivery_nature,
    coalesce(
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
      nullif(appointment_detail_locations.warehouse_points, ''),
      nullif(od.private_warehouse_info, ''),
      od.delivery_location_id::text,
      '未设置仓点'
    ) as warehouse_point,
    nullif(od.window_period, '') as window_period,
    od.volume::text as volume,
    od.estimated_pallets,
    od.volume_percentage::text as volume_percentage,
    coalesce(nullif(lot_summary.storage_locations, ''), nullif(od.window_period, '')) as warehouse_location,
    lot_summary.actual_pallets,
    coalesce(lot_summary.has_actual_pallets, false) as has_actual_pallets,
    case
      when coalesce(lot_summary.lot_count, 0) > 0
        then lot_summary.remaining_pallets
      else od.remaining_pallets
    end as remaining_pallets,
    case
      when lot_summary.delivery_progress is not null
        then lot_summary.delivery_progress::text
      when coalesce(lot_summary.lot_count, 0) > 0
        and coalesce(lot_summary.actual_pallets, 0) > 0
        then round(
          (
            greatest(lot_summary.actual_pallets - coalesce(lot_summary.remaining_pallets, 0), 0)::numeric
            / nullif(lot_summary.actual_pallets, 0)
          ) * 100,
          2
        )::text
      when coalesce(od.estimated_pallets, 0) > 0
        then round(
          (
            greatest(od.estimated_pallets - coalesce(od.remaining_pallets, 0), 0)::numeric
            / nullif(od.estimated_pallets, 0)
          ) * 100,
          2
        )::text
      else null
    end as delivery_progress,
    od.fba,
    od.notes,
    od.po
  from order_scope os
  join public.order_detail od
    on od.order_id = os.order_id
  left join public.locations detail_location
    on detail_location.location_id = od.delivery_location_id
  left join lateral (
    select string_agg(
      distinct coalesce(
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
        da.location_id::text
      ),
      ', '
      order by coalesce(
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
        da.location_id::text
      )
    ) as warehouse_points
    from oms.appointment_detail_lines adl_location
    join oms.delivery_appointments da
      on da.appointment_id = adl_location.appointment_id
    left join public.locations appointment_location
      on appointment_location.location_id = da.location_id
    where adl_location.order_detail_id = od.id
      and coalesce(da.enabled, true) = true
  ) appointment_detail_locations on true
  left join lateral (
    select
      count(*)::int as lot_count,
      string_agg(
        distinct nullif(il.storage_location_code, ''),
        ', '
        order by nullif(il.storage_location_code, '')
      ) as storage_locations,
      sum(il.pallet_count)::int as actual_pallets,
      bool_or(il.pallet_count is not null) as has_actual_pallets,
      sum(coalesce(il.remaining_pallet_count, 0))::int as remaining_pallets,
      avg(il.delivery_progress) as delivery_progress
    from wms.inventory_lots il
    where il.order_id = os.order_id
      and il.order_detail_id = od.id
  ) lot_summary on true
  order by
    os.source_order_id,
    coalesce(
      detail_location.location_code,
      detail_location.name,
      appointment_detail_locations.warehouse_points,
      od.private_warehouse_info,
      od.delivery_location_id::text
    ),
    od.id
`;

const warehouseAppointmentQuery = `
  with order_scope as (
    select o.order_id, o.order_id::text as source_order_id
    from public.orders o
    where o.order_id = any($1::bigint[])
      and o.order_number is not null
      and btrim(o.order_number) <> ''
      and coalesce(o.status, '') not in ('archived', 'cancelled')
  )
  select
    os.source_order_id,
    od.id::text as source_order_detail_id,
    adl.id::text as source_appointment_line_id,
    da.appointment_id::text as source_appointment_id,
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
    da.reference_number as appointment_number,
    da.confirmed_start::text as delivery_date,
    adl.estimated_pallets,
    coalesce(adl.rejected_pallets, 0) as rejected_pallets,
    greatest(adl.estimated_pallets - coalesce(adl.rejected_pallets, 0), 0) as effective_pallets
  from order_scope os
  join public.order_detail od
    on od.order_id = os.order_id
  join oms.appointment_detail_lines adl
    on adl.order_detail_id = od.id
  join oms.delivery_appointments da
    on da.appointment_id = adl.appointment_id
  left join public.locations appointment_location
    on appointment_location.location_id = da.location_id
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
      nullif(od_match.private_warehouse_info, ''),
      od_match.delivery_location_id::text
    ) as warehouse_point
    from oms.appointment_detail_lines adl_match
    join public.order_detail od_match
      on od_match.id = adl_match.order_detail_id
    left join public.locations detail_location
      on detail_location.location_id = od_match.delivery_location_id
    where adl_match.appointment_id = da.appointment_id
      and od_match.order_id = os.order_id
    order by
      coalesce(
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
        nullif(od_match.private_warehouse_info, ''),
        od_match.delivery_location_id::text
      ) nulls last,
      od_match.id
    limit 1
  ) detail_match on true
  where da.appointment_id is not null
    and coalesce(da.enabled, true) = true
  order by
    os.source_order_id,
    od.id,
    da.confirmed_start asc nulls last,
    da.reference_number asc nulls last,
    adl.id
`;

const inventorySummaryQuery = `
  with lot_scope as (
    select
      c.id::text as source_customer_id,
      il.inventory_lot_id,
      il.order_detail_id,
      il.pallet_count,
      il.pallet_counts_verified,
      il.remaining_pallet_count,
      od.estimated_pallets
    from wms.inventory_lots il
    join public.orders o
      on o.order_id = il.order_id
    join public.order_detail od
      on od.id = il.order_detail_id
    join wms.inbound_receipt ir
      on ir.inbound_receipt_id = il.inbound_receipt_id
    left join public.customers c
      on c.id = o.customer_id
    where c.id is not null
      and il.storage_location_code is not null
      and ir.status = 'received'
      and o.order_number is not null
      and btrim(o.order_number) <> ''
      and coalesce(o.status, '') not in ('archived', 'cancelled', 'canceled')
      and coalesce(il.status, '') not in ('archived', 'cancelled', 'canceled')
  ),
  appointment_totals as (
    select
      adl.order_detail_id,
      coalesce(
        sum(
          greatest(
            coalesce(adl.estimated_pallets, 0)
              - coalesce(adl.rejected_pallets, 0),
            0
          )
        ) filter (
          where da.confirmed_start is not null
            and da.confirmed_start::date <= current_date
        ),
        0
      )::int as expired_effective_pallets
    from oms.appointment_detail_lines adl
    join oms.delivery_appointments da
      on da.appointment_id = adl.appointment_id
    where coalesce(da.enabled, true) = true
    group by adl.order_detail_id
  )
  select
    ls.source_customer_id,
    coalesce(
      sum(
        case
          when ls.pallet_counts_verified = true
            then coalesce(ls.remaining_pallet_count, 0)
          else
            coalesce(ls.pallet_count, ls.estimated_pallets, 0)
            - coalesce(at.expired_effective_pallets, 0)
        end
      ),
      0
    )::int as inventory_remaining_pallets
  from lot_scope ls
  left join appointment_totals at
    on at.order_detail_id = ls.order_detail_id
  group by ls.source_customer_id
`;

export async function syncSourceToSystem(options = {}) {
  const logger = options.logger ?? ((message) => console.log(message));
  const sourceDatabaseUrl =
    options.sourceDatabaseUrl ??
    process.env.READONLY_DATABASE_URL ??
    process.env.DATABASE_URL;
  const systemDatabaseUrl =
    options.systemDatabaseUrl ?? process.env.SYSTEM_DATABASE_URL;

  if (!sourceDatabaseUrl) {
    throw new Error("READONLY_DATABASE_URL or DATABASE_URL is not configured.");
  }

  if (!systemDatabaseUrl) {
    throw new Error("SYSTEM_DATABASE_URL is not configured.");
  }

  const sourceClient = new Client({
    connectionString: sourceDatabaseUrl,
    ssl: { rejectUnauthorized: true },
  });
  const systemClient = new Client({
    connectionString: systemDatabaseUrl,
    ssl: { rejectUnauthorized: true },
  });
  const startedAt = new Date();
  let hasSyncLock = false;

  await sourceClient.connect();
  await systemClient.connect();

  try {
    const lockResult = await systemClient.query(
      "select pg_try_advisory_lock(20260615, 1) as locked",
    );
    if (!lockResult.rows[0]?.locked) {
      const error = new Error("SYNC_ALREADY_RUNNING");
      error.code = "SYNC_ALREADY_RUNNING";
      throw error;
    }
    hasSyncLock = true;

    await sourceClient.query("BEGIN READ ONLY");
    await systemClient.query("BEGIN");
    await ensureSystemSchema(systemClient);

    logger("Reading source orders...");
    const orderResult = await sourceClient.query(orderQuery);
    const sourceRows = orderResult.rows;
    logger(`Read ${sourceRows.length} source orders.`);

    const appointmentsByOrderId = new Map();
    const warehouseDetailPayload = [];
    const warehouseAppointmentPayload = [];
    const orderIds = sourceRows.map((row) => Number(row.source_order_id));
    const chunkSize = 250;

    logger("Reading source appointments and warehouse details...");
    for (let index = 0; index < orderIds.length; index += chunkSize) {
      const chunk = orderIds.slice(index, index + chunkSize);
      const appointmentResult = await sourceClient.query(appointmentQuery, [chunk]);
      mergeAppointments(appointmentsByOrderId, appointmentResult.rows);

      const warehouseDetailResult = await sourceClient.query(
        warehouseDetailQuery,
        [chunk],
      );
      warehouseDetailPayload.push(...warehouseDetailResult.rows);

      const warehouseAppointmentResult = await sourceClient.query(
        warehouseAppointmentQuery,
        [chunk],
      );
      warehouseAppointmentPayload.push(...warehouseAppointmentResult.rows);

      logger(
        `Read detail data for ${Math.min(
          index + chunk.length,
          orderIds.length,
        )}/${orderIds.length} orders.`,
      );
    }
    const customerMap = new Map();

    for (const row of sourceRows) {
      if (!row.source_customer_id) continue;
      customerMap.set(row.source_customer_id, {
        id: row.source_customer_id,
        code: row.customer_code,
        name: row.customer_name,
        inventoryRemainingPallets: 0,
      });
    }

    logger("Reading source inventory summary...");
    const inventorySummaryResult = await sourceClient.query(inventorySummaryQuery);
    for (const row of inventorySummaryResult.rows) {
      const customer = customerMap.get(row.source_customer_id);
      if (!customer) continue;
      customer.inventoryRemainingPallets = Number(
        row.inventory_remaining_pallets ?? 0,
      );
    }

    await systemClient.query(
      "update public.portal_customers set source_active = false",
    );
    await systemClient.query(
      "update public.portal_containers set source_active = false",
    );
    await systemClient.query(
      "update public.portal_delivery_appointments set source_active = false",
    );
    await systemClient.query(
      "update public.portal_warehouse_details set source_active = false",
    );
    await systemClient.query(
      "update public.portal_warehouse_appointments set source_active = false where not portal_created",
    );

    logger("Writing customers into system database...");
    await upsertCustomers(systemClient, [...customerMap.values()]);

    logger("Writing source orders into system database...");
    const syncedOrderIds = sourceRows.map((row) => row.source_order_id);
    await upsertContainers(systemClient, sourceRows);

    let appointmentCount = 0;
    logger("Writing appointments into system database...");
    const appointmentPayload = [];
    for (const row of sourceRows) {
      const appointments = appointmentsByOrderId.get(row.source_order_id) ?? [];

      for (const appointment of appointments) {
        appointmentPayload.push({
          source_order_id: row.source_order_id,
          source_appointment_id: appointment.source_appointment_id,
          source_warehouse_point: appointment.warehouse_point,
          source_isa_number: appointment.reference_number,
          source_delivery_time: appointment.delivery_time,
          source_pallet_count: appointment.pallet_count,
        });
        appointmentCount += 1;
      }
    }
    await upsertAppointments(systemClient, appointmentPayload);

    applyWarehousePointFallbacks(
      warehouseDetailPayload,
      warehouseAppointmentPayload,
    );

    logger("Detecting source warehouse changes...");
    await recordWarehouseDetailChangeEvents(
      systemClient,
      warehouseDetailPayload,
    );

    logger("Writing warehouse details into system database...");
    await upsertWarehouseDetails(systemClient, warehouseDetailPayload);

    logger("Detecting source appointment changes...");
    await recordWarehouseAppointmentChangeEvents(
      systemClient,
      warehouseAppointmentPayload,
    );

    logger("Writing warehouse appointments into system database...");
    await upsertWarehouseAppointments(systemClient, warehouseAppointmentPayload);

    await migrateLocalPasswords(systemClient);

    await systemClient.query(
      `
        insert into public.portal_sync_runs (
          started_at,
          finished_at,
          status,
          customer_count,
          container_count,
          appointment_count
        )
        values ($1, clock_timestamp(), 'success', $2, $3, $4)
      `,
      [startedAt, customerMap.size, sourceRows.length, appointmentCount],
    );

    await systemClient.query("COMMIT");
    await sourceClient.query("ROLLBACK");

    const summary = {
      status: "success",
      customers: customerMap.size,
      containers: sourceRows.length,
      appointments: appointmentCount,
      warehouseDetails: warehouseDetailPayload.length,
      warehouseAppointments: warehouseAppointmentPayload.length,
    };

    logger(JSON.stringify(summary, null, 2));
    return summary;
  } catch (error) {
    await systemClient.query("ROLLBACK").catch(() => undefined);
    await sourceClient.query("ROLLBACK").catch(() => undefined);
    if (error?.code !== "SYNC_ALREADY_RUNNING") {
      await recordSyncFailure(systemClient, startedAt, error).catch(
        () => undefined,
      );
    }
    throw error;
  } finally {
    if (hasSyncLock) {
      await systemClient
        .query("select pg_advisory_unlock(20260615, 1)")
        .catch(() => undefined);
    }
    await sourceClient.end().catch(() => undefined);
    await systemClient.end().catch(() => undefined);
  }
}

async function recordSyncFailure(client, startedAt, error) {
  await ensureSystemSchema(client);
  await client.query(
    `
      insert into public.portal_sync_runs (
        started_at,
        finished_at,
        status,
        customer_count,
        container_count,
        appointment_count,
        message
      )
      values ($1, clock_timestamp(), 'error', 0, 0, 0, left($2, 2000))
    `,
    [startedAt, error instanceof Error ? error.message : String(error)],
  );
}

async function ensureSystemSchema(client) {
  await client.query(`
    create table if not exists public.portal_customers (
      source_customer_id text primary key,
      code text unique,
      name text not null,
      balance_due_usd numeric(12, 2) not null default 0,
      inventory_remaining_pallets integer not null default 0,
      show_appointment_number boolean not null default true,
      show_delivery_date boolean not null default true,
      show_effective_pallets boolean not null default true,
      show_pod boolean not null default true,
      show_bol boolean not null default true,
      show_source_change_notifications boolean not null default true,
      reveal_delivery_details_after_pickup boolean not null default false,
      delivery_details_reveal_rule text not null default 'actual_pallets',
      source_active boolean not null default true,
      synced_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );

    create table if not exists public.portal_containers (
      source_order_id text primary key,
      container_number text not null,
      source_customer_id text references public.portal_customers(source_customer_id),
      source_order_date date,
      source_eta_date date,
      source_lfd_date date,
      source_pickup_date date,
      source_unload_date date,
      source_operation_mode text,
      source_destination text,
      source_warehouse_points text,
      source_active boolean not null default true,
      manual_order_date date,
      manual_eta_date date,
      manual_lfd_date date,
      manual_pickup_date date,
      manual_order_date_override boolean not null default false,
      manual_eta_date_override boolean not null default false,
      manual_lfd_date_override boolean not null default false,
      manual_pickup_date_override boolean not null default false,
      manual_operation_mode text,
      manual_destination text,
      manual_warehouse_points text,
      manual_extra_charge_responsibility text,
      synced_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );

    create table if not exists public.portal_delivery_appointments (
      source_order_id text not null references public.portal_containers(source_order_id) on delete cascade,
      source_appointment_id text not null,
      source_warehouse_point text,
      source_isa_number text,
      source_delivery_time timestamptz,
      source_pallet_count integer,
      source_active boolean not null default true,
      manual_warehouse_point text,
      manual_isa_number text,
      manual_delivery_time timestamptz,
      manual_pallet_count integer,
      manual_warehouse_point_override boolean not null default false,
      manual_isa_number_override boolean not null default false,
      manual_delivery_time_override boolean not null default false,
      manual_pallet_count_override boolean not null default false,
      synced_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      primary key (source_order_id, source_appointment_id)
    );

    create table if not exists public.portal_warehouse_details (
      source_order_id text not null references public.portal_containers(source_order_id) on delete cascade,
      source_order_detail_id text primary key,
      source_delivery_nature text,
      source_warehouse_point text,
      source_window_period text,
      source_volume numeric,
      source_estimated_pallets integer,
      source_volume_percentage numeric,
      source_warehouse_location text,
      source_actual_pallets integer,
      source_has_actual_pallets boolean not null default false,
      source_remaining_pallets integer,
      source_delivery_progress numeric,
      source_fba text,
      source_notes text,
      source_po text,
      source_active boolean not null default true,
      customer_visible_appointment_line_id text,
      manual_customer_note text,
      manual_window_period text,
      manual_window_period_override boolean not null default false,
      manual_estimated_delivery_date date,
      manual_actual_pallets integer,
      manual_actual_pallets_override boolean not null default false,
      synced_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );

    create table if not exists public.portal_warehouse_appointments (
      source_order_id text not null references public.portal_containers(source_order_id) on delete cascade,
      source_order_detail_id text not null references public.portal_warehouse_details(source_order_detail_id) on delete cascade,
      source_appointment_line_id text not null,
      source_appointment_id text,
      source_appointment_number text,
      source_delivery_date timestamptz,
      source_estimated_pallets integer,
      source_rejected_pallets integer,
      source_effective_pallets integer,
      portal_created boolean not null default false,
      source_active boolean not null default true,
      manual_appointment_number text,
      manual_delivery_date timestamptz,
      manual_effective_pallets integer,
      manual_appointment_number_override boolean not null default false,
      manual_delivery_date_override boolean not null default false,
      manual_effective_pallets_override boolean not null default false,
      synced_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      primary key (source_order_id, source_order_detail_id, source_appointment_line_id)
    );

    create table if not exists public.portal_warehouse_appointment_documents (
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
      uploaded_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      primary key (
        source_order_id,
        source_order_detail_id,
        source_appointment_line_id,
        document_type
      )
    );

    create table if not exists public.portal_container_bills (
      source_order_id text primary key references public.portal_containers(source_order_id) on delete cascade,
      file_name text not null,
      mime_type text not null,
      file_size integer not null,
      file_data bytea not null,
      download_count integer not null default 0,
      last_downloaded_at timestamptz,
      uploaded_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );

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

    create table if not exists public.portal_customer_passwords (
      customer_code_normalized text primary key,
      password_hash text not null,
      updated_at timestamptz not null default now()
    );

    create table if not exists public.portal_sync_runs (
      id bigserial primary key,
      started_at timestamptz not null,
      finished_at timestamptz,
      status text not null,
      customer_count integer not null default 0,
      container_count integer not null default 0,
      appointment_count integer not null default 0,
      message text
    );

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

    create index if not exists portal_containers_customer_idx
      on public.portal_containers(source_customer_id);
    create index if not exists portal_containers_number_idx
      on public.portal_containers(container_number);
    create index if not exists portal_containers_active_idx
      on public.portal_containers(source_active);
    create index if not exists portal_delivery_appointments_order_idx
      on public.portal_delivery_appointments(source_order_id);
    create index if not exists portal_warehouse_details_order_idx
      on public.portal_warehouse_details(source_order_id);
    create index if not exists portal_warehouse_details_active_idx
      on public.portal_warehouse_details(source_active);
    create index if not exists portal_warehouse_appointments_order_idx
      on public.portal_warehouse_appointments(source_order_id);
    create index if not exists portal_warehouse_appointments_detail_idx
      on public.portal_warehouse_appointments(source_order_detail_id);
    create index if not exists portal_warehouse_appointments_active_idx
      on public.portal_warehouse_appointments(source_active);
    create index if not exists portal_warehouse_appointment_documents_order_idx
      on public.portal_warehouse_appointment_documents(source_order_id);
    create index if not exists portal_warehouse_appointment_documents_lookup_idx
      on public.portal_warehouse_appointment_documents(
        source_order_id,
        source_order_detail_id,
        source_appointment_line_id
      );
    create index if not exists portal_container_bills_uploaded_idx
      on public.portal_container_bills(uploaded_at);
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
    create index if not exists portal_container_bill_files_lookup_idx
      on public.portal_container_bill_files(source_order_id, uploaded_at);
    create unique index if not exists portal_container_bill_files_legacy_idx
      on public.portal_container_bill_files(source_order_id)
      where migrated_from_legacy = true;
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

  await client.query(`
    alter table public.portal_customers
      add column if not exists balance_due_usd numeric(12, 2) not null default 0,
      add column if not exists inventory_remaining_pallets integer not null default 0,
      add column if not exists show_appointment_number boolean not null default true,
      add column if not exists show_delivery_date boolean not null default true,
      add column if not exists show_effective_pallets boolean not null default true,
      add column if not exists show_pod boolean not null default true,
      add column if not exists show_bol boolean not null default true,
      add column if not exists show_source_change_notifications boolean not null default true,
      add column if not exists reveal_delivery_details_after_pickup boolean,
      add column if not exists delivery_details_reveal_rule text;

    update public.portal_customers
    set reveal_delivery_details_after_pickup =
      case when upper(btrim(coalesce(code, ''))) = 'RONGYI-OAK' then true else false end
    where reveal_delivery_details_after_pickup is null;

    alter table public.portal_customers
      alter column reveal_delivery_details_after_pickup set default false,
      alter column reveal_delivery_details_after_pickup set not null;

    update public.portal_customers
    set delivery_details_reveal_rule =
      case
        when reveal_delivery_details_after_pickup then 'source_pickup'
        else 'actual_pallets'
      end
    where delivery_details_reveal_rule is null
       or delivery_details_reveal_rule not in (
         'source_pickup',
         'source_unload',
         'actual_pallets',
         'always'
       );

    alter table public.portal_customers
      alter column delivery_details_reveal_rule set default 'actual_pallets',
      alter column delivery_details_reveal_rule set not null;
  `);

  await client.query(`
    alter table public.portal_containers
      add column if not exists manual_order_date_override boolean not null default false,
      add column if not exists manual_eta_date_override boolean not null default false,
      add column if not exists manual_lfd_date_override boolean not null default false,
      add column if not exists manual_pickup_date_override boolean not null default false,
      add column if not exists manual_extra_charge_responsibility text,
      add column if not exists source_unload_date date;
  `);

  await client.query(`
    alter table public.portal_delivery_appointments
      add column if not exists manual_warehouse_point_override boolean not null default false,
      add column if not exists manual_isa_number_override boolean not null default false,
      add column if not exists manual_delivery_time_override boolean not null default false,
      add column if not exists manual_pallet_count_override boolean not null default false,
      add column if not exists source_active boolean not null default true;
  `);

  await client.query(`
    alter table public.portal_warehouse_appointments
      add column if not exists portal_created boolean not null default false,
      add column if not exists manual_appointment_number_override boolean not null default false,
      add column if not exists manual_delivery_date_override boolean not null default false,
      add column if not exists manual_effective_pallets_override boolean not null default false,
      add column if not exists source_active boolean not null default true;
  `);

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

  await client.query(`
    alter table public.portal_warehouse_details
      add column if not exists manual_actual_pallets integer,
      add column if not exists manual_actual_pallets_override boolean not null default false,
      add column if not exists source_has_actual_pallets boolean not null default false,
      add column if not exists source_window_period text,
      add column if not exists customer_visible_appointment_line_id text,
      add column if not exists manual_customer_note text,
      add column if not exists manual_window_period text,
      add column if not exists manual_window_period_override boolean not null default false,
      add column if not exists manual_estimated_delivery_date date,
      add column if not exists source_active boolean not null default true;
  `);
}

function groupAppointments(appointments) {
  const grouped = new Map();
  mergeAppointments(grouped, appointments);
  return grouped;
}

function mergeAppointments(grouped, appointments) {
  for (const appointment of appointments) {
    if (!grouped.has(appointment.source_order_id)) {
      grouped.set(appointment.source_order_id, []);
    }
    grouped.get(appointment.source_order_id).push(appointment);
  }
}

async function upsertCustomers(client, customers) {
  if (!customers.length) return;

  await client.query(
    `
      insert into public.portal_customers (
        source_customer_id,
        code,
        name,
        inventory_remaining_pallets,
        source_active,
        synced_at,
        updated_at
      )
      select
        source_customer_id,
        code,
        name,
        inventory_remaining_pallets,
        true,
        now(),
        now()
      from jsonb_to_recordset($1::jsonb) as customer(
        source_customer_id text,
        code text,
        name text,
        inventory_remaining_pallets integer
      )
      on conflict (source_customer_id)
      do update set
        code = excluded.code,
        name = excluded.name,
        inventory_remaining_pallets = excluded.inventory_remaining_pallets,
        source_active = true,
        synced_at = now(),
        updated_at = now()
    `,
    [JSON.stringify(
      customers.map(({ id, code, name, inventoryRemainingPallets }) => ({
        source_customer_id: id,
        code,
        name,
        inventory_remaining_pallets: Number(inventoryRemainingPallets ?? 0),
      })),
    )],
  );
}

function applyWarehousePointFallbacks(details, appointments) {
  const pointByDetailId = new Map();

  for (const appointment of appointments) {
    const detailId = appointment.source_order_detail_id;
    const warehousePoint = normalizeWarehousePoint(appointment.warehouse_point);
    if (!detailId || !warehousePoint || pointByDetailId.has(detailId)) continue;
    pointByDetailId.set(detailId, warehousePoint);
  }

  for (const detail of details) {
    const fallbackPoint = pointByDetailId.get(detail.source_order_detail_id);
    if (!fallbackPoint) continue;

    const currentPoint = normalizeWarehousePoint(detail.warehouse_point);
    if (!currentPoint || currentPoint === "未设置仓点") {
      detail.warehouse_point = fallbackPoint;
    }
  }
}

function normalizeWarehousePoint(value) {
  const normalized = typeof value === "string" ? value.trim() : "";
  return normalized || null;
}

async function upsertContainers(client, containers) {
  for (const chunk of chunks(containers, 1000)) {
    await client.query(
      `
        insert into public.portal_containers (
          source_order_id,
          container_number,
          source_customer_id,
          source_order_date,
          source_eta_date,
          source_lfd_date,
          source_pickup_date,
          source_unload_date,
          source_operation_mode,
          source_destination,
          source_warehouse_points,
          source_active,
          synced_at,
          updated_at
        )
        select
          source_order_id,
          container_number,
          source_customer_id,
          order_date::date,
          eta_date::date,
          lfd_date::date,
          pickup_date::date,
          unload_date::date,
          operation_mode,
          destination,
          warehouse_points,
          true,
          now(),
          now()
        from jsonb_to_recordset($1::jsonb) as container(
          source_order_id text,
          container_number text,
          source_customer_id text,
          order_date text,
          eta_date text,
          lfd_date text,
          pickup_date text,
          unload_date text,
          operation_mode text,
          destination text,
          warehouse_points text
        )
        on conflict (source_order_id)
        do update set
          container_number = excluded.container_number,
          source_customer_id = excluded.source_customer_id,
          source_order_date = excluded.source_order_date,
          source_eta_date = excluded.source_eta_date,
          source_lfd_date = excluded.source_lfd_date,
          source_pickup_date = excluded.source_pickup_date,
          source_unload_date = excluded.source_unload_date,
          source_operation_mode = excluded.source_operation_mode,
          source_destination = excluded.source_destination,
          source_warehouse_points = excluded.source_warehouse_points,
          source_active = true,
          synced_at = now(),
          updated_at = now()
      `,
      [JSON.stringify(chunk)],
    );
  }
}

async function upsertAppointments(client, appointments) {
  for (const chunk of chunks(appointments, 2000)) {
    await client.query(
      `
        insert into public.portal_delivery_appointments (
          source_order_id,
          source_appointment_id,
          source_warehouse_point,
          source_isa_number,
          source_delivery_time,
          source_pallet_count,
          source_active,
          synced_at,
          updated_at
        )
        select
          source_order_id,
          source_appointment_id,
          source_warehouse_point,
          source_isa_number,
          source_delivery_time::timestamptz,
          source_pallet_count,
          true,
          now(),
          now()
        from jsonb_to_recordset($1::jsonb) as appointment(
          source_order_id text,
          source_appointment_id text,
          source_warehouse_point text,
          source_isa_number text,
          source_delivery_time text,
          source_pallet_count integer
        )
        on conflict (source_order_id, source_appointment_id)
        do update set
          source_warehouse_point = excluded.source_warehouse_point,
          source_isa_number = excluded.source_isa_number,
          source_delivery_time = excluded.source_delivery_time,
          source_pallet_count = excluded.source_pallet_count,
          source_active = true,
          synced_at = now(),
          updated_at = now()
      `,
      [JSON.stringify(chunk)],
    );
  }
}

async function upsertWarehouseDetails(client, details) {
  for (const chunk of chunks(details, 2000)) {
    await client.query(
      `
        insert into public.portal_warehouse_details (
          source_order_id,
          source_order_detail_id,
          source_delivery_nature,
          source_warehouse_point,
          source_window_period,
          source_volume,
          source_estimated_pallets,
          source_volume_percentage,
          source_warehouse_location,
          source_actual_pallets,
          source_has_actual_pallets,
          source_remaining_pallets,
          source_delivery_progress,
          source_fba,
          source_notes,
          source_po,
          source_active,
          synced_at,
          updated_at
        )
        select
          source_order_id,
          source_order_detail_id,
          delivery_nature,
          warehouse_point,
          window_period,
          volume::numeric,
          estimated_pallets,
          volume_percentage::numeric,
          warehouse_location,
          actual_pallets,
          has_actual_pallets,
          remaining_pallets,
          delivery_progress::numeric,
          fba,
          notes,
          po,
          true,
          now(),
          now()
        from jsonb_to_recordset($1::jsonb) as detail(
          source_order_id text,
          source_order_detail_id text,
          delivery_nature text,
          warehouse_point text,
          window_period text,
          volume text,
          estimated_pallets integer,
          volume_percentage text,
          warehouse_location text,
          actual_pallets integer,
          has_actual_pallets boolean,
          remaining_pallets integer,
          delivery_progress text,
          fba text,
          notes text,
          po text
        )
        on conflict (source_order_detail_id)
        do update set
          source_order_id = excluded.source_order_id,
          source_delivery_nature = excluded.source_delivery_nature,
          source_warehouse_point = excluded.source_warehouse_point,
          source_window_period = excluded.source_window_period,
          source_volume = excluded.source_volume,
          source_estimated_pallets = excluded.source_estimated_pallets,
          source_volume_percentage = excluded.source_volume_percentage,
          source_warehouse_location = excluded.source_warehouse_location,
          source_actual_pallets = excluded.source_actual_pallets,
          source_has_actual_pallets = excluded.source_has_actual_pallets,
          source_remaining_pallets = excluded.source_remaining_pallets,
          source_delivery_progress = excluded.source_delivery_progress,
          source_fba = excluded.source_fba,
          source_notes = excluded.source_notes,
          source_po = excluded.source_po,
          source_active = true,
          synced_at = now(),
          updated_at = now()
      `,
      [JSON.stringify(chunk)],
    );
  }
}

async function recordWarehouseDetailChangeEvents(client, details) {
  for (const chunk of chunks(details, 2000)) {
    await client.query(
      `
        with incoming as (
          select *
          from jsonb_to_recordset($1::jsonb) as detail(
            source_order_id text,
            source_order_detail_id text,
            delivery_nature text,
            warehouse_point text,
            notes text
          )
        ),
        changed as (
          select
            current.source_order_id,
            current.source_order_detail_id,
            null::text as source_appointment_line_id,
            null::text as source_appointment_id,
            incoming.warehouse_point,
            'warehousePoint'::text as field_name,
            case
              when incoming.delivery_nature = '转仓' then '转仓仓点'
              else '送仓地点'
            end::text as field_label,
            current.source_warehouse_point::text as old_value,
            incoming.warehouse_point::text as new_value,
            'updated'::text as change_type
          from incoming
          join public.portal_warehouse_details current
            on current.source_order_detail_id = incoming.source_order_detail_id
          where current.source_warehouse_point is distinct from incoming.warehouse_point

          union all

          select
            current.source_order_id,
            current.source_order_detail_id,
            null::text,
            null::text,
            incoming.warehouse_point,
            'deliveryNature'::text,
            '送仓性质'::text,
            current.source_delivery_nature::text,
            incoming.delivery_nature::text,
            'updated'::text
          from incoming
          join public.portal_warehouse_details current
            on current.source_order_detail_id = incoming.source_order_detail_id
          where current.source_warehouse_point is not distinct from incoming.warehouse_point
            and current.source_delivery_nature is distinct from incoming.delivery_nature

          union all

          select
            current.source_order_id,
            current.source_order_detail_id,
            null::text,
            null::text,
            incoming.warehouse_point,
            'transferNote'::text,
            '转仓信息'::text,
            current.source_notes::text,
            incoming.notes::text,
            'updated'::text
          from incoming
          join public.portal_warehouse_details current
            on current.source_order_detail_id = incoming.source_order_detail_id
          where current.source_warehouse_point is not distinct from incoming.warehouse_point
            and current.source_delivery_nature is not distinct from incoming.delivery_nature
            and incoming.delivery_nature = '转仓'
            and current.source_notes is distinct from incoming.notes
        )
        insert into public.portal_source_change_events (
          source_order_id,
          source_order_detail_id,
          source_appointment_line_id,
          source_appointment_id,
          warehouse_point,
          field_name,
          field_label,
          old_value,
          new_value,
          change_type,
          created_at,
          updated_at
        )
        select
          source_order_id,
          source_order_detail_id,
          source_appointment_line_id,
          source_appointment_id,
          warehouse_point,
          field_name,
          field_label,
          old_value,
          new_value,
          change_type,
          now(),
          now()
        from changed
        on conflict do nothing
      `,
      [JSON.stringify(chunk)],
    );
  }
}

async function upsertWarehouseAppointments(client, appointments) {
  for (const chunk of chunks(appointments, 2000)) {
    await client.query(
      `
        insert into public.portal_warehouse_appointments (
          source_order_id,
          source_order_detail_id,
          source_appointment_line_id,
          source_appointment_id,
          source_appointment_number,
          source_delivery_date,
          source_estimated_pallets,
          source_rejected_pallets,
          source_effective_pallets,
          source_active,
          synced_at,
          updated_at
        )
        select
          source_order_id,
          source_order_detail_id,
          source_appointment_line_id,
          source_appointment_id,
          appointment_number,
          delivery_date::timestamptz,
          estimated_pallets,
          rejected_pallets,
          effective_pallets,
          true,
          now(),
          now()
        from jsonb_to_recordset($1::jsonb) as appointment(
          source_order_id text,
          source_order_detail_id text,
          source_appointment_line_id text,
          source_appointment_id text,
          appointment_number text,
          delivery_date text,
          estimated_pallets integer,
          rejected_pallets integer,
          effective_pallets integer
        )
        on conflict (source_order_id, source_order_detail_id, source_appointment_line_id)
        do update set
          source_appointment_id = excluded.source_appointment_id,
          source_appointment_number = excluded.source_appointment_number,
          source_delivery_date = excluded.source_delivery_date,
          source_estimated_pallets = excluded.source_estimated_pallets,
          source_rejected_pallets = excluded.source_rejected_pallets,
          source_effective_pallets = excluded.source_effective_pallets,
          source_active = true,
          synced_at = now(),
          updated_at = now()
      `,
      [JSON.stringify(chunk)],
    );
  }
}

async function recordWarehouseAppointmentChangeEvents(client, appointments) {
  for (const chunk of chunks(appointments, 2000)) {
    await client.query(
      `
        with incoming as (
          select *
          from jsonb_to_recordset($1::jsonb) as appointment(
            source_order_id text,
            source_order_detail_id text,
            source_appointment_line_id text,
            source_appointment_id text,
            warehouse_point text,
            appointment_number text,
            delivery_date text
          )
        ),
        changed as (
          select
            current.source_order_id,
            current.source_order_detail_id,
            current.source_appointment_line_id,
            incoming.source_appointment_id,
            incoming.warehouse_point,
            'appointmentNumber'::text as field_name,
            'ISA号码'::text as field_label,
            current.source_appointment_number::text as old_value,
            incoming.appointment_number::text as new_value,
            'updated'::text as change_type
          from incoming
          join public.portal_warehouse_appointments current
            on current.source_order_id = incoming.source_order_id
           and current.source_order_detail_id = incoming.source_order_detail_id
           and current.source_appointment_line_id = incoming.source_appointment_line_id
          where current.source_appointment_number is distinct from incoming.appointment_number

          union all

          select
            current.source_order_id,
            current.source_order_detail_id,
            current.source_appointment_line_id,
            incoming.source_appointment_id,
            incoming.warehouse_point,
            'deliveryDate'::text as field_name,
            '送仓日'::text as field_label,
            current.source_delivery_date::date::text as old_value,
            incoming.delivery_date::timestamptz::date::text as new_value,
            'updated'::text as change_type
          from incoming
          join public.portal_warehouse_appointments current
            on current.source_order_id = incoming.source_order_id
           and current.source_order_detail_id = incoming.source_order_detail_id
           and current.source_appointment_line_id = incoming.source_appointment_line_id
          where current.source_delivery_date::date is distinct from incoming.delivery_date::timestamptz::date
        )
        insert into public.portal_source_change_events (
          source_order_id,
          source_order_detail_id,
          source_appointment_line_id,
          source_appointment_id,
          warehouse_point,
          field_name,
          field_label,
          old_value,
          new_value,
          change_type,
          created_at,
          updated_at
        )
        select
          source_order_id,
          source_order_detail_id,
          source_appointment_line_id,
          source_appointment_id,
          warehouse_point,
          field_name,
          field_label,
          old_value,
          new_value,
          change_type,
          now(),
          now()
        from changed
        on conflict do nothing
      `,
      [JSON.stringify(chunk)],
    );
  }
}

function chunks(items, size) {
  const result = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

async function migrateLocalPasswords(client) {
  try {
    const passwordPath = path.join(
      process.cwd(),
      "data",
      "customer-passwords.json",
    );
    const passwordJson = JSON.parse(await readFile(passwordPath, "utf8"));

    for (const [customerCodeNormalized, passwordHash] of Object.entries(
      passwordJson,
    )) {
      if (!customerCodeNormalized || !passwordHash) continue;
      await client.query(
        `
          insert into public.portal_customer_passwords (
            customer_code_normalized,
            password_hash,
            updated_at
          )
          values ($1, $2, now())
          on conflict (customer_code_normalized)
          do nothing
        `,
        [customerCodeNormalized, passwordHash],
      );
    }
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
}
