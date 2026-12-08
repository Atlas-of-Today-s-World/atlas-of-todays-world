"use server";

import "server-only";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { affected, failed, formAction, idAction } from "@/lib/actions";
import type { ActionState } from "@/lib/action-state";
import { adminRoutes } from "@/config/routes";
import { tags } from "@/lib/cache/tags";
import { ExplainerInput } from "./schema";

const LIST_PAGE = adminRoutes.explainers.list;

function explainersChanged() {
  updateTag(tags.explainers);
  revalidatePath(LIST_PAGE);
}

/** Adds an explainer (then opens its page) or saves an existing one. RLS: section `news`. */
export const saveExplainer = formAction(ExplainerInput, async ({ data, supabase }) => {
  const { id, ...fields } = data;
  if (!id) {
    const { data: row, error } = await supabase
      .from("explainers")
      .insert(fields)
      .select("id")
      .single();
    if (error) return slugTaken(error) ?? failed(error);
    explainersChanged();
    redirect(adminRoutes.explainers(row.id, { saved: "1" }));
  }
  const result = await supabase.from("explainers").update(fields).eq("id", id).select("id");
  if (result.error) {
    const taken = slugTaken(result.error);
    if (taken) return taken;
  }
  const denied = affected(result, "You can't edit this explainer (no permission).");
  if (denied) return denied;
  explainersChanged();
  return {
    ok: true,
    message: fields.status === "draft" ? "Saved." : "Saved. The explainers page shows the change.",
  };
});

/** A second explainer with the same address: the error belongs under the field. */
function slugTaken(error: { code?: string }): ActionState | null {
  if (error.code !== "23505") return null;
  return {
    ok: false,
    error: "Please check the highlighted fields.",
    fieldErrors: { slug: ["Another explainer already has this address."] },
  };
}

export const deleteExplainer = idAction(
  async ({ id, supabase }) => {
    const denied = affected(
      await supabase.from("explainers").delete().eq("id", id).select("id"),
      "You can't delete explainers.",
    );
    if (denied) return denied;
    explainersChanged();
    return { ok: true, message: "Deleted." };
  },
  { invalid: "Invalid explainer." },
);
