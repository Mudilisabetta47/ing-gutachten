import { Reveal, SplitHeading } from '../motion/reveal';

export function SectionHeading({ eyebrow, title, text, className = '' }: { eyebrow: string; title: string; text?: string; className?: string }) {
  return (
    <div className={`max-w-3xl ${className}`}>
      <p className="eyebrow">{eyebrow}</p>
      <SplitHeading text={title} className="h2 mt-3" />
      {text && (
        <Reveal delay={0.1}>
          <p className="lead mt-5 max-w-2xl">{text}</p>
        </Reveal>
      )}
    </div>
  );
}
