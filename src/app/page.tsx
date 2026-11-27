import type { Metadata } from "next";
import Link from "next/link";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `${SITE_NAME} · Shared inbox for WhatsApp conversations`,
  description: SITE_DESCRIPTION,
};

function Icon({ d, className = "h-6 w-6" }: { d: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      className={className}
      aria-hidden="true"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
  );
}

const ICONS = {
  inbox:
    "M2.25 13.5h3.86a2.25 2.25 0 012.012 1.244l.256.512a2.25 2.25 0 002.013 1.244h3.218a2.25 2.25 0 002.013-1.244l.256-.512a2.25 2.25 0 012.013-1.244h3.859m-19.5.338V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18v-4.162c0-.224-.034-.447-.1-.661L19.24 5.338a2.25 2.25 0 00-2.15-1.588H6.911a2.25 2.25 0 00-2.15 1.588L2.35 13.177a2.25 2.25 0 00-.1.661z",
  photo:
    "M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z",
  clock: "M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z",
  template:
    "M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z",
  check: "M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  shield:
    "M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z",
  chat:
    "M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 01.865-.501 48.172 48.172 0 003.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z",
};

const features = [
  {
    icon: ICONS.inbox,
    title: "One inbox for the whole team",
    body: "Everyone who is signed in sees the same conversations, and new messages appear as they arrive.",
  },
  {
    icon: ICONS.photo,
    title: "Every kind of message",
    body: "Text, photos, voice notes, documents, locations, contacts, reactions and button replies all show up in the thread.",
  },
  {
    icon: ICONS.clock,
    title: "Reply in your own words for 24 hours",
    body: "When a customer writes in, your team can answer in their own words for the next 24 hours.",
  },
  {
    icon: ICONS.template,
    title: "Approved templates, filled in",
    body: "After that window, pick a template WhatsApp has approved, fill in the name, date or time, and preview it before it goes.",
  },
  {
    icon: ICONS.check,
    title: "Delivery status on every message",
    body: "Each message shows whether it was sent, delivered or read.",
  },
  {
    icon: ICONS.shield,
    title: "Access only for your operators",
    body: "Only people the business has approved can sign in, and each sent message records who sent it.",
  },
];

const steps = [
  {
    number: "01",
    title: "It runs on the business's own number",
    body: "The inbox connects to the business's WhatsApp Business number and Meta account through WhatsApp's official Cloud API.",
  },
  {
    number: "02",
    title: "Customers write in",
    body: "A customer messages the business on WhatsApp, and the conversation opens in the inbox for the team.",
  },
  {
    number: "03",
    title: "An operator answers",
    body: "A signed-in operator replies to that customer, or sends an approved template such as an appointment reminder they asked for.",
  },
];

const limits = [
  {
    title: "One message at a time",
    body: "Every message is sent by a signed-in person to one customer. There are no contact-list uploads, broadcasts or scheduled campaigns.",
  },
  {
    title: "Only people who expect it",
    body: "Replies go to customers who wrote to the business. Templates are for customers who agreed to hear from it.",
  },
  {
    title: "WhatsApp's rules built in",
    body: "When the 24-hour window closes, the inbox stops offering free-form replies and only offers templates WhatsApp has approved.",
  },
];

const conversations = [
  { name: "Asha R.", preview: "Yes please, thank you!", time: "10:42", unread: true },
  { name: "Ravi K.", preview: "Photo", time: "09:15", unread: false },
  { name: "Meera S.", preview: "See you on Monday.", time: "Yesterday", unread: false },
];

