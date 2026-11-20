/*
 * Message templates: what a WhatsApp account's templates look like, the
 * values an operator fills in for one message, and how those become the
 * `components` of a template send. Shared by the browser (picker, preview)
 * and the server (validation, sending), so this file has no imports.
 */

export type TemplateText = {
  text: string;
  /** Variable names in sending order: "1", "2"… or "first_name"… */
  variables: string[];
  /** Meta's sample value for a variable, when the template has one. */
  examples: Record<string, string>;
};

export type TemplateButton = {
  /** Position among the template's buttons; Meta addresses buttons by it. */
  index: number;
  type: string;
  text: string;
  /** URL buttons: the address, containing {{1}} when part of it is set per message. */
  url?: string;
  /** Whether the button's URL has a part to fill in. */
  needsValue: boolean;
  example?: string;
};

export type MessageTemplate = {
  name: string;
  language: string;
  /** "APPROVED", "PENDING", "REJECTED", "PAUSED", "DISABLED"… Only approved templates can be sent. */
  status: string;
  /** "UTILITY", "MARKETING" or "AUTHENTICATION". */
  category: string;
  /** Variables are named ({{first_name}}) rather than numbered ({{1}}). */
  named: boolean;
  /** Only text headers are kept; other formats make the template unsupported. */
  header?: TemplateText;
  body: TemplateText;
  footer?: string;
  buttons: TemplateButton[];
  /** Why this template can't be sent from this app, if it can't. */
  unsupported?: string;
};

/** What an operator fills in for one message. */
export type TemplateValues = {
  header?: Record<string, string>;
  body?: Record<string, string>;
  /** Values for URL buttons, by button index. */
  buttons?: Record<string, string>;
};

/** WhatsApp's limits on a template message once its variables are filled in. */
const MAX_BODY_LENGTH = 1024;
const MAX_HEADER_LENGTH = 60;
const MAX_URL_LENGTH = 2000;

const PLACEHOLDER = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g;
const SUPPORTED_BUTTONS = new Set(["QUICK_REPLY", "PHONE_NUMBER", "URL"]);

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function string(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** Variable names in a template text. Numbered ones in numeric order, named ones as they appear. */
export function templateVariables(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(PLACEHOLDER)) {
    if (!found.includes(match[1])) found.push(match[1]);
  }
  return found.every((name) => /^\d+$/.test(name))
    ? found.sort((a, b) => Number(a) - Number(b))
    : found;
}

/** Meta's sample values: positional ones are a list, named ones name their variable. */
function examples(
  variables: string[],
  positional: unknown,
  named: unknown
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const entry of list(named)) {
    const item = record(entry);
    const name = string(item?.param_name);
    const example = string(item?.example);
    if (name && example && variables.includes(name)) out[name] = example;
  }
  // Body samples are a list of lists (one per sample set); header samples a flat list.
  const first = list(positional)[0];
  const values = Array.isArray(first) ? first : list(positional);
  values.forEach((value, i) => {
    const key = String(i + 1);
    const example = string(value);
    if (example && variables.includes(key) && !(key in out)) out[key] = example;
  });
  return out;
}

function templateText(text: string, example: Record<string, unknown> | undefined, part: "header" | "body"): TemplateText {
  const variables = templateVariables(text);
  return {
    text,
    variables,
    examples: examples(variables, example?.[`${part}_text`], example?.[`${part}_text_named_params`]),
  };
}

function words(type: string): string {
  return type.toLowerCase().replace(/_/g, " ");
}

/**
 * A template as Meta's `message_templates` endpoint returns it, or undefined
 * if it isn't shaped like one. Templates this app can't send yet (media
 * headers, one-time codes, carousels, special buttons) are kept and marked
 * `unsupported`, so the picker can say why.
 */
