<p align="center">
  <img src="https://raw.githubusercontent.com/hodaya73-prog/hodaya73-prog/main/assets/branding-banner.png" alt="sAImplicity — Intelligence meets simplicity" width="100%">
</p>

# AI Personal Habit Coach

**Turn everyday check-ins into a useful weekly reflection.**

A no-code automation that combines daily habit logging, weekly data aggregation, AI-generated coaching feedback and email delivery. It demonstrates how an everyday personal workflow can be automated with Make, Google Workspace and an AI module.

> **Portfolio case study · Automation prototype.** The original Make scenario is currently disabled. This public repository contains original documentation and a standalone, fictional-data demonstration, not the private scenario export, personal form or spreadsheet. No live execution was verified for this publication.

## The challenge

Personal habit tracking often creates scattered data that is rarely reviewed. A structured weekly summary can make consistent check-ins more useful and help the person choose a manageable next step.

## The workflow

1. Make is scheduled daily at 21:00 to send an email reminder with a Google Forms check-in.
2. The form records sleep, movement, water and self-reported mood in Google Sheets.
3. On Sundays, a filter permits the weekly summary branch to run. It reads up to seven most recent submissions.
4. An aggregator prepares the daily observations and computes averages and total movement.
5. An AI coaching module produces a concise, supportive Hebrew-language reflection: a summary, a notable pattern and one practical suggestion.
6. The system saves the summary in Google Sheets and sends it by email.

```mermaid
flowchart TD
    A["Daily schedule"] --> B["Gmail reminder"]
    B -.-> C["Google Forms check-in"]
    C --> D["Google Sheets responses"]
    B --> E{"Sunday?"}
    E -->|Yes| F["Read 7 most recent submissions"]
    D --> F
    F --> G["Aggregate weekly metrics"]
    G --> H["AI coaching reflection"]
    H --> I["Save summary in Sheets"]
    I --> J["Email weekly summary"]
    E -->|No| K["End run"]
```

## Interactive portfolio demonstration

The [demo source](docs/index.html) is a single static HTML file, designed to run in a browser without accounts, credentials, network access or paid model calls. It uses a fictional seven-day dataset and deterministic calculations and text generation to illustrate the weekly workflow.

The four metrics update as the example values are edited. The coaching message is simulated; unlike the original Make scenario, the demo does not call an AI model or access Gmail, Google Forms or Sheets.

## Technologies

| Layer | Tool |
|---|---|
| Scheduling and orchestration | Make |
| Structured daily check-ins | Google Forms |
| Data storage and weekly history | Google Sheets |
| Summaries and coaching | Make AI module |
| Notification and delivery | Gmail |
| Standalone portfolio simulation | HTML, CSS, JavaScript |

## Privacy and limitations

- Personal response records, original connection identifiers and links are intentionally excluded.
- The public demonstration does not save or transmit input data.
- The source blueprint reflects the planned Sunday filter and aggregation logic; live execution, delivery and partial-week edge cases have not been revalidated here.
- The coaching output is informational and supportive, not medical advice; observed patterns do not establish causation.

## Creator

**Hodaya Kakun | sAImplicity**  
[GitHub portfolio](https://github.com/hodaya73-prog)

*An applied AI and business automation course project.*
