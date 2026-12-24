---
title: Project board
description: Projects v2 fields, views, built-in workflows, labels and the triage flow.
---

The project board is a public GitHub Projects v2 board named `{{PROJECT_TITLE}} Roadmap`. Project state is not stored in git, so the setup script creates the project and fields on a best-effort basis while views and workflows are configured in the GitHub interface.

## Project setup

1. Open the repository **Projects** tab and create a public project.
2. Link the project to the repository and name it `{{PROJECT_TITLE}} Roadmap`.
3. Create the fields and views described below. The setup script may create the project, basic fields and repository link automatically.
4. Configure the built-in workflows in the project settings.
5. Link the board from the repository README or sidebar if useful.

Read the GitHub documentation on [planning and tracking with projects](https://docs.github.com/issues/planning-and-tracking-with-projects) for current interface details.

## Fields

| Field | Type | Values |
| --- | --- | --- |
| Status | Built-in single select | `Backlog`, `Ready`, `In Progress`, `In Review`, `Done` |
| Priority | Custom single select | `P1 - High`, `P2 - Medium`, `P3 - Low` |
| Size | Custom single select | `S`, `M`, `L` |
| Iteration | Custom iteration | Two-week cadence, 6 iterations |

## Views

| View | Layout and filter | Purpose |
| --- | --- | --- |
| Board | Group by Status; card fields Priority, Size and linked pull requests | Daily work in progress |
| Triage | Table filtered by `is:issue is:open label:status/triage`; columns for labels, Priority, Size, Created and Repository | Triage new issues |
| Roadmap | Roadmap layout by Iteration or Milestone, sliced by Priority | Plan upcoming releases |
| Table | All items grouped by Priority with Type labels, Status, Priority, Size, Milestone and linked pull requests | Full backlog review |
| My items | Filter `assignee:@me` | Personal work queue |

## Built-in workflows

- Auto-add issues and pull requests from the repository.
- Set Status to `Done` when an item is closed.
- Set Status to `Done` when a pull request is merged.
- Auto-archive items closed for more than two weeks.

Verify the exact workflow names in the current GitHub interface when you configure them.

## Labels, status and milestones

Project Status drives the board columns. The labels `status/triage`, `status/needs-info`, `status/blocked` and `status/stale` are visibility flags for triage and blocking, not board columns. Milestones are optional release buckets such as `v0.x` and `v1.0.0`; they work with the Roadmap and Table views and are not synced with release-please tags.

## Triage flow

```text
new issue -> type/* + status/triage -> Backlog -> Ready -> In Progress -> In Review -> Done
```

1. A new issue form applies a `type/*` label and `status/triage`.
2. The board workflow adds the issue to the project as `Backlog`.
3. A maintainer sets Priority and Size, moves the item to `Ready` and removes `status/triage`.
4. Add an iteration when the work is scheduled. Use `status/needs-info` or `status/blocked` to pause work.
5. Close the issue when it is done; the closed workflow sets Status to `Done`.
