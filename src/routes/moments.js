const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const { requireAuth } = require('../middleware/auth');
const upload = require('../middleware/upload');
const locketManager = require('../services/locketService');
const presetsService = require('../services/presetsService');
const mediaService = require('../services/mediaService');
const prisma = require('../db/prisma');

// 1. Lấy danh sách 158 Presets & Phân loại
router.get('/presets', (req, res) => {
  try {
    const data = presetsService.getAllPresets();
    res.json({
      code: 200,
      success: true,
      data: {
        total: Object.keys(data.presets).length,
        categories: data.categories,
        presets: data.presets
      }
    });
  } catch (err) {
    res.status(500).json({ code: 500, success: false, msg: err.message });
  }
});

function parseFirestoreValue(v) {
  if (!v) return null;
  if (v.stringValue !== undefined) return v.stringValue;
  if (v.integerValue !== undefined) return parseInt(v.integerValue, 10);
  if (v.doubleValue !== undefined) return parseFloat(v.doubleValue);
  if (v.booleanValue !== undefined) return v.booleanValue;
  if (v.timestampValue !== undefined) return v.timestampValue;
  if (v.nullValue !== undefined) return null;
  if (v.arrayValue) {
    return (v.arrayValue.values || []).map(parseFirestoreValue);
  }
  if (v.mapValue) {
    const res = {};
    for (const [k, val] of Object.entries(v.mapValue.fields || {})) {
      res[k] = parseFirestoreValue(val);
    }
    return res;
  }
  return null;
}

function buildPillInfoFromOverlays(overlays, fallbackCaption = '') {
  if (!Array.isArray(overlays) || overlays.length === 0) return null;
  const first = overlays[0] || {};
  const data = first.data || {};
  const rawIcon = data.icon || first.icon || '';
  const iconStr = (typeof rawIcon === 'object' && rawIcon !== null)
    ? (rawIcon.data || '')
    : (typeof rawIcon === 'string' ? rawIcon : '');
  const pillText = data.text || first.alt_text || fallbackCaption || '';
  const colors = (data.background && Array.isArray(data.background.colors) && data.background.colors.length)
    ? data.background.colors
    : null;
  if (!pillText && !colors && !iconStr) return null;
  return {
    overlay_id: first.overlay_id || null,
    type: data.type || null,
    text: pillText,
    icon: iconStr,
    text_color: data.text_color || '#FFFFFF',
    colors
  };
}

function encodeMomentCursor(doc) {
  if (!doc || !doc.name) return null;
  const dateVal = doc.fields?.date?.timestampValue || doc.createTime || new Date(0).toISOString();
  const payload = JSON.stringify({ date: dateVal, docName: doc.name });
  return Buffer.from(payload, 'utf8').toString('base64url');
}

