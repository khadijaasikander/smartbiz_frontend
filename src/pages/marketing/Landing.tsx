import { Link } from 'react-router-dom';
import {
  Package, ShoppingBag, Truck, Receipt, Sparkles, ShieldCheck,
  Check, ArrowRight, Coffee, Scissors, Store,
} from 'lucide-react';
import styles from './Landing.module.css';

const FEATURES = [
  {
    icon: Package,
    title: 'Inventory',
    description: 'Track stock levels in real time, get low-stock alerts before you run out, and organize products by category.',
  },
  {
    icon: ShoppingBag,
    title: 'Orders',
    description: 'Log walk-in and online sales in seconds. Stock updates itself the moment an order goes through.',
  },
  {
    icon: Truck,
    title: 'Vendors & Purchase Orders',
    description: "Keep every supplier's price list in one place, and turn a low-stock alert into a purchase order in a few clicks.",
  },
  {
    icon: Receipt,
    title: 'Expenses',
    description: 'Log expenses as they happen. SmartBiz suggests the right category automatically, so bookkeeping stays out of your way.',
  },
  {
    icon: Sparkles,
    title: 'AI Assistant',
    description: 'Ask "how did this week compare to last month?" or "reorder what\'s running low" — in plain language, no reports to dig through.',
  },
  {
    icon: ShieldCheck,
    title: 'Built for one business: yours',
    description: 'Every account is fully separated from every other. Your data is never visible to any other business on SmartBiz.',
  },
];

const STEPS = [
  { number: '01', title: 'Register your business', description: 'Add your business name and you\'re set up in under a minute.' },
  { number: '02', title: 'Verify your email', description: 'A 6-digit code confirms it\'s really you — no passwords to remember beyond your own.' },
  { number: '03', title: 'Start tracking', description: 'Add your first products, log an order, and watch your dashboard fill in.' },
];

const PLANS = [
  {
    name: 'Free',
    price: 'PKR 0',
    period: '',
    features: ['50 products', '100 orders / month', '3 employees', '5 AI insights / month', '2 team members'],
    cta: 'Start for Free',
    highlighted: false,
    comingSoon: false,
  },
  {
    name: 'Pro',
    price: 'PKR 2,999',
    period: '/mo',
    features: ['Unlimited products', 'Unlimited orders', '20 employees', '50 AI insights / month', '10 team members'],
    cta: 'Coming Soon',
    highlighted: true,
    comingSoon: true,
  },
  {
    name: 'Enterprise',
    price: 'PKR 7,999',
    period: '/mo',
    features: ['Unlimited products', 'Unlimited orders', 'Unlimited employees', 'Unlimited AI insights', 'Unlimited team members'],
    cta: 'Coming Soon',
    highlighted: false,
    comingSoon: true,
  },
];

