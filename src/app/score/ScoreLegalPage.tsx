import Image from 'next/image';
import Link from 'next/link';
import type { LegalDocument } from './legalContent';
import styles from './legal.module.css';

const policies = [
  { href: '/score/privacy-policy', label: 'Privacy Policy' },
  { href: '/score/refund-policy', label: 'Refunds & Cancellation' },
  { href: '/score/terms-and-conditions', label: 'Terms & Conditions' },
];

export default function ScoreLegalPage({ document }: { document: LegalDocument }) {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/score" aria-label="CreditTrust score home" className={styles.brand}>
          <Image
            src="/assets/brand-preview/credittrust-loop-gradient-concept.png"
            alt="CreditTrust"
            width={2172}
            height={724}
            priority
          />
        </Link>
        <Link href="/score" className={styles.back}>
          Back to score journey <span aria-hidden="true">↗</span>
        </Link>
      </header>

      <main>
        <section className={styles.hero}>
          <div className={styles.heroInner}>
            <span className={styles.eyebrow}>CREDITTRUST / {document.eyebrow.toUpperCase()}</span>
            <h1>{document.title}</h1>
            <p>{document.intro}</p>
            <div className={styles.heroMeta}>
              <span>Last updated: {document.updatedAt}</span>
              <span>{document.sections.length} sections</span>
            </div>
          </div>
          <div className={styles.heroArt} aria-hidden="true">
            <span className={styles.artRing} />
            <span className={styles.artCard}>
              <span /> <span /> <span />
            </span>
            <span className={styles.artSeal}>CT</span>
          </div>
        </section>

        <div className={styles.content}>
          <nav className={styles.policyNav} aria-label="Legal pages">
            {policies.map((policy) => (
              <Link
                key={policy.href}
                href={policy.href}
                aria-current={policy.href.endsWith(document.slug) ? 'page' : undefined}
              >
                {policy.label}
              </Link>
            ))}
          </nav>

          <div className={styles.columns}>
            <aside className={styles.contents} aria-label="On this page">
              <span>ON THIS PAGE</span>
              {document.sections.map((section, index) => (
                <a key={section.title} href={`#section-${index + 1}`}>
                  <b>{String(index + 1).padStart(2, '0')}</b> {section.title}
                </a>
              ))}
            </aside>

            <article className={styles.article}>
              <div className={styles.ownership}>
                <span>WHO OPERATES CREDITTRUST</span>
                <p>
                  CreditTrust is a brand/platform owned, operated, and managed by Fin Coopers Tech
                  India Private Limited.
                </p>
              </div>
              {document.sections.map((section, index) => (
                <section id={`section-${index + 1}`} key={section.title} className={styles.section}>
                  <div className={styles.sectionNumber}>{String(index + 1).padStart(2, '0')}</div>
                  <div>
                    <h2>{section.title}</h2>
                    {section.body && <p>{section.body}</p>}
                    {section.bullets && (
                      <ul>
                        {section.bullets.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </section>
              ))}
              <div className={styles.help}>
                <span>NEED HELP?</span>
                <h2>Talk to the CreditTrust team.</h2>
                <p>
                  For policy questions, consent, payments or refund requests, email us from your
                  registered address. We may ask for verification before discussing sensitive
                  records.
                </p>
                <a href="mailto:support@credittrust.in">
                  support@credittrust.in <span aria-hidden="true">↗</span>
                </a>
              </div>
            </article>
          </div>
        </div>
      </main>

      <footer className={styles.footer}>
        <span>
          CreditTrust is a brand/platform owned and operated by Fin Coopers Tech India Private
          Limited.
        </span>
        <nav aria-label="Footer policies">
          {policies.map((policy) => (
            <Link key={policy.href} href={policy.href}>
              {policy.label}
            </Link>
          ))}
        </nav>
      </footer>
    </div>
  );
}
