/** Small helpers shared by the route handlers. */
import { NextResponse } from "next/server";
import { isLang } from "./handouts";
import type { AppError, Lang, Role } from "./types";

export function errorResponse(error: AppError, status = 400): NextResponse {
  return NextResponse.json({ error }, { status });
}

/** Thrown inside the store's lock when a change is not allowed. Nothing is written. */
export class Refusal extends Error {
  constructor(
    public status: number,
    public appError: AppError,
  ) {
    super(appError.message);
  }
}

/** Runs a route and turns a Refusal into its answer. Any other error is a bug and gives a plain 500. */
export async function answer(fn: () => Promise<unknown>): Promise<NextResponse> {
  try {
    const out = await fn();
    return out instanceof NextResponse ? out : NextResponse.json(out);
  } catch (err) {
    if (err instanceof Refusal) return errorResponse(err.appError, err.status);
    console.error(err);
    return errorResponse({ title: "Something went wrong", message: "The app could not do this. Nothing was changed. Try again." }, 500);
  }
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new Refusal(400, { title: "Check the form", message: "Send JSON." });
  return body as Record<string, unknown>;
}

/** A text field: trimmed, with a longest length. */
export function textField(raw: unknown, name: string, max: number, required = false): string {
  const t = typeof raw === "string" ? raw.trim() : "";
  if (required && !t) throw new Refusal(400, { title: "Check the form", message: `${name} is empty.` });
  if (t.length > max) throw new Refusal(400, { title: "Check the form", message: `${name} can be at most ${max} characters. It has ${t.length}.` });
  return t;
}

export function personInput(body: Record<string, unknown>): { name: string; email: string; role: Role } {
  const name = textField(body.name, "The name", 80, true);
  const email = textField(body.email, "The email", 120, true).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Refusal(400, { title: "Check the form", message: "Enter a valid email address." });
  if (body.role !== "editor" && body.role !== "clinician") throw new Refusal(400, { title: "Check the form", message: "Choose editor or clinician." });
  return { name, email, role: body.role };
}

export function passwordInput(raw: unknown): string {
  const p = typeof raw === "string" ? raw : "";
  if (p.length < 8 || p.length > 200) throw new Refusal(400, { title: "Check the form", message: "Passwords need 8 to 200 characters." });
  return p;
}

/** The patient's age and language, entered by a person. Months are for small children. */
export function patientInput(raw: Record<string, unknown>): { ageMonths: number; language: Lang } {
  const whole = (v: unknown, name: string, max: number): number => {
    const t = String(v ?? "").trim();
    if (!t) return 0;
    if (!/^\d{1,3}$/.test(t) || Number(t) > max) throw new Refusal(400, { title: "Check the form", message: `Enter the ${name} as a number from 0 to ${max}.` });
    return Number(t);
  };
  if (!String(raw.years ?? "").trim() && !String(raw.months ?? "").trim()) throw new Refusal(400, { title: "Check the form", message: "Enter the patient's age." });
  if (!isLang(raw.language)) throw new Refusal(400, { title: "Check the form", message: "Choose the patient's language." });
  return { ageMonths: whole(raw.years, "years", 120) * 12 + whole(raw.months, "months", 11), language: raw.language };
}
