# Social Agent Fix & UI/UX Improvement TODO

## Status Legend
- [ ] **Pending**
- [x] **Completed**

## Step 1: Backend Fixes (server.js)
- [x] Update package.json: add node-fetch dependency
- [x] execute_command: `npm install node-fetch@2`
- [x] Fix OpenAI integration in server.js (/api/generate): correct endpoint, messages, model
- [x] Add /api/config endpoint
- [x] Accept & validate openaiKey from client payload
- [x] Publishing API error handling

## Step 2: UI/UX for API Key (Frontend)
- [x] public/index.html: Add OpenAI key input field & save button (in credentials section)
- [x] public/style.css: Style new key input
- [x] public/app.js: localStorage load/save key, include in API payloads, validation/disable if missing

## Step 3: Project Setup Files
- [x] Create .env.example
- [x] Update README.md: mention browser key input
- [x] Update run-local.bat: add npm install
- [x] Update package.json scripts

## Step 4: Testing & Completion
- [x] execute_command: `npm start` & test generate with key
- [x] Verify full flow (generate -> review -> publish)
- [x] attempt_completion

## Image Poster Generation Feature
- [x] Update server.js: add /api/generate-image (DALL-E 3)
- [x] public/index.html: add image preview & button
- [x] public/app.js: image gen logic, preview, pass to publish
- [x] style.css & README updates

## Company Profile & Platform-Specific Generation (New)
- [x] Add company profile form (name, industry, audience, tone, products, USP)
- [x] Company profile saves/loads from localStorage
- [x] Enhanced prompt builder uses company profile context
- [x] Internal review/improvement step after generation (/api/review)
- [x] Single post improvement with AI (/api/improve)
- [x] Platform-specific preview generation (/api/platform-previews)
- [x] Preview cards for LinkedIn, X, Facebook, Instagram formats
- [x] "Use this version" button on each preview to load into editor
- [x] Auto-generate platform previews after post selection
- [x] 4-step stepper: Profile -> Generate -> Review -> Publish
- [x] Campaign details field for richer context
- [x] node-fetch moved to production dependencies
- [x] Server starts and runs correctly

**All steps complete. App ready for use.**