function decodeMomentCursor(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const parsed = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
    if (parsed && typeof parsed.date === 'string' && typeof parsed.docName === 'string') {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

function parseFeedPaginationQuery(query = {}) {
  const parsedLimit = parseInt(query.limit, 10);
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 50) : 15;
  const parsedPage = parseInt(query.page, 10);
  const page = Number.isFinite(parsedPage) ? Math.max(parsedPage, 1) : 1;
  const parsedOffset = query.offset !== undefined && query.offset !== '' ? parseInt(query.offset, 10) : null;
  const offset = parsedOffset !== null && Number.isFinite(parsedOffset) ? Math.max(parsedOffset, 0) : null;
  const pageToken = typeof query.pageToken === 'string' && query.pageToken.trim() ? query.pageToken.trim() : null;
  return { limit, page, offset, pageToken };
}

async function fetchFeedMoments(client, options = {}) {
  const {
    filteredByUserId = null,
    limit = 15,
    page = 1,
    offset = null,
    pageToken = null,
    viewerUid = null,
    authorProfileOverride = null
  } = options;
  const uid = client.session.uid;
  const idToken = await client.session.getValidToken();

  const reqLimit = Math.min(Math.max(parseInt(limit, 10) || 15, 1), 50);
  const reqPage = Math.max(parseInt(page, 10) || 1, 1);
  const cursor = decodeMomentCursor(pageToken);
  const reqOffset = cursor
    ? 0
    : (offset !== null && offset !== undefined ? Math.max(parseInt(offset, 10) || 0, 0) : Math.max((reqPage - 1) * reqLimit, 0));

  // 1. Lấy danh sách bạn bè để map thông tin (tên, avatar, username)
  let friends = [];
  try {
    friends = await client.friends.getAllFriends();
  } catch (e) {
    console.warn('Không thể tải friends để enrich feed:', e.message);
  }

  const friendsMap = new Map();
  friends.forEach(f => {
    const fullName = `${f.first_name || ''} ${f.last_name || ''}`.trim() || f.username || 'Bạn bè Locket';
    friendsMap.set(f.uid, {
      first_name: f.first_name || '',
      last_name: f.last_name || '',
      name: fullName,
      username: f.username || '',
      profile_picture_url: f.profile_picture_url || ''
    });
  });

  // 2. Query Firestore history entries của user
  const url = `https://firestore.googleapis.com/v1/projects/locket-4252a/databases/locket/documents/history/${uid}:runQuery`;
  const structuredQuery = {
    from: [{ collectionId: 'entries' }],
    orderBy: [
      { field: { fieldPath: 'date' }, direction: 'DESCENDING' },
      { field: { fieldPath: '__name__' }, direction: 'DESCENDING' }
    ],
    limit: reqLimit + 1 // Lấy dư 1 phần tử để kiểm tra hasMore
  };

  if (cursor) {
    structuredQuery.startAt = {
      values: [
        { timestampValue: cursor.date },
        { referenceValue: cursor.docName }
      ],
      before: false
    };
  } else if (reqOffset > 0) {
    structuredQuery.offset = reqOffset;
  }

  if (filteredByUserId) {
    structuredQuery.where = {
      fieldFilter: {
        field: { fieldPath: 'user' },
        op: 'EQUAL',
        value: { stringValue: filteredByUserId }
      }
    };
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      ...client.device.defaultHeaders,
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify({ structuredQuery })
  });

  if (!response.ok) {
    console.error('Firestore runQuery error:', response.status);
    const fallback = await client.moments.getLatest();
    return fallback || [];
  }

  const rows = await response.json();
  const rawDocs = (rows || []).flatMap(r => r.document ? [r.document] : []);
  const hasMore = rawDocs.length > reqLimit;
  const documents = hasMore ? rawDocs.slice(0, reqLimit) : rawDocs;

  const resultList = documents.map(doc => {
    const fields = doc.fields || {};
    const momentUid = fields.canonical_uid?.stringValue || fields.moment_uid?.stringValue || doc.name?.split('/').pop();
    const authorUid = fields.user?.stringValue || uid;
    const thumbnail = fields.thumbnail_url?.stringValue || '';
    const image = fields.image_url?.stringValue || thumbnail;
    const video = fields.video_url?.stringValue || '';
    const caption = fields.caption?.stringValue || '';
    const date = fields.date?.timestampValue || null;
    const overlays = parseFirestoreValue(fields.overlays) || [];
    const suggestedReactions = parseFirestoreValue(fields.suggested_reactions) || [];

    const isMe = authorUid === (viewerUid || uid);
    const friendInfo = (authorProfileOverride && (!filteredByUserId || authorUid === filteredByUserId))
      ? authorProfileOverride
      : (friendsMap.get(authorUid) || (isMe ? {
        name: 'Tôi (Chính bạn)',
        first_name: 'Tôi',
        last_name: '',
        username: 'me',
        profile_picture_url: client.session.profile_picture_url || ''
      } : {
        name: 'Bạn bè Locket',
        first_name: 'Bạn bè',
        last_name: 'Locket',
        username: '',
        profile_picture_url: ''
      }));

    const pillInfo = buildPillInfoFromOverlays(overlays, caption);
    const finalCaption = caption || (pillInfo && pillInfo.text) || '';

    return {
      id: momentUid,
      uid: momentUid,
      moment_uid: momentUid,
      canonical_uid: momentUid,
      user: authorUid,
      user_uid: authorUid,
      is_me: isMe,
      author_name: friendInfo.name,
      first_name: friendInfo.first_name,
      last_name: friendInfo.last_name,
      username: friendInfo.username,
      profile_picture_url: friendInfo.profile_picture_url,
      thumbnail_url: thumbnail,
      image_url: image,
      video_url: video,
      caption: finalCaption,
      date: date,
      overlays: overlays,
      pill_info: pillInfo,
      suggested_reactions: suggestedReactions
    };
  });

  const nextPageToken = hasMore && documents.length > 0
    ? encodeMomentCursor(documents[documents.length - 1])
    : null;

  resultList.pagination = {
    page: reqPage,
    limit: reqLimit,
    offset: cursor ? null : reqOffset,
    hasMore: hasMore,
    nextPageToken: nextPageToken,
    count: resultList.length
  };

  return resultList;
}

// 2. Lấy Feed mới nhất từ Bạn bè
router.get('/feed', requireAuth, async (req, res) => {
  try {
    const { client } = await locketManager.getActiveClientForUser(req.user.id);
    const { limit, page, offset, pageToken } = parseFeedPaginationQuery(req.query);
    const moments = await fetchFeedMoments(client, { limit, page, offset, pageToken });

    res.json({
      code: 200,
      success: true,
      data: moments || [],
      pagination: moments.pagination || {
        page,
        limit,
        offset,
        hasMore: false,
        nextPageToken: null,
        count: (moments || []).length
      }
    });
  } catch (err) {
    const code = err.statusCode || 400;
    res.status(code).json({ code, success: false, msg: err.message });
  }
});

