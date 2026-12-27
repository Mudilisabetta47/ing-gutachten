import { Reveal, SplitHeading } from '../motion/reveal';

/** Headline on the left, explanatory text on the right – set on a shared baseline. */
export function SectionHeading({ title, text, className = '' }: { title: string; text?: string; className?: string }) {
  return (
    <div className={`grid gap-6 lg:grid-cols-[1.25fr_1fr] lg:items-end lg:gap-16 ${className}`}>
      <SplitHeading text={title} className="h2 max-w-3xl" />
      {text && (
        <Reveal delay={0.1}>
          <p className="lead max-w-xl">{text}</p>
        </Reveal>
      )}
    </div>
  );
}
