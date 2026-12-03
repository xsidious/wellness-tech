import type { Metadata } from "next";
import { buildSeoMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildSeoMetadata({
  title: "Celexo and Lumidor Exosomes",
  description: "Celexo topical and Lumidor exosome-infused products for licensed aesthetic practices.",
  canonicalPath: "/exosomes",
});

import { MarketingShell } from "@/components/MarketingShell";
import { PageBanner } from "@/components/PageBanner";
import { photos } from "@/lib/photos";
import { exosomeCatalog, exosomeUse } from "@/lib/exosome-catalog";
import { KianPayLinkCta } from "@/components/KianPayLinkCta";

export default function ExosomesPage() {
  const lines = [...exosomeCatalog].sort(
    (a, b) => a.category.localeCompare(b.category) || a.sku.localeCompare(b.sku),
  );
  const groups = new Map<string, typeof lines>();
  for (const line of lines) {
    const bucket = groups.get(line.category) || [];
    bucket.push(line);
    groups.set(line.category, bucket);
  }
  return (
    <MarketingShell>
      <PageBanner
        kicker="Exosomes"
        title="Celexo and Lumidor, listed for practices."
        lede="Celexo lines are for topical use. Lumidor lines are exosome-infused topicals. Practice pricing is available after portal login; checkout stays held until compliance confirms labeling and intended use."
        image={photos.exosomes}
      />
      <section className="wrap section stack">
        <p className="note" style={{ margin: 0 }}>
          {lines.length} Celexo / Lumidor lines in the public catalog. Portal checkout for exosomes remains held for compliance.
        </p>
        <KianPayLinkCta
          subject="KIAN pay link: exosome order"
          label="Request an exosome pay link"
          detail="Send the items and quantities you want. We reply with a secure KIAN Privé pay link, and you pay by card there."
        />
        {[...groups.entries()].map(([category, items]) => (
          <div className="stack" key={category}>
            <h2 style={{ margin: 0 }}>{category}</h2>
            <p className="muted" style={{ margin: 0 }}>{exosomeUse(category)}</p>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Item</th><th>Product</th><th>Size</th></tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.sku}>
                      <td>{item.sku}</td>
                      <td>{item.name}</td>
                      <td>{item.size}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </section>
    </MarketingShell>
  );
}
