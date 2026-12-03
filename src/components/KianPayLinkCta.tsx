/** Exosome and Celexo PRO checkout is held on Wellness Tech, so payment runs through a KIAN Privé pay link. */
export function KianPayLinkCta({ subject, label, detail }: { subject: string; label: string; detail: string }) {
  const href = `mailto:Admin@thewellnesstech.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
    "Practice name:\nContact name and phone:\nShip-to address:\nItems and quantities:\n",
  )}`;
  return (
    <article className="panel stack">
      <b>Pay with a KIAN Privé pay link</b>
      <span>{detail}</span>
      <div>
        <a className="btn btn-accent" href={href}>
          {label}
        </a>
      </div>
    </article>
  );
}
