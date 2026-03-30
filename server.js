const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");
const querystring = require("querystring");
const fetch = require("node-fetch");

require("dotenv").config();

const DEFAULT_PORT = Number(process.env.PORT || 3000);
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";
let activePort = DEFAULT_PORT;

const PUBLIC_DIR = path.join(__dirname, "public");

const mimeByExtension = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon"
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8"
  });
  res.end(JSON.stringify(payload));
}

function sanitizePath(filePath) {
  const normalized = path.normalize(filePath).replace(/^(\.\.[/\\])+/, "");
  return path.join(PUBLIC_DIR, normalized);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString("utf8");
      if (body.length > 1_000_000) {
        reject(new Error("Payload too large"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

async function callOpenAI(systemPrompt, userPrompt, openaiKey, maxTokens = 600, temperature = 0.75) {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${openaiKey.trim()}`
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      max_tokens: maxTokens,
      temperature
    })
  });

  const data = await response.json();
  if (!response.ok || !data.choices || data.choices.length === 0) {
    throw new Error(data.error?.message || "OpenAI API error");
  }

  return data.choices[0].message.content.trim();
}

function buildGenerationPrompt({ topic, campaignDetails, audience, tone, goal, maxLength, companyProfile }) {
  const safeLength = Number(maxLength) || 280;
  const profile = companyProfile || {};

  let contextBlock = "";
  if (profile.companyName) {
    contextBlock = `
COMPANY PROFILE:
- Company: ${profile.companyName}
- Industry: ${profile.industry || "Not specified"}
- Target Audience: ${profile.targetAudience || audience || "General"}
- Brand Tone: ${profile.brandTone || tone || "Professional"}
- Products/Services: ${profile.productsServices || "Not specified"}
- USP: ${profile.usp || "Not specified"}`;
  }

  const effectiveTone = tone || profile.brandTone || "Professional";
  const effectiveAudience = audience || profile.targetAudience || "General";

  return `You are an expert social media copywriter and brand strategist.${contextBlock}

TASK: Create 3 distinct social media post variations for:
- Topic/Campaign: "${topic || "general"}"
- Campaign Details: "${campaignDetails || "N/A"}"
- Audience: "${effectiveAudience}"
- Tone: "${effectiveTone}"
- Goal: "${goal || "engagement"}"
- Max length: ${safeLength} characters each

REQUIREMENTS FOR EACH POST:
1. Start with a strong hook (first line grabs attention)
2. Clear, engaging messaging that speaks to the audience
3. Include a compelling call-to-action (CTA)
4. Use 2-4 relevant hashtags
5. Use emojis naturally (1-3 per post, not excessive)
6. Feel human-written, not robotic
7. Each post should take a DIFFERENT angle (e.g., problem-solution, social proof, urgency, storytelling)

OUTPUT FORMAT: Number each post 1-3. No extra commentary, labels, or explanations. Just the posts.`;
}

function buildReviewPrompt({ posts, companyProfile, tone, goal }) {
  const profile = companyProfile || {};
  const brandContext = profile.companyName
    ? `Brand: ${profile.companyName} (${profile.industry || ""}), Tone: ${profile.brandTone || tone || "Professional"}, USP: ${profile.usp || "N/A"}`
    : `Tone: ${tone || "Professional"}`;

  return `You are a senior social media editor reviewing posts before publication.

${brandContext}
Goal: ${goal || "engagement"}

REVIEW these 3 posts and improve each one:
${posts.map((p, i) => `${i + 1}. ${p}`).join("\n\n")}

For EACH post, improve:
- Hook strength (first line must stop the scroll)
- Clarity and readability
- Brand voice alignment
- CTA effectiveness
- Hashtag relevance
- Emoji usage (natural, not forced)
- Remove any robotic/AI-sounding phrasing

OUTPUT: Return exactly 3 improved posts, numbered 1-3. No review notes or explanations.`;
}

function buildPlatformPreviewPrompt({ postText, companyProfile }) {
  const profile = companyProfile || {};
  const brandName = profile.companyName || "the brand";

  return `You are a social media content strategist. Adapt this post for 4 platforms.

ORIGINAL POST:
"${postText}"

Brand: ${brandName}

Create platform-specific versions:

LINKEDIN: Professional tone, 1-3 paragraphs, industry insight angle, professional CTA. Up to 1300 chars. No hashtags in body (add 3-5 at end).

X/TWITTER: Punchy and concise, strong hook, up to 280 chars. Include 2-3 hashtags naturally. Use line breaks for impact.

FACEBOOK: Conversational and relatable, storytelling angle, up to 500 chars. Ask a question to drive comments. 2-3 hashtags at end.

INSTAGRAM: Visual-first caption style, engaging opening, up to 400 chars. Use emojis naturally. Add 5-8 relevant hashtags at the end separated by line break.

OUTPUT FORMAT (use exactly these labels, nothing else):
[LINKEDIN]
(post text)

[X]
(post text)

[FACEBOOK]
(post text)

[INSTAGRAM]
(post text)`;
}

function parseNumberedPosts(text) {
  return text.split('\n').map(line => line.replace(/^\d+\.?\s*/, '').trim()).filter(Boolean).slice(0, 3);
}

function parsePlatformPreviews(text) {
  const platforms = {};
  const sections = text.split(/\[(LINKEDIN|X|TWITTER|FACEBOOK|INSTAGRAM)\]/);

  for (let i = 1; i < sections.length; i += 2) {
    const platform = sections[i].toLowerCase().replace("twitter", "x");
    const content = sections[i + 1] ? sections[i + 1].trim() : "";
    if (content) {
      platforms[platform] = content;
    }
  }

  return platforms;
}

async function generatePostIdeas({ topic, campaignDetails, audience, tone, goal, maxLength, openaiKey, companyProfile }) {
  if (!openaiKey || !openaiKey.trim()) {
    throw new Error("OpenAI API key required. Please enter it in the app.");
  }

  const prompt = buildGenerationPrompt({ topic, campaignDetails, audience, tone, goal, maxLength, companyProfile });
  const systemPrompt = "You are an expert social media copywriter who creates engaging, human-sounding posts that drive real engagement. You never sound robotic or generic.";

  const text = await callOpenAI(systemPrompt, prompt, openaiKey, 600, 0.8);
  return parseNumberedPosts(text);
}

async function reviewAndImprovePosts({ posts, companyProfile, tone, goal, openaiKey }) {
  if (!openaiKey || !openaiKey.trim()) {
    throw new Error("OpenAI API key required.");
  }

  const prompt = buildReviewPrompt({ posts, companyProfile, tone, goal });
  const systemPrompt = "You are a senior social media editor. You improve posts to be more engaging, authentic, and brand-aligned. You remove robotic phrasing and add natural human touch.";

  const text = await callOpenAI(systemPrompt, prompt, openaiKey, 700, 0.6);
  return parseNumberedPosts(text);
}

async function generatePlatformPreviews({ postText, companyProfile, openaiKey }) {
  if (!openaiKey || !openaiKey.trim()) {
    throw new Error("OpenAI API key required.");
  }

  const prompt = buildPlatformPreviewPrompt({ postText, companyProfile });
  const systemPrompt = "You are a social media expert who adapts content for each platform's unique format, audience expectations, and best practices.";

  const text = await callOpenAI(systemPrompt, prompt, openaiKey, 1200, 0.7);
  return parsePlatformPreviews(text);
}

async function improvePost({ postText, companyProfile, tone, openaiKey }) {
  if (!openaiKey || !openaiKey.trim()) {
    throw new Error("OpenAI API key required.");
  }

  const profile = companyProfile || {};
  const brandContext = profile.companyName
    ? `Brand: ${profile.companyName}, Tone: ${profile.brandTone || tone || "Professional"}, USP: ${profile.usp || "N/A"}`
    : `Tone: ${tone || "Professional"}`;

  const prompt = `Improve this social media post. Make it more engaging, natural, and impactful.

${brandContext}

ORIGINAL:
"${postText}"

IMPROVE:
- Stronger hook
- Better flow and readability
- More natural tone (not robotic)
- Better CTA
- Relevant hashtags (2-4)
- Natural emoji use (1-3)

OUTPUT: Just the improved post text. No labels or explanations.`;

  const systemPrompt = "You are a senior social media editor who makes posts sound authentically human and engaging.";
  return callOpenAI(systemPrompt, prompt, openaiKey, 400, 0.6);
}

async function generatePosterImage({ postText, openaiKey, style = "modern social poster" }) {
  if (!openaiKey || !openaiKey.trim()) {
    throw new Error("OpenAI API key required for images.");
  }
  if (!postText || !postText.trim()) {
    throw new Error("Post text required for poster image.");
  }

  const prompt = `Vibrant square social media poster for: "${postText}". ${style}, professional, high-contrast, text overlay space, relevant imagery, brand colors. 1024x1024.`;

  const response = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${openaiKey.trim()}`
    },
    body: JSON.stringify({
      model: "dall-e-3",
      prompt: prompt,
      n: 1,
      size: "1024x1024",
      response_format: "b64_json"
    })
  });

  const data = await response.json();
  if (!response.ok || !data.data || !data.data[0]) {
    throw new Error(data.error?.message || "DALL-E failed");
  }

  return `data:image/png;base64,${data.data[0].b64_json}`;
}

async function publishToX(postText, credentials) {
  const token = credentials?.xBearerToken;
  if (!token) return { ok: false, error: "X Bearer Token required" };

  const response = await fetch("https://api.x.com/2/tweets", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`
    },
    body: JSON.stringify({ text: postText })
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    return { ok: false, error: data.detail || "X publish failed" };
  }

  const data = await response.json();
  return { ok: true, postId: data.data?.id };
}

async function publishToLinkedIn(postText, credentials) {
  const token = credentials?.linkedinAccessToken;
  const authorUrn = credentials?.linkedinAuthorUrn;
  if (!token || !authorUrn) return { ok: false, error: "LinkedIn token/URN required" };

  const response = await fetch("https://api.linkedin.com/v2/ugcPosts", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`,
      "X-Restli-Protocol-Version": "2.0.0"
    },
    body: JSON.stringify({
      author: authorUrn,
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: { text: postText },
          shareMediaCategory: "NONE"
        }
      },
      visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" }
    })
  });

  if (!response.ok) return { ok: false, error: "LinkedIn publish failed" };
  return { ok: true, reference: await response.text() };
}

