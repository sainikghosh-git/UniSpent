'use client';
import { useState } from 'react';
import Image from 'next/image';
import { ArrowRight, ArrowLeftRight, CalendarDays, ScanLine, Home, Plus, ChartPie, Menu } from 'lucide-react';
import { inr } from '@/lib/utils';
import { Button, Field, Form } from './ui';
import { Depth } from './depth';
import { DailyBalance } from './daily-balance';

const tools = [
  ['tea', 'Expenses', 'wallets'],
  ['graph', 'Smart Budget', 'budget'],
  ['camera', 'Smart Scan', 'scan'],
  ['journal', 'AI Smart Entry', 'entry'],
  ['jar', 'Savings', 'savings'],
  ['slice', 'Splits', 'split'],
  ['books', 'Insights', 'insights'],
];
export function Tools() {
  return (
    <nav aria-label="Explore the product" className="tools">
      {tools.map(([art, title, id]) => (
        <a key={id} href={'#' + id}>
          <Image alt="" src={'/' + art + '.webp'} width={64} height={64} />
          {title}
        </a>
      ))}
    </nav>
  );
}
function WalletDemo() {
  const [kind, set] = useState('Expense'),
    [wallet, choose] = useState('Cash'),
    [category, assign] = useState('Food'),
    [amount, change] = useState(80);
  const cash = wallet === 'Cash',
    debit = kind !== 'Income',
    max = cash ? 500 : 1200,
    n = BigInt(amount) * 100n;
  const delta = debit ? -n : n,
    other = kind === 'Transfer' ? n : 0n;
  return (
    <section className="editorial" id="wallets">
      <div className="copy">
        <span className="eyebrow">Wallets & transactions</span>
        <h2>Cash in your pocket. Money in the bank.</h2>
        <p>
          Start with opening balances for cash, bank accounts and stored value. Choose the wallet you actually
          paid from, even when you use UPI.
        </p>
        <p>
          Try moving money between wallets. The total stays the same. No bank connection or real transfer is
          involved.
        </p>
      </div>
      <div className="card stack experiment">
        <small>Fictional preview · ₹500 cash and ₹1,200 in the bank</small>
        <div className="row tabs">
          {['Expense', 'Income', 'Transfer'].map((x) => (
            <Button
              key={x}
              variant={kind === x ? 'primary' : 'outline'}
              aria-pressed={kind === x}
              onClick={() => {
                if (x !== kind) {
                  set(x);
                  assign(x === 'Income' ? 'Allowance' : 'Food');
                  if (x !== 'Income') change(Math.min(amount, max));
                }
              }}
            >
              {x}
            </Button>
          ))}
        </div>
        <div className="columns">
          <Field
            title={kind === 'Transfer' ? 'From wallet' : 'Wallet'}
            options={['Cash', 'Bank']}
            value={wallet}
            onChange={(e) => {
              choose(e.target.value);
              if (debit && e.target.value === 'Cash') change(Math.min(amount, 500));
            }}
          />
          {kind === 'Transfer' ? (
            <div className="row">
              <ArrowRight />
              To {cash ? 'Bank' : 'Cash'}
            </div>
          ) : (
            <Field
              key={kind}
              title="Category"
              value={category}
              onChange={(e) => assign(e.target.value)}
              options={debit ? ['Food', 'Transport', 'Books'] : ['Allowance', 'Stipend']}
            />
          )}
        </div>
        <label>
          Amount · ₹{amount}
          <input
            type="range"
            value={amount}
            min="10"
            max={debit ? max : 1200}
            step="10"
            onChange={(e) => change(+e.target.value)}
          />
        </label>
        <small>
          {kind === 'Transfer' ? 'Transfer' : category} · {inr(n)} {kind === 'Income' ? 'into' : 'from'}{' '}
          {wallet}
        </small>
        <div className="spread result" aria-live="polite">
          <div>
            Cash<strong>{inr(50000n + (cash ? delta : other))}</strong>
          </div>
          <ArrowLeftRight />
          <div>
            Bank<strong>{inr(120000n + (cash ? other : delta))}</strong>
          </div>
          <div>
            Total<strong>{inr(170000n + delta + other)}</strong>
          </div>
        </div>
      </div>
    </section>
  );
}
function Plan() {
  const [price, adjust] = useState(750);
  const left = 320000n - BigInt(price) * 100n;
  return (
    <section id="budget" className="planStory">
      <div className="copy">
        <span className="eyebrow">Smart Budget · fictional plan</span>
        <h2>Give the next ten days a budget.</h2>
        <p>
          Start with ₹5,000 across included wallets. Leave ₹1,000 for upcoming costs, ₹600 reserved for
          savings and ₹200 owed to friends. That leaves ₹3,200 to spend.
        </p>
      </div>
      <div className="planFigures">
        <div className="stack">
          <DailyBalance>
            <h2>₹320</h2>
            <p>10 days to your next allowance</p>
          </DailyBalance>
          <div className="spread">
            <strong>Food budget</strong>₹350 of ₹500
          </div>
          <progress aria-label="Food budget used" value="350" max="500" />
          <small>₹150 left in this category</small>
        </div>
        <div className="stack">
          <h3>Can I afford ₹750 headphones?</h3>
          <label>
            Try a purchase · ₹{price}
            <input
              type="range"
              min="0"
              max="4000"
              step="50"
              value={price}
              onChange={(e) => adjust(Number(e.target.value))}
            />
          </label>
          <div className="result" aria-live="polite">
            {left < 0n ? 'Shortfall after commitments' : 'Daily amount after purchase'}
            <strong>{inr(left < 0n ? -left : left / 10n)}</strong>
          </div>
          <small>Assumes no new income. Your forecast changes as spending changes.</small>
        </div>
      </div>
    </section>
  );
}
function Scan() {
  const [sample, select] = useState(0),
    [done, confirm] = useState(false);
  return (
    <section className="editorial scanStory" id="scan">
      <div className="scanBoard">
        <div className="row tabs">
          {['UPI screenshot', 'Receipt'].map((s, i) => (
            <Button
              key={s}
              variant={sample === i ? 'primary' : 'outline'}
              aria-pressed={sample === i}
              onClick={() => {
                select(i);
                confirm(false);
              }}
            >
              {s}
            </Button>
          ))}
        </div>
        <div key={sample} className={'proof ' + (!sample ? 'proofDark' : '')}>
          <ScanLine />
          <small>{sample ? 'STUDENT CAFÉ' : 'PAYMENT SUCCESSFUL'}</small>
          <strong>{sample ? 'Total ₹86.50' : '₹120.00'}</strong>
          <span>{sample ? 'Tea and toast' : 'Campus stationery'}</span>
          <i />
        </div>
        <Form
          key={'review' + sample}
          message=""
          submit="Confirm example"
          run={(v) => {
            if (BigInt(v.price) <= 0n) throw Error('Enter an amount above zero.');
            confirm(true);
          }}
        >
          <Field
            name="price"
            title="Review amount"
            money
            defaultValue={sample ? '86.50' : '120.00'}
            onChange={() => confirm(false)}
          />
          {done && <small role="status">Example reviewed. Nothing was saved.</small>}
        </Form>
      </div>
      <div className="copy">
        <span className="eyebrow">Smart Scan · simulated examples</span>
        <h2>From screenshot to a checked amount.</h2>
        <p>
          Choose a receipt or payment screenshot in Add. Your device reads the text first. Remove private
          details before sending text for a draft.
        </p>
        <p>
          OCR can miss digits. Check the amount and payment status, choose a wallet, then confirm. Try both
          examples here without uploading anything.
        </p>
      </div>
    </section>
  );
}
const examples = [
  ['Spent ₹80 at the college canteen.', [['Canteen', '80']]],
  [
    'Aaj auto mein ₹50 aur lunch mein ₹120 kharch hue.',
    [
      ['Auto', '50'],
      ['Lunch', '120'],
    ],
  ],
  ['Received ₹5,000 pocket money.', [['Pocket money', '5000']]],
] as const;
function Entry() {
  const [index, pick] = useState(1),
    [done, save] = useState(false);
  return (
    <section id="entry" className="editorial">
      <div className="copy">
        <span className="eyebrow">Smart Entry</span>
        <h2>One note can hold two expenses.</h2>
        <p>
          Choose an example and edit the draft. UniSpent uses local rules for supported phrases. External AI
          is awaiting approval.
        </p>
        <div className="phrases">
          {examples.map(([s], i) => (
            <button
              key={s}
              aria-pressed={index === i}
              onClick={() => {
                pick(i);
                save(false);
              }}
            >
              {s}
              <ArrowRight />
            </button>
          ))}
        </div>
      </div>
      <div className="card stack experiment">
        <small>Fictional {index === 2 ? 'income' : 'expense'} draft</small>
        <Form
          key={index}
          submit="Confirm example"
          message=""
          run={(v) => {
            if (examples[index][1].some((_, i) => BigInt(v['n' + i]) <= 0n))
              throw Error('Amounts must be positive.');
            save(true);
          }}
        >
          {examples[index][1].map(([desc, n], i) => (
            <div className="columns" key={desc}>
              <Field title="Description" name={'d' + i} defaultValue={desc} onChange={() => save(false)} />
              <Field money title="Amount" name={'n' + i} defaultValue={n} onChange={() => save(false)} />
            </div>
          ))}
          {done && <small role="status">Example confirmed. No account records changed.</small>}
        </Form>
      </div>
    </section>
  );
}
function Insights() {
  const [week, set] = useState(0);
  const rows = week ? [85, 65, 125, 40, 55, 120, 60] : [70, 150, 35, 55, 190, 65, 85];
  return (
    <section className="insights" id="insights">
      <div className="spread">
        <div className="copy">
          <span className="eyebrow">Analytics · fictional campus weeks</span>
          <h2>Which days cost the most?</h2>
          <p>
            Compare spending by day. Open a date in your transaction calendar to see the entries behind it.
          </p>
        </div>
        <div className="row">
          {['Week one', 'Week two'].map((x, i) => (
            <Button
              key={x}
              aria-pressed={week === i}
              variant={week === i ? 'primary' : 'outline'}
              onClick={() => set(i)}
            >
              {x}
            </Button>
          ))}
        </div>
      </div>
      <div className="week">
        <div className="weekBars" aria-label="Daily spending">
          {rows.map((x, i) => (
            <div key={i}>
              ₹{x}
              <i style={{ height: x + 'px' }} />
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i]}
            </div>
          ))}
        </div>
        <div className="stack" aria-live="polite">
          <small>Total expenses</small>
          <h3>₹{rows.reduce((a, b) => a + b, 0)}</h3>
          {['Meals', 'Travel', 'Supplies'].map((n, i) => (
            <div key={n} className="spread line">
              {n}
              <strong>₹{(week ? [300, 160, 90] : [350, 200, 100])[i]}</strong>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
function Life() {
  const [custom, split] = useState(false);
  return (
    <>
      <section id="savings" className="goalStory">
        <Depth>
          <Image alt="Savings piggy bank" src="/goal.webp" width={330} height={330} />
        </Depth>
        <div className="copy">
          <span className="eyebrow">Savings goals &amp; wishlist</span>
          <h2>Keep the college trip in sight.</h2>
          <p>
            Reserve part of a wallet for travel, headphones or an emergency. It stays in your balance and
            comes out of the daily spending plan.
          </p>
          <div className="spread">
            <strong>Trip fund · example</strong>₹1,800 of ₹3,000
          </div>
          <progress aria-label="Trip savings" value="1800" max="3000" />
          <div className="row line">
            <Image alt="" src="/phone.webp" width={64} height={64} />
            <div>
              <strong>Wishlist · A new phone</strong>
              <p>Save a screenshot, confirm the price and see what to set aside each day.</p>
            </div>
          </div>
        </div>
      </section>
      <section className="editorial" id="split">
        <div className="copy">
          <span className="eyebrow">Split expenses</span>
          <h2>One bill. Three friends.</h2>
          <p>
            You covered ₹600 for dinner. Split it equally or choose exact shares. When a friend pays you back
            outside UniSpent, record the repayment and confirm receipt.
          </p>
          <p>UniSpent tracks what’s owed. It never moves money.</p>
        </div>
        <div className="bill stack">
          <div className="spread">
            <h3>Hostel dinner · ₹600</h3>
            <small>Fictional bill</small>
          </div>
          <div className="row">
            {['Equal', 'Custom'].map((x, i) => (
              <Button
                key={x}
                aria-pressed={custom === !!i}
                variant={custom === !!i ? 'primary' : 'outline'}
                onClick={() => split(!!i)}
              >
                {x}
              </Button>
            ))}
          </div>
          <div aria-live="polite">
            {['Your share', 'Mira’s share', 'Dev’s share'].map((x, i) => (
              <div key={x} className="line spread">
                {x}
                <b>₹{custom ? [250, 200, 150][i] : 200}</b>
              </div>
            ))}
            <p>Mira repaid ₹80. You’re still owed ₹{custom ? 270 : 320} in total.</p>
          </div>
        </div>
      </section>
      <section className="due">
        <div className="copy">
          <span className="eyebrow">Recurring expenses</span>
          <h2>See what’s due before you spend.</h2>
          <p>
            Plan for PG rent, hostel fees and recharges. Reminders help you review upcoming costs without
            scheduling a payment.
          </p>
        </div>
        <div>
          <small>Example schedule</small>
          {['02 · PG rent', '08 · Mobile recharge', '15 · Music subscription'].map((s) => (
            <div key={s} className="line row">
              <CalendarDays />
              {s}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
export function ProductStories() {
  return (
    <>
      <WalletDemo />
      <Plan />
      <Scan />
      <Entry />
      <Insights />
      <Life />
    </>
  );
}
export function Phone() {
  return (
    <Depth className="device">
      <div className="pocket">
        <small>Demo · Mon 8</small>
        <DailyBalance>
          <strong>₹320</strong>
        </DailyBalance>
        <div className="spread">
          <b>Food budget</b>70%
        </div>
        <progress value="70" max="100" aria-label="Food spending" />
        <div className="row">
          <ScanLine />
          Smart Scan
        </div>
        <div className="spread">
          <Home />
          <ArrowLeftRight />
          <Plus />
          <ChartPie />
          <Menu />
        </div>
      </div>
    </Depth>
  );
}
