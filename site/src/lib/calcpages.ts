/*
 * Page copy for the form-driven calculators. Worked examples are produced by
 * running the same compute() the tool uses, with its default inputs, so the
 * text and the tool always agree. Rates and rules come from data/*.json.
 */
import epfData from '../../data/epf.json'
import hraData from '../../data/hra.json'
import rbi from '../../data/rbi-rates.json'
import smallSavings from '../../data/small-savings.json'
import { defaults, run } from './calcdefs'
import { calculateFD } from './fd'
import { NPS_DATA } from './nps'

export interface PageContent {
  title: string
  description: string
  h1: string
  lede: string
  asOf: string
  intro: string[]
  how: string[]
  formulaIntro: string
  formula: string
  formulaNotes: string[]
  example: string[]
  limits?: string[]
  faqs: [string, string][]
  related: string[]
  sources: { label: string; url: string }[]
  reviewed: string
}

const REVIEWED = '12 December 2026'
const seed = (s?: boolean) => (s ? ' (seed value, pending source check)' : '')
const NOTE_FORMULA = 'Formula based, no rate table needed.'
const o = (id: string) => run(id, defaults(id))
const head = (id: string) => o(id).headline?.value ?? ''
const row = (id: string, label: string) => o(id).rows?.find((r) => r.label === label)?.value ?? ''
const sebi = { label: 'SEBI: investor education', url: 'https://investor.sebi.gov.in/' }
const amfi = {
  label: 'AMFI: Association of Mutual Funds in India',
  url: 'https://www.amfiindia.com/',
}
const rbiSrc = { label: 'Reserve Bank of India', url: 'https://www.rbi.org.in/' }
const nsi = { label: 'National Savings Institute: scheme rates', url: smallSavings.source_url }
const noData =
  'It shows a gross figure. Tax, fund costs and fees are not included, and real returns change from year to year.'
const privacy: [string, string] = [
  'Is my data sent anywhere?',
  'No. The calculation runs in your browser. Your inputs stay on your device.',
]
const fixedRate: [string, string] = [
  'Are returns guaranteed?',
  'No. The rate you enter is an assumption, not a promise. Real market returns go up and down. Try a few different rates and look at the spread.',
]

const fd5 = calculateFD(100000, 7, 5, 4)

