import { NextResponse } from "next/server";

export const json = (data: unknown, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });

export const err = (message: string, status = 400, extra: object = {}) =>
  json({ ok: false, message, ...extra }, status);
