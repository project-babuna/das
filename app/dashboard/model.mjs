export function date(value) {
  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
  }).replace(", ", " · ") + " IST";
}

export function price(amount, currency = "INR") {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency,
    minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(amount / 100);
}

export function paymentLabel(payment) {
  if (payment.status === "refunded" || payment.refunded_amount >= payment.amount) return "Refunded";
  if (payment.status === "success") return payment.refunded_amount > 0 ? "Partly refunded" : "Paid";
  if (payment.status === "failed") return "Failed";
  if (payment.checkout_closed_at) return "Incomplete";
  return "Pending";
}

export function sessionLabel(row) {
  if (row.status === "refunded") return "Refunded";
  if ([row.status, row.attendance?.status, row.offering_sessions.status].includes("cancelled")) return "Cancelled";
  if (row.attendance?.status === "attended") return "Attended";
  if (row.attendance?.status === "absent") return "Missed";
  if (row.offering_sessions.status === "completed") return "Completed";
  return row.status === "confirmed" ? "Confirmed" : "Awaiting payment";
}

export function dashboardModel(data, now = Date.now()) {
  const { enrollments, registrations, lessons, completed } = data;
  const programs = enrollments.map(item => {
    const resources = lessons.filter(lesson => lesson.offering_id === item.offering_id);
    const remaining = resources.filter(lesson => !completed.includes(lesson.id));
    return { ...item, resources, next: remaining[0], done: resources.length - remaining.length };
  });
  const sessions = registrations.filter(row => row.offering_sessions)
    .sort((a, b) => Date.parse(a.offering_sessions.starts_at) - Date.parse(b.offering_sessions.starts_at));
  const nextSession = sessions.find(row => sessionLabel(row) === "Confirmed" &&
    row.offering_sessions.status === "scheduled" && Date.parse(row.offering_sessions.starts_at) + 3 * 3600000 > now);
  const payments = registrations.flatMap(row => row.payments.map(item => ({
    ...item, title: row.offerings.title, booking: row.id,
  }))).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

  const pending = registrations.filter(row => row.status === "pending" &&
    ["full_program", "mentorship"].includes(row.offering_id) &&
    !programs.some(item => item.offering_id === row.offering_id)).map(row => {
    const last = payments.find(item => item.booking === row.id);
    const paid = row.payments.some(item => item.status === "success");
    const closed = row.offerings.available === false;
    const message = paid ? "Payment received. We’re setting up your access. Check back shortly."
      : closed ? "Enrollment is currently closed. Contact us if you need help."
      : last?.status === "failed" ? "Your payment didn’t go through. Review your details and try again."
      : last?.checkout_closed_at ? "Your checkout closed before payment was confirmed."
      : "Review your details and complete payment to start learning.";
    return {
      id: row.id, title: row.offerings.title, message,
      status: paid ? "Payment received" : closed ? "Enrollment closed" : "Enrollment pending",
      href: paid ? "#payments" : closed ? "/contact" : "/register?program=" + row.offering_id + "&resume=1",
      action: paid ? "View payments" : closed ? "Get help" : "Resume checkout",
      price: !paid && !closed && (row.offerings.amount || last?.amount)
        ? price(row.offerings.amount ?? last.amount, row.offerings.currency ?? last?.currency) : "",
    };
  });
  return { programs, pending, sessions, nextSession, payments };
}

export function spotlight({ programs, pending, nextSession }) {
  const active = programs.find(program => program.next);
  if (active) return {
    status: active.done ? "Continue learning" : "Ready to start", title: active.offerings.title,
    message: active.next.title, action: active.done ? "Continue lesson" : "Start learning",
    href: "#programs/" + active.next.id,
  };
  if (nextSession) return {
    status: "Next live session", title: nextSession.offerings.title,
    message: date(nextSession.offering_sessions.starts_at),
    action: "View session", href: "#sessions",
  };
  if (pending.length) return pending[0];
  if (programs.length) {
    const program = programs[0];
    return {
      status: "My learning", title: program.offerings.title,
      message: program.resources.length ? "You’ve completed all available lessons. Revisit them anytime."
        : "You’re enrolled. Your lessons will appear here as soon as they’re published.",
      action: "View my programs", href: "#programs",
    };
  }
  return { status: "Getting started", title: "Find your first program",
    message: "Compare live sessions, self-paced learning and mentorship.",
    action: "Explore programs", href: "/programs" };
}
