# TenderMatch Enterprise Compliance Suite

An AI-driven compliance assessment platform that analyzes **Tender Documents** and **Company Profiles**, scores eligibility, highlights gaps (matched, missing, or partial criteria), and exports professional PDF audit reports.

---

## 🏗️ Architecture & Tech Stack

### Frontend (`/client`)
- **Vite + React.js + TypeScript** SPA.
- **Tailwind CSS v4** styling framework (compiled natively without a heavy JavaScript layer).
- **Lucide React** for premium typography-matched iconography.
- Glassmorphic glowing dark mode theme.
- Client-side page count verification with binary array stream reading.

### Backend (`/server`)
- **Node.js + Express.js** REST server.
- **Multer** for completely in-memory file buffers (files are never saved to disk, ensuring data sovereignty).
- **PDF-parse** for fast raw text and structural metadata extraction.
- **Tesseract.js** OCR fallback engine for scanned or image-only PDF pages.
- Multi-provider AI Routing layer supporting **Anthropic Claude**, **Google Gemini**, and **OpenAI GPT-4**.
- Automated AI JSON format correction & schema retry layer.
- **PDFKit** custom layout engine for styled vector PDF export.

---

## ⚙️ Configuration

1. Locate the file `/server/.env` (or copy from `/server/.env.example`).
2. Set the desired `AI_PROVIDER` (supports `gemini`, `anthropic`, or `openai`).
3. Place your corresponding API key in the appropriate field:

```env
# AI Provider Configuration
# Supported values: anthropic, gemini, openai
AI_PROVIDER=gemini

# Provider API Keys
ANTHROPIC_API_KEY=your_anthropic_api_key_here
GEMINI_API_KEY=your_gemini_api_key_here
OPENAI_API_KEY=your_openai_api_key_here
```

---

## 🚀 Running the Platform Locally

Ensure you have **Node.js (v18+)** installed.

### 1. Installation
To install all dependencies for the root, frontend, and backend folders in one command, run:
```bash
npm run install:all
```

### 2. Run Development Server
To spin up both the Vite React dev server and the Express backend concurrently:
```bash
npm run dev
```
- Frontend will open at `http://localhost:5173`.
- Backend will run at `http://localhost:5000`.
- Vite is pre-configured to proxy `/api` calls directly to the Express server to prevent CORS issues.

### 3. Production Build Validation
To compile and build the client bundle:
```bash
npm run build
```

---

## 🔍 Key Feature Highlights

### 📑 Drag-and-Drop Verification
Upload zones display instant visual feedback of file name, sizes, and page counts (extracted on-the-fly client-side).

### ⏳ Stage-by-Stage Process Monitoring
During analysis, the frontend cycles through visual compliance evaluation stages, showing exactly which step the system is executing.

### 📊 Compliance Ring & Gap Matrix
Results are sorted into **Matched**, **Partial**, and **Missing** tabs. Actionable recommendations are automatically compiled in the side guide.

### 💾 Safe Local PDF Exports
Clicking **Export PDF Report** triggers direct browser download of a clean vector PDF report built on-the-fly via PDFKit.
