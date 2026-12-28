import { reddit, redis, settings } from "@devvit/web/server";

export type HighlightSource = 'vip' | 'manual';

export interface HighlightedComment {
  id?: string;
  author: string;
  body: string;
  url: string;
  source?: HighlightSource;
}

const TRUNCATE_LENGTH = 350;
const DISPLAY_LIMIT = 5;
const MAX_COMMENT_LENGTH = 9500;
const BOT_FOOTER = `\n---\n*I am a bot, and this action was performed automatically.*`;
const NO_TAG_REGEX = /(^|\s)!notag(\b|$)/i;
const ALLOW_TAG_REGEX = /(^|\s)!allowtag(\b|$)/i;

export function hasTagCommand(body: string): 'notag' | 'allowtag' | null {
  if (NO_TAG_REGEX.test(body)) return 'notag';
  if (ALLOW_TAG_REGEX.test(body)) return 'allowtag';
  return null;
}

export function getNoTagRedisKey(username: string): string {
  return `no_tag_${username.toLowerCase()}`;
}

export async function isUserOptedOutOfTags(username: string): Promise<boolean> {
  const value = await redis.get(getNoTagRedisKey(username));
  return value === 'true';
}

export async function setUserTagOptOut(username: string, optOut: boolean): Promise<void> {
  const key = getNoTagRedisKey(username);
  if (optOut) {
    await redis.set(key, 'true');
  } else {
    await redis.del(key);
  }
}

export function normalizePostId(postId: string): `t3_${string}` {
  return `t3_${postId.replace(/^t3_/, '')}` as `t3_${string}`;
}

export function normalizeCommentId(commentId: string): `t1_${string}` {
  return `t1_${commentId.replace(/^t1_/, '')}` as `t1_${string}`;
}

export function getDataRedisKey(postId: string): string {
  return `vip_data_${normalizePostId(postId)}`;
}

export function getPinnedIdRedisKey(postId: string): string {
  return `pinned_summary_id_${normalizePostId(postId)}`;
}

export function buildPermalinkUrl(permalink: string): string {
  if (permalink.startsWith('http://') || permalink.startsWith('https://')) {
    return permalink;
  }
  return `https://www.reddit.com${permalink.startsWith('/') ? '' : '/'}${permalink}`;
}

export function truncateBody(body: string): string {
  const cleaned = body.replace(/[\n\r]+/g, ' ').trim();
  if (!cleaned) return '(No text content)';
  if (cleaned.length <= TRUNCATE_LENGTH) return cleaned;
  return cleaned.substring(0, TRUNCATE_LENGTH - 3) + '...';
}

export async function getHighlights(postId: string): Promise<HighlightedComment[]> {
  const existingData = await redis.get(getDataRedisKey(postId));
  if (!existingData) return [];
  try {
    return JSON.parse(existingData) as HighlightedComment[];
  } catch {
    return [];
  }
}

export function findHighlightIndex(
  items: HighlightedComment[],
  commentId: string,
  permalinkUrl: string
): number {
  const normalizedId = normalizeCommentId(commentId);
  return items.findIndex((item) => {
    if (item.id && normalizeCommentId(item.id) === normalizedId) {
      return true;
    }
    return item.url === permalinkUrl;
  });
}

function renderCommentList(
  items: HighlightedComment[],
  moreLabel: string,
  tagUsersGlobally: boolean,
  optedOutUsers: Set<string>
): string {
  let section = '';
  const commentsToDisplay = items.slice(0, DISPLAY_LIMIT);

  const formatAuthor = (author: string) => {
    if (!tagUsersGlobally || optedOutUsers.has(author.toLowerCase())) {
      return author;
    }
    return `u/${author}`;
  };

  commentsToDisplay.forEach((c) => {
    section += `[${formatAuthor(c.author)} commented:](${c.url})\n> ${c.body}\n\n`;
  });

  if (items.length > DISPLAY_LIMIT) {
    section += `---\n\n**${moreLabel}:**\n`;
    for (let i = DISPLAY_LIMIT; i < items.length; i++) {
      section += `${i + 1}. [${formatAuthor(items[i].author)}'s comment](${items[i].url})\n`;
    }
    section += `\n`;
  }

  return section;
}

