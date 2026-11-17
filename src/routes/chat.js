const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const locketManager = require('../services/locketService');

// 1. Lấy danh sách hội thoại kèm thông tin bạn bè
router.get('/conversations', requireAuth, async (req, res) => {
  try {
    const { client } = await locketManager.getActiveClientForUser(req.user.id);
    const conversations = await client.chat.getConversations();

    let friendMap = {};
    try {
      const friends = await client.friends.getAllFriends();
      (friends || []).forEach(f => {
        friendMap[f.uid] = f;
      });
    } catch (fe) {
      console.warn('Lỗi nạp friends để ghép thông tin conversations:', fe.message);
    }

    const enriched = (conversations || []).map(c => {
      const f = friendMap[c.peer_uid] || {};
      const name = (f.first_name ? `${f.first_name} ${f.last_name || ''}`.trim() : f.username) || 'Bạn bè Locket';
      return {
        ...c,
        peer_name: name,
        peer_username: f.username || '',
        peer_avatar: f.profile_picture_url || '',
        last_message: (c.latest_message && c.latest_message.text) || ''
      };
    });

    res.json({
      code: 200,
      success: true,
      data: enriched
    });
  } catch (err) {
    const code = err.statusCode || 400;
    res.status(code).json({ code, success: false, msg: err.message });
  }
});

// Helper: Lấy toàn bộ tin nhắn từ Firestore với cơ chế phân trang loop theo nextPageToken (lên đến 500 tin nhắn)
async function fetchFullConversationMessages(client, cid, peerUid) {
  const token = await client.session.getValidToken();
  const myUid = client.session ? client.session.uid : null;
  if (!token || !cid) return [];

  let pageToken = null;
  const messages = [];
  const maxMessages = 500;

  do {
    const url = `https://firestore.googleapis.com/v1/projects/locket-4252a/databases/(default)/documents/conversations/${cid}/messages?pageSize=100` + (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '');
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (!res.ok) {
      console.warn(`Firestore messages fetch failed with status ${res.status}`);
      break;
    }

    const data = await res.json();
    for (const doc of (data.documents || [])) {
      const f = doc.fields || {};
      const docId = doc.name.split('/').pop();
      const sender = (f.sender && f.sender.stringValue) || '';
      const body = (f.body && f.body.stringValue) || '';
      const createdAt = (f.created_at && f.created_at.timestampValue) || '';
      const clientToken = (f.client_token && f.client_token.stringValue) || null;
      const replyMoment = (f.reply_moment && f.reply_moment.stringValue) || null;
      const thumbnailUrl = (f.thumbnail_url && f.thumbnail_url.stringValue) || null;

      const reactionsList = [];
      if (f.reactions && f.reactions.arrayValue && f.reactions.arrayValue.values) {
        for (const r of f.reactions.arrayValue.values) {
          const rf = (r.mapValue && r.mapValue.fields) || {};
          const rSender = (rf.sender && rf.sender.stringValue) || null;
          const rEmoji = (rf.emoji && rf.emoji.stringValue) || null;
          const rCreatedAt = (rf.created_at && rf.created_at.timestampValue) || null;
          if (rEmoji) {
            reactionsList.push({
              sender: rSender,
              emoji: rEmoji,
              created_at: rCreatedAt,
              is_me: Boolean(myUid && rSender === myUid)
            });
          }
        }
      }

      // Nhóm cảm xúc theo emoji kèm số lượt
      const reactionCounts = {};
      for (const r of reactionsList) {
        reactionCounts[r.emoji] = (reactionCounts[r.emoji] || 0) + 1;
      }

      const myReactions = reactionsList.filter(r => r.is_me).map(r => r.emoji);
      const isMe = Boolean(myUid && sender === myUid);

      messages.push({
        conversation_id: cid,
        message_id: docId,
        client_token: clientToken,
        sender_uid: sender,
        receiver_uid: peerUid ? peerUid : (isMe ? null : myUid),
        is_me: isMe,
        text: body,
        reply_moment: replyMoment,
        thumbnail_url: thumbnailUrl,
        reactions: reactionsList,
        reaction_counts: reactionCounts,
        my_reactions: myReactions,
        has_reaction: reactionsList.length > 0,
        reaction: reactionsList.length ? reactionsList[0].emoji : null,
        timestamp: createdAt
      });
    }

    pageToken = data.nextPageToken || null;
  } while (pageToken && messages.length < maxMessages);

  messages.sort((a, b) => String(a.timestamp).localeCompare(String(b.timestamp)));
  return messages;
}