export const PAGES: Record<string, PageContent> = {
  lumpsum: {
    title: 'Lumpsum Calculator: Value of a One Time Investment',
    description:
      'Free lumpsum calculator for India. Enter an amount, expected return and years to see the future value and gain, with formula, worked example and FAQs.',
    h1: 'Lumpsum calculator',
    lede: 'Find what a one time investment could grow to.',
    asOf: NOTE_FORMULA,
    intro: [
      'A lumpsum is money you invest once and leave alone. It could be a bonus, a maturity amount or savings you move into a mutual fund. This calculator shows what that amount could become after a number of years.',
      'You enter the amount, the yearly return you expect and the years. It shows the final value, the gain and a year by year table. Use it to compare a lumpsum with a monthly SIP, or to see how much extra time adds.',
      'The sums run in your browser. Nothing you type is sent to a server.',
    ],
    how: [
      'The money grows by the yearly rate once a year, and each year grows on the year before. This is compounding. In early years the gain is small. In later years the gain each year is larger than the amount you started with.',
      'The chart shows the invested amount as a flat line and the value as a rising curve. The gap between them is the gain from returns.',
    ],
    formulaIntro: 'The future value of a lumpsum with yearly compounding is:',
    formula: 'FV = P × (1 + r)^n',
    formulaNotes: [
      'P is the amount invested. r is the yearly return as a decimal, so 12 percent is 0.12. n is the number of years. For a part year, n can be a fraction such as 2.5.',
    ],
    example: [
      `Take ₹1,00,000 at an assumed 12 percent a year for 10 years. The tool gives a final value of ${head('lumpsum')}.`,
      `The gain from returns is ${row('lumpsum', 'Gain from returns')}. Your money has grown about three times. Change the years to 20 and see how much longer time adds.`,
    ],
    limits: [
      'The return is fixed. Real investments move up and down.',
      'Tax, expense ratio and exit load are not included.',
    ],
    faqs: [
      [
        'What is the difference between a lumpsum and a SIP?',
        'A lumpsum is one payment made now. A SIP is a smaller payment made every month. A lumpsum gets the full time to grow. A SIP spreads your buying over many months.',
      ],
      fixedRate,
      ['Does the calculator include tax?', noData],
      privacy,
    ],
    related: ['sip', 'step-up-sip', 'cagr', 'goal-planner'],
    sources: [sebi, amfi],
    reviewed: REVIEWED,
  },

  'step-up-sip': {
    title: 'Step-up SIP Calculator: SIP With a Yearly Increase',
    description:
      'Free step-up SIP calculator for India. See how raising your monthly SIP every year changes the final value, with formula, worked example and FAQs.',
    h1: 'Step-up SIP calculator',
    lede: 'See what a SIP can grow to when you raise it every year.',
    asOf: NOTE_FORMULA,
    intro: [
      'A step-up SIP raises your monthly amount by a fixed percentage each year. Most people earn more over time, so this fits real life better than a flat SIP.',
      'You enter the first year monthly amount, the yearly increase, the return you expect and the years. The tool shows the final value and compares it with a flat SIP of the same starting amount.',
      'The sums run in your browser and nothing is stored on a server.',
    ],
    how: [
      'The SIP stays the same for twelve months. At the start of each new year it is raised by the step-up percentage. Each payment is made at the start of the month and grows at the monthly rate, which is the yearly rate divided by twelve.',
      'The table lists the amount invested, the value and the gain at the end of each year.',
    ],
    formulaIntro: 'For each month the balance is updated as:',
    formula: 'Balance = (Balance + SIP) × (1 + i)      SIP is raised by s% every 12 months',
    formulaNotes: [
      'i is the monthly rate, the yearly rate divided by 12 and by 100. s is the yearly step-up. With a step-up of zero this is the plain SIP formula.',
    ],
    example: [
      `Take a SIP of ₹10,000 a month, raised 10 percent each year, at an assumed 12 percent for 10 years. The final value is ${head('step-up-sip')}.`,
      `The same SIP with no yearly increase reaches ${row('step-up-sip', 'Same SIP with no yearly increase')}. The step-up adds ${row('step-up-sip', 'Extra from stepping up')}.`,
    ],
    limits: [
      'The return is fixed. Real funds move up and down.',
      'Tax and fund costs are not included.',
    ],
    faqs: [
      [
        'How much should I step up each year?',
        'A common choice is the rate your pay rises, often 5 to 10 percent. Pick a number you can keep up even in a slow year.',
      ],
      [
        'Is a step-up SIP better than a flat SIP?',
        'It invests more over time, so the final value is higher. Whether it is better for you depends on whether you can afford the larger payments.',
      ],
      fixedRate,
      privacy,
    ],
    related: ['sip', 'lumpsum', 'goal-planner', 'fire'],
    sources: [sebi, amfi],
    reviewed: REVIEWED,
  },

  swp: {
    title: 'SWP Calculator: Systematic Withdrawal Plan Corpus Life',
    description:
      'Free SWP calculator for India. See how long your corpus lasts with a monthly withdrawal, with formula, worked example and FAQs.',
    h1: 'SWP calculator',
    lede: 'See how long a corpus lasts when you withdraw from it every month.',
    asOf: NOTE_FORMULA,
    intro: [
      'A systematic withdrawal plan, or SWP, takes a fixed amount from your mutual fund every month. People use it to turn savings into a regular income after they stop working.',
      'You enter the starting corpus, the monthly withdrawal, an optional yearly increase in the withdrawal, the return you expect and the years. The tool tells you the balance left, or the month the money runs out.',
      'Everything runs in your browser.',
    ],
    how: [
      'Each month the withdrawal is taken first. The balance that remains then earns one month of return. This continues until the years end or the balance reaches zero.',
      'If the withdrawal is raised each year to keep up with prices, the tool applies that increase every twelve months.',
    ],
    formulaIntro: 'For each month the balance is updated as:',
    formula: 'Balance = (Balance − Withdrawal) × (1 + i)',
    formulaNotes: [
      'i is the monthly rate, the yearly rate divided by 12 and by 100. When the withdrawal is more than the balance, the last payment is whatever is left.',
    ],
    example: [
      `Take a corpus of ₹50,00,000, a withdrawal of ₹30,000 a month and a return of 8 percent for 20 years. The tool shows: ${head('swp')}.`,
      `You withdraw ${row('swp', 'Total withdrawn')} in total. Raise the withdrawal or lower the return and watch the end date move closer.`,
    ],
    limits: [
      'Returns are fixed in the model. A bad market early on can empty a corpus faster.',
      'Tax on gains is not included.',
    ],
    faqs: [
      [
        'What withdrawal is safe?',
        'A common guide is to withdraw about 4 percent of the corpus in the first year, then raise it for prices. Your own safe amount depends on returns, tax and how long you need the money.',
      ],
      [
        'Why does the corpus last longer when the return is higher?',
        'The balance earns more each month, so it can pay the withdrawals for longer.',
      ],
      ['Does it include tax?', noData],
      privacy,
    ],
    related: ['fire', 'sip', 'lumpsum', 'nps'],
    sources: [sebi, amfi],
    reviewed: REVIEWED,
  },

  cagr: {
    title: 'CAGR and XIRR Calculator: Annualised Return',
    description:
      'Free CAGR and XIRR calculator for India. Find the yearly return from start and end values, or from dated cash flows, with formula, worked example and FAQs.',
    h1: 'CAGR and XIRR calculator',
    lede: 'Work out the yearly return on an investment.',
    asOf: NOTE_FORMULA,
    intro: [
      'CAGR is the steady yearly rate that takes a start value to an end value. It is useful when you made one investment and want to compare it with others.',
      'XIRR does the same for money that went in and out on different dates, such as a SIP or several purchases. You type one dated line per payment.',
      'Both are worked out in your browser.',
    ],
    how: [
      'For CAGR, enter the start value, the end value and the years. For XIRR, switch the mode and type one line for each cash flow. Write the date as YYYY-MM-DD, then a comma, then the amount. Money you pay in is negative. Money you get back is positive.',
      'XIRR is found by trial. The tool searches for the rate that makes all flows add up to zero in today’s value, and reports when no such rate exists.',
    ],
    formulaIntro: 'CAGR and XIRR are:',
    formula:
      'CAGR = (End / Start)^(1 / years) − 1\nXIRR: find r so that the sum of Amount / (1 + r)^(days / 365) = 0',
    formulaNotes: ['Days are counted from the earliest date. The result is a yearly rate.'],
    example: [
      `A start value of ₹1,00,000 that becomes ₹2,50,000 in 5 years gives ${head('cagr')}.`,
      'For XIRR, paying ₹10,000 on 1 January 2024 and ₹10,000 on 1 July 2024, then receiving ₹21,500 on 1 January 2025, gives a yearly return that the tool shows when you switch to XIRR mode.',
    ],
    limits: [
      'A cash flow list needs at least one payment and one receipt.',
      'Tax and fees are not included.',
    ],
    faqs: [
      [
        'What is the difference between CAGR and XIRR?',
        'CAGR is for one investment and one end value. XIRR handles many payments on different dates.',
      ],
      [
        'Why is my XIRR different from the fund’s return?',
        'Funds quote returns on a fixed period. Your XIRR depends on the dates you actually invested.',
      ],
      [
        'Can CAGR be negative?',
        'Yes. If the end value is lower than the start value, the yearly return is negative.',
      ],
      privacy,
    ],
    related: ['sip', 'lumpsum', 'step-up-sip', 'goal-planner'],
    sources: [sebi, amfi],
    reviewed: REVIEWED,
  },

  'goal-planner': {
    title: 'Goal Planner Calculator: Monthly SIP Needed for a Target',
    description:
      'Free goal planner for India. Find the monthly SIP needed to reach a target, with inflation and existing savings, formula, worked example and FAQs.',
    h1: 'Goal planner',
    lede: 'Find the monthly SIP you need to reach a money goal.',
    asOf: NOTE_FORMULA,
    intro: [
      'Pick a goal such as a house down payment, a wedding or a child’s education. Enter its cost in today’s money. The tool adjusts the cost for inflation and tells you the monthly SIP that gets you there.',
      'If you already have savings for the goal, enter them. They grow on their own and reduce the SIP you need.',
      'The sums run in your browser.',
    ],
    how: [
      'First the goal is raised by inflation for the number of years. Next your existing savings are grown at the expected return. The gap between the two is what the SIP must fill. The SIP is then found from the SIP formula.',
      'The table shows the total value at the end of each year against the goal.',
    ],
    formulaIntro: 'The monthly SIP is:',
    formula:
      'Goal = Today × (1 + inflation)^years\nGap = Goal − Savings × (1 + i)^n\nSIP = Gap / [((1 + i)^n − 1) / i × (1 + i)]',
    formulaNotes: [
      'i is the monthly return and n is the number of months. If the gap is zero, no SIP is needed.',
    ],
    example: [
      `A goal of ₹50,00,000 in today’s money, in 15 years, at 12 percent return and 6 percent inflation needs: ${head('goal-planner')} a month.`,
      `The goal in future money is ${row('goal-planner', 'Goal in future money')}. That is far more than today’s figure, which is why inflation matters.`,
    ],
    limits: ['Return and inflation are fixed. Real values change.', 'Tax is not included.'],
    faqs: [
      [
        'Why is the goal amount bigger than what I entered?',
        'Prices rise. A cost of ₹50 lakh today will be higher in 15 years. The tool shows the future cost.',
      ],
      [
        'What inflation should I use?',
        'Use a cautious number. Education and medical costs often rise faster than general prices.',
      ],
      fixedRate,
      privacy,
    ],
    related: ['sip', 'step-up-sip', 'lumpsum', 'fire'],
    sources: [sebi, amfi],
    reviewed: REVIEWED,
  },

  fire: {
    title: 'FIRE Calculator: Age You Can Retire Early in India',
    description:
      'Free FIRE calculator for India. See the age you reach financial independence from your savings, spending, inflation and returns, with formula and FAQs.',
    h1: 'FIRE calculator',
    lede: 'Find the age at which your savings can pay for your life.',
    asOf: NOTE_FORMULA,
    intro: [
      'FIRE stands for financial independence, retire early. You reach it when your savings can pay your yearly spending through withdrawals alone.',
      'Enter your age, your spending, expected inflation, the withdrawal rate you consider safe, your return, your savings and your monthly saving. The tool finds the first month when your corpus is large enough.',
      'Everything runs in your browser.',
    ],
    how: [
      'The corpus you need is your yearly spending divided by the withdrawal rate. Spending rises with inflation, so the target grows every month. Your corpus grows with your return and your monthly saving, which you can raise every year.',
      'The first month when your corpus is at least the target is your independence date. If that does not happen within 60 years, the tool says so.',
    ],
    formulaIntro: 'The corpus you need in a given month is:',
    formula: 'Needed = Yearly spending × (1 + inflation)^t / withdrawal rate',
    formulaNotes: [
      'A 4 percent withdrawal rate means a corpus of 25 times spending. It is a guide, not a promise.',
    ],
    example: [
      `Take spending of ₹6,00,000 a year, 6 percent inflation, a 4 percent withdrawal rate, 10 percent return, ₹10,00,000 saved and ₹50,000 saved each month, raised 5 percent a year. The tool shows: ${head('fire')}.`,
      `The corpus needed in today’s money is ${row('fire', 'Corpus needed in today’s money')}.`,
    ],
    limits: [
      'A fixed return hides bad years. Plan with a margin.',
      'Tax, health costs and one time spending are not included.',
    ],
    faqs: [
      [
        'What is a safe withdrawal rate?',
        'The 4 percent rule comes from US data. For India, with higher inflation, many planners use a lower figure such as 3 to 3.5 percent.',
      ],
      ['Does the tool include tax?', noData],
      [
        'Why does it stop at 60 years?',
        'A plan that needs more than 60 years is not useful. Raise your saving or lower your spending.',
      ],
      privacy,
    ],
    related: ['swp', 'step-up-sip', 'goal-planner', 'nps'],
    sources: [sebi, amfi],
    reviewed: REVIEWED,
  },

  'car-loan': {
    title: 'Car Loan EMI Calculator: Monthly Payment and Total Interest',
    description:
      'Free car loan EMI calculator for India. Enter price, down payment, rate and years to see the EMI and total interest, with formula, worked example and FAQs.',
    h1: 'Car loan calculator',
    lede: 'Work out the monthly payment and total interest on a car loan.',
    asOf: `RBI repo rate ${rbi.rates.policy_repo_rate}%, as of ${rbi.as_of}${seed(rbi.seed)}.`,
    intro: [
      'Enter the price of the car, how much you pay up front and the loan terms. The tool shows the EMI, the total interest and the year by year repayment.',
      'It also shows the car price plus interest, which is the real cost of buying with a loan.',
      'The sums run in your browser.',
    ],
    how: [
      'The loan is the price minus the down payment. It is repaid in equal monthly payments. Each month the lender first takes interest on the balance. The rest of the EMI reduces the balance.',
      'The chart shows how much of each year’s payments is principal and how much is interest.',
    ],
    formulaIntro: 'The EMI for a reducing balance loan is:',
    formula: 'EMI = P × r × (1 + r)^n / ((1 + r)^n − 1)',
    formulaNotes: [
      'P is the loan, r is the monthly rate and n is the number of months. Total interest is EMI times n, minus P.',
    ],
    example: [
      `A car costing ₹10,00,000 with ₹2,00,000 down, at 9 percent for 5 years, has a loan of ₹8,00,000. The EMI is ${head('car-loan')}.`,
      `Total interest is ${row('car-loan', 'Total interest')}. The car costs ${row('car-loan', 'Car price plus interest')} including interest.`,
    ],
    limits: [
      'Processing fees, insurance and taxes are not included.',
      'Some lenders use flat rates, which cost more than the same rate on a reducing balance.',
    ],
    faqs: [
      [
        'What is the usual car loan tenure?',
        'Most car loans run 3 to 7 years. A shorter tenure means a higher EMI but much less interest.',
      ],
      ['Is a larger down payment better?', 'Yes. It lowers the loan, the EMI and the interest.'],
      [
        'What is a flat rate?',
        'A flat rate charges interest on the full loan for the whole period. It costs far more than the same rate on a reducing balance. Ask the lender for the reducing balance rate.',
      ],
      privacy,
    ],
    related: ['home-loan-emi', 'personal-loan', 'prepayment-impact', 'loan-comparison'],
    sources: [rbiSrc, { label: 'RBI: Sachet portal', url: 'https://sachet.rbi.org.in/' }],
    reviewed: REVIEWED,
  },

  'personal-loan': {
    title: 'Personal Loan EMI Calculator With Processing Fee',
    description:
      'Free personal loan EMI calculator for India. See EMI, total interest and the true yearly cost after the processing fee, with formula, worked example and FAQs.',
    h1: 'Personal loan calculator',
    lede: 'See the EMI and the true cost of an unsecured loan, fee included.',
    asOf: `RBI repo rate ${rbi.rates.policy_repo_rate}%, as of ${rbi.as_of}${seed(rbi.seed)}.`,
    intro: [
      'Personal loans have higher rates than home or car loans, and most charge a processing fee. This calculator shows the EMI and then the true yearly cost once the fee is counted.',
      'Use the true cost to compare lenders. A lower rate with a high fee can cost more than a higher rate with no fee.',
      'The sums run in your browser.',
    ],
    how: [
      'The EMI is found from the loan, the rate and the months. The fee is taken from the loan amount, so you receive less than you repay on. The tool finds the yearly rate at which your EMIs repay only the money you actually received.',
    ],
    formulaIntro: 'The EMI and the cost after the fee are:',
    formula:
      'EMI = P × r × (1 + r)^n / ((1 + r)^n − 1)\nTrue rate: find i so that EMI × (1 − (1 + i)^−n) / i = P − Fee',
    formulaNotes: [
      'The true rate is found by trial and shown as a yearly figure, the monthly rate times 12.',
    ],
    example: [
      `A loan of ₹5,00,000 at 14 percent for 3 years with a 2 percent fee has an EMI of ${head('personal-loan')}.`,
      `The fee is ${row('personal-loan', 'Processing fee')}. The true yearly cost after the fee is ${row('personal-loan', 'True yearly cost after the fee')}, above the quoted 14 percent.`,
    ],
    limits: ['Insurance, late fees and prepayment charges are not included.'],
    faqs: [
      [
        'Why is the true cost higher than the rate?',
        'You pay the fee up front but still repay the full loan. So you borrow less than you repay on.',
      ],
      [
        'Is the processing fee taxed?',
        'Lenders usually add GST to the fee. Enter the fee including GST.',
      ],
      [
        'Can I prepay a personal loan?',
        'Many lenders allow it, some with a charge. Check before you sign.',
      ],
      privacy,
    ],
    related: ['car-loan', 'home-loan-emi', 'prepayment-impact', 'loan-comparison'],
    sources: [rbiSrc, { label: 'RBI: Sachet portal', url: 'https://sachet.rbi.org.in/' }],
    reviewed: REVIEWED,
  },

  'prepayment-impact': {
    title: 'Loan Prepayment Calculator: Interest and Time Saved',
    description:
      'Free loan prepayment calculator for India. See interest saved and time cut by extra monthly payments or a part payment, with formula, worked example and FAQs.',
    h1: 'Prepayment calculator',
    lede: 'See how much interest you save by paying a loan down early.',
    asOf: `RBI repo rate ${rbi.rates.policy_repo_rate}%, as of ${rbi.as_of}${seed(rbi.seed)}.`,
    intro: [
      'Paying extra on a loan cuts the balance sooner, so less interest builds up. This tool compares your loan with and without extra payments.',
      'You can add an extra amount every month, a one time part payment, or both. The EMI stays the same, so the loan ends earlier.',
      'The sums run in your browser.',
    ],
    how: [
      'The tool runs the loan month by month twice. The first run has no extra payments. The second adds your extra monthly amount to every EMI, and takes the part payment in the month you choose. It then compares total interest and the number of months.',
    ],
    formulaIntro: 'Each month, in both runs:',
    formula: 'Interest = Balance × r\nBalance = Balance − (EMI + Extra − Interest)',
    formulaNotes: [
      'r is the monthly rate. A part payment is taken off the balance after that month’s EMI.',
    ],
    example: [
      `A loan of ₹30,00,000 at 8.5 percent for 20 years, with a part payment of ₹2,00,000 in month 12, saves ${head('prepayment-impact')} in interest.`,
      `The loan ends after ${row('prepayment-impact', 'Loan ends after')}.`,
    ],
    limits: [
      'Some lenders charge for prepayment on fixed rate loans. Floating rate loans for individuals usually do not.',
      'Rate changes during the loan are not modelled.',
    ],
    faqs: [
      [
        'Is it better to prepay early or late in the loan?',
        'Early. The balance, and so the interest, is highest at the start, so each rupee saves more.',
      ],
      [
        'Should I cut the tenure or the EMI?',
        'This tool keeps the EMI and cuts the tenure. That saves the most interest.',
      ],
      [
        'Should I prepay or invest?',
        'Compare your loan rate with the after tax return you can expect. A guaranteed saving at the loan rate is often hard to beat.',
      ],
      privacy,
    ],
    related: ['home-loan-emi', 'car-loan', 'personal-loan', 'loan-comparison'],
    sources: [rbiSrc, { label: 'RBI: Sachet portal', url: 'https://sachet.rbi.org.in/' }],
    reviewed: REVIEWED,
  },

  'loan-comparison': {
    title: 'Loan Comparison Calculator: Compare Two Loans Side by Side',
    description:
      'Free loan comparison calculator for India. Compare EMI, interest and fees for two loans and see which costs less, with formula, worked example and FAQs.',
    h1: 'Loan comparison',
    lede: 'Put two loan offers side by side and see which costs less.',
    asOf: `RBI repo rate ${rbi.rates.policy_repo_rate}%, as of ${rbi.as_of}${seed(rbi.seed)}.`,
    intro: [
      'Two lenders can quote different rates, tenures and fees. This tool puts both offers in one table so you can see the EMI and the total cost of each.',
      'Total cost is interest plus fees, so a low rate with a big fee is not hidden.',
      'The sums run in your browser.',
    ],
    how: [
      'Each loan is worked out month by month. The tool adds the fees to the interest and compares the two totals. The cheaper loan is the one with the lower total.',
    ],
    formulaIntro: 'For each loan:',
    formula: 'EMI = P × r × (1 + r)^n / ((1 + r)^n − 1)\nCost = EMI × n − P + Fees',
    formulaNotes: ['P is the loan, r the monthly rate and n the months.'],
    example: [
      `Loan A is ₹20,00,000 at 8.5 percent for 20 years with ₹10,000 fees. Loan B is the same amount at 8.9 percent with no fees. Result: ${head('loan-comparison')}.`,
    ],
    limits: [
      'A lower EMI is not always cheaper. A longer tenure lowers the EMI but raises total interest.',
    ],
    faqs: [
      [
        'Which number should I compare?',
        'Compare interest plus fees. The EMI alone can mislead, especially when tenures differ.',
      ],
      ['Can I compare different tenures?', 'Yes. Enter a different number of years for each loan.'],
      ['Are insurance and taxes included?', 'No. Add them to the fees if the lender charges them.'],
      privacy,
    ],
    related: ['home-loan-emi', 'car-loan', 'personal-loan', 'prepayment-impact'],
    sources: [rbiSrc, { label: 'RBI: Sachet portal', url: 'https://sachet.rbi.org.in/' }],
    reviewed: REVIEWED,
  },

  fd: {
    title: 'FD Calculator: Fixed Deposit Maturity and Interest',
    description:
      'Free FD calculator for India. Enter deposit, rate, years and compounding to see maturity value and interest, with formula, worked example and FAQs.',
    h1: 'FD calculator',
    lede: 'Find the maturity value of a fixed deposit.',
    asOf: `Small savings reference rates as of ${smallSavings.as_of}, valid until ${smallSavings.valid_until}${seed(smallSavings.seed)}.`,
    intro: [
      'A fixed deposit pays a set rate for a set period. This calculator shows what you get at the end for the deposit, rate, years and compounding you choose.',
      'Banks usually add interest every quarter. You can also pick monthly, half yearly or yearly compounding to match your deposit receipt.',
      'The sums run in your browser.',
    ],
    how: [
      'Interest is added to the deposit at each compounding step, and the next step earns interest on the larger amount. The more often it compounds, the higher the maturity value for the same rate.',
      'The chart shows the value at the end of each year. The tool saves up to five scenarios in your browser so you can compare banks.',
    ],
    formulaIntro: 'The maturity value is:',
    formula: 'M = P × (1 + r / f)^(f × t)',
    formulaNotes: [
      'P is the deposit, r the yearly rate as a decimal, f the number of compoundings a year and t the years.',
    ],
    example: [
      `₹1,00,000 at 7 percent compounded quarterly for 5 years: 1,00,000 × 1.0175^20 = ₹${fd5.maturity.toLocaleString('en-IN')}.`,
      `The interest earned is ₹${fd5.interest.toLocaleString('en-IN')}.`,
    ],
    limits: [
      'The result is before tax and TDS.',
      'Premature withdrawal penalties are not included.',
    ],
    faqs: [
      [
        'Is FD interest taxable?',
        'Yes, at your slab rate. TDS applies above the bank’s threshold.',
      ],
      ['Does this include TDS?', 'No. Results are before tax.'],
      [
        'Which compounding should I pick?',
        'Most banks compound quarterly. Check your deposit terms.',
      ],
      privacy,
    ],
    related: ['rd', 'ppf', 'compound-interest', 'sip'],
    sources: [nsi, rbiSrc],
    reviewed: REVIEWED,
  },

  rd: {
    title: 'RD Calculator: Recurring Deposit Maturity Value',
    description:
      'Free RD calculator for India. Enter a monthly deposit, rate and years to see maturity value and interest, with formula, worked example and FAQs.',
    h1: 'RD calculator',
    lede: 'Find the maturity value of a recurring deposit.',
    asOf: `Small savings reference rates as of ${smallSavings.as_of}, valid until ${smallSavings.valid_until}${seed(smallSavings.seed)}.`,
    intro: [
      'A recurring deposit lets you save a fixed amount every month at a fixed rate. This calculator shows the maturity value and the interest you earn.',
      'The default rate is the post office RD rate from the small savings table. Change it to your bank’s rate.',
      'The sums run in your browser.',
    ],
    how: [
      'Each month’s deposit earns interest from the day it is made. The tool adds each deposit and then grows the whole balance by one month of the compounded rate. Banks usually compound every quarter, so the monthly growth is the quarterly rate taken to the power of one third.',
    ],
    formulaIntro: 'For each month the balance is updated as:',
    formula: 'Balance = (Balance + Deposit) × (1 + r / f)^(f / 12)',
    formulaNotes: [
      'r is the yearly rate as a decimal and f the compoundings a year, 4 for quarterly. The result matches the bank formula R × ((1 + i)^n − 1) / (1 − (1 + i)^(−1/3)).',
    ],
    example: [
      `A deposit of ₹5,000 a month at ${row('rd', 'Total deposited') && smallSavings.schemes ? 'the default rate' : ''} for 5 years gives a maturity amount of ${head('rd')}.`,
      `You deposit ${row('rd', 'Total deposited')} and earn ${row('rd', 'Interest earned')}.`,
    ],
    limits: [
      'The result is before tax and TDS.',
      'Banks may round differently, so a bank statement can differ by a few rupees.',
    ],
    faqs: [
      [
        'What happens if I miss a deposit?',
        'Banks charge a small fee and the maturity value is lower. This tool assumes every deposit is made on time.',
      ],
      ['Is RD interest taxable?', 'Yes, at your slab rate. TDS may apply.'],
      [
        'RD or SIP?',
        'An RD gives a fixed return. A SIP in a fund can earn more but is not guaranteed.',
      ],
      privacy,
    ],
    related: ['fd', 'ppf', 'sip', 'compound-interest'],
    sources: [nsi, rbiSrc],
    reviewed: REVIEWED,
  },

  epf: {
    title: 'EPF Calculator: Provident Fund Balance at Retirement',
    description:
      'Free EPF calculator for India. See your provident fund balance from basic pay, years, pay rise and the EPF interest rate, with formula, worked example and FAQs.',
    h1: 'EPF calculator',
    lede: 'Estimate your provident fund balance at the end of your service.',
    asOf: `EPF rate ${epfData.rate_pct}% for FY ${epfData.fy}, as of ${epfData.as_of}${seed(epfData.seed)}.`,
    intro: [
      'The Employees’ Provident Fund is a retirement saving to which you and your employer both contribute. Interest is added every year at a rate set by EPFO.',
      'Enter your basic pay plus DA, the years you will contribute, your balance now and the yearly rise in pay. The tool shows the balance at the end and the split between contributions and interest.',
      'The sums run in your browser.',
    ],
    how: [
      `You pay ${epfData.employee_contribution_pct} percent of basic plus DA. Your employer pays the same, but ${epfData.employer_eps_pct} percent of pay, up to the ₹${epfData.eps_wage_ceiling.toLocaleString('en-IN')} wage ceiling, goes to the pension scheme EPS. The rest goes to EPF.`,
      'Interest is worked out each month on the running balance and added once a year, as EPFO does. You can choose to count full basic pay or pay capped at the wage ceiling.',
    ],
    formulaIntro: 'Each month and each year:',
    formula:
      'Monthly = Employee share + (Employer share − EPS share)\nInterest = sum of Balance × rate / 12 for each month\nYear end balance = Balance + Interest',
    formulaNotes: [
      `Rates come from a data file with a date, shown at the top of the page. The current rate is ${epfData.rate_pct} percent.`,
    ],
    example: [
      `Take basic pay of ₹30,000, 25 years of contributions, a 6 percent yearly pay rise and the current rate. The balance at the end is ${head('epf')}.`,
      `Your contributions are ${row('epf', 'Your contributions')}, your employer’s EPF share is ${row('epf', 'Employer contributions to EPF')} and interest is ${row('epf', 'Interest earned')}.`,
    ],
    limits: [
      'The rate is set each year. A fixed rate is a guide only.',
      'Interest above the tax free contribution limit is taxable. This is not modelled.',
    ],
    faqs: [
      [
        'Who sets the EPF rate?',
        'The EPFO board recommends it each year and the government approves it.',
      ],
      [
        'Is EPF tax free?',
        'Interest on yearly employee contributions up to the limit is tax free. Above it, interest is taxable.',
      ],
      [
        'Why is only part of my employer’s share in EPF?',
        'A part of it goes to the pension scheme, EPS, up to the wage ceiling.',
      ],
      privacy,
    ],
    related: ['ppf', 'nps', 'gratuity', 'take-home'],
    sources: [
      { label: 'EPFO', url: epfData.source_url },
      { label: 'Income Tax Department of India', url: 'https://www.incometaxindia.gov.in/' },
    ],
    reviewed: REVIEWED,
  },

  nps: {
    title: 'NPS Calculator: Corpus, Lump Sum and Pension at Exit',
    description:
      'Free NPS calculator for India. See your corpus, the lump sum and the monthly pension at exit under current PFRDA rules, with formula, worked example and FAQs.',
    h1: 'NPS calculator',
    lede: 'Estimate your NPS corpus, lump sum and pension.',
    asOf: `PFRDA exit rules as of ${NPS_DATA.as_of}${seed(NPS_DATA.seed)}.`,
    intro: [
      'The National Pension System builds a retirement corpus from monthly contributions. At exit you take part as a lump sum and must use the rest to buy an annuity that pays a pension.',
      'Enter your age, exit age, monthly contribution, return and the share you want in an annuity. The tool checks it against the minimum in the rules and shows the lump sum and an estimated monthly pension.',
      'The sums run in your browser.',
    ],
    how: [
      `The corpus is built like a SIP, with an optional yearly increase. At exit at age ${NPS_DATA.normal_exit_age} or later, up to ${NPS_DATA.max_lump_pct} percent can be a lump sum and at least ${NPS_DATA.min_annuity_pct} percent must buy an annuity. Exit before ${NPS_DATA.normal_exit_age} is premature and needs at least ${NPS_DATA.premature_min_annuity_pct} percent in an annuity. A corpus up to ₹${NPS_DATA.small_corpus_limit.toLocaleString('en-IN')} can be taken in full.`,
      'The monthly pension is the annuity amount times the annuity rate, divided by 12.',
    ],
    formulaIntro: 'The corpus and pension are:',
    formula:
      'Corpus = SIP formula with yearly step-up\nPension per month = Annuity amount × annuity rate / 12',
    formulaNotes: [
      'Rules come from a data file with a date and are not typed into the page. Check the PFRDA site before you decide.',
    ],
    example: [
      `Take ₹10,000 a month from age 30 to 60 at 10 percent, with 40 percent in an annuity at 6 percent. The corpus is ${head('nps')}.`,
      `The lump sum is ${row('nps', 'Lump sum you take')} and the estimated pension is ${row('nps', 'Estimated monthly pension')} a month.`,
    ],
    limits: [
      'Annuity rates differ by provider and can change.',
      'Tax on the lump sum and pension is not included.',
      'Rules for government employees differ.',
    ],
    faqs: [
      [
        'What is the minimum annuity?',
        `For non-government subscribers at normal exit it is ${NPS_DATA.min_annuity_pct} percent under the rules shown on this page, and more for premature exit.`,
      ],
      [
        'Is NPS return guaranteed?',
        'No. The corpus depends on the market. The return you enter is an assumption.',
      ],
      [
        'Is the pension taxable?',
        'The pension is taxed as income. The rules for the lump sum change, so check the Income Tax Department.',
      ],
      privacy,
    ],
    related: ['epf', 'ppf', 'swp', 'fire'],
    sources: [
      { label: 'PFRDA', url: NPS_DATA.source_url },
      { label: 'NPS Trust', url: 'https://npstrust.org.in/' },
    ],
    reviewed: REVIEWED,
  },

  hra: {
    title: 'HRA Exemption Calculator: Tax Free House Rent Allowance',
    description:
      'Free HRA exemption calculator for India. Find the tax free and taxable HRA from basic pay, rent and city, with the least-of-three rule, worked example and FAQs.',
    h1: 'HRA exemption calculator',
    lede: 'Find how much of your house rent allowance is tax free.',
    asOf: `Rule as of ${hraData.as_of}${seed(hraData.seed)}. Old tax regime only.`,
    intro: [
      'If you get house rent allowance and pay rent, part of it can be tax free under the old tax regime. The tax free part is the lowest of three amounts.',
      'Enter your basic pay plus DA for the year, the HRA you receive, the rent you pay and your city. The tool shows the tax free and taxable parts and which of the three limits applied.',
      'The sums run in your browser.',
    ],
    how: [
      `The three amounts are the HRA you receive, rent paid minus 10 percent of salary, and ${hraData.metro_pct} percent of salary if you live in a listed metro city, or ${hraData.non_metro_pct} percent otherwise. The lowest one is exempt. The rest of your HRA is taxed as income.`,
      `The listed metro cities in the data file are ${hraData.metros.join(', ')}.`,
    ],
    formulaIntro: 'The exempt HRA is:',
    formula:
      'Exempt = Lowest of\n  1. HRA received\n  2. Rent paid − 10% of salary\n  3. 50% of salary (listed metro) or 40% (other)',
    formulaNotes: [
      'Salary means basic pay plus dearness allowance that counts for retirement benefits, plus commission on turnover. HRA exemption is not available under the new regime.',
    ],
    example: [
      `Take salary of ₹6,00,000, HRA of ₹2,40,000 and rent of ₹3,00,000 in Mumbai. The tax free HRA is ${head('hra')}.`,
      `The taxable HRA is ${row('hra', 'Taxable HRA')}. The limit that applied is ${row('hra', 'The lowest of the three is')}.`,
    ],
    limits: [
      'The calculator is for the old regime only.',
      'You need rent receipts, and the landlord’s PAN if yearly rent is above ₹1,00,000.',
    ],
    faqs: [
      [
        'Which cities get 50 percent?',
        `Under the rules in the data file the listed cities are ${hraData.metros.join(', ')}. Check the Income Tax Department page for any change.`,
      ],
      [
        'Can I claim HRA under the new regime?',
        'No. HRA exemption is available under the old regime only.',
      ],
      [
        'Can I claim HRA if I pay rent to my parents?',
        'Yes, if you really pay rent and they declare it as income. Keep proof.',
      ],
      privacy,
    ],
    related: ['income-tax', 'gratuity', 'take-home', 'tds'],
    sources: [{ label: 'Income Tax Department of India', url: hraData.source_url }],
    reviewed: REVIEWED,
  },
}
