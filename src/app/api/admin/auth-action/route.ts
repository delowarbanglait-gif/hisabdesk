import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  SUPABASE_URL,
  isSuperAdminEmail,
  isSuperAdminUser,
  isSupabaseConfigured,
} from "@/lib/supabase/config";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("change_email"),
    userId: z.string().uuid(),
    newEmail: z.string().email(),
  }),
  z.object({
    action: z.literal("send_password_reset"),
    userId: z.string().uuid(),
    email: z.string().email(),
  }),
  z.object({
    action: z.literal("force_logout_all"),
    userId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("suspend_owner"),
    userId: z.string().uuid(),
    reason: z.string().max(300).optional(),
  }),
  z.object({
    action: z.literal("reactivate_owner"),
    userId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("delete_auth_user"),
    userId: z.string().uuid(),
  }),
]);

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured in this environment." },
      { status: 503 }
    );
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!serviceRoleKey) {
    return NextResponse.json(
      {
        error:
          "Server-only SUPABASE_SERVICE_ROLE_KEY is not configured. Set it in your deployment environment variables to enable Auth Admin actions.",
      },
      { status: 501 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = actionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request payload." },
      { status: 400 }
    );
  }

  // Authenticate caller from server cookies
  const supabase = await createClient();
  const {
    data: { user: actor },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !actor) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const actorRole =
    typeof actor.app_metadata?.role === "string"
      ? actor.app_metadata.role
      : null;
  let allowed = isSuperAdminUser(actor.email, actorRole);

  if (!allowed && parsed.data.action !== "delete_auth_user") {
    const { data: hasPerm } = await supabase.rpc("has_admin_permission", {
      p_perm: "owners",
    });
    allowed = hasPerm === true;
  }

  if (!allowed) {
    return NextResponse.json(
      { error: "Forbidden: Insufficient admin permissions." },
      { status: 403 }
    );
  }

  const adminClient = createSupabaseAdmin(SUPABASE_URL, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const payload = parsed.data;

  // Protect Primary Super Admin account from destructive owner controls
  const { data: targetLookup } = await adminClient.auth.admin.getUserById(
    payload.userId
  );
  const targetUser = targetLookup?.user ?? null;
  if (!targetUser) {
    return NextResponse.json({ error: "Target user not found." }, { status: 404 });
  }

  if (
    isSuperAdminEmail(targetUser.email) &&
    (payload.action === "suspend_owner" || payload.action === "delete_auth_user")
  ) {
    return NextResponse.json(
      { error: "Primary Super Admin account cannot be suspended or deleted." },
      { status: 400 }
    );
  }

  try {
    let resultMessage = "Action completed.";
    switch (payload.action) {
      case "change_email": {
        const { error } = await adminClient.auth.admin.updateUserById(
          payload.userId,
          { email: payload.newEmail.trim().toLowerCase(), email_confirm: true }
        );
        if (error) throw error;
        resultMessage = `Email updated to ${payload.newEmail.trim().toLowerCase()}.`;
        break;
      }
      case "send_password_reset": {
        const { error } = await adminClient.auth.resetPasswordForEmail(
          payload.email.trim().toLowerCase()
        );
        if (error) throw error;
        resultMessage = `Password reset email sent to ${payload.email.trim().toLowerCase()}.`;
        break;
      }
      case "force_logout_all": {
        const { error } = await adminClient.auth.admin.signOut(
          payload.userId,
          "global"
        );
        if (error) throw error;
        resultMessage = "User signed out from all devices.";
        break;
      }
      case "suspend_owner": {
        const { error } = await adminClient.auth.admin.updateUserById(
          payload.userId,
          { ban_duration: "87600h" }
        );
        if (error) throw error;
        await adminClient
          .from("profiles")
          .update({
            account_status: "suspended",
            status_reason: payload.reason ?? "Suspended by admin",
            suspended_at: new Date().toISOString(),
          })
          .eq("id", payload.userId);
        resultMessage = "Owner account suspended.";
        break;
      }
      case "reactivate_owner": {
        const { error } = await adminClient.auth.admin.updateUserById(
          payload.userId,
          { ban_duration: "none" }
        );
        if (error) throw error;
        await adminClient
          .from("profiles")
          .update({
            account_status: "active",
            status_reason: "",
            suspended_at: null,
            blocked_at: null,
          })
          .eq("id", payload.userId);
        resultMessage = "Owner account reactivated.";
        break;
      }
      case "delete_auth_user": {
        const { error } = await adminClient.auth.admin.deleteUser(payload.userId);
        if (error) throw error;
        resultMessage = "Authentication user permanently deleted.";
        break;
      }
    }

    // Write immutable audit record
    await adminClient.from("activity_logs").insert({
      user_id: actor.id,
      actor_email: (actor.email ?? "").toLowerCase(),
      action: payload.action === "delete_auth_user" ? "delete" : "update",
      table_name: "auth.admin_action",
      record_id: payload.userId,
      old_values: { target_email: targetUser.email },
      new_values: { action: payload.action, message: resultMessage },
    });

    return NextResponse.json({ ok: true, message: resultMessage });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Admin action failed." },
      { status: 500 }
    );
  }
}
