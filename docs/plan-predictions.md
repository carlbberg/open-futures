# Plan: from claims to predictions

**Status:** started on 2026-12-30. The human editor decided the open questions on the same day, and this plan now says so.
Nothing goes into `draft` before the first test of a checker ends.

## Why

Today a "claim" is a sentence that we wrote, and a "signal" can be a fact or something that somebody expects.
Readers can't be asked to keep those apart. We collect the predictions that others make, and we compare them with facts.

## The new words

| Word           | What it is                                                               |
| -------------- | ------------------------------------------------------------------------ |
| **Prediction** | Something that could happen. At least one source predicts it, or we do   |
| **Quote**      | What a source says about the future, in its own words                    |
| **Signal**     | A fact for or against a prediction. It happened, or somebody measured it |
| **Trend**      | A direction that several predictions point to. This stays as it is       |

The word "claim" goes away. A first version of this plan also had "ideas", for what nobody predicts. The human editor
dropped them: all 79 are predictions.

## What a prediction looks like

An example, invented to show the shape:

> **Many more older people live alone.**
>
> **Level:** speculative. **When could this be common?** Between 2030 and 2035.
>
> **Who predicts it.** _The sentence at the top is our wording. These sources say it in their own words:_
>
> - **A statistics office:** "..." _It counts from 65._
> - **Predicted by Open Futures.** We expect it because families are smaller.
>
> **How we would check this.** _These numbers are ours, not the sources'._
>
> - **It came true if:** By 2040, more than 100 million people over 60 live alone.
> - **It's wrong if:** Official figures show fewer.

## The rules

1. **Somebody has to predict it.** One source is enough: a forecast or an opinion. Or we predict it ourselves, with a reason
   and at least one fact that supports it. Records from before this rule may miss the fact, and are marked.
2. **The title is ours, without numbers or years.** The old sentence, word for word, says how we would check it. The page says
   that these numbers are ours.
3. **When it could be common comes only from the sources.** If none gives a year, the page says so.
4. **We count where a prediction started,** not how many times it was repeated. Our own prediction is never counted.
5. **These are predictions:** the source says that it will happen, or that it is likely, or that it could. A survey of what people
   expect counts too.
6. **These are not:** a wish, a proposal, a plan or an imagined future. A bill or a government's plan can be a signal, because
   somebody really proposed it. The summary then says that it is only a proposal.
7. **Levels still come only from facts.** There is one new first step, "no signals yet", for a prediction without a fact for
   it. "Speculative" now needs one fact. The other steps don't change.
8. **A person says yes to each new prediction.**

## What we have today

All 79 claims were sorted by one AI, which read their quotes. Someone else has to check this.

| What we found                                        | Claims |
| ---------------------------------------------------- | -----: |
| A source predicts it                                 |     24 |
| A source is linked, but it doesn't really predict it |     10 |
| No source predicts it                                |     45 |

So 55 of the 79 needed a source. Facts are a different question: many of the 55 have signals behind them.

## What happened to the 55

1. An AI searched for a source that predicts each one: [the full list](plan-predictions-sources.md).
2. If a source says it, the prediction gets its quote.
3. If nobody says it, we predict it ourselves and say why.
4. The human editor sees the full result once, as one list.

## What changes in the files

| Today                                   | After                                                                      |
| --------------------------------------- | -------------------------------------------------------------------------- |
| `claims/`                               | `predictions/`. The names of the files stay the same                       |
| 40 signals that are views               | `quotes/`. Each keeps its id, so its checks stay                           |
| `signals/`                              | Facts only                                                                 |
| `pages/claims/`                         | `pages/predictions/`                                                       |
| Release file, format 3                  | Format 4                                                                   |
| Skills, commands and checks say "claim" | They say "prediction". The rule that somebody has to predict it is a check |

**Two things can break:**

- **The game links to `pages/claims/`.** It uses 39 of the 79. Those pages stay, each with a link to the new one,
  until the game is updated.
- **Checks can end.** When the link or the year of a quote changes, its old answers end. The script names each one.

The texts of the trends don't change, so their approvals stay.

## Steps

1. **Search for sources** for the 55. This can start now, because it changes no files.
2. **Build the change on its own branch,** with a script that moves the files. The script can run again if the
   records change before the end. The new titles are in one data file.
3. **Finish what is open.** The first test of a checker ends, and the waiting branches go in or are closed. They use
   the old names.
4. **Pause the scheduled tasks,** run the script again and merge, so nobody works on files that move.
5. **Show the sources and the new titles** to the human editor, as one list.
6. **Update the game,** with its own pull request.

## The lists below

They show the start, before the search for sources. The levels are those of that day.

## The 45 that no source predicts

"For" and "against" count independent facts. "Trend" and "game" show who uses it today.

