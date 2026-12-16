'use client';
import { Depth } from './depth';
import { DailyBalance } from './daily-balance';
import { ProductStories, Tools, Phone } from './showcases';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { useDestination } from '@/lib/account';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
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
const Visitor = createContext<string | null | undefined>(undefined);
export function AccessCTA() {
  const dest = useContext(Visitor);
  if (dest === undefined)
    return (
      <span className="sessionCheck" role="status">
        Checking session…
      </span>
    );
  return (
    <CTA to={dest || '/signup'}>
      {dest === '/app' ? 'Open Dashboard' : dest ? 'Finish setup' : 'Get Started for Free'}
    </CTA>
  );
}
export function Website({ children }: { children: ReactNode }) {
  const { checking, destination } = useDestination();
  const dest = checking ? undefined : destination || null;
  const secondary = dest === '/app' ? '/app/settings' : dest || '/login';
  const secondaryText = dest === '/app' ? 'My profile' : dest ? 'Onboarding' : 'Sign In';
  const path = usePathname(),
    [open, set] = useState(false),
    { scrollYProgress } = useScroll();
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') set(false);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, []);
  return (
    <Visitor.Provider value={dest}>
      <div className="website">
        <header className="top">
          <div className="wrap spread">
            <Brand />
            <nav className={open ? 'links show' : 'links'}>
              {nav.map(([name, p]) => (
                <Link
                  key={p}
                  aria-current={path === '/' + p ? 'page' : undefined}
                  href={'/' + p}
                  onClick={() => set(false)}
                >
                  {name}
                </Link>
              ))}
              {!checking && (
                <Link className="mobile" href={secondary}>
                  {secondaryText}
                </Link>
              )}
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
              {checking ? (
                <span className="sessionCheck">Checking…</span>
              ) : (
                <>
                  <Link className="desktop" href={secondary}>
                    {secondaryText}
                  </Link>
                  <Button className="start" asChild>
                    <Link href={dest || '/signup'}>
                      {dest === '/app' ? 'Open Dashboard' : dest ? 'Finish setup' : 'Get Started for Free'}
                      <ArrowUpRight />
                    </Link>
                  </Button>
                </>
              )}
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
        <footer className="siteFooter">
          <div className="wrap">
            <div className="footGrid">
              <div>
                <Brand />
                <p>One place for the money you spend, save and share through college.</p>
              </div>
              {Object.entries({
                Product: [
                  ['Features', '/features'],
                  ['Smart Budget', '/#budget'],
                  ['Smart Scan', '/#scan'],
                  ['Split expenses', '/#split'],
                  ['Interactive demo', '/demo'],
                ],
                Resources: [
                  ['How it works', '/how-it-works'],
                  ['FAQ', '/faq'],
                  ['Contact', '/contact'],
                  ...(dest === '/app' ? [['Help centre', '/app/help']] : []),
                ],
                UniSpent: [
                  ['About', '/about'],
                  ['Privacy policy', '/privacy'],
                  ['Terms of service', '/terms'],
                ],
                Account: checking
                  ? []
                  : dest === '/app'
                    ? [
                        ['Open Dashboard', '/app'],
                        ['My profile', '/app/settings'],
                      ]
                    : dest
                      ? [['Finish setup', dest]]
                      : [
                          ['Create account', '/signup'],
                          ['Sign In', '/login'],
                        ],
              }).map(([name, links]) => (
                <nav key={name} aria-label={name}>
                  <b>{name}</b>
                  {links.map(([label, path]) => (
                    <Link key={path} href={path}>
                      {label}
                    </Link>
                  ))}
                </nav>
              ))}
            </div>
            <div className="spread copyright">
              <small>© {new Date().getFullYear()} UniSpent</small>
              <a href="#main">Back to top ↑</a>
            </div>
          </div>
        </footer>
      </div>
    </Visitor.Provider>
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
          <AccessCTA />
          <CTA to="/demo" secondary>
            <Play /> Try the demo
          </CTA>
        </div>
        <small className="row">
          <ShieldCheck /> No bank connection required
        </small>
      </div>
      <motion.div aria-label="Fictional example" style={{ y: reduced ? 0 : y }}>
        <Depth className="heroDepth">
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
        </Depth>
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
    [
      'Irregular allowance',
      'Your next payment has no fixed date.',
      'campus',
      'Choose a planning end date and use money already received. Leave expected income out of today’s limit.',
    ],
  ];
  const [title, problem, photo, answer] = examples[index];
  return (
    <Reveal>
      <div className="campus">
        <div className="stack">
          <span className="eyebrow">
            Life between allowances <span aria-hidden="true">🎓</span>
          </span>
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
        <Depth className="scene">
          <Image src={'/' + photo + '.webp'} key={photo} width={502} height={502} alt={title + ' life'} />
          <Image width={180} height={180} src="/pack.webp" alt="" />
        </Depth>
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
          <DailyBalance>
            <h2>{inr(left > 0n ? left / 10n : 0n)}</h2>
            <p>{inr(left)} left · 10 days to allowance</p>
            <details>
              <summary>View wallet and commitments</summary>
              <p>{inr(left + 180000n)} in wallets, less ₹1,000 due, ₹600 reserved and ₹200 owed.</p>
            </details>
          </DailyBalance>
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
        <Depth className="photo">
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
        </Depth>
      </div>
      <p className="sr-only">{copy}</p>
    </Reveal>
  );
}
export function Steps() {
  return (
    <Reveal>
      <h2>From allowance to everyday.</h2>
      <div className="three walk">
        {[
          [
            '01',
            'Create your account',
            'Sign up with Google or verify your email to open your private workspace.',
          ],
          [
            '02',
            'Set your cycle',
            'Day scholar, hosteller or PG resident? Choose your routine, add wallets and record money you actually have.',
          ],
          [
            '03',
            'Log the little things',
            'Type a quick note, scan a receipt or enter an amount by hand. Check it before you save.',
          ],
          [
            '04',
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
const guides = [
  [
    'Getting started',
    'college',
    'How do I start tracking?',
    'Add a wallet with the money you have today. Enter your first purchase and check your dashboard.',
    'wallets',
  ],
  [
    'Wallets & transactions',
    'cards',
    'Should I add UPI as a wallet?',
    'Use the bank wallet that funded the payment. Choose UPI as the payment method to avoid counting the same balance twice.',
    'add',
  ],
  [
    'Smart budgets',
    'graph',
    'Why is my daily amount missing?',
    'Set an active allowance cycle. Safe to spend subtracts commitments, savings and payables before dividing the remaining balance across the days left.',
    'budgets',
  ],
  [
    'Savings goals',
    'jar',
    'How do I get reserved money back?',
    'Open the goal, select Release and choose the wallet used for the reservation. This changes your spending plan without moving cash.',
    'savings',
  ],
  [
    'Smart Scan & entry',
    'camera',
    'What if a scan reads the wrong amount?',
    'Compare the original payment with the draft. Correct the rupees and paise before confirming. Never record pending or failed payments. Use manual entry if text is unclear.',
    'add?mode=scan',
  ],
  [
    'Shared expenses',
    'slice',
    'How do repayments work?',
    'Accept your share, pay outside UniSpent and record the repayment. The recipient must confirm receipt.',
    'splits',
  ],
  [
    'Account security',
    'mail',
    'Where is my verification code?',
    'Check spam and the inbox you registered with. Request a fresh code after the countdown and use only the latest one.',
    'settings',
  ],
  [
    'Privacy & data',
    'lock',
    'How do I hide balances?',
    'Use the eye control in the header. Edits and downloads may still reveal amounts. Manage original receipt storage under Settings.',
    'settings',
  ],
  [
    'Mobile & PWA',
    'phone',
    'How can I install UniSpent?',
    'In Safari choose Share and Add to Home Screen. In Chrome use Install app when available. Connect before saving changes.',
    'help',
  ],
];
export function FAQ({ help = false }: { help?: boolean }) {
  const [term, search] = useState(''),
    [topic, set] = useState(''),
    [active, open] = useState('');
  const basics = [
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
  ].map(([q, a]) => ['General', 'support', q, a, '']);
  const results = [...guides, ...basics].filter(
    ([name, , q, a]) =>
      (!topic || name === topic) && [name, q, a].join(' ').toLowerCase().includes(term.toLowerCase()),
  );
  return (
    <div className="helpDesk">
      <div className="helpLead">
        <div>
          <h2>{help ? 'How can we help?' : 'Questions, answered.'}</h2>
          <p>Find a guide or search by topic.</p>
          <input
            type="search"
            aria-label="Search help"
            placeholder="Try wallet, scan or allowance"
            value={term}
            onChange={(e) => {
              set('');
              search(e.target.value);
            }}
          />
        </div>
        <Image src={help ? '/support.webp' : '/desk.webp'} width={156} height={156} alt="" />
      </div>
      <div className="helpBody">
        {
          <nav aria-label="Help topics">
            {['', ...guides.map((g) => g[0])].map((x) => (
              <button
                key={x}
                aria-pressed={topic === x}
                onClick={() => {
                  set(x);
                  search('');
                }}
              >
                {x || 'All topics'}
              </button>
            ))}
            {help ? (
              <a href="#feedback">Report a problem ↓</a>
            ) : (
              <Link href="/contact">Ask a question →</Link>
            )}
          </nav>
        }
        <div className="answers">
          <h3>{term ? 'Search results' : topic || 'Popular questions'}</h3>
          {!results.length && (
            <p>
              No matches. Try another keyword or{' '}
              <Link href={help ? '#feedback' : '/contact'}>send a question</Link>.
            </p>
          )}
          {results.map(([name, art, q, a, path], i) => (
            <div key={q} className="answer">
              <button
                aria-expanded={active === q}
                aria-controls={'answer' + i}
                onClick={() => open(active === q ? '' : q)}
              >
                {help && name !== 'General' && (
                  <Image alt="" width={36} height={36} src={'/' + art + '.webp'} />
                )}
                {q}
                <span aria-hidden="true">+</span>
              </button>
              <div id={'answer' + i} inert={active !== q}>
                <div>
                  <p>
                    {a} {help && path && path !== 'help' && <Link href={'/app/' + path}>Open {name} →</Link>}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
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
function Story() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'start 0.23'] });
  const tilt = useTransform(scrollYProgress, [0, 1], [16, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.87, 1]);
  return (
    <div ref={ref} className="story">
      <motion.div
        style={
          reduced ? {} : { rotateX: tilt, scale, transformPerspective: 1300, transformOrigin: 'center top' }
        }
      >
        <Demo />
      </motion.div>
    </div>
  );
}
export function Home() {
  return (
    <Website>
      <Hero />
      <Tools />
      <Story />
      <Campus />
      <ProductStories />
      <Steps />
      <Reveal>
        <div className="columns">
          <div className="balance promo installStory">
            <Smartphone />
            <h2>Keep it on your home screen.</h2>
            <p>
              Use the bottom bar for quick entry, budgets and Smart Scan. Install from a supported browser.
              Account activity needs a connection.
            </p>
            <InstallApp />
            <Phone />
          </div>
          <div className="card promo">
            <ShieldCheck />
            <h2>Your numbers, your call.</h2>
            <p>
              Sign in to access your records. Mask balances, choose whether to keep private receipts and
              export your data. No automatic bank access.
            </p>
            <CTA to="/privacy" secondary>
              Read about privacy
            </CTA>
            <Image className="pack" src="/lock.webp" alt="" width={240} height={240} />
          </div>
        </div>
      </Reveal>
      <FAQ />
      <div className="final">
        <Image className="mx-auto mb-6" width={112} height={112} alt="" src="/clock.webp" />
        <h2>Make the next cycle count.</h2>
        <AccessCTA />
      </div>
    </Website>
  );
}
