# Community Voices

Community Voices is a moderation utility that highlights important posts and comments—automatically for designated VIPs, or manually on demand!

In busy threads, expert answers and standout community comments can easily get buried. Community Voices helps keep them visible by compiling automated VIP replies and moderator-selected comments into a single, continuously updated pinned summary at the top of the post.

## Core Features

- **Manual Comment Highlighting:** Moderators can highlight any comment—or remove individual VIP or manual highlights—directly from the comment mod menu, even if automated VIP summaries are turned off.
- **Persistent Pinned Summaries:** Compiles automated VIP replies and manually highlighted comments into a single pinned moderator comment, cleanly separated by a divider when both are present.
- **Smart Clutter Prevention:** Instead of posting and unpinning multiple comments, the app edits one persistent summary comment in place. Each section displays up to 5 blockquoted previews (up to 350 characters each) with a clean overflow list for additional comments. Removing the final highlight automatically deletes the summary comment.
- **Flexible VIP Recognition:** Define VIPs by specific usernames or by user flairs (partial, case-insensitive match; e.g., "Pilot", "Developer", "Verified").
- **Post & Comment Auto-Flairing:** Optionally update post flair automatically when a VIP submits a post, when a VIP comments, or when a moderator manually highlights a comment.
- **Auto-Sticky Posts:** Automatically pin new posts made by VIP users to Slot 1 or Slot 2.
- **Opt-Out Command:** Users can start a comment with `!ignore` (or a custom command of your choice) to exclude it from both automatic VIP tracking and manual highlighting.

## Manual Highlighting

Moderators can manage highlighted comments directly from a comment's moderator menu:

- **`[Community Voices] - Highlight Comment`:** Adds the comment to the post's pinned summary under your customizable manual highlight header (default: **Highlighted by moderators**) with a live count. Works independently even if automated VIP summaries are disabled.
- **`[Community Voices] - Remove Highlight`:** Removes that specific comment from the pinned summary, whether it was added manually or captured automatically from a VIP. If it was the last remaining highlight, Community Voices automatically deletes the pinned summary comment.

> **Built-in guardrails:** Manual highlighting automatically respects the configured ignore command, prevents duplicate entries, and blocks highlighting Community Voices' own comments.

## Setup & Configuration

Automated VIP tracking runs completely in the background, while manual highlighting is available anytime from the comment moderator menu.

Everything is configured inside Devvit's native **App Settings** page, organized into five sections:

1. **General Settings:** Customize the global ignore command (`!ignore`) and toggle update Modmail notifications.
2. **Manual Highlighting:** Customize the manual highlight header text and optionally set a post flair when a moderator highlights a comment.
3. **VIP Identification:** Define VIPs by user flair and/or username.
4. **VIP Comments:** Toggle pinned VIP summaries, set your VIP descriptor text, include/exclude comment replies, configure post flair updates, and exclude specific post flairs.
5. **VIP Posts:** Configure automatic post flairing and auto-stickying (Slot 1 or Slot 2) for posts submitted by VIPs.

## Tagging & Ping Opt-Out Controls

Community Voices gives both moderators and individual users control over `u/` mention pings in pinned summary comments.

* **Global Setting (`Tag Users in Summary`):** Located under **General Settings**. Moderators can toggle username tagging on or off for the entire subreddit. When disabled, no `u/` pings are sent in summary comments regardless of individual user preferences.
* **Per-User Commands (`!notag` / `!allowtag`):** When global tagging is enabled, users can include either command anywhere in a comment to manage their own ping preference:
  * **`!notag`** — Opts the user out of `u/` pings in future summary comments.
  * **`!allowtag`** — Opts the user back in to `u/` pings.
* **Precedence:** The global subreddit setting is always checked first, followed by individual user opt-outs stored in Redis.
* **Highlight Guardrail:** Comments containing `!notag`, `!allowtag`, or `!ignore` are automatically blocked from being highlighted.

---

## 📚 Resources

- [Terms & Conditions](https://www.reddit.com/r/NovrixApps/wiki/community-voices/terms-and-conditions)
- [Privacy Policy](https://www.reddit.com/r/NovrixApps/wiki/community-voices/privacy-policy/)

---

## 🧾 Source & License

The source code for Community Voices is available on [GitHub](https://github.com/ItsNovrix/Community-Voices).

This project is licensed under the [BSD-3-Clause License](https://opensource.org/licenses/BSD-3-Clause).
This app was developed in compliance with [Reddit's Developer Terms](https://www.redditinc.com/policies/developer-terms) and adheres to the guidelines for the Devvit platform.

---

## 🆘 Feedback & Support

If you have any feedback/suggestions or need support, visit [r/NovrixApps](https://reddit.com/r/NovrixApps).

---

## 📋 App Development

Track upcoming features, planned updates, and known issues for all my Devvit apps on the [Novrix Labs Trello Board](https://trello.com/b/1TdocvRg/novrix-labs).

---

## 🚀 Changelog

**Latest Version:** v0.0.15

- Added a global setting in app settings and manual commands so users can opt out of `u/` pings.
- Fixed an issue where VIP post flair updates required pinned summaries to be enabled.
- Fixed VIP post auto-sticky slot detection.
- Cleaned up install/upgrade message formatting.
- Updated app to the latest Devvit release (0.15.9).

For the full changelog, please visit the Community Voices [GitHub](https://github.com/ItsNovrix/Community-Voices).

---

Thanks for using **Community Voices**!