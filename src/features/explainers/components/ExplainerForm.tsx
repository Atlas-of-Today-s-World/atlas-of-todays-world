"use client";

import { useRouter } from "next/navigation";
import { ActionStatus } from "@/components/admin/ActionStatus";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { ActionForm, useServerAction } from "@/components/ui/action-form";
import { FormField, Input, Select, Textarea, describedBy } from "@/components/ui/field";
import { adminRoutes, routes } from "@/config/routes";
import { deleteExplainer, saveExplainer } from "../actions";
import type { ExplainerChoices, ExplainerRow } from "../editorial";

const STATUS_LABELS = {
  draft: "Draft — not on the website yet",
  planned: "Seeking authors — only the question shows on the explainers page",
  published: "Published — the full explainer is on the website",
} as const;

const KIND_LABELS = {
  news: "Tied to the news",
  lasting: "Lasting question",
} as const;

/** What a new explainer starts with: the sections most explainers have. */
const BODY_TEMPLATE = `<h2>How it unfolded</h2>
<ul><li><strong>Date:</strong> </li></ul>
<h2>What each side says</h2>
<h3></h3>
<p></p>
<h2>Why it matters</h2>
<p></p>`;

/**
 * One explainer (new or existing): the question and its address, the short
 * answer, the card summary, the map (a custom-code visual from Maps & charts),
 * the region and country it leads on to, key facts, the rest as formatted
 * text, the sources and the status.
 */
