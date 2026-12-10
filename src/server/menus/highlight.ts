import type { Context } from 'hono';
import { reddit, redis, settings } from "@devvit/web/server";
import {
  buildPermalinkUrl,
  findHighlightIndex,
  getHighlights,
  getPinnedIdRedisKey,
  normalizeCommentId,
  normalizePostId,
  syncPinnedSummary,
  truncateBody,
} from '../utils/summary.js';

interface MenuPayload {
  targetId?: string;
}

export const handleHighlightComment = async (c: Context) => {
  try {
    const payload = (await c.req.json()) as MenuPayload;

    if (!payload.targetId) {
      return c.json({
        showToast: {
          text: 'Could not identify the target comment.',
          appearance: 'neutral',
        },
      });
    }

    const commentId = normalizeCommentId(payload.targetId);
    const commentObj = await reddit.getCommentById(commentId);

    // Block highlighting any comment authored by Community Voices itself
    const appUser = await reddit.getAppUser();
    if (appUser?.username && commentObj.authorName.toLowerCase() === appUser.username.toLowerCase()) {
      return c.json({
        showToast: {
          text: "Cannot highlight Community Voices' own comments.",
          appearance: 'neutral',
        },
      });
    }

    // Respect the configured ignore command
    const ignoreCommand = ((await settings.get<string>('ignoreCommand')) ?? '!ignore').trim();
    if (
      ignoreCommand &&
      commentObj.body.trim().toLowerCase().startsWith(ignoreCommand.toLowerCase())
    ) {
      return c.json({
        showToast: {
          text: 'This comment uses the ignore command and cannot be highlighted.',
          appearance: 'neutral',
        },
      });
    }

    const postId = normalizePostId(commentObj.postId);
    const permalinkUrl = buildPermalinkUrl(commentObj.permalink);
    const highlights = await getHighlights(postId);

    if (findHighlightIndex(highlights, commentId, permalinkUrl) !== -1) {
      return c.json({
        showToast: {
          text: 'This comment is already highlighted.',
          appearance: 'neutral',
        },
      });
    }

    highlights.push({
      id: commentId,
      author: commentObj.authorName,
      body: truncateBody(commentObj.body || ''),
      url: permalinkUrl,
      source: 'manual',
    });

    await syncPinnedSummary(postId, highlights);

    // Optional post flair update for manual highlights
    const setFlairEnabled = (await settings.get<boolean>('setFlairAfterManualHighlight')) ?? false;
    if (setFlairEnabled) {
      const targetFlairText = ((await settings.get<string>('manualHighlightPostFlairText')) ?? '').trim();
      if (targetFlairText) {
        try {
          await reddit.setPostFlair({
            subredditName: commentObj.subredditName,
            postId,
            text: targetFlairText,
          });
        } catch (flairError) {
          console.error('[Warning] Failed to update post flair after manual highlight:', flairError);
        }
      }
    }

    return c.json({
      showToast: {
        text: 'Comment highlighted!',
        appearance: 'success',
      },
    });
  } catch (error) {
    console.error('[Error] Critical failure in handleHighlightComment:', error);
    return c.json({
      showToast: {
        text: 'Failed to highlight comment. Please try again.',
        appearance: 'neutral',
      },
    });
  }
};

export const handleRemoveHighlight = async (c: Context) => {
  try {
    const payload = (await c.req.json()) as MenuPayload;

    if (!payload.targetId) {
      return c.json({
        showToast: {
          text: 'Could not identify the target comment.',
          appearance: 'neutral',
        },
      });
    }

    const commentId = normalizeCommentId(payload.targetId);
    const commentObj = await reddit.getCommentById(commentId);
    const postId = normalizePostId(commentObj.postId);

    const existingPinnedId = await redis.get(getPinnedIdRedisKey(postId));
    if (existingPinnedId && normalizeCommentId(existingPinnedId) === commentId) {
      return c.json({
        showToast: {
          text: 'Use Remove Highlight on an individual highlighted comment instead.',
          appearance: 'neutral',
        },
      });
    }

    const permalinkUrl = buildPermalinkUrl(commentObj.permalink);
    const highlights = await getHighlights(postId);
    const matchIndex = findHighlightIndex(highlights, commentId, permalinkUrl);

    if (matchIndex === -1) {
      return c.json({
        showToast: {
          text: "This comment isn't currently highlighted.",
          appearance: 'neutral',
        },
      });
    }

    highlights.splice(matchIndex, 1);
    const result = await syncPinnedSummary(postId, highlights);

    return c.json({
      showToast: {
        text:
          result === 'deleted'
            ? 'Highlight removed and summary comment deleted.'
            : 'Highlight removed from summary.',
        appearance: 'success',
      },
    });
  } catch (error) {
    console.error('[Error] Critical failure in handleRemoveHighlight:', error);
    return c.json({
      showToast: {
        text: 'Failed to remove highlight. Please try again.',
        appearance: 'neutral',
      },
    });
  }
};