// 3. Lấy toàn bộ Khoảnh khắc của tôi (My Moments)
router.get('/my', requireAuth, async (req, res) => {
  try {
    const { client, account } = await locketManager.getActiveClientForUser(req.user.id);
    const { limit, page, offset, pageToken } = parseFeedPaginationQuery(req.query);
    let moments = await fetchFeedMoments(client, {
      filteredByUserId: client.session.uid,
      limit,
      page,
      offset,
      pageToken
    });

    const basePagination = moments.pagination || {
      page,
      limit,
      offset,
      hasMore: false,
      nextPageToken: null,
      count: moments.length
    };
    const isFirstPage = !pageToken && page === 1 && (offset === null || offset === 0);
    const minFetchedDateMs = moments.length
      ? Math.min(...moments.map(m => new Date(m.date || 0).getTime()))
      : 0;

    if (isFirstPage) {
      try {
        const mySdkMoments = await client.moments.getAllMyMoments({ limit: Math.max(limit, 20) });
        if (mySdkMoments && mySdkMoments.length) {
          const existingIds = new Set(moments.map(m => m.id || m.uid || m.moment_uid));
          for (const sm of mySdkMoments) {
            const mid = sm.moment_uid || sm.id;
            if (!mid || existingIds.has(mid)) continue;
            const smDateMs = new Date(sm.created_at || 0).getTime();
            // Chỉ gộp thêm bài mới chưa đồng bộ trên trang 1 hoặc khi đã hết trang Firestore
            if (basePagination.hasMore && minFetchedDateMs > 0 && smDateMs < minFetchedDateMs) continue;
            existingIds.add(mid);
            moments.push({
              id: mid,
              uid: mid,
              moment_uid: mid,
              canonical_uid: mid,
              user: client.session.uid,
              user_uid: client.session.uid,
              is_me: true,
              author_name: 'Tôi (Chính bạn)',
              first_name: 'Tôi',
              last_name: '',
              username: account.username || 'me',
              profile_picture_url: account.avatar_url || client.session.profile_picture_url || '',
              thumbnail_url: sm.thumbnail_url || sm.image_url || '',
              image_url: sm.image_url || sm.thumbnail_url || '',
              video_url: sm.video_url || '',
              caption: sm.caption || '',
              date: sm.created_at || new Date().toISOString(),
              overlays: sm.overlays || [],
              pill_info: sm.pill_info || buildPillInfoFromOverlays(sm.overlays, sm.caption),
              views_count: sm.views_count || 0,
              viewers: sm.viewers || []
            });
          }
        }
      } catch (sdkErr) {
        console.warn('getAllMyMoments error:', sdkErr.message);
      }
    }

    try {
      const momentsMap = new Map();
      moments.forEach(m => momentsMap.set(m.id || m.uid || m.moment_uid, m));
      const momentIds = Array.from(momentsMap.keys()).filter(Boolean);

      const logs = await prisma.postedMomentLog.findMany({
        where: isFirstPage
          ? { account_id: account.id }
          : { account_id: account.id, moment_uid: { in: momentIds } },
        orderBy: { created_at: 'desc' },
        take: isFirstPage ? 50 : Math.max(momentIds.length, 1)
      });

      for (const log of logs) {
        const existing = momentsMap.get(log.moment_uid);
        if (existing) {
          if (!existing.caption && log.caption) {
            existing.caption = log.caption;
          }
        } else if (isFirstPage) {
          const logDateMs = log.created_at ? log.created_at.getTime() : 0;
          if (basePagination.hasMore && minFetchedDateMs > 0 && logDateMs < minFetchedDateMs) continue;
          const newMoment = {
            id: log.moment_uid,
            uid: log.moment_uid,
            moment_uid: log.moment_uid,
            canonical_uid: log.moment_uid,
            user: client.session.uid,
            user_uid: client.session.uid,
            is_me: true,
            author_name: 'Tôi (Chính bạn)',
            first_name: 'Tôi',
            last_name: '',
            username: account.username || 'me',
            profile_picture_url: account.avatar_url || client.session.profile_picture_url || '',
            thumbnail_url: log.thumbnail_url || log.media_url,
            image_url: log.media_url,
            video_url: log.media_type === 'video' ? log.media_url : '',
            caption: log.caption || '',
            date: log.created_at.toISOString(),
            overlays: [],
            pill_info: null
          };
          momentsMap.set(log.moment_uid, newMoment);
          moments.push(newMoment);
        }
      }
    } catch (dbErr) {
      console.warn('postedMomentLog check error:', dbErr.message);
    }

    moments.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
    basePagination.count = moments.length;

    res.json({
      code: 200,
      success: true,
      data: moments || [],
      pagination: basePagination
    });
  } catch (err) {
    const code = err.statusCode || 400;
    res.status(code).json({ code, success: false, msg: err.message });
  }
});