export function normalizeTemplate(raw: unknown): MessageTemplate | undefined {
  const t = record(raw);
  const name = string(t?.name);
  const language = string(t?.language);
  if (!t || !name || !language) return undefined;

  const category = String(t.category ?? "").toUpperCase();
  let unsupported: string | undefined;
  let header: TemplateText | undefined;
  let body: TemplateText = { text: "", variables: [], examples: {} };
  let footer: string | undefined;
  const buttons: TemplateButton[] = [];

  if (category === "AUTHENTICATION") {
    unsupported = "One-time-code templates can't be sent from here.";
  }

  for (const entry of list(t.components)) {
    const component = record(entry);
    if (!component) continue;
    const type = String(component.type ?? "").toUpperCase();
    if (type === "HEADER") {
      const format = String(component.format ?? "TEXT").toUpperCase();
      if (format === "TEXT") {
        header = templateText(string(component.text) ?? "", record(component.example), "header");
      } else {
        unsupported ??= `It has a ${words(format)} header, which can't be sent from here yet.`;
      }
    } else if (type === "BODY") {
      body = templateText(string(component.text) ?? "", record(component.example), "body");
    } else if (type === "FOOTER") {
      footer = string(component.text);
    } else if (type === "BUTTONS") {
      list(component.buttons).forEach((item, index) => {
        const button = record(item);
        if (!button) return;
        const buttonType = String(button.type ?? "").toUpperCase();
        const url = string(button.url);
        const needsValue = buttonType === "URL" && !!url && templateVariables(url).length > 0;
        if (!SUPPORTED_BUTTONS.has(buttonType)) {
          unsupported ??= `It has a "${words(buttonType)}" button, which can't be sent from here yet.`;
        }
        buttons.push({
          index,
          type: buttonType,
          text: string(button.text) ?? "",
          ...(url ? { url } : {}),
          needsValue,
          ...(needsValue && string(list(button.example)[0]) ? { example: string(list(button.example)[0]) } : {}),
        });
      });
    } else if (type) {
      unsupported ??= `It has a ${words(type)} section, which can't be sent from here yet.`;
    }
  }

  return {
    name,
    language,
    status: String(t.status ?? "").toUpperCase(),
    category,
    named: String(t.parameter_format ?? "").toUpperCase() === "NAMED",
    ...(header ? { header } : {}),
    body,
    ...(footer ? { footer } : {}),
    buttons,
    ...(unsupported ? { unsupported } : {}),
  };
}

/** Identifies a template in a list: a name can exist in several languages. */
export function templateKey(template: Pick<MessageTemplate, "name" | "language">): string {
  return `${template.name}|${template.language}`;
}

/** Why a template can't be sent right now, or undefined if it can. */
export function templateBlocker(template: MessageTemplate): string | undefined {
  if (template.status !== "APPROVED") {
    return `WhatsApp hasn't approved it (status: ${words(template.status || "unknown")}).`;
  }
  return template.unsupported;
}

