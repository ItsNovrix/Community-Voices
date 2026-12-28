import type { Context } from 'hono';
import { reddit, settings } from "@devvit/web/server";
import {
  buildPermalinkUrl,
  findHighlightIndex,
  getHighlights,
  hasTagCommand,
  normalizeCommentId,
  normalizePostId,
  setUserTagOptOut,
  syncPinnedSummary,
  truncateBody,
} from '../utils/summary.js';

export const handleCommentCreate = async (c: Context) => {
  try {
    const event = await c.req.json();

    if (!event.comment || !event.author?.name || !event.post?.id) {
      return c.json({ success: true });
    }

    const commentId = normalizeCommentId(event.comment.id);
    const postId = normalizePostId(event.post.id);
    const parentId = event.comment.parentId;
    const authorName = event.author.name;
    const commentBody = event.comment.body || "";

    const tagCommand = hasTagCommand(commentBody);
    if (tagCommand) {
      const botFooter = `\n\n*I am a bot, and this action was performed automatically.*`;
      let replyText = '';

      if (tagCommand === 'notag') {
        await setUserTagOptOut(authorName, true);
        replyText = `Got it! You won't be tagged in Community Voices summaries moving forward. If you wish to reverse this, simply use the \`!allowtag\` command.${botFooter}`;
      } else {
        const tagUsersGlobally = (await settings.get<boolean>('tagUsersInSummary')) ?? true;
        if (!tagUsersGlobally) {
          replyText = `Tagging has been disabled globally for this subreddit. If you have any questions or concerns, please message the mod team.${botFooter}`;
        } else {
          await setUserTagOptOut(authorName, false);
          replyText = `Got it! You will now be tagged in Community Voices summaries moving forward. If you wish to reverse this, simply use the \`!notag\` command.${botFooter}`;
        }
      }

      try {
        await reddit.submitComment({
          id: commentId,
          text: replyText,
        });
      } catch (replyError) {
        console.error('[Warning] Failed to reply to tag preference command:', replyError);
      }

      return c.json({ success: true });
    }

    const includeReplies = await settings.get<boolean>('includeCommentReplies') ?? false;

    if (!includeReplies && !parentId.startsWith('t3_')) {
      return c.json({ success: true });
    }

    const rawIgnoredPostFlairs = await settings.get<string>('ignoredPostFlairs') ?? '';
    const ignoredPostFlairs = rawIgnoredPostFlairs
      .split(',')
      .map(flair => flair.trim().toLowerCase())
      .filter(Boolean);

    if (ignoredPostFlairs.length > 0) {
      const postFlair = event.post.linkFlair?.text?.trim().toLowerCase() || '';

      if (postFlair && ignoredPostFlairs.includes(postFlair)) {
        console.log(`[Skip] Post flair "${postFlair}" is configured as an ignored flair.`);
        return c.json({ success: true });
      }
    }

    const pinnedSummaryEnabled = await settings.get<boolean>('pinnedSummary') ?? false;
    const setFlairEnabled = await settings.get<boolean>('setFlairAfterCommenting') ?? false;

    if (!pinnedSummaryEnabled && !setFlairEnabled) {
      return c.json({ success: true });
    }

    const ignoreCommand = ((await settings.get<string>('ignoreCommand')) ?? '!ignore').trim();
    if (ignoreCommand && commentBody.trim().toLowerCase().startsWith(ignoreCommand.toLowerCase())) {
      console.log(`[Skip] Comment started with ignore command: ${ignoreCommand}`);
      return c.json({ success: true });
    }

    const rawVipFlairs = await settings.get<string>('vipFlairs') ?? '';
    const rawVipUsernames = await settings.get<string>('vipUsernames') ?? '';
    
    const vipFlairs = rawVipFlairs.split(',').map(f => f.trim().toLowerCase()).filter(Boolean);
    const vipUsernames = rawVipUsernames.split(',').map(u => u.trim().toLowerCase()).filter(Boolean);

    let isVip = false;
    
    if (vipUsernames.includes(authorName.toLowerCase())) {
      isVip = true;
    } else if (vipFlairs.length > 0) {
      const commentObj = await reddit.getCommentById(commentId);
      const authorFlair = commentObj.authorFlair?.text?.toLowerCase() || "";
      if (authorFlair && vipFlairs.some(flair => authorFlair.includes(flair))) {
        isVip = true;
      }
    }

    if (!isVip) return c.json({ success: true });

    if (pinnedSummaryEnabled) {
      const permalinkUrl = buildPermalinkUrl(event.comment.permalink);
      const highlights = await getHighlights(postId);

      if (findHighlightIndex(highlights, commentId, permalinkUrl) === -1) {
        highlights.push({
          id: commentId,
          author: authorName,
          body: truncateBody(commentBody),
          url: permalinkUrl,
          source: 'vip',
        });

        await syncPinnedSummary(postId, highlights);
      }
    }

    if (setFlairEnabled) {
      const targetFlairText = await settings.get<string>('vipCommentPostFlairText') ?? '';
      if (targetFlairText) {
        await reddit.setPostFlair({
          subredditName: event.subreddit.name,
          postId,
          text: targetFlairText
        });
      }
    }

    return c.json({ success: true });

  } catch (error) {
    console.error("[Error] Critical failure in handleCommentCreate:", error);
    return c.json({ error: String(error) }, 500);
  }
};