import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getJournalArticles } from "@/lib/queries";
import { RichTextContent } from "@/components/RichTextContent";

export const dynamic = "force-dynamic";

export default async function JournalPage() {
  const { items: articles } = await getJournalArticles();

  return (
    <div className="bg-[#F8FAFC] pb-24">
      <section className="border-b border-slate-200 bg-gradient-to-b from-blue-50 to-white py-14 text-slate-900 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="text-[11px] font-semibold tracking-[0.22em] text-blue-600 uppercase">
            The Editorial Dispatch
          </span>
          <h1 className="font-editorial mt-2 text-4xl font-semibold text-slate-900 sm:text-5xl">
            Travel Journal &amp; Seasonal Notes
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Insights from our regional curators on timing monsoon retreats,
            sakura windows, and coastal holiday living.
          </p>
        </div>
      </section>

      <div className="mx-auto mt-12 max-w-5xl space-y-10 px-4 sm:px-6 lg:px-8">
        {articles.map((article) => (
          <article
            key={article.slug}
            id={article.slug}
            className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
          >
            <div className="grid md:grid-cols-12">
              <div className="relative min-h-[240px] bg-[#0B1B34] md:col-span-5">
                <Image
                  src={article.coverImage}
                  alt={article.title}
                  fill
                  className="object-cover"
                  sizes="(max-width: 768px) 100vw, 40vw"
                />
              </div>
              <div className="p-7 sm:p-9 md:col-span-7">
                <div className="flex items-center justify-between text-[11px] font-semibold tracking-[0.16em] text-[#9C7936] uppercase">
                  <span>{article.category}</span>
                  <span className="text-slate-400">{article.readTime}</span>
                </div>
                <h2 className="font-editorial mt-2 text-3xl font-semibold text-[#0B1B34]">
                  {article.title}
                </h2>
                <p className="mt-3 text-sm font-medium text-slate-700">
                  {article.excerpt}
                </p>
                <RichTextContent
                  content={article.content}
                  className="mt-4 text-sm leading-relaxed text-slate-600"
                />
                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
                  <div className="text-xs text-slate-500">
                    Written by{" "}
                    <span className="font-semibold text-[#0B1B34]">
                      {article.authorName}
                    </span>{" "}
                    · {article.authorRole}
                  </div>
                  <Link
                    href="/inquire"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#0B1B34] uppercase hover:text-[#9C7936]"
                  >
                    Ask Curator
                    <ArrowRight className="h-3.5 w-3.5 text-[#C5A059]" />
                  </Link>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
