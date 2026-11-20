"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { getFirebaseAuth } from "@/lib/firebase/firebaseConfig";
import {
  checkTemplateValues,
  renderTemplate,
  templateBlocker,
  templateKey,
  variableLabel,
  type MessageTemplate,
  type TemplateValues,
} from "@/lib/whatsapp/templates";

export type TemplatesState =
  | { status: "loading" }
  | { status: "ready"; templates: MessageTemplate[] }
  /** The list can't be read, so operators type a template's name instead. */
  | { status: "manual"; reason: string };

/** What the operator has chosen and typed so far. */
export type TemplateDraft = {
  /** templateKey() of the template picked from the list. */
  key: string;
  values: TemplateValues;
  /** Name and language typed by hand, when there is no list. */
  name: string;
  language: string;
};

export const EMPTY_TEMPLATE_DRAFT: TemplateDraft = {
  key: "",
  values: {},
  name: "",
  language: "en_US",
};

/** The template fields of a send request. */
export type TemplateChoice = {
  templateName: string;
  templateLanguage: string;
  templateValues?: TemplateValues;
};

async function fetchTemplates(refresh: boolean): Promise<TemplatesState> {
  try {
    const user = getFirebaseAuth().currentUser;
    if (!user) return { status: "manual", reason: "Sign in again to load your templates." };
    const idToken = await user.getIdToken();
    const res = await fetch(`/api/whatsapp/templates${refresh ? "?refresh=1" : ""}`, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      configured?: boolean;
      templates?: MessageTemplate[];
    };
    if (!res.ok) {
      return {
        status: "manual",
        reason: data.error ?? `Could not load your templates (HTTP ${res.status}).`,
      };
    }
    if (data.configured === false) {
      return {
        status: "manual",
        reason: "The template list isn't set up on the server yet (WHATSAPP_BUSINESS_ACCOUNT_ID).",
      };
    }
    return { status: "ready", templates: Array.isArray(data.templates) ? data.templates : [] };
  } catch {
    return { status: "manual", reason: "Could not load your templates. Check your connection." };
  }
}

/**
 * The WhatsApp account's templates, loaded once `enabled` is true. `reload`
 * asks WhatsApp again (a template approved a moment ago won't be in a list
 * loaded earlier).
 */
export function useMessageTemplates(enabled = true): {
  state: TemplatesState;
  reload: () => void;
} {
  const [state, setState] = useState<TemplatesState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetchTemplates(attempt > 0).then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, attempt]);

  const reload = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  return { state, reload };
}

/** What would be sent for the current draft, or why it isn't ready. */
export function templateChoice(
  state: TemplatesState,
  draft: TemplateDraft
): { choice: TemplateChoice } | { problem: string } {
  if (state.status === "loading") return { problem: "Loading your templates…" };
  if (state.status === "manual") {
    const name = draft.name.trim();
    if (!name) return { problem: "Enter the template's name." };
    return { choice: { templateName: name, templateLanguage: draft.language.trim() || "en_US" } };
  }
  const template = state.templates.find((t) => templateKey(t) === draft.key);
  if (!template) return { problem: "Choose a template." };
  const blocker = templateBlocker(template);
  if (blocker) return { problem: blocker };
  const checked = checkTemplateValues(template, draft.values);
  if (!checked.ok) return { problem: checked.error };
  return {
    choice: {
      templateName: template.name,
      templateLanguage: template.language,
      templateValues: checked.values,
    },
  };
}

function optionLabel(template: MessageTemplate): string {
  const base = `${template.name} (${template.language})`;
  if (template.status !== "APPROVED") {
    return `${base} — ${template.status.toLowerCase().replace(/_/g, " ") || "not approved"}`;
  }
  return template.unsupported ? `${base} — not supported here` : base;
}