// 4. Lấy Rollcall tuần này
router.get('/rollcall', requireAuth, async (req, res) => {
  try {
    const { client } = await locketManager.getActiveClientForUser(req.user.id);
    const posts = await client.moments.getRollcallPosts();

    res.json({
      code: 200,
      success: true,
      data: posts || []
    });
  } catch (err) {
    const code = err.statusCode || 400;
    res.status(code).json({ code, success: false, msg: err.message });
  }
});

// 5. Lấy khoảnh khắc của một người bạn cụ thể (hỗ trợ phân trang & fallback tài khoản trong hệ thống)
router.get('/user/:userUid', requireAuth, async (req, res) => {
  try {
    const { client } = await locketManager.getActiveClientForUser(req.user.id);
    const { userUid } = req.params;
    const { limit, page, offset, pageToken } = parseFeedPaginationQuery(req.query);

    let moments = await fetchFeedMoments(client, { filteredByUserId: userUid, limit, page, offset, pageToken });

    // Nếu chưa phải bạn bè trên feed của user hiện tại nhưng userUid thuộc một LocketAccount nội bộ cho phép xem hồ sơ,
    // lấy trực tiếp khoảnh khắc từ tài khoản đó (đồng bộ với /api/locket/friends/profile/:identifier)
    if ((!moments || moments.length === 0) && userUid && userUid !== client.session?.uid) {
      const dbAccount = await prisma.locketAccount.findFirst({
        where: { locket_uid: userUid }
      });
      if (dbAccount && dbAccount.allow_view_full_profile !== false) {
        try {
          const targetClient = await locketManager.getClient(dbAccount);
          const fullName = [dbAccount.first_name, dbAccount.last_name].filter(Boolean).join(' ').trim() ||
            dbAccount.username || dbAccount.label || 'Người dùng Locket';
          moments = await fetchFeedMoments(targetClient, {
            filteredByUserId: userUid,
            limit,
            page,
            offset,
            pageToken,
            viewerUid: client.session?.uid,
            authorProfileOverride: {
              name: fullName,
              first_name: dbAccount.first_name || '',
              last_name: dbAccount.last_name || '',
              username: dbAccount.username || '',
              profile_picture_url: dbAccount.avatar_url || ''
            }
          });
        } catch (fallbackErr) {
          console.warn('Fallback fetch user moments via dbAccount failed:', fallbackErr.message);
        }
      }
    }

    res.json({
      code: 200,
      success: true,
      data: moments || [],
      pagination: (moments && moments.pagination) || {
        page,
        limit,
        offset,
        hasMore: false,
        nextPageToken: null,
        count: (moments || []).length
      }
    });
  } catch (err) {
    const code = err.statusCode || 400;
    res.status(code).json({ code, success: false, msg: err.message });
  }
});

// 6. Lấy khoảnh khắc theo username
router.get('/username/:username', requireAuth, async (req, res) => {
  try {
    const { client } = await locketManager.getActiveClientForUser(req.user.id);
    const { username } = req.params;
    const limit = parseInt(req.query.limit, 10) || 20;

    const moments = await client.moments.getSharedMomentsByUsername(username, limit);
    res.json({
      code: 200,
      success: true,
      data: moments || []
    });
  } catch (err) {
    const code = err.statusCode || 400;
    res.status(code).json({ code, success: false, msg: err.message });
  }
});

