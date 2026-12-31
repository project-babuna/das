import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/adminAuth";
import { cloudinary, isCloudinaryConfigured } from "@/lib/cloudinary";
import { isMissingFreeClarityColumn } from "@/lib/freeClarityStorage";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabaseAdmin";
import { metaAdIds } from "@/src/lib/marketing-attribution";

export const dynamic = "force-dynamic";

const EXPORT_LIMIT = 5000;
const EMAIL_TYPES = new Set(["payment_success", "payment_reminder_12h"]);

const resources = {
  free_clarity: {
    table: "leads",
    searchFields: ["name", "email", "phone", "role"],
    sortFields: new Set(["created_at", "name", "profession", "verified_at"]),
    exportFields: [
      ["name", "Name"],
      ["email", "Email"],
      ["mobile", "Mobile"],
      ["profession", "Profession"],
      ["created_at", "Registered At"],
      ["session_at", "Session Starts At"],
      ["verified_at", "Mobile Verified At"],
      ["utm_campaign", "UTM Campaign"],
      ["campaign_id", "Meta Campaign ID"],
      ["adset_id", "Meta Ad Set ID"],
      ["ad_id", "Meta Ad ID"],
    ],
  },
  leads: {
    table: "leads",
    searchFields: ["name", "email", "phone"],
    sortFields: new Set(["created_at", "name", "status", "payment_status", "interest"]),
    exportFields: [
      ["id", "Lead ID"],
      ["name", "Name"],
      ["email", "Email"],
      ["phone", "Phone"],
      ["role", "Profile"],
      ["interest", "Program"],
      ["status", "Lead Status"],
      ["payment_status", "Payment Status"],
      ["message", "Message"],
      ["source_page", "Source Page"],
      ["utm_source", "UTM Source"],
      ["utm_medium", "UTM Medium"],
      ["utm_campaign", "UTM Campaign"],
      ["created_at", "Created At"],
    ],
  },
  payments: {
    table: "payments",
    searchFields: ["razorpay_order_id", "razorpay_payment_id"],
    sortFields: new Set(["created_at", "amount", "status", "program_id"]),
    exportFields: [
      ["id", "Payment ID"],
      ["lead_id", "Lead ID"],
      ["lead_name", "Customer Name"],
      ["lead_email", "Customer Email"],
      ["lead_phone", "Customer Phone"],
      ["program_id", "Program"],
      ["amount", "Amount (paise)"],
      ["currency", "Currency"],
      ["status", "Status"],
      ["razorpay_order_id", "Razorpay Order ID"],
      ["razorpay_payment_id", "Razorpay Payment ID"],
      ["error_code", "Error Code"],
      ["error_description", "Error Description"],
      ["created_at", "Created At"],
      ["updated_at", "Updated At"],
    ],
  },
  queries: {
    table: "queries",
    searchFields: ["name", "email", "phone", "question"],
    sortFields: new Set(["created_at", "name", "status", "help_category"]),
    exportFields: [
      ["id", "Query ID"],
      ["name", "Name"],
      ["email", "Email"],
      ["phone", "Phone"],
      ["help_category", "Category"],
      ["status", "Status"],
      ["question", "Message"],
      ["source_page", "Source Page"],
      ["created_at", "Created At"],
    ],
  },
  mentors: {
    table: "mentor_applications",
    searchFields: ["full_name_role", "email", "linkedin_profile", "founder_thoughts"],
    sortFields: new Set(["created_at", "full_name_role", "status", "mentorship_model"]),
    exportFields: [
      ["id", "Application ID"],
      ["full_name_role", "Full Name & Current Role"],
      ["email", "Email"],
      ["linkedin_profile", "LinkedIn Profile"],
      ["superpowers", "Primary Superpowers"],
      ["other_superpower", "Other Superpower"],
      ["founder_thoughts", "Thoughts on DreamAndScale"],
      ["mentorship_model", "Mentorship Model"],
      ["session_fee", "Hourly / Session Fee"],
      ["time_commitment", "Time Commitment"],
      ["consent", "Consent"],
      ["other_questions", "Other Questions"],
      ["cloudinary_asset_id", "Cloudinary Asset ID"],
      ["cloudinary_public_id", "Cloudinary Public ID"],
      ["headshot_original_name", "Headshot Filename"],
      ["headshot_size_bytes", "Headshot Bytes"],
      ["status", "Status"],
      ["created_at", "Created At"],
    ],
  },
  emails: {
    table: "email_logs",
    searchFields: ["recipient", "subject", "provider_message_id"],
    sortFields: new Set(["created_at", "scheduled_for", "sent_at", "status", "email_type", "program_id"]),
    exportFields: [
      ["id", "Email Log ID"],
      ["lead_id", "Lead ID"],
      ["lead_name", "Customer Name"],
      ["lead_phone", "Customer Phone"],
      ["recipient", "Recipient"],
      ["program_id", "Program"],
      ["email_type", "Email Type"],
      ["subject", "Subject"],
      ["status", "Status"],
      ["provider_message_id", "Resend Email ID"],
      ["scheduled_for", "Scheduled For"],
      ["sent_at", "Sent At"],
      ["error_message", "Error"],
      ["created_at", "Created At"],
      ["updated_at", "Updated At"],
    ],
  },
};

