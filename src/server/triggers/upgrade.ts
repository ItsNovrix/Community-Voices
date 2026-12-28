import type { Context } from 'hono';
import { reddit, settings, scheduler } from "@devvit/web/server";

export const handleAppUpgrade = async (c: Context) => {
  try {
    const event = await c.req.json();
    console.log(`App upgrade payload received.`);

    const subreddit = await reddit.getCurrentSubreddit();
    const appAccount = await reddit.getAppUser();

    let firstMsg = `Hello r/${subreddit.name} mods,\n\n`;

    firstMsg += `Thanks for updating **Community Voices**!\n\n`;
    firstMsg += `Highlight important posts and comments automatically or on demand!\n\n`;

    /* WHAT'S NEW */
    firstMsg += `**What's new (highlights):**\n\n\n`;
    firstMsg += `- **Manual Comment Highlighting** — Functionality has been added to manually highlight comments and add them to pinned summaries.\n`;
    firstMsg += `- **Granular Highlight Removal** — Functionality has been added to remove specific highlighted comments from pinned summaries.\n`;
    firstMsg += `- **Expanded Comment Quotes** — Comment quote truncation has been raised to 350 characters in pinned summaries.\n`;
    firstMsg += `- **Tagging Opt-Out** — Added a global setting in app settings and manual commands so users can opt out of \`u/\` pings.\n`;
    firstMsg += `- **Reorganized Settings Layout** — Cleaned up app settings into more clear groupings.\n`;
    firstMsg += `- **Devvit Version Update** — Community Voices has been updated to the latest Devvit release (0.15.9).\n\n`;

    /* REMINDERS */
    firstMsg += `**Good to know / reminders:**\n\n\n`;
    firstMsg += `- An **internal mod note** is added automatically after all actions performed by Community Voices.\n`;
    firstMsg += `- **Pinned summary comments are OFF by default** but can easily be enabled in the app settings.\n`;
    firstMsg += `- **Comment replies targeting is OFF by default** but can easily be enabled in the app settings.\n`;
    firstMsg += `- The default ignore command is **!ignore**. You can customize this command in the app settings.\n`;
    firstMsg += `- **App upgrade notifications are ON by default** but can easily be toggled off in the app settings.\n\n`;

    /* CONFIG LINKS */
    firstMsg += `**Configure now:** manage **Community Voices** settings here → [Community Voices settings](https://developers.reddit.com/r/${subreddit.name}/apps/community-voices)\n\n\n`;

    /* FOOTER */
    firstMsg += `[Terms & Conditions](https://www.reddit.com/r/NovrixApps/wiki/community-voices/terms-and-conditions) | `;
    firstMsg += `[Privacy Policy](https://www.reddit.com/r/NovrixApps/wiki/community-voices/privacy-policy/) | `;
    firstMsg += `[Feedback/Support](https://reddit.com/r/NovrixApps) | `;
	  firstMsg += `[Novrix Labs Trello Board](https://trello.com/b/1TdocvRg/novrix-labs)\n\n`;

    await reddit.sendPrivateMessageAsSubreddit({
      fromSubredditName: subreddit.name,
      to: "community-voices",
      subject: `Community Voices: App Update`,
      text: firstMsg,
    });
    console.log(`Message sent to r/${subreddit.name} mods.`);
    
      await reddit.setUserFlair({
        subredditName: subreddit.name,
        username: appAccount!.username,
        text: "Mod Team 🛡️",
        textColor: "light",
        backgroundColor: "#2200ff",
      });

      try {
        await scheduler.runJob({
          name: 'upgrade_notifier_job',
          cron: '*/30 * * * *',
        });
        console.log("30-minute upgrade checker timer started.");
      } catch (e) {
        console.error("Failed to start timer:", e);
      }

    return c.json({ success: true });
  } catch (error) {
    console.error("Crash prevented in AppUpgrade trigger:", error);
    return c.json({ success: false, error: String(error) });
  }
};