// 7. Đăng Khoảnh khắc mới (Photo hoặc Video)
router.post('/post', requireAuth, upload.single('file'), async (req, res) => {
  let tempProcessedPath = null;
  let tempThumbPath = null;

  try {
    const { client, account } = await locketManager.getActiveClientForUser(req.user.id);
    const {
      caption = '',
      noteType = 'standard',
      icon = null,
      colors = null,
      textColor = '#FFFFFF',
      isPrivate = false,
      recipients = null,
      webcamImage = null
    } = req.body;

    let parsedColors = null;
    if (colors) {
      try {
        parsedColors = typeof colors === 'string' ? JSON.parse(colors) : colors;
      } catch (_) {
        parsedColors = null;
      }
    }

    let parsedRecipients = null;
    if (recipients) {
      try {
        const parsed = typeof recipients === 'string' ? JSON.parse(recipients) : recipients;
        if (Array.isArray(parsed) && parsed.length > 0) {
          parsedRecipients = parsed;
        }
      } catch (_) {
        parsedRecipients = null;
      }
    }

    let filePath = null;
    let isVideo = false;

    if (webcamImage) {
      // Nhận từ Webcam Canvas (Base64)
      tempProcessedPath = await mediaService.saveBase64Image(webcamImage);
      filePath = tempProcessedPath;
    } else if (req.file) {
      const ext = path.extname(req.file.originalname).toLowerCase();
      isVideo = ['.mp4', '.mov', '.quicktime'].includes(ext) || req.file.mimetype.startsWith('video/');

      if (isVideo) {
        // Nén video chuẩn Apple HEVC
        tempProcessedPath = await mediaService.processVideo(req.file.path);
        tempThumbPath = await mediaService.extractThumbnail(tempProcessedPath);
        filePath = tempProcessedPath;
      } else {
        // Nén ảnh sang WebP < 300KB
        tempProcessedPath = await mediaService.processImage(req.file.path);
        filePath = tempProcessedPath;
      }
    } else {
      return res.status(400).json({
        code: 400,
        success: false,
        msg: 'Vui lòng cung cấp file ảnh/video hoặc chụp từ webcam.'
      });
    }

    // Chuẩn bị caption, colors, icon, noteType
    let finalCaption = (caption || '').trim();
    const presetData = presetsService.getPresetByKey(noteType);
    if (!finalCaption && presetData && presetData.text) {
      finalCaption = presetData.text.trim();
    }

    let finalColors = parsedColors;
    const rawIcon = (typeof icon === 'string' && icon.trim() && icon.trim() !== 'null' && icon.trim() !== 'undefined')
      ? icon.trim()
      : null;
    let finalIcon = rawIcon;
    const hasExplicitTextColor = typeof req.body.textColor === 'string' && /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(req.body.textColor.trim());
    let finalTextColor = hasExplicitTextColor ? req.body.textColor.trim() : (textColor || '#FFFFFF');

    if (presetData) {
      if ((!finalColors || !finalColors.length) && presetData.colors && presetData.colors.length) {
        finalColors = presetData.colors;
      }
      if (!finalIcon && presetData.icon) {
        finalIcon = presetData.icon;
      }
      if (presetData.text_color && (!hasExplicitTextColor || noteType !== 'standard')) {
        finalTextColor = presetData.text_color;
      }
    }

    // Nếu caption đã có emoji icon ở đầu (ví dụ do Spotify gắn "🎵 Shape of You"), lược bớt emoji ở đầu text để tránh bị lặp icon 2 lần
    if (finalIcon && finalCaption.startsWith(finalIcon) && finalCaption.slice(finalIcon.length).trim().length > 0) {
      finalCaption = finalCaption.slice(finalIcon.length).trim();
    }

    // Một số overlay type đặc biệt (review, music, location, weather, poll, color_palette, colors)
    // yêu cầu trường dữ liệu động riêng trên Locket iOS; nếu chỉ gửi caption+gradient đơn giản,
    // Locket server sẽ xóa sạch overlays: []. Chuyển nhóm này về 'static_content' có màu & icon!
    const UNSUPPORTED_DYNAMIC_TYPES = new Set([
      'review', 'music', 'location', 'weather', 'poll', 'color_palette', 'colors',
      'time', 'streak', 'star_sign', 'locket_count'
    ]);
    const hasColors = Array.isArray(finalColors) && finalColors.length > 0;
    const hasIcon = Boolean(finalIcon);
    const resolvedType = presetData && presetData.type ? presetData.type : 'standard';
    const isNativeTypedPreset = Boolean(presetData) && resolvedType !== 'standard' && !UNSUPPORTED_DYNAMIC_TYPES.has(resolvedType);

    let targetOverlayId = 'caption:standard';
    let targetDataType = 'standard';
    if (isNativeTypedPreset) {
      targetOverlayId = presetData.overlay_id || `caption:${noteType}`;
      targetDataType = resolvedType;
    } else if (hasColors || hasIcon) {
      // Locket iOS chỉ vẽ gradient & emoji khi type là 'static_content' và KHÔNG dùng overlay_id 'caption:standard'
      targetOverlayId = 'caption:custom_1000000000000000001';
      targetDataType = 'static_content';
    }

    const imgSource = isVideo ? (tempThumbPath || null) : filePath;
    const thumbSource = imgSource || (isVideo ? await client.moments.extractThumbnail(filePath) : null);
    const thumbUrl = (typeof thumbSource === 'string' && /^https?:\/\//i.test(thumbSource))
      ? thumbSource
      : (thumbSource ? await client.moments.uploadImage(thumbSource) : '');

    let videoUrl = null;
    if (isVideo) {
      videoUrl = (typeof filePath === 'string' && /^https?:\/\//i.test(filePath))
        ? filePath
        : await client.moments.uploadVideo(filePath, { autoCompress: true, priority: 'balanced' });
    }

    const overlays = [];
    if (finalCaption || hasColors || hasIcon) {
      const overlayData = {
        text: finalCaption || '',
        type: targetDataType,
        text_color: finalTextColor || '#FFFFFFE6',
        max_lines: {
          value: targetDataType === 'standard' ? '4' : '1',
          '@type': 'type.googleapis.com/google.protobuf.Int64Value'
        },
        // Chuẩn app Locket iOS: KHÔNG kèm material_blur khi có colors để iOS hiển thị gradient thật thay vì nền mờ xám
        background: hasColors
          ? { colors: finalColors }
          : { material_blur: 'ultra_thin', colors: [] }
      };
      if (hasIcon) {
        overlayData.icon = { type: 'emoji', data: finalIcon };
      }
      overlays.push({
        overlay_type: 'caption',
        overlay_id: targetOverlayId,
        alt_text: finalCaption || '',
        data: overlayData
      });
    }

    const privateOnly = isPrivate === true || isPrivate === 'true';
    const momentPayload = {
      thumbnail_url: thumbUrl,
      overlays,
      sent_to_self_only: privateOnly,
      sent_to_all: !privateOnly && !parsedRecipients,
      recipients: parsedRecipients || [],
      md5: `${randomUUID().replace(/-/g, '')}_${Math.floor(Date.now() / 1000)}`
    };
    // Chuẩn Locket iOS: khi gửi kèm overlays thì KHÔNG gửi top-level caption để tránh app iOS fallback về pill xám mặc định
    if (overlays.length === 0 && finalCaption) {
      momentPayload.caption = finalCaption;
    }
    if (videoUrl) {
      momentPayload.video_url = videoUrl;
    }

    const apiRes = await client.postApi('postMomentV2', momentPayload);
    if ((apiRes && apiRes.status !== undefined && apiRes.status !== 200 && apiRes.status !== null) || (apiRes && apiRes.errors)) {
      const errMsg = (apiRes && (apiRes.errors || apiRes.error)) || `Locket API error ${apiRes && apiRes.status}`;
      throw new Error(`Post moment failed: ${errMsg}`);
    }

    const result = (apiRes && apiRes.data) ? apiRes.data : apiRes;
    if (result && typeof result === 'object') {
      if (!result.id && result.canonical_uid) result.id = result.canonical_uid;
      try {
        client.moments.recordPostedMoment({
          moment_uid: result.canonical_uid || result.id,
          canonical_uid: result.canonical_uid || result.id,
          thumbnail_url: thumbUrl,
          video_url: videoUrl,
          caption: finalCaption || '',
          created_at: new Date().toISOString()
        });
      } catch (_) {}
      if (!result.caption && finalCaption) {
        result.caption = finalCaption;
      }
      if (!result.pill_info) {
        result.pill_info = buildPillInfoFromOverlays(result.overlays, finalCaption) || {
          overlay_id: targetOverlayId,
          type: targetDataType,
          text: finalCaption,
          icon: finalIcon || '',
          text_color: finalTextColor,
          colors: hasColors ? finalColors : null
        };
      }
    }

    // Lưu log bài đăng
    try {
      await prisma.postedMomentLog.create({
        data: {
          account_id: account.id,
          moment_uid: result.id || result.uid || `post_${Date.now()}`,
          media_type: isVideo ? 'video' : 'image',
          media_url: result.video_url || result.thumbnail_url || '',
          thumbnail_url: result.thumbnail_url || null,
          caption: finalCaption || null,
          is_private: isPrivate === true || isPrivate === 'true'
        }
      });
    } catch (logErr) {
      console.warn('Lỗi ghi nhật ký posted_moment_logs:', logErr.message);
    }

    res.json({
      code: 200,
      success: true,
      msg: 'Đã đăng khoảnh khắc lên Locket thành công! 🎉',
      data: result
    });
  } catch (err) {
    console.error('Lỗi khi đăng moment:', err);
    res.status(400).json({
      code: 400,
      success: false,
      msg: err.message || 'Không thể đăng khoảnh khắc lên Locket.'
    });
  } finally {
    // Dọn dẹp file tạm
    if (req.file && fs.existsSync(req.file.path)) {
      try { fs.unlinkSync(req.file.path); } catch (_) {}
    }
    if (tempProcessedPath && fs.existsSync(tempProcessedPath)) {
      try { fs.unlinkSync(tempProcessedPath); } catch (_) {}
    }
    if (tempThumbPath && fs.existsSync(tempThumbPath)) {
      try { fs.unlinkSync(tempThumbPath); } catch (_) {}
    }
  }
});

// Helper: Làm giàu thông tin profile (tên, avatar, username) cho danh sách UID
async function enrichUserProfiles(client, uids) {
  const profileMap = {};
  if (!uids || !uids.length) return profileMap;

  // 1. Tra cứu trong danh sách bạn bè
  try {
    const friends = await client.friends.getAllFriends();
    for (const f of (friends || [])) {
      if (uids.includes(f.uid)) {
        profileMap[f.uid] = {
          display_name: f.first_name ? `${f.first_name} ${f.last_name || ''}`.trim() : (f.username || 'Bạn bè Locket'),
          username: f.username || '',
          avatar_url: f.profile_picture_url || ''
        };
      }
    }
  } catch (_) {}

  // 2. Tra cứu trong các tài khoản cục bộ hệ thống
  const missing = uids.filter(uid => !profileMap[uid]);
  if (missing.length > 0) {
    try {
      const dbAccs = await prisma.locketAccount.findMany({
        where: { locket_uid: { in: missing } },
        select: { locket_uid: true, first_name: true, last_name: true, username: true, avatar_url: true }
      });
      for (const da of dbAccs) {
        profileMap[da.locket_uid] = {
          display_name: da.first_name ? `${da.first_name} ${da.last_name || ''}`.trim() : (da.username || 'Tài khoản Locket'),
          username: da.username || '',
          avatar_url: da.avatar_url || ''
        };
      }
    } catch (_) {}
  }

  // 3. Với các UID còn thiếu, tra cứu trực tiếp qua Locket API fetchUserV2
  const stillMissing = uids.filter(uid => !profileMap[uid]);
  for (const mUid of stillMissing.slice(0, 10)) {
    try {
      const v2 = await client.postApi('fetchUserV2', { user_uid: mUid });
      if (v2 && v2.data) {
        profileMap[mUid] = {
          display_name: v2.data.first_name ? `${v2.data.first_name} ${v2.data.last_name || ''}`.trim() : (v2.data.username || 'Người dùng Locket'),
          username: v2.data.username || '',
          avatar_url: v2.data.profile_picture_url || ''
        };
      }
    } catch (_) {}
  }

  return profileMap;
}

// 8. Xem lượt xem & danh sách người xem, người tương tác moment
router.get('/:momentUid/views', requireAuth, async (req, res) => {
  try {
    const { client, account } = await locketManager.getActiveClientForUser(req.user.id);
    const { momentUid } = req.params;
    const authorUid = req.query.authorUid || req.query.userUid || null;
    const myUid = client.session?.uid || account?.locket_uid;

    let viewsData = null;
    let targetClient = client;

    // Nếu bài đăng là của người khác
    if (authorUid && authorUid !== myUid) {
      const authorAccount = await prisma.locketAccount.findFirst({
        where: { locket_uid: authorUid }
      });

      if (authorAccount) {
        if (authorAccount.allow_view_interactions === false) {
          return res.status(403).json({
            code: 403,
            success: false,
            msg: 'Tác giả đã cài đặt không cho phép người khác xem lượt tương tác & người xem bài đăng.'
          });
        }
        try {
          targetClient = await locketManager.getClient(authorAccount);
        } catch (ce) {
          console.warn('Lỗi lấy client tác giả:', ce.message);
        }
      }
    }

    try {
      viewsData = await targetClient.moments.getViews(momentUid);
    } catch (ve) {
      console.warn('Lỗi getViews:', ve.message);
    }

    if (!viewsData || (viewsData.errors && viewsData.errors.length)) {
      if (authorUid && authorUid !== myUid) {
        return res.status(403).json({
          code: 403,
          success: false,
          msg: 'Không thể xem lượt tương tác của bài viết này do tác giả chưa cấp quyền hoặc không phải tài khoản chính chủ.'
        });
      }
    }

    const rawViewers = (viewsData && (viewsData.moment_views || viewsData.views || viewsData.viewers)) || [];
    const rawReactions = (viewsData && viewsData.reactions) || [];

    // Thu thập danh sách UIDs cần làm giàu thông tin an toàn
    const uidsToEnrich = Array.from(new Set([
      ...rawViewers.map(v => (typeof v === 'string' ? v : (v?.user_uid || v?.user || v?.uid))).filter(Boolean),
      ...rawReactions.map(r => (typeof r === 'string' ? r : (r?.sender || r?.user || r?.user_uid))).filter(Boolean)
    ]));

    const profileMap = await enrichUserProfiles(targetClient, uidsToEnrich);

    const enrichedViewers = rawViewers.map(v => {
      const uid = typeof v === 'string' ? v : (v?.user_uid || v?.user || v?.uid || '');
      const p = profileMap[uid] || {};
      return {
        user_uid: uid,
        display_name: p.display_name || (uid ? `UID: ${uid.substring(0, 10)}...` : 'Người dùng'),
        username: p.username || '',
        avatar_url: p.avatar_url || '',
        viewed_at: v?.viewed_at || v?.created_at || null
      };
    });

    const enrichedReactions = rawReactions.map(r => {
      const uid = typeof r === 'string' ? r : (r?.sender || r?.user || r?.user_uid || '');
      const p = profileMap[uid] || {};
      return {
        user_uid: uid,
        display_name: p.display_name || (uid ? `UID: ${uid.substring(0, 10)}...` : 'Người dùng'),
        username: p.username || '',
        avatar_url: p.avatar_url || '',
        emoji: r?.emoji || '❤️',
        created_at: r?.created_at || null
      };
    });

    res.json({
      code: 200,
      success: true,
      data: {
        count: (viewsData && viewsData.count) || enrichedViewers.length,
        moment_views: enrichedViewers,
        reactions: enrichedReactions
      }
    });
  } catch (err) {
    console.error('Lỗi khi lấy thông tin lượt xem & tương tác:', err);
    const code = err.statusCode || 400;
    res.status(code).json({ code, success: false, msg: err.message || 'Không thể lấy thông tin lượt xem.' });
  }
});

// 9. Thả cảm xúc Emoji vào khoảnh khắc
router.post('/:momentUid/react', requireAuth, async (req, res) => {
  try {
    const { client } = await locketManager.getActiveClientForUser(req.user.id);
    const { momentUid } = req.params;
    const { reaction = '❤️' } = req.body;

    const result = await client.moments.react(momentUid, reaction);
    if (result && (result.errors || result.error)) {
      const errMsg = Array.isArray(result.errors) ? result.errors.join(', ') : (result.error || result.errors);
      return res.status(400).json({ code: 400, success: false, msg: errMsg });
    }

    res.json({
      code: 200,
      success: true,
      msg: `Đã thả cảm xúc ${reaction} thành công!`,
      data: result
    });
  } catch (err) {
    const code = err.statusCode || 400;
    res.status(code).json({ code, success: false, msg: err.message });
  }
});

// 10. Bình luận vào khoảnh khắc
router.post('/:momentUid/comment', requireAuth, async (req, res) => {
  try {
    const { client } = await locketManager.getActiveClientForUser(req.user.id);
    const { momentUid } = req.params;
    const { receiverUid, text } = req.body;

    if (!receiverUid || !text) {
      return res.status(400).json({
        code: 400,
        success: false,
        msg: 'Vui lòng cung cấp receiverUid và nội dung bình luận text.'
      });
    }

    const result = await client.moments.comment(momentUid, receiverUid, text);
    res.json({
      code: 200,
      success: true,
      msg: 'Đã gửi bình luận thành công!',
      data: result
    });
  } catch (err) {
    const code = err.statusCode || 400;
    res.status(code).json({ code, success: false, msg: err.message });
  }
});

// 11. Đánh dấu đã xem
router.post('/:momentUid/view', requireAuth, async (req, res) => {
  try {
    const { client } = await locketManager.getActiveClientForUser(req.user.id);
    const { momentUid } = req.params;
    await client.moments.markAsViewed(momentUid);

    res.json({ code: 200, success: true, msg: 'Đã đánh dấu đã xem.' });
  } catch (err) {
    res.status(400).json({ code: 400, success: false, msg: err.message });
  }
});

// 12. Xóa khoảnh khắc
router.delete('/:momentUid', requireAuth, async (req, res) => {
  try {
    const { client, account } = await locketManager.getActiveClientForUser(req.user.id);
    const { momentUid } = req.params;
    const ownerUid = (client.session && client.session.uid) || (account && account.locket_uid);

    if (!ownerUid) {
      return res.status(400).json({
        code: 400,
        success: false,
        msg: 'Không tìm thấy UID tài khoản Locket để thực hiện xóa khoảnh khắc.'
      });
    }

    // Locket API deleteMomentV2 endpoint requires delete_globally, moment_uid, and owner_uid
    const result = await client.postApi('deleteMomentV2', {
      delete_globally: true,
      moment_uid: momentUid,
      owner_uid: ownerUid
    });

    res.json({
      code: 200,
      success: true,
      data: result,
      msg: 'Đã xóa khoảnh khắc thành công.'
    });
  } catch (err) {
    console.error('Lỗi khi xóa khoảnh khắc:', err);
    const code = err.statusCode || 400;
    res.status(code).json({ code, success: false, msg: err.message || 'Xóa khoảnh khắc thất bại.' });
  }
});

module.exports = router;