function Logo({ size }: { size: "sm" | "md" }) {
  return (
    <span
      className={`flex items-center justify-center bg-emerald-700 text-white ${
        size === "md" ? "h-8 w-8 rounded-lg" : "h-6 w-6 rounded-md"
      }`}
    >
      <Icon d={ICONS.chat} className={size === "md" ? "h-5 w-5" : "h-4 w-4"} />
    </span>
  );
}

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-white font-sans dark:bg-zinc-950">
      {/* Nav */}
      <header className="sticky top-0 z-30 border-b border-zinc-100 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2">
            <Logo size="md" />
            <span className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-white">
              {SITE_NAME}
            </span>
          </div>
          <nav className="hidden items-center gap-6 text-sm font-medium text-zinc-600 dark:text-zinc-400 md:flex">
            <a href="#features" className="transition-colors hover:text-zinc-900 dark:hover:text-white">
              What it does
            </a>
            <a href="#how-it-works" className="transition-colors hover:text-zinc-900 dark:hover:text-white">
              How it works
            </a>
            <a href="#limits" className="transition-colors hover:text-zinc-900 dark:hover:text-white">
              What it doesn&apos;t do
            </a>
          </nav>
          <Link
            href="/admin/login"
            className="rounded-full bg-emerald-700 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
          >
            Operator sign in
          </Link>
        </div>
      </header>

      <main className="flex flex-col">
        {/* Hero */}
        <section className="relative overflow-hidden bg-white dark:bg-zinc-950">
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-[600px] w-[600px] rounded-full bg-emerald-50 opacity-60 blur-3xl dark:bg-emerald-950/40" />
          </div>

          <div className="relative mx-auto max-w-6xl px-4 py-20 text-center sm:px-6 sm:py-28">
            <p className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-sm font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              Built on the WhatsApp Business Platform
            </p>

            <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-bold leading-tight tracking-tight text-zinc-900 dark:text-white sm:text-5xl lg:text-6xl lg:leading-tight">
              One shared inbox for your{" "}
              <span className="text-emerald-700 dark:text-emerald-400">customer conversations</span>
            </h1>

            <p className="mx-auto mt-6 max-w-xl text-lg leading-8 text-zinc-600 dark:text-zinc-400">
              Customers message your business on WhatsApp. Your team reads and answers from one
              place, one customer at a time.
            </p>

            <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
              <Link
                href="/admin/login"
                className="w-full rounded-full bg-emerald-700 px-8 py-3.5 text-base font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800 sm:w-auto"
              >
                Operator sign in
              </Link>
              <a
                href="#how-it-works"
                className="w-full rounded-full border border-zinc-200 bg-white px-8 py-3.5 text-base font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 sm:w-auto"
              >
                See how it works
              </a>
            </div>

            {/* Illustration of the inbox; the names and messages are examples. */}
            <div
              aria-hidden="true"
              className="mt-16 overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50 text-left shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="flex items-center gap-2 border-b border-zinc-200 bg-white px-5 py-3 dark:border-zinc-800 dark:bg-zinc-950">
                <span className="h-3 w-3 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                <span className="h-3 w-3 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                <span className="h-3 w-3 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                <span className="ml-4 text-xs text-zinc-500 dark:text-zinc-400">Inbox · example</span>
              </div>
              <div className="grid grid-cols-1 divide-y divide-zinc-200 dark:divide-zinc-800 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="p-5">
                  <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Conversations
                  </p>
                  <ul className="mt-3 space-y-1">
                    {conversations.map((c, i) => (
                      <li
                        key={c.name}
                        className={`flex items-center gap-3 rounded-xl px-2 py-2 ${
                          i === 0 ? "bg-white shadow-sm dark:bg-zinc-800" : ""
                        }`}
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-400">
                          {c.name[0]}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-zinc-900 dark:text-white">
                            {c.name}
                          </span>
                          <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
                            {c.preview}
                          </span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1">
                          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{c.time}</span>
                          {c.unread && <span className="h-2 w-2 rounded-full bg-emerald-600" />}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-col gap-3 p-5 sm:col-span-2">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-white">Asha R.</p>
                    <p className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-400">
                      Reply window open
                    </p>
                  </div>
                  <p className="max-w-[85%] self-start rounded-2xl bg-white px-3 py-2 text-sm text-zinc-800 shadow-sm dark:bg-zinc-800 dark:text-zinc-100">
                    Hi, can I move my appointment to Friday?
                  </p>
                  <div className="flex max-w-[85%] flex-col items-end gap-1 self-end">
                    <p className="rounded-2xl bg-emerald-700 px-3 py-2 text-sm text-white">
                      Of course. Friday at 5 pm is free. Shall I book it?
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Read</p>
                  </div>
                  <p className="max-w-[85%] self-start rounded-2xl bg-white px-3 py-2 text-sm text-zinc-800 shadow-sm dark:bg-zinc-800 dark:text-zinc-100">
                    Yes please, thank you!
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <p className="flex-1 rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400">
                      Type a reply…
                    </p>
                    <p className="rounded-full bg-emerald-700 px-4 py-2 text-sm font-medium text-white">Send</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6 sm:py-24">
          <div className="text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              What it does
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-4xl">
              Everything your team needs to answer customers
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-zinc-600 dark:text-zinc-400">
              {SITE_NAME} keeps a business&apos;s WhatsApp conversations in one place, so no customer
              waits because the right person was away.
            </p>
          </div>

          <ul className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <li
                key={f.title}
                className="rounded-2xl border border-zinc-100 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400">
                  <Icon d={f.icon} />
                </div>
                <h3 className="mt-4 font-semibold text-zinc-900 dark:text-white">{f.title}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{f.body}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-20 bg-zinc-50 dark:bg-zinc-900">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
            <div className="text-center">
              <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                How it works
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-4xl">
                A conversation, start to finish
              </h2>
            </div>

            <ol className="mt-14 grid gap-8 sm:grid-cols-3">
              {steps.map((step) => (
                <li key={step.number} className="flex flex-col gap-4">
                  <span
                    aria-hidden="true"
                    className="text-5xl font-black text-emerald-200 dark:text-emerald-900"
                  >
                    {step.number}
                  </span>
                  <h3 className="-mt-2 font-semibold text-zinc-900 dark:text-white">{step.title}</h3>
                  <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Limits */}
        <section id="limits" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6 sm:py-24">
          <div className="text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              What it doesn&apos;t do
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-4xl">
              Built for conversations, not broadcasts
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-zinc-600 dark:text-zinc-400">
              {SITE_NAME} is not a bulk-messaging tool. It is for answering people who chose to talk
              to the business.
            </p>
          </div>

          <ul className="mt-14 grid gap-6 sm:grid-cols-3">
            {limits.map((item) => (
              <li
                key={item.title}
                className="rounded-2xl border border-zinc-100 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                <h3 className="font-semibold text-zinc-900 dark:text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{item.body}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Sign in */}
        <section className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6 sm:pb-24">
          <div className="rounded-3xl bg-emerald-700 px-6 py-12 text-center shadow-xl sm:px-16 sm:py-14">
            <h2 className="text-2xl font-bold text-white sm:text-3xl">Already an operator?</h2>
            <p className="mx-auto mt-3 max-w-md text-base text-emerald-50">
              Sign in with the account your business set up for you.
            </p>
            <div className="mt-8 flex justify-center">
              <Link
                href="/admin/login"
                className="w-full rounded-full bg-white px-8 py-3.5 text-base font-semibold text-emerald-800 shadow-sm transition-colors hover:bg-emerald-50 sm:w-auto"
              >
                Sign in to the inbox
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-100 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-10 sm:px-6">
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-white">
              <Logo size="sm" />
              {SITE_NAME}
            </div>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              © {new Date().getFullYear()} {SITE_NAME}
            </p>
          </div>
          <p className="text-center text-xs leading-5 text-zinc-500 dark:text-zinc-400 sm:text-left">
            WhatsApp is a trademark of WhatsApp LLC. {SITE_NAME} is an independent product and is not
            affiliated with, endorsed by or sponsored by WhatsApp or Meta.
          </p>
        </div>
      </footer>
    </div>
  );
}
