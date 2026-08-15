function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

function avatar(name, className = '') {
  return element('span', `asf-avatar ${className}`.trim(), String(name || '?').trim().slice(0, 1).toUpperCase());
}

function formatCount(value) {
  const number = Number(value) || 0;
  if (number >= 10000) return `${(number / 10000).toFixed(number >= 100000 ? 0 : 1)}万`;
  return String(number);
}

function appendParagraphs(parent, value) {
  String(value).split(/\n+/).filter(Boolean).forEach((paragraph) => parent.append(element('p', '', paragraph)));
}

function renderDouban(data) {
  const article = element('article', 'asf-douban');
  const group = element('div', 'asf-douban-group');
  const groupMark = element('span', 'asf-douban-group-mark', '豆');
  const groupInfo = element('div', 'asf-douban-group-info');
  groupInfo.append(element('strong', '', data.groupName), element('span', '', `${data.groupIntro} · ${formatCount(data.memberCount)} 人聚集在这里`));
  group.append(groupMark, groupInfo, element('button', 'asf-douban-join', '+ 加入小组'));

  const topic = element('div', 'asf-douban-topic');
  topic.append(element('h3', 'asf-douban-title', data.title));
  const author = element('div', 'asf-douban-author');
  const authorName = element('strong', '', data.author);
  if (data.authorNote) authorName.append(document.createTextNode(`（${data.authorNote}）`));
  author.append(avatar(data.author, 'asf-avatar-douban'), authorName, element('span', '', `${data.time}${data.edited ? ' 已编辑' : ''}`));
  const body = element('div', 'asf-douban-body');
  appendParagraphs(body, data.body);
  const actions = element('div', 'asf-douban-actions');
  actions.append(
    element('span', '', `回应 ${formatCount(data.stats.responses)}`), element('span', '', `转发 ${formatCount(data.stats.forwards)}`),
    element('span', '', `赞 ${formatCount(data.stats.likes)}`), element('span', '', `收藏 ${formatCount(data.stats.collections)}`), element('span', '', '只看楼主'),
  );
  topic.append(author, body, actions);
  article.append(group, topic);

  const replies = element('div', 'asf-douban-replies');
  replies.append(element('h4', '', '最赞回应'));
  data.replies.forEach((reply) => {
    const row = element('div', 'asf-douban-reply');
    const content = element('div', 'asf-douban-reply-content');
    const meta = element('div', 'asf-douban-reply-meta');
    const replyName = element('strong', '', reply.author);
    if (reply.authorNote) replyName.append(document.createTextNode(`（${reply.authorNote}）`));
    meta.append(replyName);
    if (reply.isOp) meta.append(element('span', 'asf-op', '楼主'));
    meta.append(element('span', 'asf-douban-time', reply.time));
    content.append(meta, element('p', '', reply.text), element('span', 'asf-douban-like', `赞 ${formatCount(reply.likes)}`));
    row.append(avatar(reply.author, 'asf-avatar-douban'), content);
    replies.append(row);
  });
  article.append(replies);
  return article;
}

function renderWeibo(data) {
  const article = element('article', 'asf-weibo');
  const head = element('div', 'asf-weibo-head');
  const identity = element('div', 'asf-weibo-identity');
  const name = element('strong', '', data.author);
  if (data.verified) name.append(element('span', 'asf-verified', 'V'));
  identity.append(name, element('span', '', `${data.time} · 来自 ${data.source}`));
  head.append(avatar(data.author, 'asf-avatar-weibo'), identity, element('span', 'asf-more', '•••'));
  const body = element('p', 'asf-weibo-text', data.text);
  data.topics.forEach((topic) => body.append(document.createTextNode(' '), element('span', 'asf-topic', `#${topic}#`)));
  const stats = element('div', 'asf-weibo-stats');
  stats.append(
    element('span', '', `↗ 转发 ${formatCount(data.stats.reposts)}`),
    element('span', '', `◯ 评论 ${formatCount(data.stats.comments)}`),
    element('span', '', `♡ 赞 ${formatCount(data.stats.likes)}`),
  );
  article.append(head, body, stats);

  const comments = element('div', 'asf-weibo-comments');
  comments.append(element('h4', '', '热门评论'));
  data.comments.forEach((comment) => {
    const row = element('div', 'asf-weibo-comment');
    const content = element('div', 'asf-weibo-comment-content');
    const meta = element('div', 'asf-weibo-comment-meta');
    const commentName = element('strong', '', comment.author);
    if (comment.verified) commentName.append(element('span', 'asf-verified asf-verified-small', 'V'));
    meta.append(commentName, element('span', '', comment.handle));
    const message = element('p', '');
    if (comment.replyTo) message.append(element('span', 'asf-weibo-reply-to', `回复@${comment.replyTo.replace(/^@/, '')}：`));
    message.append(document.createTextNode(comment.text));
    const foot = element('div', 'asf-weibo-comment-foot');
    foot.append(element('span', '', comment.time), element('span', '', `♡ ${formatCount(comment.likes)}`));
    content.append(meta, message, foot);
    row.append(avatar(comment.author, 'asf-avatar-weibo'), content);
    comments.append(row);
  });
  article.append(comments);
  return article;
}

export function renderFeed(posts, mode) {
  const stanceLabels = { balanced: '平衡', praise: '吹', critical: '黑' };
  const stack = element('div', 'asf-feed-stack');
  const items = Array.isArray(posts) ? posts : [posts];
  items.forEach((post, index) => {
    const item = element('section', 'asf-feed-item');
    const label = element('div', `asf-feed-index asf-stance-${post.stance || 'balanced'}`);
    label.append(
      element('span', '', `${mode === 'weibo' ? '微博' : '豆瓣'} · ${index + 1}/3`),
      element('strong', '', stanceLabels[post.stance] || '平衡'),
    );
    item.append(label);
    item.append(mode === 'weibo' ? renderWeibo(post) : renderDouban(post));
    stack.append(item);
  });
  return stack;
}