| Claim                                                                                                                                                                         | Level today | For | Against | Trend | Game |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | --: | ------: | ----- | ---- |
| [By 2040, in at least ten OECD countries, most rural towns have a clinic where AI and robots do the first exam.](../pages/claims/ai-clinics-for-rural-areas.md)               | speculative |   1 |       0 |       |      |
| [By the end of 2027, AI does most of the research work at three or more of the largest AI companies.](../pages/claims/ai-does-ai-research.md)                                 | speculative |   1 |       1 | yes   |      |
| [By 2040, the world is no longer short of health workers, because AI and robots do part of the work.](../pages/claims/ai-ends-health-worker-shortage.md)                      | speculative |   0 |       0 |       |      |
| [By 2040, doctors prescribe at least three new antibiotics that AI helped to find.](../pages/claims/ai-finds-new-antibiotics.md)                                              | speculative |   1 |       0 |       |      |
| [By 2030, the largest AI companies lose half their value within a year, and the world economy slows down.](../pages/claims/ai-investment-crash.md)                            | speculative |   1 |       0 |       | yes  |
| [By 2040, people and companies pay AI providers for how much intelligence they get, in a unit that doesn't exist yet.](../pages/claims/ai-sold-by-intelligence.md)            | speculative |   0 |       1 |       | yes  |
| [By 2035, at least five countries list exhaustion from supervising AI as a work-related health problem.](../pages/claims/ai-supervision-burnout.md)                           | speculative |   1 |       0 |       |      |
| [By 2040, in at least three countries, AI gives most lessons in public schools, and families pay extra for a human teacher.](../pages/claims/ai-teaches-people-cost-extra.md) | speculative |   1 |       1 |       |      |
| [By 2040, at least 20 countries or large cities ask adults to keep to a daily time limit for AI.](../pages/claims/ai-time-limits.md)                                          | speculative |   0 |       0 |       | yes  |
| [By 2035, most people who are online use at least one program that AI made only for them.](../pages/claims/apps-made-for-one-person.md)                                       | speculative |   0 |       0 |       | yes  |
| [By 2035, at least ten countries make companies prove what they say about their AI.](../pages/claims/companies-must-prove-ai-works.md)                                        | speculative |   0 |       0 |       |      |
| [By 2040, at least 50 of the world's 500 largest companies use their number of workers in adverts.](../pages/claims/companies-show-off-people.md)                             | speculative |   0 |       0 |       | yes  |
| [By 2040, public health services in at least ten countries pay for robots that keep older people company at home.](../pages/claims/companion-robots.md)                       | early signs |   2 |       0 | yes   |      |
| [By 2040, companies run by AI, with no workers, are legal and common in at least ten countries.](../pages/claims/company-without-people.md)                                   | speculative |   1 |       0 |       | yes  |
| [By 2035, one in five workers gets daily orders from AI, and not from a person.](../pages/claims/daily-orders-from-ai.md)                                                     | speculative |   1 |       0 |       |      |
| [By 2040, at least ten countries limit how much electricity data centres can take, so that homes and hospitals come first.](../pages/claims/data-centre-limits.md)            | early signs |   2 |       0 |       |      |
| [By 2040, AI keeps at least 10,000 medical implants working after their makers stopped supporting them.](../pages/claims/devices-without-maker.md)                            | speculative |   1 |       0 |       | yes  |
| [By 2040, doctors in at least 20 countries can prescribe a club, a walk or a visit, and the health service pays.](../pages/claims/doctors-prescribe-company.md)               | speculative |   1 |       0 |       | yes  |
| [By 2040, most large companies say they can't find enough experienced experts, because they stopped hiring beginners.](../pages/claims/experts-run-short.md)                  | speculative |   1 |       0 | yes   | yes  |
| [By 2040, one in ten full-time workers in OECD countries has a four-day week with full pay.](../pages/claims/four-day-week.md)                                                | speculative |   1 |       0 | yes   |      |
| [By 2040, at least 20 national governments run public services on AI models that they own or that are free for all.](../pages/claims/governments-run-own-ai.md)               | early signs |   2 |       0 |       |      |
| [By 2040, most young adults in rich countries say a group or hobby says more about them than their job.](../pages/claims/group-matters-more-than-job.md)                      | speculative |   0 |       0 |       | yes  |
| [By 2040, at least five rich countries limit how much electricity homes can use at busy hours.](../pages/claims/home-electricity-limits.md)                                   | speculative |   1 |       0 |       | yes  |
| [By 2035, most large companies hire mainly people that someone at the company knows.](../pages/claims/jobs-go-to-people-they-know.md)                                         | speculative |   0 |       0 |       | yes  |
| [By 2040, the ten largest companies are a bigger part of the world's stock markets than in 2025.](../pages/claims/largest-companies-get-larger.md)                            | speculative |   0 |       0 |       |      |
| [By 2035, at least five countries protect a "made by people" label, as they do for organic food.](../pages/claims/made-by-people-label.md)                                    | speculative |   1 |       0 |       | yes  |
| [By 2040, public health services in at least ten countries pay for medicines made for one person.](../pages/claims/medicine-made-for-one-person.md)                           | speculative |   1 |       0 |       | yes  |
| [By 2040, most office workers say that they go to meetings mainly to be with people.](../pages/claims/meetings-for-company.md)                                                | speculative |   0 |       0 |       |      |
| [In 2040, more than half of the world's workers still have no contract or protection.](../pages/claims/most-workers-without-contract.md)                                      | speculative |   1 |       0 |       | yes  |
| [By 2040, more than nine in ten people in the world use the internet.](../pages/claims/nine-in-ten-online.md)                                                                 | speculative |   1 |       0 |       |      |
| [By 2035, at least 20 countries ban social media for children under 15.](../pages/claims/no-social-media-under-15.md)                                                         | early signs |   2 |       0 | yes   |      |
| [By 2040, one fault at one technology company stops services in more than 1,000 hospitals on the same day.](../pages/claims/one-fault-many-hospitals.md)                      | plausible   |   3 |       0 | yes   | yes  |
| [By 2035, at least ten companies with only one worker are worth a billion dollars each.](../pages/claims/one-person-billion.md)                                               | speculative |   0 |       0 |       |      |
| [By 2035, at least five countries make companies pay workers when AI learns from their work.](../pages/claims/paid-when-ai-learns-from-you.md)                                | speculative |   0 |       0 |       | yes  |
| [By 2040, in at least five countries, one in five adults pays a yearly fee to keep the same family doctor.](../pages/claims/same-doctor-costs-extra.md)                       | speculative |   1 |       0 |       | yes  |
| [By 2040, at least 20 countries ban AI glasses, AI implants and similar devices at school.](../pages/claims/school-bans-on-ai-devices.md)                                     | early signs |   2 |       0 | yes   | yes  |
| [By 2040, studies in at least five kinds of work show that experienced workers do worse without AI than they did before AI.](../pages/claims/skills-lost-to-ai.md)            | speculative |   2 |       1 | yes   | yes  |
| [By 2035, most street sellers in at least five countries use AI to buy stock or set prices.](../pages/claims/street-sellers-use-ai.md)                                        | speculative |   0 |       0 |       |      |
| [By 2035, at least 50 governments decide who may use the strongest AI models.](../pages/claims/strongest-ai-kept-back.md)                                                     | speculative |   1 |       0 |       |      |
| [By 2040, at least ten countries tax work done by AI.](../pages/claims/tax-on-ai-work.md)                                                                                     | speculative |   0 |       0 |       |      |
| [By 2035, most universities in rich countries give a diploma only after tests done in person, without AI.](../pages/claims/tests-in-person-for-diplomas.md)                   | speculative |   2 |       1 | yes   |      |
| [By 2040, three companies store the health records of more than half the people in rich countries.](../pages/claims/three-companies-health-records.md)                        | speculative |   2 |       1 | yes   |      |
| [By 2040, wages are a clearly smaller part of what the world earns than in 2025.](../pages/claims/wages-smaller-share.md)                                                     | speculative |   1 |       0 |       |      |
| [By 2040, at least three countries have a permanent law that cuts everyone's working hours so that more people can have a job.](../pages/claims/work-shared-by-law.md)        | speculative |   2 |       1 | yes   | yes  |
| [By 2040, where everyone gets a basic income, most adults still choose to work.](../pages/claims/work-without-needing-money.md)                                               | speculative |   1 |       0 |       | yes  |

## The 10 with a source that doesn't really predict it

| Claim                                                                                                                                                                        | What the source does                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [By 2030, most large companies let AI act in several systems without asking a person.](../pages/claims/ai-acts-without-asking.md)                                            | Forrester says that fewer than 10% of companies will do this in 2027  |
| [By 2035, at least ten countries require AI programs that act for someone to show who is responsible for them.](../pages/claims/ai-programs-carry-id.md)                     | The source says that it is needed, not that countries will require it |
| [By 2035, at least 50 countries require a safety test before AI is used in hospitals or schools.](../pages/claims/ai-tested-before-use.md)                                   | The source asks for independent checks                                |
| [By 2040, at least three countries pay every adult a monthly income, with no conditions.](../pages/claims/basic-income.md)                                                   | The author asks for it                                                |
| [By 2040, in at least three countries, every adult owns part of a public fund that invests in AI.](../pages/claims/every-adult-owns-a-share.md)                              | A bill in one country                                                 |
| [By 2040, at least ten countries have a permanent citizens' assembly, chosen by lottery, that helps decide on public money.](../pages/claims/lasting-citizens-assemblies.md) | One panel, and one imagined future                                    |
| [By 2035, at least 20 countries have new rules for approving universities, written because of AI.](../pages/claims/new-rules-to-approve-universities.md)                     | The source says that it will be necessary, not that it will happen    |
| [By 2040, at least five countries have a pension age of 70 or more.](../pages/claims/pension-age-70.md)                                                                      | The plan of one country, and we ask for five                          |
| [By 2040, full-time work means 35 hours a week or less in at least ten countries.](../pages/claims/shorter-week.md)                                                          | An imagined future                                                    |
| [By 2040, in at least five countries, one in four young people starts working by opening a business of their own.](../pages/claims/start-own-company-first.md)               | The source says that it is possible now                               |
