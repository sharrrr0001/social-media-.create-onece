const generateForm = document.getElementById("generateForm");
const generateStatus = document.getElementById("generateStatus");
const postOptionsContainer = document.getElementById("postOptions");
const finalPostInput = document.getElementById("finalPost");
const charCounter = document.getElementById("charCounter");
const counterProgress = document.getElementById("counterProgress");
const publishStatus = document.getElementById("publishStatus");
const publishResults = document.getElementById("publishResults");
const toast = document.getElementById("toast");

const saveCredentialsButton = document.getElementById("saveCredentials");
const publishAllButton = document.getElementById("publishAll");
const copyPostButton = document.getElementById("copyPost");
const clearPostButton = document.getElementById("clearPost");
const improvePostButton = document.getElementById("improvePost");

const credentialsToggle = document.getElementById("credentialsToggle");
const credentialsContent = document.getElementById("credentialsContent");

const stepProfile = document.getElementById("stepProfile");
const stepGenerate = document.getElementById("stepGenerate");
const stepReview = document.getElementById("stepReview");
const stepPublish = document.getElementById("stepPublish");

const openaiKeyInput = document.getElementById("openaiKey");
const generateButton = document.getElementById("generateBtn");
const imageStatus = document.getElementById("imageStatus");
const generateImageButton = document.getElementById("generateImage");
const imagePreview = document.getElementById("imagePreview");

const profileForm = document.getElementById("profileForm");
const profileStatus = document.getElementById("profileStatus");
const profileBadge = document.getElementById("profileBadge");
const clearProfileButton = document.getElementById("clearProfile");
const platformPreviewsContainer = document.getElementById("platformPreviews");

const profileFields = {
  companyName: document.getElementById("companyName"),
  industry: document.getElementById("industry"),
  targetAudience: document.getElementById("targetAudience"),
  brandTone: document.getElementById("brandTone"),
  productsServices: document.getElementById("productsServices"),
  usp: document.getElementById("usp")
};

const fields = {
  openaiKey: openaiKeyInput,
  xBearerToken: document.getElementById("xBearerToken"),
  linkedinAccessToken: document.getElementById("linkedinAccessToken"),
  linkedinAuthorUrn: document.getElementById("linkedinAuthorUrn"),
  facebookPageAccessToken: document.getElementById("facebookPageAccessToken"),
  facebookPageId: document.getElementById("facebookPageId"),
  threadsAccessToken: document.getElementById("threadsAccessToken"),
  threadsUserId: document.getElementById("threadsUserId")
};

const platformCheckboxes = {
  x: document.getElementById("platformX"),
  linkedin: document.getElementById("platformLinkedIn"),
  facebook: document.getElementById("platformFacebook"),
  threads: document.getElementById("platformThreads")
};

const DRAFT_KEY = "socialAgentDraft";
const CRED_KEY = "socialAgentCredentials";
const PROFILE_KEY = "socialAgentProfile";

let maxLength = 280;
let toastTimer = null;
let currentCompanyProfile = null;

// Toast
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2500);
}

function setStatus(element, text, isError = false, isLoading = false) {
  element.textContent = text;
  element.classList.toggle("error", Boolean(isError));
  element.classList.toggle("loading", Boolean(isLoading));
}

function setStep(stage) {
  const steps = [stepProfile, stepGenerate, stepReview, stepPublish];
  steps.forEach((step) => {
    step.classList.remove("active");
    step.classList.remove("done");
  });

  if (stage === "profile") {
    stepProfile.classList.add("active");
  }
  if (stage === "generate") {
    stepProfile.classList.add("done");
    stepGenerate.classList.add("active");
  }
  if (stage === "review") {
    stepProfile.classList.add("done");
    stepGenerate.classList.add("done");
    stepReview.classList.add("active");
  }
  if (stage === "publish") {
    stepProfile.classList.add("done");
    stepGenerate.classList.add("done");
    stepReview.classList.add("done");
    stepPublish.classList.add("active");
  }
}

// Company Profile
function getProfileFromForm() {
  return Object.fromEntries(
    Object.entries(profileFields).map(([key, input]) => [key, input.value.trim()])
  );
}

