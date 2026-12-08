import type { Metadata } from "next";
import Link from "next/link";
import { NoAccess } from "@/components/admin/NoAccess";
import { PageHeader } from "@/components/admin/PageHeader";
import { DataTable } from "@/components/data-table/DataTable";
import { RowActions } from "@/components/data-table/RowActions";
import { deleteAction, editAction, openAction } from "@/components/data-table/row-actions";
import { optionStats } from "@/components/data-table/stats";
import { buttonVariants } from "@/components/ui/button";
import { navIcon } from "@/config/admin-nav";
import { adminRoutes, routes } from "@/config/routes";
import { getAccess } from "@/features/auth/access";
import { deleteExplainer } from "@/features/explainers/actions";
import { explainerRight, listExplainers } from "@/features/explainers/editorial";

export const metadata: Metadata = { title: "Explainers" };

const STATUSES = [
  { value: "published", label: "Published", tone: "success" as const },
  { value: "planned", label: "Seeking authors", tone: "accent" as const },
  { value: "draft", label: "Draft", tone: "neutral" as const },
];

const KINDS = [
  { value: "news", label: "In the news", tone: "accent" as const },
  { value: "lasting", label: "Lasting", tone: "neutral" as const },
];

/**
 * Explainers (section `news`): short answers to questions in the news, each
 * around one map, on /explainers. Planned ones show there as questions
 * looking for an author.
 */
export default async function ExplainersAdminPage() {
  const access = await getAccess();
  if (!access || !explainerRight(access.permissions, "v")) return <NoAccess />;
  const explainers = await listExplainers();
  const canEdit = explainerRight(access.permissions, "e");
  const canDelete = explainerRight(access.permissions, "d");

  return (
    <>
      <PageHeader
        icon={navIcon(adminRoutes.explainers.list)}
        title="Explainers"
        lead={
          <>
            Questions people ask about the news, answered in a few minutes around one map, on the{" "}
            <a href={routes.explainers} className="text-[var(--color-link)] underline">
              explainers page
            </a>
            . Planned questions show there as looking for authors.
          </>
        }
      />
      {explainerRight(access.permissions, "c") ? (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Link href={adminRoutes.explainers.new} className={buttonVariants({ size: "sm" })}>
            Add explainer
          </Link>
        </div>
      ) : null}
      <DataTable
        tableKey="admin-explainers"
        caption="Explainers on the explainers page"
        searchPlaceholder="Search explainers…"
        emptyTitle="No explainers yet"
        initialSort={{ key: "updated", dir: "desc" }}
        stats={optionStats("status", STATUSES)}
        maxRowActions={(canEdit ? 1 : 0) + 1 + (canDelete ? 1 : 0)}
        columns={[
          {
            key: "question",
            label: "Question",
            link: true,
            sortable: true,
            filter: "text",
            width: "minmax(240px, 3fr)",
          },
          {
            key: "kind",
            label: "Kind",
            kind: "badge",
            options: KINDS,
            filter: "select",
            width: "120px",
          },
          {
            key: "status",
            label: "Status",
            kind: "badge",
            options: STATUSES,
            sortable: true,
            filter: "select",
            width: "140px",
          },
          { key: "published", label: "Published", kind: "date", sortable: true, width: "120px" },
          { key: "updated", label: "Updated", kind: "date", sortable: true, width: "120px" },
        ]}
        rows={explainers.map((row) => ({
          id: row.id,
          href: canEdit ? adminRoutes.explainers(row.id) : undefined,
          values: {
            question: row.question,
            kind: row.kind,
            status: row.status,
            published: row.published_at,
            updated: row.updated_at,
          },
          actions: (
            <RowActions
              actions={[
                ...(canEdit ? [editAction(adminRoutes.explainers(row.id))] : []),
                ...(row.status === "published" ? [openAction(routes.explainer(row.slug))] : []),
                ...(canDelete
                  ? [
                      deleteAction(
                        deleteExplainer.bind(null, row.id),
                        `the explainer “${row.question}”`,
                        "It disappears from the explainers page. This cannot be undone.",
                      ),
                    ]
                  : []),
              ]}
            />
          ),
        }))}
      />
    </>
  );
}