function unauthorized() {
  const response = NextResponse.json({ success: false, message: "Admin login required." }, { status: 401 });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function cleanFilter(value, maxLength = 80) {
  if (typeof value !== "string") return "";
  return value
    .trim()
    .slice(0, maxLength)
    .replace(/[^\p{L}\p{N}\s@._+\-]/gu, "");
}

function clampNumber(value, minimum, maximum, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? Math.min(maximum, Math.max(minimum, parsed)) : fallback;
}

async function getOverview() {
  const count = async (table, column, value) => {
    let query = supabaseAdmin.from(table).select("*", { count: "exact", head: true });
    if (column && value) query = query.eq(column, value);
    const result = await query;
    if (result.error) throw result.error;
    return result.count || 0;
  };

  const optionalCount = async (table, fallback = 0) => {
    try {
      return await count(table);
    } catch (error) {
      console.warn(`Optional admin count unavailable for ${table}:`, error?.message || error);
      return fallback;
    }
  };

  const getFreeClarityCount = async () => {
    const query = () => supabaseAdmin.from("leads").select("id", { count: "exact", head: true });
    let result = await query().eq("is_free_clarity", true);
    if (isMissingFreeClarityColumn(result.error)) {
      result = await query().not("free_clarity_verified_at", "is", null);
    }
    if (isMissingFreeClarityColumn(result.error)) return optionalCount("free_clarity_registrations", null);
    return result.error ? null : result.count;
  };

  const [totalLeads, paidLeads, totalPayments, newQueries, totalMentors, totalEmails, totalFreeClarity] = await Promise.all([
    count("leads"),
    count("leads", "payment_status", "success"),
    count("payments"),
    count("queries", "status", "new"),
    optionalCount("mentor_applications"),
    optionalCount("email_logs"),
    getFreeClarityCount(),
  ]);

  return { totalLeads, paidLeads, totalPayments, newQueries, totalMentors, totalEmails, totalFreeClarity };
}

async function findRelatedLeadIds(search) {
  if (!search) return [];
  const expression = ["name", "email", "phone"]
    .map((field) => `${field}.ilike.%${search}%`)
    .join(",");
  const { data, error } = await supabaseAdmin.from("leads").select("id").or(expression).limit(200);
  if (error) throw error;
  return (data || []).map((row) => row.id).filter(Boolean);
}

function applyFilters(query, resource, params, paymentLeadIds, legacySchema, useVerifiedColumn) {
  const config = resources[resource];
  const search = cleanFilter(params.get("search"), 120);
  const status = cleanFilter(params.get("status"));
  const program = cleanFilter(params.get("program"));
  const paymentStatus = cleanFilter(params.get("paymentStatus"));
  const category = cleanFilter(params.get("category"));
  const emailType = cleanFilter(params.get("emailType"));
  const dateFrom = cleanFilter(params.get("dateFrom"), 10);
  const dateTo = cleanFilter(params.get("dateTo"), 10);

  if (search) {
    const fields = legacySchema && resource === "free_clarity"
      ? ["name", "email", "mobile", "profession"]
      : config.searchFields;
    const expressions = fields.map((field) => `${field}.ilike.%${search}%`);
    if (["payments", "emails"].includes(resource) && paymentLeadIds.length) {
      expressions.push(`lead_id.in.(${paymentLeadIds.join(",")})`);
    }
    query = query.or(expressions.join(","));
  }

  if (status && status !== "all" && resource !== "free_clarity") query = query.eq("status", status);
  const filterFreeClarity = (query, isFree) => useVerifiedColumn
    ? isFree ? query.not("free_clarity_verified_at", "is", null) : query.is("free_clarity_verified_at", null)
    : query.eq("is_free_clarity", isFree);
  if (resource === "free_clarity" || (resource === "leads" && program === "free_clarity")) {
    if (!legacySchema) query = filterFreeClarity(query, true);
  } else if (program && program !== "all" && resource === "leads") {
    query = query.eq("interest", program);
    if (!legacySchema) query = filterFreeClarity(query, false);
  }
  if (program && program !== "all" && resource === "payments") query = query.eq("program_id", program);
  if (program && program !== "all" && resource === "emails") query = query.eq("program_id", program);
  if (paymentStatus && paymentStatus !== "all" && resource === "leads") {
    if (paymentStatus === "not_required") {
      if (!legacySchema) query = filterFreeClarity(query, true);
    } else {
      query = query.eq("payment_status", paymentStatus);
      if (!legacySchema) query = filterFreeClarity(query, false);
    }
  }
  if (category && category !== "all" && resource === "queries") {
    query = query.eq("help_category", category);
  }
  if (emailType && EMAIL_TYPES.has(emailType) && resource === "emails") {
    query = query.eq("email_type", emailType);
  }
  const dateOffset = resource === "free_clarity" ? "+05:30" : "Z";
  const from = Date.parse(`${dateFrom}T00:00:00.000${dateOffset}`);
  const to = Date.parse(`${dateTo}T00:00:00.000${dateOffset}`);
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateFrom) && Number.isFinite(from)) {
    query = query.gte("created_at", new Date(from).toISOString());
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateTo) && Number.isFinite(to)) {
    // Use the next midnight as an exclusive bound, including sub-millisecond timestamps.
    query = query.lt("created_at", new Date(to + 24 * 60 * 60 * 1000).toISOString());
  }

  return query;
}

