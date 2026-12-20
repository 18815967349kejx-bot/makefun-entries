# ShipBy — Deadline Planner for Student Builders

**Turn a hackathon deadline into a backwards plan you can actually finish.**

Built for **Syntax Hacks 2026** (free online hackathon on Devpost,
Dec 14, 2026 – Jan 17, 2027, 17:00 EST). Status: working prototype,
not yet submitted.

## Problem

Student builders miss deadlines for two boring reasons:

1. **Time-zone confusion** — the deadline is announced in US Eastern,
   the team is in Beijing, and somebody converts it wrong.
2. **No backwards plan** — README, deployment, demo video and the
   submission form itself get left to the final hour.

## What it does

- Live countdown to any deadline, with a one-click preset for the
  Syntax Hacks 2026 deadline (2027-01-17 17:00 EST = 2027-01-18 06:00 Beijing).
- The same deadline shown in your local time, Beijing time and US Eastern.
- Task list with hour estimates and priorities, **scheduled backwards**
  from the deadline minus a safety buffer you choose — every task gets a
  "start by" window, and tasks that should already have started are flagged.
- **Feasibility check**: compares remaining work against the focused hours
  you say you can do per day, and tells you plainly whether the plan fits,
  is tight, or does not fit.
- Export: copy a Markdown checklist, download a calendar file (`.ics`)
  with one event per task, or copy a share link that encodes the whole plan.
- No account, no tracking, no server: data stays in your browser
  (`localStorage`) unless you share a link.

## Run it

Open `index.html` in any modern browser. No build step, no dependencies,
no API key. To host it, serve this folder with any static host
(e.g. GitHub Pages).

## How it works

Single self-contained HTML file. The scheduling core is three pure
functions — `scheduleBackwards`, `assessPlan`, and the Markdown/ICS
exporters — kept between `/*CORE_START*/` and `/*CORE_END*/` markers so
they can be unit-tested outside the browser (see `tests/` in this
working copy; the tests extract exactly that block, so what is tested is
what ships).

## AI disclosure

This project was built with AI assistance during the Syntax Hacks 2026
build window, as the rules allow ("Use any language, framework, or API,
including AI tools. If you use code, assets, or libraries you did not
write, say so in your submission."). No third-party code, assets or
libraries are used. The entrant should be able to explain how the
scheduling logic works before submitting.

## 中文说明

ShipBy 是一个给学生参赛者用的截止时间规划工具：把美东截止时间换算成
北京时间和本地时间，把剩余任务按工时从截止时间往前倒排（含安全缓冲），
并根据你每天能专注的小时数判断计划是否来得及。可导出 Markdown 清单、
日历文件和分享链接。直接用浏览器打开 `index.html` 即可，无需安装。