async function publishToFacebook(postText, credentials) {
  const token = credentials?.facebookPageAccessToken;
  const pageId = credentials?.facebookPageId;
  if (!token || !pageId) return { ok: false, error: "FB page token/ID required" };

  const body = querystring.stringify({ message: postText, access_token: token });
  const response = await fetch(`https://graph.facebook.com/v20.0/${pageId}/feed`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    return { ok: false, error: data.error?.message || "FB publish failed" };
  }

  const data = await response.json();
  return { ok: true, postId: data.id };
}

async function publishToThreads(postText, credentials) {
  const token = credentials?.threadsAccessToken;
  const userId = credentials?.threadsUserId;
  if (!token || !userId) return { ok: false, error: "Threads token/ID required" };

  const createBody = querystring.stringify({ media_type: "TEXT", text: postText, access_token: token });
  const createResponse = await fetch(`https://graph.threads.net/v1.0/${userId}/threads`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: createBody
  });

  const createData = await createResponse.json().catch(() => ({}));
  if (!createResponse.ok || !createData.id) return { ok: false, error: "Threads create failed" };

  const publishBody = querystring.stringify({ creation_id: createData.id, access_token: token });
  const publishResponse = await fetch(`https://graph.threads.net/v1.0/${userId}/threads_publish`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: publishBody
  });

  if (!publishResponse.ok) {
    const data = await publishResponse.json().catch(() => ({}));
    return { ok: false, error: data.error?.message || "Threads publish failed" };
  }

  const data = await publishResponse.json();
  return { ok: true, postId: data.id };
}

