const pdfParse = require('pdf-parse');
const { pdfToPng } = require('pdf-to-png-converter');
const Tesseract = require('tesseract.js');

/**
 * Extracts text from a PDF Buffer.
 * If any page has fewer than 100 characters, it falls back to Tesseract OCR.
 * 
 * @param {Buffer} pdfBuffer - The uploaded PDF file buffer
 * @param {string} documentName - Name of the document (for logging)
 * @returns {Promise<{text: string, pageCount: number, ocrPerformed: boolean, pageDetails: Array}>}
 */
async function extractText(pdfBuffer, documentName = 'Document') {
  console.log(`[PDF] Extracting text from ${documentName}...`);
  
  const pageTexts = [];
  
  // Custom pagerender to capture text page-by-page
  const renderPageText = async (pageData) => {
    const textContent = await pageData.getTextContent();
    let lastY, text = '';
    for (const item of textContent.items) {
      if (lastY === item.transform[5] || !lastY) {
        text += item.str;
      } else {
        text += '\n' + item.str;
      }
      lastY = item.transform[5];
    }
    // Store text indexed by 0-based pageIndex
    pageTexts[pageData.pageIndex] = text;
    return text;
  };

  const parsed = await pdfParse(pdfBuffer, { pagerender: renderPageText });
  const totalPages = parsed.numpages;
  
  let ocrPerformed = false;
  const pageDetails = [];

  // Iterate over each page to check text density
  for (let i = 0; i < totalPages; i++) {
    const textContent = pageTexts[i] || '';
    const charCount = textContent.trim().length;
    
    if (charCount < 100) {
      console.log(`[OCR] Page ${i + 1} of ${documentName} has low text density (${charCount} chars). Fallback to Tesseract OCR...`);
      try {
        // Render this single page to a PNG buffer
        const pngResult = await pdfToPng(pdfBuffer, {
          pagesToProcess: [i + 1],
          viewportScale: 2.0 // Scale up for better OCR accuracy
        });
        
        if (pngResult && pngResult.length > 0) {
          const pngBuffer = pngResult[0].content;
          
          // Execute OCR via Tesseract.js
          const worker = await Tesseract.createWorker('eng');
          const { data: { text } } = await worker.recognize(pngBuffer);
          await worker.terminate();
          
          const cleanText = text.trim();
          pageTexts[i] = cleanText;
          ocrPerformed = true;
          pageDetails.push({ page: i + 1, method: 'OCR', length: cleanText.length });
          console.log(`[OCR] Page ${i + 1} processed successfully (${cleanText.length} chars).`);
        } else {
          pageDetails.push({ page: i + 1, method: 'text (render failed)', length: charCount });
        }
      } catch (ocrErr) {
        console.error(`[OCR] Error on Page ${i + 1}:`, ocrErr);
        pageDetails.push({ page: i + 1, method: 'text (OCR error)', length: charCount });
      }
    } else {
      pageDetails.push({ page: i + 1, method: 'text', length: charCount });
    }
  }

  // Combine page texts with clear demarcation lines for the AI model context
  const combinedText = pageTexts
    .map((text, idx) => `=== PAGE ${idx + 1} ===\n${text}`)
    .join('\n\n');

  return {
    text: combinedText,
    pageCount: totalPages,
    ocrPerformed: ocrPerformed,
    pageDetails: pageDetails
  };
}

module.exports = {
  extractText
};
