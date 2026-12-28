# Open data project: plan

Updated: 2026-12-26. Status: **early draft. First records in, none checked by a person.**
Licences: CC BY 4.0 for data, MIT for code.

A quick search found no foresight project with this name, but most results are
about **financial** futures. The first line of the README must rule that out: "Open
signals about how life and work could change. Nothing to do with trading."

## What it is

A public, open source collection of **signals of change** and **the claims they
support or weaken**, linked to each other like a map of ideas, about how work and daily life could change by 2040. Anyone
can read it, reuse it, add to it or argue with it. Every number leads back to
where it came from.

It is useful on its own. The futures game is its first user, not its owner.

**What seems to be missing today.** UNDP runs a strong
[signals system](https://www.undp.org/future-development/undps-future-trends-signals-system),
built for its own staff. The
[AI Incident Database](https://incidentdatabase.ai/apps/submit/) takes public
submissions reviewed by editors, but only for AI harms. A quick search found no
open signals collection that also says which claim each signal supports and what
would prove it wrong. That is worth a proper check before launch.

**What it is not:** a news feed, a prediction market, a score for the future, or a
place for opinions without a source.

## Principles

1. **Signals are cheap, claims are expensive.** Adding a signal takes two minutes.
   Changing a claim takes evidence and a review.
2. **No votes and no popularity.** Ten articles about one study count once.
3. **Disagreement is content.** A claim shows its best counter-evidence.
4. **Facts and interpretation live apart.** What happened goes in one place, what
   it might mean for a future in another.
5. **Boring technology.** Text files, history and static pages. No server or
   database to look after.
6. **It survives neglect.** If nobody reviews for a month, official figures keep
   updating and proposals wait. That part is plain code, with no AI.

## What a record looks like

Seven kinds, one small file each, so two people rarely edit the same file.

| Record          | Plain meaning                                       | Main fields                                                                                                                           |
| --------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Source**      | Who says it                                         | Publisher, publisher country, licence and credit line, how we may use it, what they gain                                              |
| **Signal**      | One dated thing that happened or was published      | What happened in our own words, link and archive copy, date, who or where was studied, factors, who added it, who opened the original |
| **Claim**       | One thing that could happen by 2040                 | Statement, year, what would make it wrong, level, links to other claims, search log, a person's approval                              |
| **Statement**   | What one source says about the future               | Exact words, link, kind, year, the claim it was merged into and why                                                                   |
| **Trend**       | One statement about today that could turn out wrong | Statement, what is measured, for whom, over which period, the threshold, what would make it wrong, direction, strength, last checked  |
| **Measurement** | A number that updates                               | Value, unit, period, place, source, licence, credit, whether we changed it, date fetched                                              |
| **Forecast**    | A dated prediction by someone                       | Who, when, the exact quantity, due date, the source that will settle it, the outcome                                                  |

- **The signal holds the link to a claim or a trend:** supports, weakens or context, whether it
  is direct or indirect, and one sentence on why. Their own list is
  generated, so the two can never disagree.
- **`origin_id`** names the study or dataset an item rests on. Ten articles about
  one study share one origin.
- **A signal that fits no claim and no trend is kept** and published as "unlinked". Those are
  often the most interesting. The share of unlinked signals appears in every
  release: near zero would mean we only confirm what we already think.
- **Forecasts never count as evidence** about what is happening now. No track record
  is shown for a source with fewer than 20 settled forecasts.
- **Factors:** AI, economy and debt, energy and climate, demography, politics and
  trust, geopolitics. A signal may have none.
- **Identifiers** use the date and a short random ending. They never change and are
  never reused.
- **Languages:** a signal keeps its original language, plus an English summary.
  Claims exist in English and Brazilian Portuguese.

Example, invented to show the shape:

```json
{
  "id": "sig-20261103-k7f2",
  "title": "A regional hospital returns to paper for two days",
  "summary": "A cloud failure stopped digital records. Staff used printed forms.",
  "url": "https://example.org/story",
  "published": "2026-11-03",
  "population_studied": "BR",
  "publisher_country": "BR",
  "language": "pt-BR",
  "factors": ["ai", "economy"],
  "evidence_type": "event",
  "origin_id": "hospital-outage-2026-11",
  "trends": [],
  "claims": [
    {
      "id": "one-fault-many-hospitals",
      "effect": "supports",
      "why": "Care stopped because one supplier failed."
    }
  ],
  "added_by": "credit-as-requested",
  "checked_by": "a person, not an assistant",
  "checked_on": "2026-11-05",
  "used_ai": false
}
```

### What does the evidence say?

This part is about **trends**, which are statements about today. How a **claim** about 2040
goes from speculative to likely is in [levels.md](levels.md).

A script applies the rule, so nobody can argue a trend upwards. It gives two
answers: a direction and a strength.

**Direction:** supported, against, mixed, or not enough evidence. A trend can lose.

| Strength      | Rule, first version                                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------------------- |
| **Weak**      | One direct original                                                                                                       |
| **Medium**    | Two independent direct originals, or one official series that covers the whole trend                                      |
| **Strong**    | Three independent direct originals using at least two methods, or an official series plus one independent direct original |
| **Contested** | At least one direct original on each side. Shown beside the strength, never hidden                                        |

- Only official series, studies and surveys that measure the trend directly count.
  Events, opinions, forecasts and indirect items are shown but never counted.
- "Independent" means a different `origin_id`.
- A trend about the whole world needs evidence from at least two world regions and
  two income groups to be strong.
- Data older than its usual update cycle plus one year makes a trend **stale**. So
  does six months without a check.
- When new evidence changes a direction or strength, the change waits for a person.
- The rule can be challenged. A change to it is announced and applied to every
  trend at once.

Each claim also has a **search log:** where we looked, what for and against, and
what was left out. Finding nothing against a claim is a valid result, and is
stated. The log stays in the JSON. The page of a claim shows only what we didn't find, what we
saw but didn't count, and the day of the last search.

### Interpretation: lenses

A **lens** is a separate, clearly labelled layer about what a claim might mean. The
first uses Dator's four futures. Every claim gets one sentence for **each** of the
four: "If this continues and people respond by ..., it could look like ...".

No claim belongs to one future, and nothing adds up to a score per future. The same
fact can lead to different places, depending on how people respond. Others can add
their own lens without touching the evidence.

## How the repository is organised

```
sources/        one file per source
signals/2026/   one file per signal
claims/         one file per claim about the future, with text per language
statements/     one file per thing a source says about the future
trends/         one file per statement about today
measurements/   one file per series
forecasts/      one file per forecast
lenses/         interpretations, starting with four-futures
schema/         the rules every record must meet
adapters/       one small script per automatic source
site/           a simple browsable website
docs/           how to contribute, how we judge evidence, decisions log
```

**What people get:**

- A numbered **release** every week, with notes on what changed and why.
- One download as JSON, CSV and SQLite with an attribution file, plus one web address per record.
- An `llms.txt` and plain JSON files, so anyone's agent can use it. A connector for
  AI tools can come later, if people ask.
- Reading only. Nobody writes except through a reviewed proposal.

## Contributing

### Five ways in

| You want to                           | How                                                                   | Time       | Review  |
| ------------------------------------- | --------------------------------------------------------------------- | ---------- | ------- |
| **Add a signal**                      | A short web form on GitHub                                            | 2 minutes  | Light   |
| **Challenge a claim**                 | A form: which claim, what is wrong, your source                       | 5 minutes  | Careful |
| **Propose a claim**                   | A form: what is measured, for whom, by when, what would make it wrong | 10 minutes | Careful |
| **Suggest a source**                  | A form: who they are, licence, what they gain                         | 5 minutes  | Careful |
| **Improve code, translation or docs** | A pull request                                                        | Varies     | Normal  |

The signal form asks for the link, what happened in one or two sentences, when and
where, and why it caught your eye. Then four quick ticks: I opened the source, AI
helped me write this, I have an interest in it, and I agree to the licence.
Linking it to a claim is optional.

**A script turns the form into a record.** Nobody retypes anything. It uses no AI
and treats the text as untrusted. People need a GitHub account at first, which
keeps some out. A form without one can follow if spam stays manageable.

**Credit is your choice:** your handle, another name, or none. If you ask later, we
remove it from current files and future releases. Old releases, the public history
and other people's copies may keep it. The form says so before you send.

### What happens to a signal

1. **Automatic checks:** complete, link works, not a duplicate, quote under 25
   words, no banned content.
2. **Proposed.** Visible to all, not yet in a release.
3. **Reviewed** once a week, in a batch meant to take about 20 minutes. Outcomes:
   accepted, needs something, or declined with a reason from a fixed list.
4. **In the next release,** with the contributor credited.

### What we accept

- Something specific that happened or was published, with a public link.
- Your own words. Copy at most one short quote.
- Local and small is welcome. A town rule in Ceará may matter more than another
  report on the same chatbot.
- Signals that go against a claim are especially welcome.

### What we decline

- No source, or a source nobody else can open.
- Promotion. If it is your company, product or paper, say so. It can still be
  accepted.
- Private people, or claims about anyone's character. Public figures appear only
  for what they said or did in public on the topic.
- Rumours, party campaigning, or text copied from articles.

### AI-assisted contributions

Allowed, and stated in the form. A person must have opened the source and stand
behind the words. At most three signals a week per person at first. When 25 are
waiting, the form closes itself and says we are catching up.

### Who decides

- **Carlos** maintains the project and has the last word at first.
- After about ten accepted contributions, a person can be invited as a **reviewer**
  for a factor, region or language. Reviewers recommend, Carlos merges. A personal
  GitHub account has no read-only reviewer role, so they get no write access.
- When a second person needs to merge, decide whether to move to an organisation.
- If Carlos is silent for six months, the README says the project is paused.
- A change to a claim's meaning, to the levels or to the strength rule needs a public
  discussion open for at least seven days. Carlos chose the four levels on 2026-12-26,
  before there was anyone else to ask.
- Decisions and reasons go in a public log.
- Everyone follows the
  [Contributor Covenant](https://www.contributor-covenant.org/). It needs a contact
  address that is not a personal one.

### Corrections and removal

A form for corrections, plus a private contact address. Records can be active,
corrected or withdrawn. A withdrawn record keeps an empty marker and appears in a
public corrections log. We answer within seven days, and hide disputed material
about a person while we look at it.

**Good first goal:** five invited people from at least three countries, each adding
three signals, before any public announcement.

## Licences

Not legal advice. Worth a short check with someone who knows this area.

| What                      | Choice                    | Why                                                                          |
| ------------------------- | ------------------------- | ---------------------------------------------------------------------------- |
| Code, formats and scripts | MIT (proposed)            | Simple and familiar                                                          |
| Our records               | CC BY 4.0 (decided)       | Free to reuse with credit, and it matches most of our sources                |
| Imported figures          | Keep the original licence | We cannot relicense someone else's data. Each source file says which applies |

- **What the README says:** "CC BY 4.0 covers the text written for Open Futures and
  our rights in how the collection is selected and arranged. It does not cover
  imported figures, quotations or linked works, which keep their own terms."
- Every imported figure carries its licence and credit line into every download.
- **To ask in the legal check:** the UN data files, European database rights, and
  privacy law in Brazil and Europe for contributor names.
- **Not ODbL,** the OpenStreetMap licence. It makes others share alike, and mixing
  it with CC BY data
  [needs care](https://wiki.openstreetmap.org/wiki/Import/ODbL_Compatibility).
- Contributors tick a box confirming that they wrote the text and agree to the
  licence. No separate contract.

**Every source gets one of three permissions before anything is imported:**

- **Store:** open licence. We may keep the figures.
- **Cite:** we may state a fact in our own words and link to it. No copying tables.
- **Link:** title and link only.

If the licence is unclear, the source starts as **cite**.

## Automation and safety

The weekly job in plain steps:

1. Code fetches official figures and a fixed list of feeds. Duplicates are removed.
2. A small model suggests which claim an item relates to. It has no tools and can
   only fill in a form. Quotes must match the source word for word.
3. Code recalculates direction and strength.
4. Measurements from approved official sources go into a separate `data` branch that
   only this job can write. Everything else becomes a proposal and waits for a
   person. Items that fit no claim are kept as unlinked.
5. A release is made, with a short note citing claim ids.

**Public repositories with AI in their automation are being attacked.** In 2026
Microsoft described
[secrets leaking through text in issues and pull requests](https://microsoft.com/en-us/security/blog/2026/06/05/securing-ci-cd-in-agentic-world-claude-code-github-action-case),
and Wiz reported on
[attacks through pull request workflows](https://www.wiz.io/blog/github-actions-security-pwn-request-reckoning).
So from day one:

- Checks on outside proposals run with no secrets and no write access.
- The AI step never runs on a new issue or pull request. It runs on a schedule, on
  text treated as data, and cannot publish.
- The model key is available to that one job only, with a hard monthly spending
  cap.
- `pull_request_target` is not used. Third-party actions are pinned to a full
  commit hash, because version names can be moved.
- `main` is protected and releases can be rolled back.

**Every three months,** a person looks through the unlinked signals for new patterns.
At least a third of that time goes outside the fixed feeds: local press, patents,
court rulings, job adverts, sources not in English. Three signals with different
origins, from at least two places or fields, can become a new claim.

**If it breaks,** the last good release stays up with its date shown. A fixed set of
pre-labelled items runs weekly, and AI suggestions pause if accuracy drops.
[GitHub pauses scheduled jobs](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows)
in public repositories after 60 days without activity, so an outside check
confirms that releases still come out.

## The first data ingestion

**Goal:** prove the whole path on a small set, by hand where needed. 12 trends, two
per factor, about 36 signals, at least three automatic
series. The first public version of the game needs only these. The other trends, up to 40, come
after this works.

### Sources, with what we know about licences

Checked through search results on 2026-12-25, because the original pages could not
be opened from the build environment. **Open each licence page before importing.**

| Source                                                                                                  | Use for                             | Licence found                                                 | Start as                      |
| ------------------------------------------------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------- | ----------------------------- |
| [World Bank](https://www.worldbank.org/en/about/legal/terms-of-use-for-datasets)                        | Debt, income, population by country | CC BY 4.0. Some datasets from others differ                   | Store, automatic              |
| [Ember](https://ember-energy.org/data/electricity-data-explorer/)                                       | Electricity demand and mix          | CC BY 4.0. Free key                                           | Store, automatic              |
| [UN World Population Prospects](https://www.un.org/development/desa/pd/world-population-prospects-2024) | Ageing, working-age population      | CC BY 3.0 IGO on the reports. Confirm for the files           | Store, automatic              |
| [Epoch AI](https://epoch.ai/data/ai-models)                                                             | AI capability and scale             | CC BY                                                         | Store, automatic              |
| [US Bureau of Labor Statistics](https://www.bls.gov/developers/api_faqs.htm)                            | Labour share, jobs by occupation    | Not found in this check. Free key, renewed yearly             | Cite, then store and automate |
| [IBGE, Brazil](https://servicodados.ibge.gov.br/api/docs/agregados?versao=3)                            | Work and income in Brazil           | Open data policy exists. Exact licence **not found**          | Cite, then store and automate |
| [ILO](https://www.ilo.org/node/9321)                                                                    | AI exposure worldwide               | CC BY 4.0 by default since May 2023. Check each work          | Store, by hand                |
| [IEA, Energy and AI](https://www.iea.org/reports/energy-and-ai/executive-summary)                       | Electricity used by data centres    | CC BY 4.0 on this report. Other IEA material differs          | Store, by hand                |
| [O\*NET](https://www.onetcenter.org/license_db.html)                                                    | What each job consists of           | CC BY 4.0. Must name the exact version and any changes        | Store, later                  |
| [Anthropic Economic Index](https://huggingface.co/datasets/Anthropic/EconomicIndex)                     | How AI is used at work              | Text says CC BY, label says MIT. One vendor, with an interest | Store, later                  |
| [ASHP](https://www.ashp.org/Drug-Shortages/Shortage-Resources/Drug-Shortages-Statistics)                | Medicine shortages in the US        | Not checked                                                   | Cite                          |
| Stanford, METR, Pew, OECD, IMF, WEF                                                                     | Individual findings                 | Differs per publication                                       | Cite                          |

Not at first: Metaculus, YouTube, podcasts, news archives and named individuals.

### The first 12 trends

These are **statements to test, not findings**. Each names what would make it wrong.
Some may turn out wrong, and that is a good result. The wording is a draft: step 2
below freezes it **before** anyone collects evidence, because the start date alone
can flip an answer.

| Factor             | Draft statement                                                                                                                                               | Start with                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| AI                 | The longest software task a leading AI model completes half the time at least doubled in each year from 2023 to 2026                                          | METR. Epoch AI republishes the same series, so it is one origin |
| AI                 | Since late 2022, employment of 22 to 25 year olds fell in the most AI-exposed jobs compared with the least exposed, in at least three of five named countries | Stanford, plus Nordic studies that disagree with each other     |
| Economy and debt   | The share of world income going to workers is at least one point lower in the latest year than in 2004                                                        | ILO                                                             |
| Economy and debt   | Public debt as a share of the economy rose from 2019 to the latest year in more than half of the G20 countries                                                | IMF, World Bank                                                 |
| Energy and climate | Data centres' share of world electricity use rose by at least half a point from 2020 to the latest year                                                       | IEA                                                             |
| Energy and climate | From 2020 to the latest year, clean electricity grew less than demand in at least half of the years                                                           | Ember                                                           |
| Demography         | More countries had a shrinking population aged 15 to 64 in 2020 to 2025 than in 2010 to 2015                                                                  | UN estimates, not projections                                   |
| Demography         | From 2015 to the latest year, people aged 80 and over grew faster in number than paid care workers in at least half of the countries with data                | UN, ILO, IBGE                                                   |
| Politics and trust | Trust in national government fell between the two latest comparable surveys in more than half of the countries covered                                        | OECD and Latinobarómetro, reported separately                   |
| Politics and trust | In more than half of the countries surveyed, more adults are mainly concerned than mainly excited about AI                                                    | Pew                                                             |
| Geopolitics        | The three largest firms hold at least 60% of world cloud infrastructure revenue                                                                               | To be found. The 60% is a placeholder                           |
| Geopolitics        | The average number of active US medicine shortages was higher in 2024 to 2026 than in 2017 to 2019                                                            | ASHP                                                            |

**This first set leans towards strain.** The next trends should balance it: rising
productivity, new forms of shared ownership, the share of advanced chips made by
one firm, medicine shortages in Brazil, and whether firms that adopt AI hire fewer
juniors than similar firms that do not.

The nine evidence notes in the prototype can become signals, once someone opens
each original.

### Steps

The tasks, in order and with checks, are in [roadmap.md](roadmap.md). In short:

1. Record every licence.
2. Write three records by hand and freeze the 12 trends.
3. Build the format, the checks and the strength rule.
4. Connect automatic sources, World Bank first. BLS and IBGE wait for a clear
   licence and hold nothing up.
5. Collect evidence for and against each trend, with a search log.
6. Carlos writes down his own judgement on all 12 **before** seeing the script's. The
   rule changes only for a reason that would hold for any trend.
7. First release, `v0.1`, not announced.

### Done when

- Every number leads to its original in two clicks.
- Two builds from the same files are identical.
- Every trend has a logged search for evidence against it.
- At least four trends have direct country-level evidence from outside the US, three
  of them from low or middle income countries and two from Brazil. World totals do
  not count.
- Every source has a recorded permission.

### Needed before it can run

- Free access keys for Ember and BLS, requested with a project address.
- Network access to the source sites. The current build environment blocks them.
  GitHub Actions is the natural place to run the adapters.

## Milestones

| Step                    | Result                                                                  | Question it answers                              |
| ----------------------- | ----------------------------------------------------------------------- | ------------------------------------------------ |
| A. Skeleton             | Repository, record format, checks, three records                        | Is the format simple enough?                     |
| B. First ingestion      | `v0.1` with 12 trends                                                   | Can we trace and defend every trend?             |
| C. Invited contributors | A stranger adds a signal in under five minutes, then five people add 15 | Will people add good signals?                    |
| D. Shadow run           | AI suggestions for four weeks, not published                            | Are its suggestions good enough to help?         |
| E. Open                 | Announcement, weekly releases, about 40 trends, game connected          | Does it grow without wearing out its maintainer? |

The repository is public from the start, with licences and a clear "early draft" note.
It stays closed to contributions until it has a contact address, safe checks and tested
forms. The announcement waits until
step E. Step D is optional, and nothing waits for it.

## Main risks

1. **Nobody contributes.** Likely at first. The project must be useful with one
   maintainer, and invitations matter more than announcements.
2. **Too many poor contributions,** probably written by AI. Hence the form, the
   weekly limit and the weekly batch.
3. **Capture.** A group or company pushes its view. Hence independent originals,
   declared interests and no votes.
4. **A false claim carries Carlos's name.** Hence dates, counter-evidence, a public
   correction log and easy rollback.
5. **A narrow view of the world.** English and US sources dominate. Track the share
   per region in every release and say it openly.
6. **Maintenance grows quietly.** If review takes over an hour a week for a month,
   accept less or invite a reviewer.

## Open questions

- Which Brazilian sources beyond IBGE?
- Who are the first five contributors?