/** How a variable is shown to operators: "First name" for {{first_name}}, "{{1}}" for numbered ones. */
export function variableLabel(name: string): string {
  if (/^\d+$/.test(name)) return `{{${name}}}`;
  const spaced = name.replace(/_+/g, " ").trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function fill(text: string, values: Record<string, string> | undefined): string {
  // A callback, so "$" in a value is never read as a replacement pattern.
  return text.replace(PLACEHOLDER, (placeholder, name: string) => {
    const value = values && Object.hasOwn(values, name) ? values[name].trim() : "";
    return value || placeholder;
  });
}

/** The template with the given values filled in; unfilled variables stay as {{name}}. */
export function renderTemplate(
  template: MessageTemplate,
  values: TemplateValues
): { header?: string; body: string; footer?: string; buttons: { text: string; url?: string }[] } {
  return {
    ...(template.header ? { header: fill(template.header.text, values.header) } : {}),
    body: fill(template.body.text, values.body),
    ...(template.footer ? { footer: template.footer } : {}),
    buttons: template.buttons.map((button) => ({
      text: button.text,
      ...(button.url
        ? {
            url: button.needsValue
              ? fill(button.url, { "1": values.buttons?.[String(button.index)] ?? "" })
              : button.url,
          }
        : {}),
    })),
  };
}

/** The filled-in message as plain text, for the conversation history. */
export function templatePlainText(template: MessageTemplate, values: TemplateValues): string {
  const { header, body, footer } = renderTemplate(template, values);
  return [header, body, footer].filter((part) => part && part.trim()).join("\n");
}

type CheckedValues = { ok: true; values: TemplateValues } | { ok: false; error: string };

function checkValue(label: string, raw: unknown): { value: string } | { error: string } {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return { error: `Fill in ${label}.` };
  if (/[\n\r\t]/.test(value)) return { error: `${label} can't contain line breaks or tabs.` };
  if (/ {5,}/.test(value)) return { error: `${label} can't contain more than four spaces in a row.` };
  return { value };
}

/**
 * Check the values for a template: every variable filled, nothing WhatsApp
 * would reject, lengths within limits. Returns the trimmed values for the
 * template's own variables only.
 */
export function checkTemplateValues(template: MessageTemplate, input: TemplateValues | undefined): CheckedValues {
  const values: TemplateValues = {};

  for (const part of ["header", "body"] as const) {
    const section = template[part];
    if (!section || section.variables.length === 0) continue;
    const given = input?.[part];
    const checked: Record<string, string> = {};
    for (const name of section.variables) {
      const label = part === "header" ? `${variableLabel(name)} (header)` : variableLabel(name);
      const result = checkValue(label, given && Object.hasOwn(given, name) ? given[name] : undefined);
      if ("error" in result) return { ok: false, error: result.error };
      checked[name] = result.value;
    }
    values[part] = checked;
  }

  for (const button of template.buttons) {
    if (!button.needsValue) continue;
    const key = String(button.index);
    const given = input?.buttons;
    const label = `the link for "${button.text}"`;
    const result = checkValue(label, given && Object.hasOwn(given, key) ? given[key] : undefined);
    if ("error" in result) return { ok: false, error: result.error };
    (values.buttons ??= {})[key] = result.value;
  }

  const rendered = renderTemplate(template, values);
  if (rendered.body.length > MAX_BODY_LENGTH) {
    return { ok: false, error: `The message is too long (${rendered.body.length} of ${MAX_BODY_LENGTH} characters).` };
  }
  if (rendered.header && rendered.header.length > MAX_HEADER_LENGTH) {
    return { ok: false, error: `The header is too long (${rendered.header.length} of ${MAX_HEADER_LENGTH} characters).` };
  }
  if (rendered.buttons.some((button) => (button.url?.length ?? 0) > MAX_URL_LENGTH)) {
    return { ok: false, error: "A button link is too long." };
  }
  return { ok: true, values };
}

function parameters(section: TemplateText, values: Record<string, string>, named: boolean) {
  return section.variables.map((name) => ({
    type: "text",
    ...(named ? { parameter_name: name } : {}),
    text: values[name],
  }));
}

/**
 * The `components` of a template message for values that passed
 * checkTemplateValues. Empty when the template has nothing to fill in.
 */
export function templateComponents(template: MessageTemplate, values: TemplateValues): Record<string, unknown>[] {
  const components: Record<string, unknown>[] = [];
  if (template.header && template.header.variables.length > 0) {
    components.push({
      type: "header",
      parameters: parameters(template.header, values.header ?? {}, template.named),
    });
  }
  if (template.body.variables.length > 0) {
    components.push({
      type: "body",
      parameters: parameters(template.body, values.body ?? {}, template.named),
    });
  }
  for (const button of template.buttons) {
    if (!button.needsValue) continue;
    components.push({
      type: "button",
      sub_type: "url",
      index: String(button.index),
      parameters: [{ type: "text", text: values.buttons?.[String(button.index)] ?? "" }],
    });
  }
  return components;
}

/** Read `templateValues` from a request body; undefined if it isn't shaped like them. */
export function parseTemplateValues(raw: unknown): TemplateValues | undefined {
  if (raw === undefined || raw === null) return {};
  const input = record(raw);
  if (!input) return undefined;
  const out: TemplateValues = {};
  for (const part of ["header", "body", "buttons"] as const) {
    if (input[part] === undefined || input[part] === null) continue;
    const section = record(input[part]);
    if (!section) return undefined;
    const values: Record<string, string> = {};
    for (const [key, value] of Object.entries(section)) {
      if (typeof value !== "string") return undefined;
      values[key] = value;
    }
    out[part] = values;
  }
  return out;
}

/** Whether any value was given at all. */
export function hasTemplateValues(values: TemplateValues): boolean {
  return [values.header, values.body, values.buttons].some(
    (section) => section && Object.values(section).some((value) => value.trim())
  );
}
