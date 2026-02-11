"use client";

import React, { useState } from "react";
import {
  ArrowPathIcon,
  ArrowDownTrayIcon,
  LinkIcon,
  ClipboardIcon,
  GlobeAltIcon,
} from "@heroicons/react/24/outline";
import { FaGithub } from "react-icons/fa";
import ClipLoader from "react-spinners/ClipLoader";

/* ---------- types ---------- */
interface PageData {
  url: string;
  html: string;
  title: string;
  description: string;
  favicon: string | null;
}

/* ---------- helper: absolutise URLs ---------- */
function makeUrlsAbsolute(html: string, base: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");

  const rebase = (sel: string, attr: string) =>
    doc.querySelectorAll(sel).forEach((el) => {
      const v = el.getAttribute(attr);
      if (v && !/^https?:|^data:/.test(v))
        el.setAttribute(attr, new URL(v, base).href);
    });

  rebase("img[src]", "src");
  rebase("script[src]", "src");
  rebase("link[href]", "href");

  doc.querySelectorAll("a[href]").forEach((a) => {
    const h = a.getAttribute("href")!;
    if (!/^(https?:|#|mailto:)/.test(h))
      a.setAttribute("href", new URL(h, base).href);
  });

  return doc.documentElement.outerHTML;
}

/* spinner */
const Spinner = () => <ClipLoader size={18} color="#3b82f6" />;

/* ---------- main component ---------- */
export default function Home() {
  const [url, setUrl] = useState("");
  const [pages, setPages] = useState<PageData[]>([]);
  const [sel, setSel] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setErr] = useState<string | null>(null);

  async function cloneSite(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setPages([]);
    if (!url) return setErr("Please enter a URL");
    setLoading(true);

    try {
      const r = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/clone`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url }),
        }
      );

      if (!r.ok) {
        const msg = (await r.json()).detail || "Clone failed";
        throw new Error(msg);
      }

      const out = await r.json();
      if (!out.pages?.length) throw new Error("No pages returned");

      setPages(out.pages);
      setSel(0);
    } catch (e) {
      if (e instanceof Error) setErr(e.message);
      else setErr("Unknown error");
    }

    setLoading(false);
  }

  function download(p: PageData) {
    const slug =
      p.title?.trim().replace(/\s+/g, "_").toLowerCase().slice(0, 30) ||
      p.url.replace(/[^a-z0-9]/gi, "_");

    const blob = new Blob([p.html], { type: "text/html" });
    const a = Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(blob),
      download: slug + ".html",
    });

    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground container">
      {/* Header */}
      <header className="flex items-center gap-2 px-6 py-4">
        <img src="/favicon.ico" alt="" className="h-6 w-6" />
        <h1 className="text-2xl font-bold tracking-tight">
          Orchids Website Cloner
        </h1>
      </header>

      {/* Input */}
      <form
        onSubmit={cloneSite}
        className="mx-auto w-full max-w-2xl flex items-center gap-3 px-4"
      >
        <LinkIcon className="h-5 w-5 text-gray-400" />
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com"
          type="url"
          required
          className="flex-grow bg-white/60 dark:bg-white/10 px-3 py-2 rounded-l-md border"
        />
        <button
          disabled={loading}
          className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-r-md flex items-center gap-2"
        >
          {loading ? <Spinner /> : <ArrowPathIcon className="h-5 w-5" />}
          {loading ? "Cloning..." : "Clone"}
        </button>
      </form>

      {/* Error */}
      {error && (
        <p className="text-center mt-4 text-red-500">{error}</p>
      )}

      {/* Empty */}
      {pages.length === 0 && !loading && !error && (
        <p className="mt-12 text-gray-500 text-center">
          Paste a URL above and hit <em>Clone</em>
        </p>
      )}

      {/* Main */}
      {pages.length > 0 && (
        <div className="mt-8 flex flex-col md:flex-row flex-grow gap-6 w-full max-w-7xl mx-auto px-4">
          <aside className="md:w-64 bg-white/70 dark:bg-gray-900/60 rounded-lg shadow p-4 max-h-[500px] overflow-y-auto">
            <h2 className="font-semibold mb-3">Pages</h2>
            <ul className="space-y-2">
              {pages.map((p, i) => (
                <li key={p.url}>
                  <button
                    onClick={() => setSel(i)}
                    className={`truncate w-full text-left ${
                      i === sel
                        ? "font-medium text-blue-600"
                        : "hover:underline"
                    }`}
                  >
                    {p.title || p.url}
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          <section className="flex-1 flex flex-col bg-white/70 dark:bg-gray-900/60 rounded-lg shadow overflow-hidden">
            <div className="flex justify-between items-center px-4 py-2 border-b">
              <span className="truncate">{pages[sel].title}</span>
              <div className="flex items-center gap-3">
                <button
                  onClick={() =>
                    navigator.clipboard.writeText(pages[sel].url)
                  }
                >
                  <ClipboardIcon className="h-4 w-4" />
                </button>

                <button
                  onClick={() => download(pages[sel])}
                  className="inline-flex items-center gap-1 text-green-600"
                >
                  <ArrowDownTrayIcon className="h-4 w-4" />
                  Download
                </button>
              </div>
            </div>

            <iframe
              sandbox="allow-same-origin allow-scripts"
              srcDoc={makeUrlsAbsolute(
                pages[sel].html,
                pages[sel].url
              )}
              className="flex-grow border-0 min-h-[600px] w-full"
              title="Preview"
            />
          </section>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t mt-12 px-6 py-6 flex items-center justify-center gap-6 text-gray-500">
        <p>
          © {new Date().getFullYear()} <b>Orchids</b>
        </p>

        <a href="https://github.com/your-repo" target="_blank">
          <FaGithub className="h-5 w-5" />
        </a>

        <a href="https://orchids.ai" target="_blank">
          <GlobeAltIcon className="h-5 w-5" />
        </a>
      </footer>
    </div>
  );
}