export function buildSummaryText(
  items: HighlightedComment[],
  vipDescriptor: string,
  manualHeader: string,
  tagUsersGlobally: boolean,
  optedOutUsers: Set<string>
): string {
  // Legacy entries without a source field default to 'vip'
  const vipItems = items.filter((item) => (item.source ?? 'vip') === 'vip');
  const manualItems = items.filter((item) => item.source === 'manual');

  let body = '';

  if (vipItems.length > 0) {
    const verb = vipItems.length === 1 ? 'is' : 'are';
    const word = vipItems.length === 1 ? 'comment' : 'comments';
    body += `There ${verb} ${vipItems.length} ${word} from ${vipDescriptor} in this post:\n\n---\n\n`;
    body += renderCommentList(vipItems, 'More replies', tagUsersGlobally, optedOutUsers);
  }

  if (manualItems.length > 0) {
    if (vipItems.length > 0) {
      body += `---\n\n`;
      body += `**${manualHeader} (${manualItems.length}):**\n\n`;
    } else {
      body += `**${manualHeader} (${manualItems.length}):**\n\n---\n\n`;
    }
    body += renderCommentList(manualItems, 'More highlights', tagUsersGlobally, optedOutUsers);
  }

  const maxBodyLength = MAX_COMMENT_LENGTH - BOT_FOOTER.length;
  if (body.length > maxBodyLength) {
    const truncationNote = `\n\n*(Summary truncated due to length)*\n`;
    body = body.substring(0, maxBodyLength - truncationNote.length) + truncationNote;
  }

  return `${body}${BOT_FOOTER}`;
}

export async function syncPinnedSummary(
  postId: string,
  items: HighlightedComment[]
): Promise<'created' | 'updated' | 'deleted'> {
  const normalizedPostId = normalizePostId(postId);
  const dataKey = getDataRedisKey(normalizedPostId);
  const pinnedIdKey = getPinnedIdRedisKey(normalizedPostId);
  const existingPinnedId = await redis.get(pinnedIdKey);

  if (items.length === 0) {
    if (existingPinnedId) {
      try {
        const pinnedComment = await reddit.getCommentById(normalizeCommentId(existingPinnedId));
        await pinnedComment.delete();
      } catch (error) {
        console.error("[Warning] Could not delete existing pinned summary comment:", error);
      }
    }
    await redis.del(dataKey);
    await redis.del(pinnedIdKey);
    return 'deleted';
  }

  await redis.set(dataKey, JSON.stringify(items));

  const vipDescriptor = ((await settings.get<string>('vipDescriptor')) ?? '').trim() || 'VIP users';
  const manualHeader =
    ((await settings.get<string>('manualHighlightHeader')) ?? '').trim() || 'Highlighted by moderators';
  const tagUsersGlobally = (await settings.get<boolean>('tagUsersInSummary')) ?? true;

  const optedOutUsers = new Set<string>();
  if (tagUsersGlobally) {
    const uniqueAuthors = Array.from(new Set(items.map((item) => item.author.toLowerCase())));
    await Promise.all(
      uniqueAuthors.map(async (author) => {
        if (await isUserOptedOutOfTags(author)) {
          optedOutUsers.add(author);
        }
      })
    );
  }

  const summaryText = buildSummaryText(
    items,
    vipDescriptor,
    manualHeader,
    tagUsersGlobally,
    optedOutUsers
  );

  if (existingPinnedId) {
    try {
      const pinnedComment = await reddit.getCommentById(normalizeCommentId(existingPinnedId));
      await pinnedComment.edit({ text: summaryText });
      return 'updated';
    } catch (error) {
      console.error("[Warning] Failed to edit existing pinned summary; creating a new one:", error);
    }
  }

  const newPinnedComment = await reddit.submitComment({
    id: normalizedPostId,
    text: summaryText,
  });
  await newPinnedComment.distinguish(true);
  await redis.set(pinnedIdKey, newPinnedComment.id);
  return 'created';
}