export default function Landing() {
  return (
    <div className={styles.page}>
      <nav className={styles.nav}>
        <div className={styles.navInner}>
          <span className={styles.logo}>SmartBiz</span>
          <div className={styles.navLinks}>
            <a href="#features">Features</a>
            <a href="#pricing">Pricing</a>
            <Link to="/login" className={styles.navLogin}>
              Log in
            </Link>
          </div>
        </div>
      </nav>

      <header className={styles.hero}>
        <div className={styles.heroContent}>
          <span className={styles.eyebrow}>For cafés, salons &amp; shops across Pakistan</span>
          <h1 className={styles.heroTitle}>
            Everything your shop runs on, <span className={styles.heroTitleAccent}>in one place.</span>
          </h1>
          <p className={styles.heroSubtitle}>
            Track inventory, orders, vendors and expenses — then ask SmartBiz's AI what to do next.
          </p>
          <div className={styles.heroActions}>
            <Link to="/register" className={styles.ctaPrimary}>
              Start for Free <ArrowRight size={16} />
            </Link>
            <Link to="/login" className={styles.ctaSecondary}>
              Log in
            </Link>
          </div>
        </div>

        <div className={styles.heroVisual} aria-hidden="true">
          <div className={styles.receipt}>
            <div className={styles.receiptEdgeTop} />
            <div className={styles.receiptBody}>
              <div className={styles.receiptHeader}>
                <span>SMARTBIZ</span>
                <span>TODAY</span>
              </div>
              <div className={styles.receiptLine} style={{ animationDelay: '0.1s' }}>
                <span>2× Cappuccino</span>
                <span>PKR 900</span>
              </div>
              <div className={styles.receiptLine} style={{ animationDelay: '0.3s' }}>
                <span>1× Haircut &amp; Wash</span>
                <span>PKR 1,500</span>
              </div>
              <div className={styles.receiptDivider} />
              <div className={styles.receiptAlert} style={{ animationDelay: '0.5s' }}>
                ⚠ Bowls — 4 left, below threshold
              </div>
              <div className={styles.receiptAi} style={{ animationDelay: '0.7s' }}>
                <Sparkles size={12} /> Reorder 20 units suggested
              </div>
              <div className={styles.receiptDivider} />
              <div className={styles.receiptTotal} style={{ animationDelay: '0.9s' }}>
                <span>TRACKED TODAY</span>
                <span>PKR 2,400</span>
              </div>
            </div>
            <div className={styles.receiptEdgeBottom} />
          </div>
        </div>
      </header>

      <section className={styles.audienceBand}>
        <div className={styles.audienceItem}>
          <Coffee size={20} />
          <span>Cafés</span>
        </div>
        <div className={styles.audienceItem}>
          <Scissors size={20} />
          <span>Salons</span>
        </div>
        <div className={styles.audienceItem}>
          <Store size={20} />
          <span>Retail Shops</span>
        </div>
      </section>

      <section id="features" className={styles.section}>
        <h2 className={styles.sectionTitle}>Run the whole business, not just the till</h2>
        <p className={styles.sectionSubtitle}>Six tools, built to work together instead of six separate spreadsheets.</p>

        <div className={styles.featureGrid}>
          {FEATURES.map((feature) => (
            <div key={feature.title} className={styles.featureCard}>
              <div className={styles.featureIcon}>
                <feature.icon size={20} />
              </div>
              <h3 className={styles.featureTitle}>{feature.title}</h3>
              <p className={styles.featureDescription}>{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how-it-works" className={styles.stepsSection}>
        <h2 className={styles.sectionTitle}>Set up in three steps</h2>
        <div className={styles.stepsGrid}>
          {STEPS.map((step) => (
            <div key={step.number} className={styles.stepCard}>
              <span className={styles.stepNumber}>{step.number}</span>
              <h3 className={styles.stepTitle}>{step.title}</h3>
              <p className={styles.stepDescription}>{step.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="pricing" className={styles.section}>
        <h2 className={styles.sectionTitle}>Simple pricing, in rupees</h2>
        <p className={styles.sectionSubtitle}>Start free. Upgrade only once your business outgrows it.</p>

        <div className={styles.pricingGrid}>
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`${styles.pricingCard} ${plan.highlighted ? styles.pricingCardHighlighted : ''}`}
            >
              {plan.highlighted && <span className={styles.popularBadge}>Most Popular</span>}
              <h3 className={styles.planName}>{plan.name}</h3>
              <div className={styles.planPrice}>
                {plan.price}
                <span className={styles.planPeriod}>{plan.period}</span>
              </div>
              <ul className={styles.planFeatures}>
                {plan.features.map((f) => (
                  <li key={f}>
                    <Check size={14} /> {f}
                  </li>
                ))}
              </ul>
              {plan.comingSoon ? (
                <span
                  className={`${plan.highlighted ? styles.ctaPrimary : styles.ctaSecondary} ${styles.ctaDisabled}`}
                  aria-disabled="true"
                  title="Paid plans are coming soon — start on the Free plan today"
                >
                  {plan.cta}
                </span>
              ) : (
                <Link
                  to="/register"
                  className={plan.highlighted ? styles.ctaPrimary : styles.ctaSecondary}
                >
                  {plan.cta}
                </Link>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className={styles.finalCta}>
        <h2 className={styles.finalCtaTitle}>Ready to run your business smarter?</h2>
        <Link to="/register" className={styles.ctaPrimary}>
          Start for Free <ArrowRight size={16} />
        </Link>
      </section>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div>
            <span className={styles.logo}>SmartBiz</span>
            <p className={styles.footerTagline}>Run smarter. Grow faster.</p>
          </div>
          <div className={styles.footerLinks}>
            <Link to="/login">Log in</Link>
            <Link to="/register">Register</Link>
          </div>
        </div>
        <p className={styles.footerCopyright}>© {new Date().getFullYear()} SmartBiz. All rights reserved.</p>
      </footer>
    </div>
  );
}