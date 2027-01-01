import test from "node:test";
import assert from "node:assert/strict";
import { dashboardModel, paymentLabel, spotlight } from "../app/dashboard/model.mjs";

const closed = { status: "created", checkout_closed_at: "2027-01-01", amount: 999900, currency: "INR", created_at: "2027-01-01" };
const registration = { id: "one", offering_id: "full_program", status: "pending",
  offerings: { title: "Full Program", available: true }, payments: [closed] };
const account = { registrations: [registration], enrollments: [], completed: [], lessons: [] };

test("closed checkout offers the matching program without exposing contact data", () => {
  const focus = spotlight(dashboardModel(account));
  assert.equal(focus.href, "/register?program=full_program&resume=1");
  assert.equal(focus.price, "₹9,999");
  assert.equal(paymentLabel(closed), "Incomplete");
});

test("a captured payment takes priority over an abandoned attempt", () => {
  const paid = { ...closed, status: "success", created_at: "2027-01-02" };
  const model = dashboardModel({ ...account, registrations: [{ ...registration, payments: [closed, paid] }] });
  assert.equal(spotlight(model).href, "#payments");
  assert.equal(paymentLabel(model.payments[0]), "Paid");
  assert.equal(paymentLabel({ ...paid, refunded_amount: 100 }), "Partly refunded");
  assert.equal(paymentLabel({ ...paid, refunded_amount: paid.amount }), "Refunded");
});

test("active enrollment takes learners to the first unfinished lesson", () => {
  const model = dashboardModel({ ...account, enrollments: [registration],
    lessons: ["a", "b"].map(id => ({ id, offering_id: "full_program" })), completed: ["a"] });
  assert.equal(spotlight(model).href, "#programs/b");
  assert.equal(model.pending.length, 0);
  assert.equal(model.programs[0].done, 1);
});

test("only upcoming or in-progress confirmed sessions are featured", () => {
  const session = { ...registration, status: "confirmed", payments: [],
    offering_sessions: { starts_at: "2027-01-03T08:00:00Z", status: "scheduled" } };
  const model = dashboardModel({ ...account, registrations: [
    { ...session, id: "cancelled", attendance: { status: "cancelled" } },
    { ...session, id: "past", offering_sessions: { starts_at: "2026-12-10", status: "scheduled" } },
    session,
  ] }, Date.parse("2027-01-01"));
  assert.equal(model.nextSession.id, session.id);
  assert.equal(spotlight(model).href, "#sessions");
});