const PLATFORM_PUBLISHERS = {
  x: publishToX,
  linkedin: publishToLinkedIn,
  facebook: publishToFacebook,
  threads: publishToThreads
};

async function publishToAll(postText, platforms, credentials) {
  const results = await Promise.allSettled(platforms.map(async platform => {
    const publisher = PLATFORM_PUBLISHERS[platform];
    if (!publisher) return { platform, ok: false, error: "Unsupported" };
    try {
      const result = await publisher(postText, credentials);
      return { ...result, platform };
    } catch (e) {
      return { platform, ok: false, error: e.message };
    }
  }));

  return results.map(r => r.status === 'fulfilled' ? r.value : r.reason);
}

async function handleApi(req, res, urlObj) {
  try {
    if (req.method === 'GET' && urlObj.pathname === '/api/config') {
      return sendJson(res, 200, { ok: true, model: OPENAI_MODEL });
    }

    if (req.method !== 'POST') {
      return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    }

    const rawBody = await readBody(req);
    const body = JSON.parse(rawBody || '{}');

    if (urlObj.pathname === '/api/generate') {
      const posts = await generatePostIdeas(body);
      return sendJson(res, 200, { ok: true, posts });
    }

    if (urlObj.pathname === '/api/review') {
      const { posts, companyProfile, tone, goal, openaiKey } = body;
      if (!posts || !posts.length) {
        return sendJson(res, 400, { ok: false, error: 'Posts required for review' });
      }
      const improved = await reviewAndImprovePosts({ posts, companyProfile, tone, goal, openaiKey });
      return sendJson(res, 200, { ok: true, posts: improved });
    }

    if (urlObj.pathname === '/api/improve') {
      const { postText, companyProfile, tone, openaiKey } = body;
      if (!postText) {
        return sendJson(res, 400, { ok: false, error: 'Post text required' });
      }
      const improved = await improvePost({ postText, companyProfile, tone, openaiKey });
      return sendJson(res, 200, { ok: true, improved });
    }

    if (urlObj.pathname === '/api/platform-previews') {
      const { postText, companyProfile, openaiKey } = body;
      if (!postText) {
        return sendJson(res, 400, { ok: false, error: 'Post text required' });
      }
      const previews = await generatePlatformPreviews({ postText, companyProfile, openaiKey });
      return sendJson(res, 200, { ok: true, previews });
    }

    if (urlObj.pathname === '/api/generate-image') {
      const image = await generatePosterImage(body);
      return sendJson(res, 200, { ok: true, image });
    }

    if (urlObj.pathname === '/api/publish/all') {
      const { postText, platforms = [], credentials = {} } = body;
      if (!postText || !platforms.length) {
        return sendJson(res, 400, { ok: false, error: 'postText and platforms required' });
      }
      const results = await publishToAll(postText, platforms, credentials);
      return sendJson(res, 200, { ok: true, results });
    }

    sendJson(res, 404, { ok: false, error: 'Endpoint not found' });
  } catch (error) {
    sendJson(res, 500, { ok: false, error: error.message });
  }
}

function handleStatic(req, res, urlObj) {
  let pathname = urlObj.pathname === '/' ? '/index.html' : urlObj.pathname;
  const filePath = sanitizePath(pathname);
  
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = mimeByExtension[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const host = req.headers.host || `localhost:${activePort}`;
  const urlObj = new URL(req.url || '/', `http://${host}`);

  if (urlObj.pathname.startsWith('/api/')) {
    handleApi(req, res, urlObj);
  } else {
    handleStatic(req, res, urlObj);
  }
});

function startServer(port, remaining = 20) {
  server.listen(port, () => {
    activePort = port;
    console.log(`Server running at http://localhost:${port}`);
  }).on('error', (error) => {
    if (error.code === 'EADDRINUSE' && remaining > 0) {
      console.log(`Port ${port} busy, trying ${port + 1}...`);
      startServer(port + 1, remaining - 1);
    } else {
      console.error('Server failed:', error);
      process.exit(1);
    }
  });
}

startServer(DEFAULT_PORT);
