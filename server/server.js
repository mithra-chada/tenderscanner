require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const pdfProcessor = require('./pdfProcessor');
const aiService = require('./aiService');
const reportGenerator = require('./reportGenerator');

const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS for frontend integration
app.use(cors());
app.use(express.json());

// Basic Rate Limiter - 10 requests per IP per hour for the analysis endpoint
const analyzeRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10,
  message: {
    error: 'Too many analysis requests from this IP. Please try again after an hour.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Multer Storage Configuration (In-Memory Processing only, no local files stored)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024 // 20 MB file size limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      return cb(new Error('Only PDF documents are allowed.'));
    }
    cb(null, true);
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'UP', timestamp: new Date() });
});

// Analyze endpoint
app.post(
  '/api/analyze',
  analyzeRateLimiter,
  upload.fields([
    { name: 'tender', maxCount: 1 },
    { name: 'profile', maxCount: 1 }
  ]),
  async (req, res, next) => {
    try {
      if (!req.files || !req.files['tender'] || !req.files['profile']) {
        return res.status(400).json({ error: 'Both Tender Document and Company Profile PDFs must be uploaded.' });
      }

      const tenderFile = req.files['tender'][0];
      const profileFile = req.files['profile'][0];

      console.log(`Processing tender file: ${tenderFile.originalname} (${tenderFile.size} bytes)`);
      console.log(`Processing profile file: ${profileFile.originalname} (${profileFile.size} bytes)`);

      // Step 1: Text extraction (with OCR fallback)
      let tenderTextResult, profileTextResult;

      try {
        tenderTextResult = await pdfProcessor.extractText(tenderFile.buffer, 'Tender Document');
      } catch (err) {
        console.error('Tender parsing error:', err);
        return res.status(400).json({ error: `Failed to extract text from Tender Document: ${err.message}. Please ensure it is a readable PDF.` });
      }

      try {
        profileTextResult = await pdfProcessor.extractText(profileFile.buffer, 'Company Profile');
      } catch (err) {
        console.error('Profile parsing error:', err);
        return res.status(400).json({ error: `Failed to extract text from Company Profile: ${err.message}. Please ensure it is a readable PDF.` });
      }

      // Step 2: AI Analysis
      console.log('Sending extracted texts to AI analysis engine...');
      const analysisResult = await aiService.analyzeEligibility(
        tenderTextResult.text,
        profileTextResult.text
      );

      // Add file metadata and raw extracted texts to results
      const responsePayload = {
        ...analysisResult,
        tenderText: tenderTextResult.text,
        profileText: profileTextResult.text,
        metadata: {
          tender: {
            name: tenderFile.originalname,
            size: tenderFile.size,
            pageCount: tenderTextResult.pageCount,
            ocrPerformed: tenderTextResult.ocrPerformed
          },
          profile: {
            name: profileFile.originalname,
            size: profileFile.size,
            pageCount: profileTextResult.pageCount,
            ocrPerformed: profileTextResult.ocrPerformed
          },
          timestamp: new Date().toISOString()
        }
      };

      console.log('Analysis completed successfully!');
      return res.status(200).json(responsePayload);

    } catch (error) {
      console.error('Server analyze error:', error);
      next(error);
    }
  }
);

// Report download endpoint
app.post('/api/export', async (req, res, next) => {
  try {
    const analysisData = req.body;
    if (!analysisData || !analysisData.eligibility_score === undefined) {
      return res.status(400).json({ error: 'Invalid analysis data for PDF export.' });
    }

    console.log('Generating PDF compliance report...');
    const pdfBuffer = await reportGenerator.generatePdfReport(analysisData);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=TenderMatch_Compliance_Report.pdf');
    return res.send(pdfBuffer);
  } catch (error) {
    console.error('PDF generation error:', error);
    next(error);
  }
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err);
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File size exceeds the 20MB limit. Please upload a smaller PDF.' });
    }
    return res.status(400).json({ error: `Upload error: ${err.message}` });
  }
  return res.status(500).json({ error: err.message || 'An unexpected error occurred during processing.' });
});

// Nodemon reload trigger for Groq integration
app.listen(PORT, () => {
  console.log(`TenderMatch backend listening on port ${PORT}`);
  console.log(`Active AI Provider configured: ${process.env.AI_PROVIDER || 'gemini'}`);
});