/** Text with any still-unfilled {{variables}} marked. */
function Filled({ text }: { text: string }): ReactNode {
  return text.split(/(\{\{\s*[A-Za-z0-9_]+\s*\}\})/).map((part, i) =>
    i % 2 === 1 ? (
      <mark key={i} className="rounded bg-amber-200 px-0.5 text-amber-950">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

type Props = {
  state: TemplatesState;
  onReload: () => void;
  draft: TemplateDraft;
  onChange: (draft: TemplateDraft) => void;
  disabled?: boolean;
  /** Tighter spacing and smaller text, for the inbox's reply area. */
  compact?: boolean;
};

/**
 * Choose one of the account's approved templates and fill in its variables,
 * with a preview of the message as the customer will get it. When the list
 * can't be read it falls back to typing a template's name and language.
 */
export function TemplatePicker({ state, onReload, draft, onChange, disabled, compact }: Props) {
  const labelClass = compact
    ? "flex flex-col gap-1 text-xs font-medium text-zinc-700 dark:text-zinc-300"
    : "flex flex-col gap-2 text-sm font-medium text-zinc-900 dark:text-zinc-100";
  const inputClass = compact
    ? "rounded-2xl border border-zinc-300 bg-transparent px-3 py-2 text-sm font-normal outline-none ring-zinc-400 placeholder:text-zinc-400 focus:ring-2 disabled:opacity-60 dark:border-zinc-600"
    : "rounded-xl border border-zinc-300 bg-transparent px-3 py-2.5 text-[15px] font-normal outline-none ring-zinc-400 placeholder:text-zinc-400 focus:ring-2 disabled:opacity-60 dark:border-zinc-600";
  const gap = compact ? "gap-2" : "gap-4";
  const noteClass = "text-xs font-normal text-zinc-500 dark:text-zinc-400";
  const linkClass =
    "text-xs font-medium text-zinc-700 underline underline-offset-2 disabled:opacity-60 dark:text-zinc-200";

  if (state.status === "loading") {
    return <p className={noteClass}>Loading your templates…</p>;
  }

  if (state.status === "manual") {
    return (
      <div className={`flex flex-col ${gap}`}>
        <p className={noteClass}>
          {state.reason} Enter the template&apos;s exact name and language instead; templates with
          variables can&apos;t be sent this way.{" "}
          <button type="button" onClick={onReload} disabled={disabled} className={linkClass}>
            Try again
          </button>
        </p>
        <div className={`flex flex-wrap ${gap}`}>
          <label className={`${labelClass} min-w-0 flex-1`}>
            Template name
            <input
              type="text"
              value={draft.name}
              onChange={(e) => onChange({ ...draft, name: e.target.value })}
              disabled={disabled}
              placeholder="appointment_reminder"
              className={inputClass}
            />
          </label>
          <label className={`${labelClass} w-28`}>
            Language code
            <input
              type="text"
              value={draft.language}
              onChange={(e) => onChange({ ...draft, language: e.target.value })}
              disabled={disabled}
              placeholder="en_US"
              className={inputClass}
            />
          </label>
        </div>
      </div>
    );
  }

  const selected = state.templates.find((t) => templateKey(t) === draft.key);
  const blocker = selected ? templateBlocker(selected) : undefined;
  const preview = selected ? renderTemplate(selected, draft.values) : undefined;

  function setValue(part: keyof TemplateValues, name: string, value: string) {
    onChange({
      ...draft,
      values: { ...draft.values, [part]: { ...draft.values[part], [name]: value } },
    });
  }

  return (
    <div className={`flex flex-col ${gap}`}>
      <label className={labelClass}>
        <span className="flex items-baseline justify-between gap-2">
          Template
          <button type="button" onClick={onReload} disabled={disabled} className={linkClass}>
            Refresh list
          </button>
        </span>
        <select
          value={selected ? draft.key : ""}
          onChange={(e) => onChange({ ...draft, key: e.target.value, values: {} })}
          disabled={disabled}
          className={inputClass}
        >
          <option value="">Choose a template…</option>
          {state.templates.map((template) => (
            <option
              key={templateKey(template)}
              value={templateKey(template)}
              disabled={templateBlocker(template) !== undefined}
            >
              {optionLabel(template)}
            </option>
          ))}
        </select>
      </label>

      {state.templates.length === 0 && (
        <p className={noteClass}>
          This WhatsApp account has no templates yet. Create one in WhatsApp Manager → Message
          templates, wait for approval, then refresh the list.
        </p>
      )}

      {selected && blocker && (
        <p className="text-xs text-red-600 dark:text-red-400">This template can&apos;t be sent. {blocker}</p>
      )}

      {selected && !blocker && (
        <>
          {selected.header?.variables.map((name) => (
            <label key={`header-${name}`} className={labelClass}>
              {variableLabel(name)} (header)
              <input
                type="text"
                value={draft.values.header?.[name] ?? ""}
                onChange={(e) => setValue("header", name, e.target.value)}
                disabled={disabled}
                placeholder={selected.header?.examples[name] ? `e.g. ${selected.header.examples[name]}` : ""}
                className={inputClass}
              />
            </label>
          ))}
          {selected.body.variables.map((name) => (
            <label key={`body-${name}`} className={labelClass}>
              {variableLabel(name)}
              <input
                type="text"
                value={draft.values.body?.[name] ?? ""}
                onChange={(e) => setValue("body", name, e.target.value)}
                disabled={disabled}
                placeholder={selected.body.examples[name] ? `e.g. ${selected.body.examples[name]}` : ""}
                className={inputClass}
              />
            </label>
          ))}
          {selected.buttons
            .filter((button) => button.needsValue)
            .map((button) => (
              <label key={`button-${button.index}`} className={labelClass}>
                Link ending for &quot;{button.text}&quot;
                <input
                  type="text"
                  value={draft.values.buttons?.[String(button.index)] ?? ""}
                  onChange={(e) => setValue("buttons", String(button.index), e.target.value)}
                  disabled={disabled}
                  placeholder={button.url}
                  className={inputClass}
                />
              </label>
            ))}

          {preview && (
            <div className="flex flex-col gap-1">
              <p className={noteClass}>
                Preview
                {selected.category === "MARKETING" &&
                  " · marketing template: costs more than a utility message, and WhatsApp limits how many each person receives"}
                {selected.category === "UTILITY" && " · utility template"}
              </p>
              <div className="max-w-full self-start rounded-2xl bg-emerald-600 px-3 py-2 text-sm text-white">
                {preview.header && (
                  <p className="font-semibold">
                    <Filled text={preview.header} />
                  </p>
                )}
                <p className="whitespace-pre-wrap break-words">
                  <Filled text={preview.body} />
                </p>
                {preview.footer && <p className="mt-1 text-xs opacity-80">{preview.footer}</p>}
                {preview.buttons.length > 0 && (
                  <ul className="mt-2 flex flex-col gap-1 border-t border-white/30 pt-2 text-xs">
                    {preview.buttons.map((button, i) => (
                      <li key={i} className="break-all">
                        <span className="font-medium">{button.text}</span>
                        {button.url && (
                          <span className="opacity-80">
                            {" "}
                            → <Filled text={button.url} />
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