function saveProfile() {
  const profile = getProfileFromForm();
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  currentCompanyProfile = profile;
  setStatus(profileStatus, "Company profile saved.");
  profileBadge.textContent = "Saved";
  profileBadge.classList.add("saved");
  showToast("Company profile saved locally.");
  setStep("generate");
}

function loadProfile() {
  const raw = localStorage.getItem(PROFILE_KEY);
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw);
    Object.entries(profileFields).forEach(([key, input]) => {
      input.value = parsed[key] || "";
    });
    currentCompanyProfile = parsed;
    if (parsed.companyName) {
      profileBadge.textContent = "Saved";
      profileBadge.classList.add("saved");
    }
  } catch (e) {
    console.error("Failed to parse profile", e);
  }
}

function clearProfile() {
  Object.values(profileFields).forEach(input => { input.value = ""; });
  localStorage.removeItem(PROFILE_KEY);
  currentCompanyProfile = null;
  profileBadge.textContent = "Setup";
  profileBadge.classList.remove("saved");
  setStatus(profileStatus, "Profile cleared.");
  showToast("Company profile cleared.");
}

profileForm.addEventListener("submit", (e) => {
  e.preventDefault();
  saveProfile();
});

clearProfileButton.addEventListener("click", clearProfile);

// Credentials
function getCredentialsFromForm() {
  return Object.fromEntries(
    Object.entries(fields).map(([key, input]) => [key, input.value.trim()])
  );
}

function saveCredentials() {
  localStorage.setItem(CRED_KEY, JSON.stringify(getCredentialsFromForm()));
  setStatus(publishStatus, "Credentials saved.");
  showToast("Credentials stored in local browser storage.");
}

function loadCredentials() {
  const raw = localStorage.getItem(CRED_KEY);
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw);
    Object.entries(fields).forEach(([key, input]) => {
      input.value = parsed[key] || "";
    });
  } catch (error) {
    console.error("Failed to parse saved credentials", error);
  }
}

function getSelectedPlatforms() {
  return Object.entries(platformCheckboxes)
    .filter(([, checkbox]) => checkbox.checked)
    .map(([platform]) => platform);
}

// Char counter
function updateCharCounter() {
  const length = finalPostInput.value.length;
  const ratio = Math.min((length / maxLength) * 100, 100);

  charCounter.textContent = `${length} / ${maxLength}`;
  counterProgress.style.width = `${ratio}%`;

  charCounter.classList.remove("warning", "danger");
  counterProgress.classList.remove("danger");

  if (length > maxLength) {
    charCounter.classList.add("danger");
    counterProgress.classList.add("danger");
  } else if (length > maxLength - 20) {
    charCounter.classList.add("warning");
  }

  generateImageButton.disabled = !finalPostInput.value.trim();
}

function updateImageStatus(text, isError = false, isLoading = false) {
  setStatus(imageStatus, text, isError, isLoading);
}

// Draft
function saveDraft() {
  const payload = { text: finalPostInput.value, maxLength };
  localStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
}

function loadDraft() {
  const raw = localStorage.getItem(DRAFT_KEY);
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw);
    finalPostInput.value = parsed.text || "";
    if (Number(parsed.maxLength)) {
      maxLength = Number(parsed.maxLength);
      document.getElementById("maxLength").value = String(maxLength);
    }
    updateCharCounter();
  } catch (error) {
    console.error("Failed to parse draft", error);
  }
}

function escapeHtml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Post Options
function renderOptionSkeleton() {
  postOptionsContainer.innerHTML = "";
  for (let i = 0; i < 3; i += 1) {
    const skeleton = document.createElement("div");
    skeleton.className = "skeleton";
    postOptionsContainer.appendChild(skeleton);
  }
}