function sanitizeRow(resource, row) {
  if (resource === "free_clarity") {
    return {
      name: row.name,
      email: row.email,
      mobile: row.phone ?? row.mobile,
      profession: row.role ?? row.profession,
      created_at: row.created_at,
      session_at: row.free_clarity_session_at,
      verified_at: row.free_clarity_verified_at ?? row.verified_at,
      utm_campaign: row.utm_campaign,
      ...metaAdIds(row.free_clarity_attribution),
    };
  }

  if (resource === "leads") {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      role: row.role,
      interest: (row.is_free_clarity || row.free_clarity_verified_at) ? "free_clarity" : row.interest,
      message: row.message,
      source_page: row.source_page,
      utm_source: row.utm_source,
      utm_medium: row.utm_medium,
      utm_campaign: row.utm_campaign,
      status: row.status,
      payment_status: (row.is_free_clarity || row.free_clarity_verified_at) ? "not_required" : row.payment_status,
      created_at: row.created_at,
    };
  }

  if (resource === "payments") {
    return {
      id: row.id,
      lead_id: row.lead_id,
      lead_name: row.lead_name,
      lead_email: row.lead_email,
      lead_phone: row.lead_phone,
      program_id: row.program_id,
      amount: row.amount,
      currency: row.currency,
      status: row.status,
      razorpay_order_id: row.razorpay_order_id,
      razorpay_payment_id: row.razorpay_payment_id,
      error_code: row.error_code,
      error_description: row.error_description,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  if (resource === "emails") {
    return {
      id: row.id,
      lead_id: row.lead_id,
      lead_name: row.lead_name,
      lead_phone: row.lead_phone,
      recipient: row.recipient,
      program_id: row.program_id,
      email_type: row.email_type,
      subject: row.subject,
      status: row.status,
      provider_message_id: row.provider_message_id,
      scheduled_for: row.scheduled_for,
      sent_at: row.sent_at,
      last_event_at: row.last_event_at,
      error_message: row.error_message,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  if (resource === "mentors") {
    return {
      id: row.id,
      full_name_role: row.full_name_role,
      email: row.email,
      linkedin_profile: row.linkedin_profile,
      superpowers: row.superpowers,
      other_superpower: row.other_superpower,
      founder_thoughts: row.founder_thoughts,
      mentorship_model: row.mentorship_model,
      session_fee: row.session_fee,
      time_commitment: row.time_commitment,
      consent: row.consent,
      other_questions: row.other_questions,
      cloudinary_asset_id: row.cloudinary_asset_id,
      cloudinary_public_id: row.cloudinary_public_id,
      cloudinary_version: row.cloudinary_version,
      cloudinary_format: row.cloudinary_format,
      headshot_original_name: row.headshot_original_name,
      headshot_size_bytes: row.headshot_size_bytes,
      headshot_width: row.headshot_width,
      headshot_height: row.headshot_height,
      headshot_preview_url: row.headshot_preview_url,
      headshot_download_url: row.headshot_download_url,
      status: row.status,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    help_category: row.help_category,
    question: row.question,
    source_page: row.source_page,
    status: row.status,
    created_at: row.created_at,
  };
}

function attachMentorHeadshots(rows) {
  if (!isCloudinaryConfigured()) return rows;
  const expiresAt = Math.floor(Date.now() / 1000) + 300;

  return rows.map((row) => ({
    ...row,
    headshot_preview_url: cloudinary.utils.private_download_url(
      row.cloudinary_public_id,
      row.cloudinary_format,
      { resource_type: "image", type: "authenticated", expires_at: expiresAt, attachment: false }
    ),
    headshot_download_url: cloudinary.utils.private_download_url(
      row.cloudinary_public_id,
      row.cloudinary_format,
      { resource_type: "image", type: "authenticated", expires_at: expiresAt, attachment: true }
    ),
  }));
}

async function attachLeadDetails(rows) {
  const leadIds = [...new Set(rows.map((row) => row.lead_id).filter(Boolean))];
  if (!leadIds.length) return rows;

  const { data, error } = await supabaseAdmin
    .from("leads")
    .select("id,name,email,phone")
    .in("id", leadIds);
  if (error) throw error;

  const leads = new Map((data || []).map((lead) => [lead.id, lead]));
  return rows.map((row) => ({
    ...row,
    lead_name: leads.get(row.lead_id)?.name || "",
    lead_email: leads.get(row.lead_id)?.email || "",
    lead_phone: leads.get(row.lead_id)?.phone || "",
  }));
}

async function getRows(resource, params, isExport, legacySchema = false, useVerifiedColumn = false) {
  const config = resources[resource];
  const search = cleanFilter(params.get("search"), 120);
  const paymentLeadIds = ["payments", "emails"].includes(resource)
    ? await findRelatedLeadIds(search)
    : [];
  const page = clampNumber(params.get("page"), 1, 100000, 1);
  const pageSize = clampNumber(params.get("pageSize"), 10, 100, 25);
  const sortByParam = cleanFilter(params.get("sortBy"));
  const sortBy = config.sortFields.has(sortByParam) ? sortByParam : "created_at";
  const ascending = params.get("sortDir") === "asc";

  if (legacySchema && resource === "leads" &&
      (params.get("program") === "free_clarity" || params.get("paymentStatus") === "not_required")) {
    return { rows: [], total: 0, page, pageSize, sortBy, sortDir: ascending ? "asc" : "desc" };
  }

  const table = legacySchema && resource === "free_clarity" ? "free_clarity_registrations" : config.table;
  let query = isExport
    ? supabaseAdmin.from(table).select("*")
    : supabaseAdmin.from(table).select("*", { count: "exact" });
  query = applyFilters(query, resource, params, paymentLeadIds, legacySchema, useVerifiedColumn);
  const freeClaritySortColumns = { profession: "role", verified_at: "free_clarity_verified_at" };
  const sortColumn = resource === "free_clarity" && !legacySchema ? freeClaritySortColumns[sortBy] ?? sortBy : sortBy;
  query = query.order(sortColumn, { ascending, nullsFirst: false });

  if (isExport) {
    query = query.range(0, EXPORT_LIMIT - 1);
  } else {
    const from = (page - 1) * pageSize;
    query = query.range(from, from + pageSize - 1);
  }

  const { data, error, count } = await query;
  if (!legacySchema && isMissingFreeClarityColumn(error)) {
    if (!useVerifiedColumn) return getRows(resource, params, isExport, false, true);
    return getRows(resource, params, isExport, true);
  }
  if (error) throw error;

  let hydrated = ["payments", "emails"].includes(resource)
    ? await attachLeadDetails(data || [])
    : data || [];
  if (resource === "mentors" && !isExport) {
    hydrated = attachMentorHeadshots(hydrated);
  }
  return {
    rows: hydrated.map((row) => sanitizeRow(resource, row)),
    total: count || 0,
    page,
    pageSize,
    sortBy,
    sortDir: ascending ? "asc" : "desc",
  };
}

function csvCell(value) {
  let text = value == null ? "" : String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function createCsv(resource, rows) {
  const fields = resources[resource].exportFields;
  return [
    fields.map(([, label]) => csvCell(label)).join(","),
    ...rows.map((row) => fields.map(([key]) => csvCell(row[key])).join(",")),
  ].join("\r\n");
}

export async function GET(request) {
  if (!getAdminSession(request)) return unauthorized();

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        success: false,
        message: "Supabase is not configured for this environment. Update the local Supabase URL and service-role key.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const params = request.nextUrl.searchParams;
    const resource = params.get("resource") || "leads";

    if (resource === "overview") {
      const response = NextResponse.json({ success: true, overview: await getOverview() });
      response.headers.set("Cache-Control", "no-store");
      return response;
    }

    if (!resources[resource]) {
      return NextResponse.json({ success: false, message: "Unknown admin resource." }, { status: 400 });
    }

    const isExport = params.get("format") === "csv";
    const result = await getRows(resource, params, isExport);

    if (isExport) {
      return new Response(createCsv(resource, result.rows), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="dreamandscale-${resource}-${new Date()
            .toISOString()
            .slice(0, 10)}.csv"`,
          "Cache-Control": "no-store",
          "X-Export-Limit": String(EXPORT_LIMIT),
        },
      });
    }

    const response = NextResponse.json({ success: true, ...result });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    console.error("Admin data API error:", error);
    const missingFreeClarityColumn = request.nextUrl.searchParams.get("resource") === "free_clarity"
      && (isMissingFreeClarityColumn(error) || ["42P01", "PGRST205"].includes(error?.code));
    return NextResponse.json(
      {
        success: false,
        message: missingFreeClarityColumn
          ? "Free Clarity registrations are not set up yet. Apply database/free_clarity_leads.sql to the configured Supabase database, then refresh."
          : "Could not load admin data.",
      },
      { status: missingFreeClarityColumn ? 503 : 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
