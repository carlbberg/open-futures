# Plan: from claims to predictions

**Status:** started on 2026-12-30. The two questions under "To decide" are open. Nothing goes into `draft` before the first test
of a checker ends.

## Why

Today a "claim" is a sentence that we wrote, and a "signal" can be a fact or something that somebody expects.
Readers can't be asked to keep those apart. We also don't want to make predictions ourselves. We collect the
ones that others make, and we compare them with facts.

## The new words

| Word           | What it is                                                                                      |
| -------------- | ----------------------------------------------------------------------------------------------- |
| **Prediction** | Something that at least one source says will happen. Its page shows who said it, in their words |
| **Signal**     | A fact for or against a prediction. It happened, or somebody measured it                        |
| **Idea**       | Something that could happen, but we haven't found anyone who predicts it                        |
| **Trend**      | A direction that several of them point to. This stays as it is                                  |

The word "claim" goes away.

## What a prediction looks like

> **By 2040, more than 1.6 billion people in the world are 60 or older.**
>
> _Our wording, so that it can be checked. The sources say it like this:_
>
> - **World Health Organization:** "This number will increase to 1.4 billion by 2030 and 2.1 billion by 2050".
>   _Our number sits between these two._
> - **Springer Nature:** "By 2050, the global population aged 65 and above will double relative to its 2021
>   figures". _It counts from 65, not from 60._
>
> Both use the same figures from the United Nations, so this is one prediction told twice.

## The rules

1. **No source, no prediction.** New ones start from something that a source said, never from us.
2. **The main sentence is ours, and the page says so.** Each quote has a note on what is different, such as the
   year, the place or the number.
3. **We count where a prediction started,** not how many times it was repeated.
4. **These are predictions:** the source says that it will happen, or that it is likely, or that it could. A survey of what people
   expect counts too. The page says which of these it is.
5. **These are not:** a wish, a proposal, a plan or an imagined future. A bill or a government's plan can be a signal, because
   somebody really proposed it. The summary then says that it is only a proposal.
6. **Levels don't change.** They still come from facts. Ten people who predict the same thing don't make it more
   likely.

## What we have today

All 79 claims were sorted by one AI, which read their quotes. Someone else has to check this.

| What we found                                        | Claims |
| ---------------------------------------------------- | -----: |
| A source predicts it                                 |     24 |
| A source is linked, but it doesn't really predict it |     10 |
| No source predicts it                                |     45 |

So 55 of the 79 need a source. Facts are a different question: many of the 55 have signals behind them.

## What happens to the 55

1. An AI searches for a source that predicts each one. The search is written down, also when it finds nothing.
2. If a source says it, the prediction gets its quote. If the source says something a little different, our sentence
   changes to fit the source, never the other way around.
3. If nobody says it, it becomes an idea. It keeps its page, its signals and its links. It gets no level, and it isn't
   counted as a prediction.
4. The human editor sees the full result once, as one list.

## What changes in the files

| Today                                   | After                                                                 |
| --------------------------------------- | --------------------------------------------------------------------- |
| `claims/`                               | `predictions/` and `ideas/`. The names of the files stay the same     |
| 40 signals that are views               | Quotes inside the prediction. Each keeps its id, so its checks stay   |
| `signals/`                              | Facts only                                                            |
| `pages/claims/`                         | `pages/predictions/` and `pages/ideas/`                               |
| Release file, format 3                  | Format 4                                                              |
| Skills, commands and checks say "claim" | They say "prediction". The rule "no source, no prediction" is a check |

**Two things can break:**

- **The game links to `pages/claims/`.** It uses 39 of the 79. Those pages stay, each with a link to the new one,
  until the game is updated.
- **Six of the eight trends** use at least one of the 55. A trend may keep an idea if the page marks it as one, because
  a trend gets its strength from facts. The texts of the trends need a new look and a new yes.

## Steps

1. **Search for sources** for the 55. This can start now, because it changes no files.
2. **Build the change on its own branch,** with a script that moves the files. The script can run again if the
   records change before the end. No sentence changes in this step.
3. **Finish what is open.** The first test of a checker ends, and the waiting branches go in or are closed. They use
   the old names.
4. **Pause the scheduled tasks,** run the script again and merge, so nobody works on files that move.
5. **Show the sources that were found** to the human editor. What has no source moves to `ideas/`.
6. **Update the game,** with its own pull request.

## To decide

1. **The word for the 55 without a source.** This plan says "idea".
2. **Levels for ideas.** This plan gives them none. The other choice is to keep the level, because the facts are still there.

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