export function ExplainerForm({
  explainer,
  choices,
}: {
  explainer: ExplainerRow | null;
  choices: ExplainerChoices;
}) {
  const [state, action] = useServerAction(saveExplainer);
  const errors = state.fieldErrors ?? {};
  const field = (id: string, hint?: string) => describedBy(id, { hint, errors: errors[id] });

  return (
    <ActionForm action={action} className="grid gap-5">
      {explainer ? <input type="hidden" name="id" value={explainer.id} /> : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          id="question"
          label="Question"
          required
          hint="The page's title, as a reader would ask it."
          errors={errors.question}
        >
          <Input
            id="question"
            name="question"
            required
            maxLength={160}
            defaultValue={explainer?.question}
            {...field("question", "hint")}
          />
        </FormField>
        <FormField
          id="slug"
          label="Address"
          required
          hint={`The page is ${routes.explainer("<address>")} — lowercase letters, digits and hyphens.`}
          errors={errors.slug}
        >
          <Input
            id="slug"
            name="slug"
            required
            maxLength={100}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            defaultValue={explainer?.slug}
            {...field("slug", "hint")}
          />
        </FormField>
      </div>

      <FormField
        id="short_answer"
        label="Short answer"
        hint="The answer in two or three sentences (about 60 words), first on the page. Search engines and AI assistants quote it."
        errors={errors.short_answer}
      >
        <Textarea
          id="short_answer"
          name="short_answer"
          rows={4}
          maxLength={800}
          defaultValue={explainer?.short_answer}
          {...field("short_answer", "hint")}
        />
      </FormField>

      <FormField
        id="summary"
        label="Card summary"
        hint="One sentence for the explainer's card on the explainers page and for search results."
        errors={errors.summary}
      >
        <Textarea
          id="summary"
          name="summary"
          rows={2}
          maxLength={300}
          defaultValue={explainer?.summary}
          {...field("summary", "hint")}
        />
      </FormField>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          id="visual_id"
          label="Map or infographic"
          hint="A custom-code visual from Maps & charts (of a region, country or entry), shown large at the top."
          errors={errors.visual_id}
        >
          <Select
            id="visual_id"
            name="visual_id"
            defaultValue={explainer?.visual_id ?? ""}
            {...field("visual_id", "hint")}
          >
            <option value="">None</option>
            {choices.visuals.map((visual) => (
              <option key={visual.id} value={visual.id}>
                {visual.title}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField id="kind" label="Kind" errors={errors.kind}>
          <Select id="kind" name="kind" defaultValue={explainer?.kind ?? "news"} {...field("kind")}>
            {Object.entries(KIND_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField
          id="region_slug"
          label="Region"
          hint="The filter on the explainers page and the region portrait it leads to."
          errors={errors.region_slug}
        >
          <Select
            id="region_slug"
            name="region_slug"
            defaultValue={explainer?.region_slug ?? ""}
            {...field("region_slug", "hint")}
          >
            <option value="">None</option>
            {choices.regions.map((region) => (
              <option key={region.slug} value={region.slug}>
                {region.name}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField
          id="country_iso3"
          label="Country"
          hint="The country profile it leads to; the globe turns to it."
          errors={errors.country_iso3}
        >
          <Select
            id="country_iso3"
            name="country_iso3"
            defaultValue={explainer?.country_iso3 ?? ""}
            {...field("country_iso3", "hint")}
          >
            <option value="">None</option>
            {choices.countries.map((country) => (
              <option key={country.iso3} value={country.iso3}>
                {country.name}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField
          id="reading_minutes"
          label="Reading time (minutes)"
          errors={errors.reading_minutes}
        >
          <Input
            id="reading_minutes"
            name="reading_minutes"
            type="number"
            min={1}
            max={60}
            defaultValue={explainer?.reading_minutes ?? ""}
            {...field("reading_minutes")}
          />
        </FormField>
      </div>

      <FormField
        id="key_facts"
        label="Key facts"
        hint="One per line: figure | what it counts (e.g. 37 events | of US strikes recorded…). A line without | is a note under the facts."
        errors={errors.key_facts}
      >
        <Textarea
          id="key_facts"
          name="key_facts"
          rows={6}
          maxLength={3000}
          defaultValue={explainer?.key_facts}
          {...field("key_facts", "hint")}
        />
      </FormField>

      <div className="grid gap-1.5">
        <span className="text-[12.5px] font-medium text-[var(--color-ink-soft)]">
          The explainer
        </span>
        <RichTextEditor
          name="body_html"
          label="The explainer"
          initialHtml={explainer?.body_html ?? BODY_TEMPLATE}
          sitePaths
        />
        <p className="text-[12px] text-[var(--color-ink-muted)]">
          After the short answer, the map and the key facts: a timeline, what each side says, why it
          matters. Headings (H2) start the sections.
        </p>
        {errors.body_html?.length ? (
          <p role="alert" className="text-[12px] text-[var(--color-danger)]">
            {errors.body_html[0]}
          </p>
        ) : null}
      </div>

      <FormField
        id="sources"
        label="Sources"
        hint="One per line: the name, or “name | https://…” to link it to the article. Type [1] in the text to cite the first source, [2] the second…"
        errors={errors.sources}
      >
        <Textarea
          id="sources"
          name="sources"
          rows={5}
          maxLength={4000}
          defaultValue={explainer?.sources}
          {...field("sources", "hint")}
        />
      </FormField>

      <FormField
        id="method_note"
        label="How it was written"
        hint="E.g. Adapted from the Atlas infographic with AI assistance; written and fact-checked by Atlas volunteers."
        errors={errors.method_note}
      >
        <Input
          id="method_note"
          name="method_note"
          maxLength={400}
          defaultValue={explainer?.method_note}
          {...field("method_note", "hint")}
        />
      </FormField>

      <FormField id="status" label="Status" errors={errors.status}>
        <Select
          id="status"
          name="status"
          defaultValue={explainer?.status ?? "draft"}
          className="max-w-md"
          {...field("status")}
        >
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </FormField>

      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pending="Saving…">
          {explainer ? "Save changes" : "Add explainer"}
        </SubmitButton>
        <ActionStatus state={state} />
      </div>
    </ActionForm>
  );
}

export function DeleteExplainer({ id, question }: { id: string; question: string }) {
  const router = useRouter();
  return (
    <ConfirmButton
      label="Delete explainer"
      variant="danger"
      title={`Delete the explainer “${question}”?`}
      body="It disappears from the explainers page. To take it off the website but keep it, set it back to Draft instead."
      confirm="Delete"
      action={() => deleteExplainer(id)}
      onDone={(state) => {
        if (state.ok) router.push(adminRoutes.explainers.list);
      }}
    />
  );
}
