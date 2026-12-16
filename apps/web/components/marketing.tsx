'use client';
import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useState, type ReactNode } from 'react';
import { motion, useScroll, useReducedMotion, useTransform } from 'motion/react';
import {
  Menu,
  X,
  Moon,
  Sun,
  Play,
  ShieldCheck,
  ArrowUpRight,
  Wallet,
  Utensils,
  Train,
  BookOpen,
  Users,
  ScanLine,
  Sparkles,
  ChartNoAxesCombined,
  Target,
  Smartphone,
} from 'lucide-react';
import { Brand, Button, CTA, Field, Form } from './ui';
import { theme } from './providers';
import { request } from '@/lib/api';
import { inr } from '@/lib/utils';
const nav = [
  ['Features', 'features'],
  ['How it works', 'how-it-works'],
  ['Demo', 'demo'],
  ['About', 'about'],
  ['FAQ', 'faq'],
];
export function Website({ children }: { children: ReactNode }) {
  const [open, set] = useState(false),
    { scrollYProgress } = useScroll();
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') set(false);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, []);
  return (
    <div className="website">
      <header className="top">
        <div className="wrap spread">
          <Brand />
          <nav className={open ? 'links show' : 'links'}>
            {nav.map(([name, p]) => (
              <Link key={p} href={'/' + p} onClick={() => set(false)}>
                {name}
              </Link>
            ))}
            <Link className="mobile" href="/login">
              Log in
            </Link>
            <Button
              variant="ghost"
              className="mobile"
              onClick={() => theme(document.documentElement.classList.contains('dark') ? 'LIGHT' : 'DARK')}
            >
              Change theme
            </Button>
          </nav>
          <div className="row">
            <Button
              aria-label="Switch theme"
              variant="ghost"
              size="icon"
              onClick={() => theme(document.documentElement.classList.contains('dark') ? 'LIGHT' : 'DARK')}
            >
              <Moon className="transparent" />
              <Sun className="white" />
            </Button>
            <Link className="desktop" href="/login">
              Log in
            </Link>
            <Button className="start" asChild>
              <Link href="/signup">
                Get started <ArrowUpRight />
              </Link>
            </Button>
            <Button
              className="mobile"
              variant="ghost"
              size="icon"
              aria-label="Menu"
              aria-expanded={open}
              onClick={() => set(!open)}
            >
              {open ? <X /> : <Menu />}
            </Button>
          </div>
        </div>
        <motion.div className="scroll" style={{ scaleX: scrollYProgress }} />
      </header>
      <main id="main" className="wrap">
        {children}
      </main>
      <footer className="wrap">
        <div>
          <Brand />
          <p>Student life. Smarter spending.</p>
        </div>
        {[
          nav.slice(0, 3),
          [...nav.slice(3), ['Contact', 'contact']],
          [
            ['Privacy', 'privacy'],
            ['Terms', 'terms'],
            ['Log in', 'login'],
          ],
        ].map((g, i) => (
          <nav key={i}>
            <b>{['Product', 'UniSpent', 'Account'][i]}</b>
            {g.map(([n, p]) => (
              <Link href={'/' + p} key={p}>
                {n}
              </Link>
            ))}
          </nav>
        ))}
      </footer>
    </div>
  );
}
function Reveal({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <motion.section
      initial={false}
      whileInView={reduced ? {} : { y: [16, 0] }}
      viewport={{ once: true }}
      transition={{ duration: 0.46 }}
    >
      {children}
    </motion.section>
  );
}
type Install = Event & { prompt: () => Promise<unknown> };
function InstallApp() {
  const [offer, save] = useState<Install>();
  useEffect(() => {
    const capture = (e: Event) => {
      e.preventDefault();
      save(e as Install);
    };
    window.addEventListener('beforeinstallprompt', capture);
    return () => window.removeEventListener('beforeinstallprompt', capture);
  }, []);
  return offer ? (
    <Button
      variant="outline"
      onClick={() => {
        void offer.prompt();
        save(undefined);
      }}
    >
      Install UniSpent
    </Button>
  ) : (
    <details>
      <summary>Installation steps</summary>
      <p>
        On iPhone, use Share in Safari and choose Add to Home Screen. In Chrome, open the browser menu and
        choose Install app when offered. You can always use this site in your browser.
      </p>
    </details>
  );
}
function Hero() {
  const { scrollY } = useScroll(),
    y = useTransform(scrollY, [0, 700], [0, 50]),
    reduced = useReducedMotion();
  return (
    <section className="hero">
      <div>
        <div className="kicker">
          <span /> Built for Indian students
        </div>
        <h1>
          Make your
          <br />
          pocket money
          <br />
          <em>last.</em>
        </h1>
        <p>Track everyday expenses, split bills with friends and know what’s safe to spend today.</p>
        <div className="row">
          <CTA to="/signup">Get started free</CTA>
          <CTA to="/demo" secondary>
            <Play /> Try the demo
          </CTA>
        </div>
        <small className="row">
          <ShieldCheck /> No bank connection required
        </small>
      </div>
      <motion.div aria-label="Fictional example" className="orbit" style={{ y: reduced ? 0 : y }}>
        <i />
        <Image
          src="/wallet.webp"
          width={850}
          height={850}
          alt="Navy pocket wallet and floating rupee coins"
          priority
          sizes="(max-width:780px) 80vw, 460px"
        />
        <div className="float safe">
          <div className="row">
            <span className="tile">
              <Wallet />
            </span>
            Safe to spend
          </div>
          <b>
            ₹320 <small>/ today</small>
          </b>
          <progress value="72" max="100" />
        </div>
        <div className="float food row">
          <span className="tile">
            <Utensils />
          </span>
          <div>
            Canteen lunch<small>Food & drinks</small>
          </div>
          <strong>−₹85</strong>
        </div>
      </motion.div>
    </section>
  );
}
function Campus() {
  const [index, set] = useState(0);
  const examples = [
    [
      'Day scholar',
      'Metro fares and chai breaks add up.',
      'metro',
      'Track each commute in the wallet you actually paid from.',
    ],
    [
      'Hosteller',
      'One pizza, four people, one payer.',
      'pizza',
      'Record the bill once and keep personal spending separate from what friends owe you.',
    ],
    [
      'PG resident',
      'The rent is due before your allowance.',
      'hostel',
      'Plan fixed costs before deciding what’s left for the week.',
    ],
  ];
  const [title, problem, photo, answer] = examples[index];
  return (
    <Reveal>
      <div className="campus">
        <div className="stack">
          <span className="eyebrow">Life between allowances</span>
          <h2>Where did it all go?</h2>
          <div className="row tabs">
            {examples.map(([s], i) => (
              <Button
                key={s}
                variant={i === index ? 'primary' : 'outline'}
                aria-pressed={i === index}
                onClick={() => set(i)}
              >
                {s}
              </Button>
            ))}
          </div>
          <h3>{problem}</h3>
          <p>{answer}</p>
        </div>
        <div className="scene">
          <Image src={'/' + photo + '.webp'} key={photo} width={502} height={502} alt={title + ' life'} />
          <Image width={180} height={180} src="/pack.webp" alt="" />
        </div>
      </div>
    </Reveal>
  );
}
const entries = [
  ['Canteen lunch', 8500, Utensils],
  ['Metro top-up', 20000, Train],
  ['Lab notebook', 6500, BookOpen],
] as const;
export function Demo() {
  const [rows, set] = useState<{ name: string; n: bigint }[]>([]),
    [tab, pick] = useState(0);
  const total = rows.reduce((s, x) => s + x.n, 35000n),
    left = 355000n - total;
  return (
    <div className="showcase">
      <div className="spread">
        <div>
          <span className="eyebrow">Interactive demo · fictional data</span>
          <h2>A week on campus</h2>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            set([]);
            pick(0);
          }}
        >
          Reset demo
        </Button>
      </div>
      <div className="columns">
        <div className="stack">
          <div className="balance">
            <div className="row">
              <Wallet /> Safe to spend today
            </div>
            <h2>{inr(left > 0n ? left / 10n : 0n)}</h2>
            <p>{inr(left)} left · 10 days to allowance</p>
          </div>
          <div className="row tabs">
            {['Spending', 'Budget', 'Split'].map((s, i) => (
              <Button
                key={i}
                aria-pressed={i === tab}
                variant={tab === i ? 'primary' : 'ghost'}
                onClick={() => pick(i)}
              >
                {s}
              </Button>
            ))}
          </div>
          {!tab ? (
            <div className="bars">
              {[90, 185, 130, 215, 175, 95, Number(total) / 100].map((x, i, a) => (
                <div key={i} title={inr(BigInt(Math.round(x * 100)))}>
                  <i style={{ height: Math.max(4, (x / Math.max(...a)) * 100) + '%' }} />
                  {'MTWTFSS'[i]}
                </div>
              ))}
            </div>
          ) : tab === 1 ? (
            <div>
              Today’s food & essentials · {inr(total)} of ₹500
              <progress max="50000" value={Number(total)} />
              {total > 50000n ? 'Over budget' : 'Within budget'}
            </div>
          ) : (
            <div>
              Lunch with two friends · ₹85<p>Your share ₹28.34 · Friends ₹28.33 each</p>
            </div>
          )}
        </div>
        <div className="card stack">
          <h3>Today’s activity</h3>
          {rows.map((x, i) => (
            <div className="spread" key={i}>
              {x.name}
              <b>−{inr(x.n)}</b>
            </div>
          ))}
          {entries.map(([n, x, Icon]) => (
            <div className="spread" key={n}>
              <span className="row">
                <span className="tile">
                  <Icon />
                </span>
                {n}
              </span>
              <b>−{inr(String(x))}</b>
            </div>
          ))}
          <Form
            submit="Add demo expense"
            reset
            message="Demo updated"
            run={(v) => {
              if (!BigInt(v.n)) throw Error('Enter a positive amount.');
              set([{ name: v.name, n: BigInt(v.n) }, ...rows]);
            }}
          >
            <div className="columns">
              <Field title="Expense" name="name" maxLength={30} placeholder="Chai" />
              <Field title="Amount" name="n" money />
            </div>
          </Form>
        </div>
      </div>
    </div>
  );
}
const features = [
  [
    'Smart Budget',
    'Leave room for the essentials. Set aside rent, savings and money you owe before dividing what’s left across your allowance cycle.',
    Wallet,
    'metro',
  ],
  [
    'Smart Entry',
    'Try a short note. Review the amount and category before you save. Local rules handle supported phrases. External AI is pending approval.',
    Sparkles,
    'chai',
  ],
  [
    'Smart Scan',
    'Read a receipt on your device. Review the extracted text before sending it for a draft. Keeping an original is optional.',
    ScanLine,
    'mobile',
  ],
  [
    'Split expenses',
    'Split a pizza equally, by percentage or by exact amounts. Confirm what you owe and track repayments made outside UniSpent.',
    Users,
    'pizza',
  ],
  [
    'Savings goals',
    'Reserve a little for the next trip. Your wallet stays intact and you can release the reserve whenever plans change.',
    Target,
    'hostel',
  ],
  [
    'Spending insights',
    'See daily trends, category breakdowns and spending patterns. Open any period to see the entries behind it.',
    ChartNoAxesCombined,
    'campus',
  ],
] as const;
export function Features() {
  const [idx, set] = useState(0),
    [title, copy, Icon, photo] = features[idx];
  return (
    <Reveal>
      <div className="feature">
        <div>
          <span className="eyebrow">Your everyday toolkit</span>
          <h2>One place for college money.</h2>
          {features.map(([n, c, I], i) => (
            <div key={n}>
              <button aria-expanded={idx === i} onClick={() => set(i)}>
                <I />
                {n}
              </button>
              {idx === i && <p>{c}</p>}
            </div>
          ))}
        </div>
        <div className="photo">
          <Image
            key={photo}
            src={'/' + photo + '.webp'}
            width={502}
            height={502}
            alt={
              [
                'Campus commute',
                'Chai and snacks',
                'Checking a phone',
                'Sharing pizza',
                'Hostel roommates',
                'Campus life',
              ][idx]
            }
          />
          {[2, 4].includes(idx) && (
            <Image
              className="sticker"
              alt=""
              src={idx === 2 ? '/scan.webp' : '/goal.webp'}
              width={165}
              height={165}
            />
          )}
          <div className="float" key={title}>
            <div className="row">
              <Icon />
              {title} · Example
            </div>
            <b>
              {
                [
                  '₹320 per day',
                  '“Chai 30” → ₹30',
                  'Receipt → Review ₹85',
                  '₹600 ÷ 3 = ₹200',
                  'Trip fund · ₹1,500',
                  'Food · ₹850 this week',
                ][idx]
              }
            </b>
            {(idx === 0 || idx === 4) && <progress max="100" value={idx ? 50 : 72} />}
          </div>
        </div>
      </div>
      <p className="sr-only">{copy}</p>
    </Reveal>
  );
}
export function Steps() {
  return (
    <Reveal>
      <h2>From allowance to everyday.</h2>
      <div className="three">
        {[
          [
            '01',
            'Set your cycle',
            'Day scholar, hosteller or PG resident? Choose your routine, add wallets and record money you actually have.',
          ],
          [
            '02',
            'Log the little things',
            'Type a quick note, scan a receipt or enter an amount by hand. Check it before you save.',
          ],
          [
            '03',
            'Plan tomorrow',
            'Review your daily limit, reserve money for a goal and settle shared bills outside the app.',
          ],
        ].map(([a, b, c]) => (
          <div key={a}>
            <span className="eyebrow">{a}</span>
            <h3>{b}</h3>
            <p>{c}</p>
          </div>
        ))}
      </div>
    </Reveal>
  );
}
export function FAQ() {
  return (
    <div className="faq">
      <h2>Questions, answered.</h2>
      {[
        ['Is UniSpent free?', 'Yes. No subscription or payment information is required.'],
        [
          'Do I link a bank account?',
          'No. Enter balances manually. UPI is a label for how you paid. UniSpent cannot move money.',
        ],
        [
          'What happens to my receipt?',
          'Text extraction runs on your device. Reviewed text goes to our server for parsing. Saving an original requires opt-in.',
        ],
        [
          'Can I use AI?',
          'Smart Entry can draft supported notes locally on the server. External AI processing is unavailable pending provider approval. Always check each row.',
        ],
        [
          'Can I install it?',
          'Use Install or Add to Home Screen in a supported browser. You need a connection for account data and changes.',
        ],
        [
          'How do I leave?',
          'Sign in again, then request deletion from Settings. Access is blocked pending review. Retention rules are under review.',
        ],
      ].map(([q, a]) => (
        <details key={q}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
    </div>
  );
}
export function Contact({ privatePage = false }: { privatePage?: boolean }) {
  return (
    <Form
      submit="Send message"
      message="Message received by UniSpent."
      reset
      run={(v) => request(privatePage ? '/feedback' : '/contact', 'POST', v, crypto.randomUUID())}
    >
      <p>Leave out passwords, financial details and verification codes.</p>
      <Field title="Topic" name="type" options={['SUPPORT', 'BUG', 'SUGGESTION']} />
      <Field title="Reply email (optional)" type="email" name="contactEmail" optional />
      <label>
        Message
        <textarea name="message" minLength={5} maxLength={2000} required />
      </label>
    </Form>
  );
}
export function Home() {
  return (
    <Website>
      <Hero />
      <Demo />
      <Campus />
      <Features />
      <Steps />
      <Reveal>
        <div className="columns">
          <div className="balance promo">
            <Smartphone />
            <h2>Keep it on your home screen.</h2>
            <p>
              Install from your mobile browser where supported. Connect to check balances or add an expense.
            </p>
            <InstallApp />
            <Image src="/mobile.webp" alt="Student checking his phone on campus" width={502} height={502} />
          </div>
          <div className="card promo">
            <ShieldCheck />
            <h2>Your numbers, your call.</h2>
            <p>Hide amounts around friends. Choose whether to keep receipts. No automatic bank access.</p>
            <CTA to="/privacy" secondary>
              Read about privacy
            </CTA>
            <Image className="pack" src="/goal.webp" alt="" width={240} height={240} />
          </div>
        </div>
      </Reveal>
      <FAQ />
      <div className="final">
        <h2>Make the next cycle count.</h2>
        <CTA to="/signup">Get started free</CTA>
      </div>
    </Website>
  );
}