function renderPostOptions(posts) {
  postOptionsContainer.innerHTML = "";

  posts.forEach((post, index) => {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "post-option";
    option.style.animationDelay = `${index * 0.08}s`;
    option.innerHTML = `
      <p>${escapeHtml(post)}</p>
      <div class="meta">
        <span>${post.length} chars</span>
        <span>Click to select</span>
      </div>
    `;

    option.addEventListener("click", () => {
      document.querySelectorAll(".post-option").forEach((el) => el.classList.remove("selected"));
      option.classList.add("selected");
      finalPostInput.value = post;
      updateCharCounter();
      saveDraft();
      setStep("review");
      generatePlatformPreviews();
    });

    postOptionsContainer.appendChild(option);
  });
}

// Platform Previews
function renderPlatformPreviews(previews) {
  platformPreviewsContainer.innerHTML = "";

  const platformMeta = {
    linkedin: { icon: "in", label: "LinkedIn", color: "#0077b5" },
    x: { icon: "X", label: "X / Twitter", color: "#0f1721" },
    facebook: { icon: "f", label: "Facebook", color: "#1877f2" },
    instagram: { icon: "IG", label: "Instagram", color: "#c13584" }
  };

  let hasContent = false;

  for (const [platform, text] of Object.entries(previews)) {
    if (!text) continue;
    hasContent = true;
    const meta = platformMeta[platform] || { icon: "?", label: platform, color: "#555" };

    const card = document.createElement("div");
    card.className = "preview-card";
    card.innerHTML = `
      <div class="preview-header">
        <span class="platform-icon" style="background:${meta.color}">${meta.icon}</span>
        <span class="preview-label">${meta.label}</span>
        <span class="preview-chars">${text.length} chars</span>
      </div>
      <div class="preview-body">${escapeHtml(text).replace(/\n/g, "<br>")}</div>
      <button class="btn ghost small preview-use" type="button">Use this version</button>
    `;

    card.querySelector(".preview-use").addEventListener("click", () => {
      finalPostInput.value = text;
      updateCharCounter();
      saveDraft();
      showToast(`${meta.label} version loaded into editor.`);
      window.scrollTo({ top: finalPostInput.offsetTop - 100, behavior: "smooth" });
    });

    platformPreviewsContainer.appendChild(card);
  }

  if (!hasContent) {
    platformPreviewsContainer.innerHTML = '<div class="preview-placeholder">No platform previews available</div>';
  }
}

function renderPreviewSkeleton() {
  platformPreviewsContainer.innerHTML = "";
  for (let i = 0; i < 4; i += 1) {
    const skeleton = document.createElement("div");
    skeleton.className = "skeleton preview-skeleton";
    platformPreviewsContainer.appendChild(skeleton);
  }
}

async function generatePlatformPreviews() {
  const postText = finalPostInput.value.trim();
  const openaiKey = fields.openaiKey.value.trim();

  if (!postText || !openaiKey) return;

  renderPreviewSkeleton();

  try {
    const response = await fetch("/api/platform-previews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        postText,
        companyProfile: currentCompanyProfile,
        openaiKey
      })
    });

    const data = await response.json();
    if (!response.ok || !data.ok) {
      throw new Error(data.error || "Preview generation failed");
    }

    renderPlatformPreviews(data.previews || {});
  } catch (error) {
    platformPreviewsContainer.innerHTML = `<div class="preview-placeholder">Preview generation failed: ${escapeHtml(error.message)}</div>`;
  }
}