// 2. Lấy tin nhắn trong cuộc trò chuyện (Hỗ trợ phân trang đầy đủ & chi tiết khoảnh khắc trả lời)
router.get('/messages/:peerUid', requireAuth, async (req, res) => {
  try {
    const { client } = await locketManager.getActiveClientForUser(req.user.id);
    const { peerUid } = req.params;
    let conversationId = req.query.conversationId || null;

    if (!conversationId && peerUid) {
      try {
        const convs = await client.chat.getConversations();
        const found = (convs || []).find(c => c.peer_uid === peerUid || (c.members && c.members.includes(peerUid)));
        if (found) conversationId = found.conversation_id;
      } catch (ce) {
        console.warn('Lỗi tìm conversation_id:', ce.message);
      }
    }

    let messages = [];
    if (conversationId) {
      try {
        messages = await fetchFullConversationMessages(client, conversationId, peerUid);
      } catch (errFe) {
        console.warn('Lỗi tải full tin nhắn từ Firestore, fallback sang SDK:', errFe.message);
      }
    }

    if (!messages || !messages.length) {
      const sdkMessages = await client.chat.getMessages({
        otherUserId: peerUid,
        conversationId: conversationId
      });

      const myUid = client.session ? client.session.uid : null;
      messages = (sdkMessages || []).map(m => ({
        ...m,
        is_me: (myUid && m.sender_uid === myUid) || m.is_me || false
      }));
    }

    res.json({
      code: 200,
      success: true,
      data: messages
    });
  } catch (err) {
    const code = err.statusCode || 400;
    res.status(code).json({ code, success: false, msg: err.message });
  }
});

// 3. Gửi tin nhắn trực tiếp (kèm moment nếu có)
router.post('/send', requireAuth, async (req, res) => {
  try {
    const { client } = await locketManager.getActiveClientForUser(req.user.id);
    const { receiverUid, text, momentUid } = req.body;

    if (!receiverUid) {
      return res.status(400).json({ code: 400, success: false, msg: 'Thiếu receiverUid người nhận' });
    }

    if (!text && !momentUid) {
      return res.status(400).json({ code: 400, success: false, msg: 'Nội dung tin nhắn hoặc momentUid không được để trống' });
    }

    const result = await client.chat.sendMessage({
      receiverUid,
      text: text || '',
      momentUid: momentUid || null
    });

    res.json({
      code: 200,
      success: true,
      msg: 'Đã gửi tin nhắn thành công!',
      data: result
    });
  } catch (err) {
    const code = err.statusCode || 400;
    res.status(code).json({ code, success: false, msg: err.message });
  }
});

// 4. Thả cảm xúc Emoji vào tin nhắn (Hỗ trợ gọi trực tiếp Locket API để thả nhiều cảm xúc mượt mà)
router.post('/react', requireAuth, async (req, res) => {
  try {
    const { client } = await locketManager.getActiveClientForUser(req.user.id);
    const { conversationId, messageId, emoji = '❤️' } = req.body;

    if (!conversationId || !messageId) {
      return res.status(400).json({ code: 400, success: false, msg: 'Thiếu conversationId hoặc messageId' });
    }

    const result = await client.postApi('sendChatMessageReaction', {
      conversation_id: conversationId,
      message_id: messageId,
      emoji: emoji
    });

    res.json({
      code: 200,
      success: true,
      msg: `Đã thả emoji ${emoji} vào tin nhắn!`,
      data: result
    });
  } catch (err) {
    const code = err.statusCode || 400;
    res.status(code).json({ code, success: false, msg: err.message });
  }
});

// 5. Gỡ cảm xúc khỏi tin nhắn
router.delete('/react', requireAuth, async (req, res) => {
  try {
    const { client } = await locketManager.getActiveClientForUser(req.user.id);
    const { conversationId, messageId } = req.body;

    if (!conversationId || !messageId) {
      return res.status(400).json({ code: 400, success: false, msg: 'Thiếu conversationId hoặc messageId' });
    }

    const result = await client.postApi('removeChatMessageReaction', {
      conversation_id: conversationId,
      message_id: messageId
    });

    res.json({
      code: 200,
      success: true,
      msg: 'Đã gỡ cảm xúc khỏi tin nhắn.',
      data: result
    });
  } catch (err) {
    const code = err.statusCode || 400;
    res.status(code).json({ code, success: false, msg: err.message });
  }
});

// 6. Thu hồi / Xóa tin nhắn
router.delete('/messages/:conversationUid/:messageUid', requireAuth, async (req, res) => {
  try {
    const { client } = await locketManager.getActiveClientForUser(req.user.id);
    const { conversationUid, messageUid } = req.params;

    const result = await client.chat.deleteMessage(conversationUid, messageUid);
    res.json({
      code: 200,
      success: true,
      msg: 'Đã thu hồi tin nhắn thành công.',
      data: result
    });
  } catch (err) {
    const code = err.statusCode || 400;
    res.status(code).json({ code, success: false, msg: err.message });
  }
});

// 7. Đánh dấu đã đọc
router.post('/read', requireAuth, async (req, res) => {
  try {
    const { client } = await locketManager.getActiveClientForUser(req.user.id);
    const { conversationUid, otherUserId } = req.body;

    await client.chat.markAsRead({
      conversationUid,
      otherUserId
    });

    res.json({
      code: 200,
      success: true,
      msg: 'Đã đánh dấu cuộc trò chuyện đã đọc.'
    });
  } catch (err) {
    const code = err.statusCode || 400;
    res.status(code).json({ code, success: false, msg: err.message });
  }
});

module.exports = router;
