import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NoAccess } from "@/components/admin/NoAccess";
import { PageHeader } from "@/components/admin/PageHeader";
import { routes } from "@/config/routes";
import { getAccess } from "@/features/auth/access";
import { DeleteExplainer, ExplainerForm } from "@/features/explainers/components/ExplainerForm";
import {
  explainerRight,
  getExplainerById,
  getExplainerChoices,
} from "@/features/explainers/editorial";
import { uuid } from "@/lib/validation/common";

export const metadata: Metadata = { title: "Explainer" };

/** New explainer (`/admin/explainers/new`), or editing an existing one. */
export default async function ExplainerAdminPage({
  params,
  searchParams,
}: PageProps<"/admin/explainers/[id]">) {
  const access = await getAccess();
  if (!access || !explainerRight(access.permissions, "v")) return <NoAccess />;
  const { id } = await params;

  if (id === "new") {
    if (!explainerRight(access.permissions, "c")) return <NoAccess />;
    return (
      <>
        <PageHeader
          title="New explainer"
          lead="It starts as a draft; set it to Published to put it on the explainers page."
        />
        <ExplainerForm explainer={null} choices={await getExplainerChoices()} />
      </>
    );
  }

  if (!uuid.safeParse(id).success) notFound();
  const [explainer, choices] = await Promise.all([getExplainerById(id), getExplainerChoices()]);
  if (!explainer) notFound();
  if (!explainerRight(access.permissions, "e")) return <NoAccess />;
  const { saved } = await searchParams;

  return (
    <>
      <PageHeader
        title={explainer.question}
        lead={
          saved ? (
            <span role="status">Explainer added.</span>
          ) : explainer.status === "published" ? (
            <>
              On the website at{" "}
              <a
                href={routes.explainer(explainer.slug)}
                className="text-[var(--color-link)] underline"
              >
                {routes.explainer(explainer.slug)}
              </a>
              .
            </>
          ) : undefined
        }
      />
      <ExplainerForm explainer={explainer} choices={choices} />
      {explainerRight(access.permissions, "d") ? (
        <div className="mt-10">
          <DeleteExplainer id={explainer.id} question={explainer.question} />
        </div>
      ) : null}
    </>
  );
}