// Generate Posts
async function generatePosts(event) {
  event.preventDefault();

  const payload = {
    openaiKey: fields.openaiKey.value.trim(),
    topic: document.getElementById("topic").value.trim(),
    campaignDetails: document.getElementById("campaignDetails").value.trim(),
    audience: currentCompanyProfile?.targetAudience || "",
    tone: document.getElementById("tone").value,
    goal: document.getElementById("goal").value,
    maxLength: Number(document.getElementById("maxLength").value) || 280,
    companyProfile: currentCompanyProfile
  };

  maxLength = payload.maxLength;
  saveDraft();

  if (!payload.openaiKey) {
    setStatus(generateStatus, "Please enter OpenAI API key first.", true);
    showToast("OpenAI key required for generation.");
    return;
  }

  if (!payload.topic) {
    setStatus(generateStatus, "Please enter a topic first.", true);
    return;
  }

  setStep("generate");
  setStatus(generateStatus, "Generating post variations...", false, true);
  renderOptionSkeleton();

  const submitButton = generateForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;

  try {
    const response = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    if (!response.ok || !data.ok) {
      throw new Error(data.error || "Failed to generate posts");
    }

    if (!data.posts || !data.posts.length) {
      throw new Error("No post options returned.");
    }

    // Internal review step
    setStatus(generateStatus, "Reviewing and improving posts...", false, true);

    const reviewResponse = await fetch("/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        posts: data.posts,
        companyProfile: currentCompanyProfile,
        tone: payload.tone,
        goal: payload.goal,
        openaiKey: payload.openaiKey
      })
    });

    const reviewData = await reviewResponse.json();
    const finalPosts = (reviewResponse.ok && reviewData.ok && reviewData.posts?.length)
      ? reviewData.posts
      : data.posts;

    renderPostOptions(finalPosts);
    finalPostInput.value = finalPosts[0];
    updateCharCounter();
    saveDraft();
    setStatus(generateStatus, `Generated ${finalPosts.length} refined options. Pick your best one.`);
    setStep("review");

    // Generate platform previews automatically
    generatePlatformPreviews();
  } catch (error) {
    postOptionsContainer.innerHTML = "";
    setStatus(generateStatus, error.message || "Generation failed.", true);
  } finally {
    submitButton.disabled = false;
  }
}

// Improve single post
async function improveCurrentPost() {
  const postText = finalPostInput.value.trim();
  const openaiKey = fields.openaiKey.value.trim();

  if (!postText) {
    showToast("Write or generate post text first.");
    return;
  }

  if (!openaiKey) {
    showToast("OpenAI API key required.");
    return;
  }

  improvePostButton.disabled = true;
  improvePostButton.textContent = "Improving...";

  try {
    const response = await fetch("/api/improve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        postText,
        companyProfile: currentCompanyProfile,
        tone: document.getElementById("tone").value,
        openaiKey
      })
    });

    const data = await response.json();
    if (!response.ok || !data.ok) {
      throw new Error(data.error || "Improve failed");
    }

    finalPostInput.value = data.improved;
    updateCharCounter();
    saveDraft();
    showToast("Post improved with AI.");
    generatePlatformPreviews();
  } catch (error) {
    showToast(error.message || "Improve failed.");
  } finally {
    improvePostButton.disabled = false;
    improvePostButton.textContent = "Improve with AI";
  }
}

// Publish Results
function renderPublishResults(results = []) {
  publishResults.innerHTML = "";

  const platformIcons = {
    x: "X",
    linkedin: "in",
    facebook: "f",
    threads: "@"
  };

  results.forEach((entry, index) => {
    const row = document.createElement("div");
    row.className = "result-row";
    row.style.animationDelay = `${index * 0.08}s`;

    const message = entry.ok ? "Published successfully" : entry.error || "Failed";

    row.innerHTML = `
      <div class="left">
        <span class="platform-icon">${platformIcons[entry.platform] || "?"}</span>
        <div>
          <span class="title">${entry.platform}</span>
          <span class="message">${escapeHtml(message)}</span>
        </div>
      </div>
      <span class="result-dot ${entry.ok ? "success" : "error"}"></span>
    `;

    publishResults.appendChild(row);
  });
}

async function publishAll() {
  const postText = finalPostInput.value.trim();
  const platforms = getSelectedPlatforms();
  const credentials = getCredentialsFromForm();

  if (!postText) {
    setStatus(publishStatus, "Enter or generate a post first.", true);
    return;
  }

  if (!platforms.length) {
    setStatus(publishStatus, "Select at least one platform.", true);
    return;
  }

  setStep("publish");
  setStatus(publishStatus, "Publishing to selected platforms...", false, true);
  publishResults.innerHTML = "";
  publishAllButton.disabled = true;

  try {
    const response = await fetch("/api/publish/all", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postText, platforms, credentials })
    });

    const data = await response.json();
    if (!response.ok || !data.ok) {
      throw new Error(data.error || "Publish failed");
    }

    renderPublishResults(data.results || []);

    const successCount = (data.results || []).filter(r => r.ok).length;
    const total = platforms.length;
    const allGood = successCount === total;

    setStatus(
      publishStatus,
      allGood
        ? `Published to all ${total} platform(s).`
        : `Published to ${successCount}/${total} platform(s). Check details below.`,
      !allGood
    );

    if (allGood) {
      showToast("All selected channels published successfully.");
    }
  } catch (error) {
    setStatus(publishStatus, error.message || "Publish failed.", true);
  } finally {
    publishAllButton.disabled = false;
  }
}

