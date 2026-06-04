const PDFDocument = require('pdfkit');

/**
 * Generates a beautiful compliance PDF report using pdfkit.
 * Returns a Promise that resolves to a PDF Buffer.
 * 
 * @param {Object} data - Analysis data returned from the AI engine and server metadata
 * @returns {Promise<Buffer>}
 */
function generatePdfReport(data) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      const buffers = [];
      
      doc.on('data', (chunk) => buffers.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', (err) => reject(err));

      // Color Palette definition
      const colors = {
        primary: '#0F172A',   // slate-900
        secondary: '#475569', // slate-600
        lightBg: '#F8FAFC',    // slate-50
        border: '#E2E8F0',     // slate-200
        green: '#15803D',      // green-700
        greenBg: '#F0FDF4',    // green-50
        red: '#B91C1C',        // red-700
        redBg: '#FEF2F2',      // red-50
        amber: '#B45309',      // amber-700
        amberBg: '#FFFBEB'     // amber-50
      };

      // Header Bar
      doc.rect(0, 0, doc.page.width, 12).fill(colors.primary);
      doc.moveDown(2);

      // Document Title
      doc.font('Helvetica-Bold').fontSize(24).fillColor(colors.primary).text('TenderMatch', { continued: true });
      doc.font('Helvetica').fontSize(24).fillColor(colors.secondary).text(' | Compliance Audit');
      
      doc.fontSize(10).fillColor(colors.secondary).text(`Date of Analysis: ${new Date().toLocaleDateString()}`, { align: 'right' });
      doc.moveDown(1.5);
      
      // Horizontal Rule
      doc.moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y).strokeColor(colors.border).lineWidth(1).stroke();
      doc.moveDown(1.5);

      // Metadata Table and Score Panel
      const tableTop = doc.y;
      
      // Left Panel: Document Metadata
      doc.font('Helvetica-Bold').fontSize(12).fillColor(colors.primary).text('Audit Files Details:', 50, tableTop);
      doc.fontSize(9).fillColor(colors.secondary);
      
      doc.moveDown(0.5);
      const tenderName = data.metadata?.tender?.name || 'Tender Document';
      const profileName = data.metadata?.profile?.name || 'Company Profile';
      
      doc.font('Helvetica-Bold').fillColor(colors.primary).text('Tender PDF: ', { continued: true })
         .font('Helvetica').fillColor(colors.secondary).text(tenderName);
      doc.moveDown(0.3);
      doc.font('Helvetica-Bold').fillColor(colors.primary).text('Company PDF: ', { continued: true })
         .font('Helvetica').fillColor(colors.secondary).text(profileName);
      
      if (data.metadata?.tender?.pageCount) {
        doc.moveDown(0.3);
        doc.font('Helvetica-Bold').fillColor(colors.primary).text('Document Size: ', { continued: true })
           .font('Helvetica').fillColor(colors.secondary)
           .text(`${data.metadata.tender.pageCount} tender pages / ${data.metadata.profile?.pageCount || '?'} profile pages`);
      }

      // Right Panel: Eligibility Score Badge
      const score = Math.round(data.eligibility_score || 0);
      let scoreColor = colors.red;
      let scoreBg = colors.redBg;
      
      if (score >= 75) {
        scoreColor = colors.green;
        scoreBg = colors.greenBg;
      } else if (score >= 40) {
        scoreColor = colors.amber;
        scoreBg = colors.amberBg;
      }

      // Draw score background box on the right
      const rightPanelX = doc.page.width - 190;
      doc.rect(rightPanelX, tableTop, 140, 75).fill(scoreBg);
      doc.rect(rightPanelX, tableTop, 140, 75).strokeColor(scoreColor).lineWidth(1.5).stroke();
      
      // Draw score inside
      doc.fillColor(scoreColor).font('Helvetica-Bold').fontSize(26).text(`${score}%`, rightPanelX, tableTop + 15, { width: 140, align: 'center' });
      doc.fillColor(colors.secondary).font('Helvetica-Bold').fontSize(9).text('ELIGIBILITY SCORE', rightPanelX, tableTop + 48, { width: 140, align: 'center' });

      // Reset coordinates below table
      doc.y = tableTop + 95;
      doc.x = 50;

      // Section: Plain English Summary
      doc.rect(50, doc.y, doc.page.width - 100, 65).fill(colors.lightBg);
      doc.rect(50, doc.y, doc.page.width - 100, 65).strokeColor(colors.border).lineWidth(1).stroke();
      
      doc.fillColor(colors.primary).font('Helvetica-Bold').fontSize(11).text('Executive Summary', 65, doc.y + 10);
      doc.fillColor(colors.secondary).font('Helvetica-Oblique').fontSize(9.5).text(data.summary || 'No summary available.', 65, doc.y + 25, {
        width: doc.page.width - 130,
        lineGap: 3
      });

      doc.y = doc.y + 75;
      doc.x = 50;

      // Section: Actionable Recommendations
      if (data.recommendations && data.recommendations.length > 0) {
        doc.font('Helvetica-Bold').fontSize(13).fillColor(colors.primary).text('Actionable Recommendations to Improve Score:');
        doc.moveDown(0.5);
        
        data.recommendations.forEach((rec) => {
          const originalY = doc.y;
          // Bullet point character
          doc.fillColor(colors.amber).font('Helvetica-Bold').text('•', 55, originalY);
          // Recommendation text
          doc.fillColor(colors.primary).font('Helvetica').fontSize(9.5).text(rec, 70, originalY, {
            width: doc.page.width - 120,
            lineGap: 2
          });
          doc.moveDown(0.4);
        });
        doc.moveDown(1);
      }

      // Check height before rendering criteria list to prevent orphaned page breaks
      if (doc.y > doc.page.height - 150) {
        doc.addPage();
      }

      // Helper function to render compliance sections
      const renderCriteriaSection = (title, items, color, bg) => {
        if (!items || items.length === 0) return;
        
        if (doc.y > doc.page.height - 120) {
          doc.addPage();
        }

        // Section Title
        doc.font('Helvetica-Bold').fontSize(13).fillColor(colors.primary).text(title);
        doc.moveDown(0.5);

        items.forEach((item) => {
          // Calculate needed space (approximate)
          const textHeightEstimate = 40 + (item.criterion?.length || 0) * 0.15;
          if (doc.y > doc.page.height - textHeightEstimate) {
            doc.addPage();
          }

          const currentY = doc.y;
          const boxWidth = doc.page.width - 100;
          
          // Draw card background
          doc.rect(50, currentY, boxWidth, 1).fill(colors.border); // Top line
          doc.moveDown(0.4);
          
          // Requirement
          doc.font('Helvetica-Bold').fontSize(9.5).fillColor(colors.primary).text('Requirement: ', 60, doc.y, { continued: true });
          doc.font('Helvetica').fillColor(colors.primary).text(item.criterion);
          doc.moveDown(0.3);

          if (item.company_detail) {
            doc.font('Helvetica-Bold').fontSize(9.5).fillColor(color).text('Company Detail: ', 60, doc.y, { continued: true });
            doc.font('Helvetica').fillColor(colors.secondary).text(item.company_detail);
            doc.moveDown(0.3);
          }

          if (item.gap) {
            doc.font('Helvetica-Bold').fontSize(9.5).fillColor(colors.red).text('Detected Gap: ', 60, doc.y, { continued: true });
            doc.font('Helvetica').fillColor(colors.secondary).text(item.gap);
            doc.moveDown(0.3);
          }

          doc.moveDown(0.5);
        });
        
        doc.moveDown(1.5);
      };

      // 1. Matched Criteria Section
      renderCriteriaSection('Matched Requirements (Fully Compliant)', data.matched_criteria, colors.green, colors.greenBg);

      // 2. Partial Matches Section
      renderCriteriaSection('Partial Matches (Needs Revision)', data.partial_criteria, colors.amber, colors.amberBg);

      // 3. Missing Criteria Section
      renderCriteriaSection('Missing Requirements (Non-Compliant)', data.missing_criteria, colors.red, colors.redBg);

      // Add page numbers in footer across all pages
      const pages = doc.bufferedPageRange();
      for (let i = 0; i < pages.count; i++) {
        doc.switchToPage(i);
        
        // Draw bottom footer
        doc.fontSize(8).fillColor(colors.secondary).text(
          `Page ${i + 1} of ${pages.count}  |  Generated by TenderMatch Compliance platform`,
          50,
          doc.page.height - 35,
          { align: 'center', width: doc.page.width - 100 }
        );
      }

      // Finish document
      doc.end();

    } catch (error) {
      reject(error);
    }
  });
}

module.exports = {
  generatePdfReport
};