// Collapsible
function toggleCredentials() {
  credentialsToggle.classList.toggle("open");
  credentialsContent.classList.toggle("open");
}

// Copy / Clear
async function copyPost() {
  const value = finalPostInput.value.trim();
  if (!value) {
    showToast("No text available to copy.");
    return;
  }
  try {
    await navigator.clipboard.writeText(value);
    showToast("Post copied to clipboard.");
  } catch (error) {
    showToast("Copy failed in this browser context.");
  }
}

function clearPost() {
  finalPostInput.value = "";
  updateCharCounter();
  saveDraft();
  platformPreviewsContainer.innerHTML = '<div class="preview-placeholder">Generate a post to see platform-specific previews</div>';
  showToast("Editor cleared.");
}

// Reveal animation
function setupRevealAnimation() {
  const targets = document.querySelectorAll("[data-reveal]");
  if (!("IntersectionObserver" in window)) {
    targets.forEach((target) => target.classList.add("visible"));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08 }
  );
  targets.forEach((target) => observer.observe(target));
}

// Generate button state
function updateGenerateButton() {
  const hasKey = fields.openaiKey.value.trim();
  generateButton.disabled = !hasKey;
  generateButton.classList.toggle("disabled", !hasKey);
  if (!hasKey) {
    generateStatus.textContent = "Enter OpenAI API key to enable.";
    generateStatus.classList.add("error");
  } else {
    generateStatus.classList.remove("error");
  }
}

// Image generation
async function generatePoster() {
  const postText = finalPostInput.value.trim();
  if (!postText) {
    showToast("Write or generate post text first.");
    return;
  }

  generateImageButton.disabled = true;
  updateImageStatus("Generating AI poster...", false, true);
  imagePreview.innerHTML = "";

  try {
    const payload = {
      openaiKey: fields.openaiKey.value.trim(),
      postText
    };
    const response = await fetch("/api/generate-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    if (!response.ok || !data.ok) {
      throw new Error(data.error || "Image generation failed");
    }

    const img = document.createElement("img");
    img.src = data.image;
    img.alt = "AI Generated Poster";
    imagePreview.appendChild(img);
    updateImageStatus("Poster generated! Ready for publish.", false, false);
    showToast("Poster image ready!");

    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}");
    draft.image = data.image;
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch (error) {
    imagePreview.innerHTML = "";
    updateImageStatus(error.message, true);
    showToast(error.message);
  } finally {
    generateImageButton.disabled = false;
  }
}

// Event Listeners
document.getElementById("maxLength").addEventListener("input", (event) => {
  maxLength = Number(event.target.value) || 280;
  updateCharCounter();
  saveDraft();
});

finalPostInput.addEventListener("input", () => {
  updateCharCounter();
});

fields.openaiKey.addEventListener("input", updateGenerateButton);

generateImageButton.addEventListener("click", generatePoster);
generateForm.addEventListener("submit", generatePosts);
saveCredentialsButton.addEventListener("click", saveCredentials);
publishAllButton.addEventListener("click", publishAll);
credentialsToggle.addEventListener("click", toggleCredentials);
copyPostButton.addEventListener("click", copyPost);
clearPostButton.addEventListener("click", clearPost);
improvePostButton.addEventListener("click", improveCurrentPost);

// Init
loadProfile();
loadCredentials();
loadDraft();
updateGenerateButton();
updateCharCounter();
setupRevealAnimation();

// Set initial step based on profile state
if (currentCompanyProfile?.companyName) {
  setStep("generate");
} else {
  setStep("profile");
}
