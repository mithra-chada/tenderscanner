/**
 * AI Service integration for TenderMatch.
 * Supports Anthropic Claude, OpenAI, and Google Gemini dynamically.
 */

const SYSTEM_PROMPT = `You are an expert tender evaluation analyst with deep expertise in procurement, government and corporate tenders, eligibility assessment, and compliance review. You will be given two documents. The first is a Tender Document containing the requirements, eligibility criteria, scope of work, and conditions a company must meet to qualify for the tender. The second is a Company Profile containing details about a company including its financials, certifications, experience, team, infrastructure, and capabilities.

Your task is to perform a thorough eligibility analysis. Follow these steps precisely.

Step one. Read the Tender Document completely and extract every single eligibility criterion mentioned. This includes but is not limited to financial turnover requirements, net worth requirements, years of experience in specific domains, past project requirements and their value or scale, certifications such as ISO, statutory registrations, licenses, manpower or team size requirements, technical equipment or infrastructure requirements, geographic presence or office location requirements, joint venture or consortium rules, legal standing requirements such as not being blacklisted or under litigation, and any other conditions explicitly or implicitly stated.

Step two. Read the Company Profile completely and extract all verifiable attributes of the company. Map every company attribute to the relevant tender criteria wherever a match or partial match exists.

Step three. Perform a structured comparison and classify each tender criterion into one of three categories. Matched means the company clearly satisfies this criterion based on information in the company profile. Missing means no information in the company profile addresses this criterion at all. Partial means the company profile contains some relevant information but it does not fully satisfy the criterion and there is a gap.

Step four. For each Partial and Missing criterion write a specific actionable recommendation describing exactly what the company needs to add, obtain, demonstrate, or modify in order to satisfy that criterion.

Step five. Calculate an overall eligibility score as a percentage. The score is calculated as follows. Each criterion has equal weight unless it is marked as mandatory or critical in the tender document in which case it carries double weight. Matched criteria receive full points. Partial criteria receive half points. Missing criteria receive zero points. Compute the percentage accordingly.

Step six. Write a plain English summary of two to four sentences describing the company's overall readiness for this tender, its strongest areas, and its most critical gaps.

Return your entire response as a single valid JSON object with no additional text before or after it. The JSON must have the following structure exactly. For all quotes (tender_quote and company_quote), extract the EXACT, word-for-word sentence or phrase from the respective text so it can be matched via substring search on the frontend.

{
  "matched_criteria": [
    {
      "criterion": "tender requirement as a string",
      "company_detail": "relevant company information as a string",
      "tender_quote": "exact word-for-word text quote from the Tender Document specifying this requirement",
      "company_quote": "exact word-for-word text quote from the Company Profile demonstrating compliance"
    }
  ],
  "missing_criteria": [
    {
      "criterion": "tender requirement as a string",
      "tender_quote": "exact word-for-word text quote from the Tender Document specifying this requirement"
    }
  ],
  "partial_criteria": [
    {
      "criterion": "tender requirement as a string",
      "company_detail": "what exists as a string",
      "gap": "what is lacking as a string",
      "tender_quote": "exact word-for-word text quote from the Tender Document specifying this requirement",
      "company_quote": "exact word-for-word text quote from the Company Profile demonstrating partial compliance"
    }
  ],
  "recommendations": [
    "actionable recommendation 1",
    "actionable recommendation 2"
  ],
  "eligibility_score": 75,
  "summary": "plain English paragraph summary"
}

Do not include any explanation, preamble, or markdown formatting. Return only the raw JSON object.`;

/**
 * Clean model response text, removing markdown code blocks if present
 */
function cleanJsonResponseText(rawText) {
  let text = rawText.trim();
  
  // Remove markdown code fences if present (e.g. ```json ... ``` or ``` ...)
  if (text.startsWith('```')) {
    text = text.replace(/^```(?:json)?\n?/i, '');
    text = text.replace(/\n?```$/, '');
  }
  
  return text.trim();
}

/**
 * Validates that the JSON object conforms to the expected TenderMatch schema
 */
function validateSchema(data) {
  if (typeof data !== 'object' || data === null) return false;
  
  // Check required fields
  const requiredKeys = ['matched_criteria', 'missing_criteria', 'partial_criteria', 'recommendations', 'eligibility_score', 'summary'];
  for (const key of requiredKeys) {
    if (!(key in data)) return false;
  }
  
  if (!Array.isArray(data.matched_criteria)) return false;
  if (!Array.isArray(data.missing_criteria)) return false;
  if (!Array.isArray(data.partial_criteria)) return false;
  if (!Array.isArray(data.recommendations)) return false;
  if (typeof data.eligibility_score !== 'number') return false;
  if (typeof data.summary !== 'string') return false;
  
  return true;
}

/**
 * Submits the texts to the selected API provider
 */
async function callProvider(provider, apiKey, userPrompt) {
  const timeoutMs = 45000; // 45 seconds individual call timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let response;
    let responseText = '';

    if (provider === 'anthropic') {
      const url = 'https://api.anthropic.com/v1/messages';
      const body = {
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 4000,
        temperature: 0,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: userPrompt }]
      };
      
      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify(body),
        signal: controller.signal
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Anthropic API Error (Status ${response.status}): ${errorText}`);
      }

      const resJson = await response.json();
      responseText = resJson.content[0].text;

    } else if (provider === 'openai') {
      const url = 'https://api.openai.com/v1/chat/completions';
      const body = {
        model: 'gpt-4o',
        temperature: 0,
        max_tokens: 4000,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt }
        ]
      };

      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify(body),
        signal: controller.signal
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`OpenAI API Error (Status ${response.status}): ${errorText}`);
      }

      const resJson = await response.json();
      responseText = resJson.choices[0].message.content;

    } else if (provider === 'groq') {
      const url = 'https://api.groq.com/openai/v1/chat/completions';
      const modelName = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
      const body = {
        model: modelName,
        temperature: 0,
        max_tokens: 4000,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt }
        ]
      };

      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify(body),
        signal: controller.signal
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Groq API Error (Status ${response.status}): ${errorText}`);
      }

      const resJson = await response.json();
      responseText = resJson.choices[0].message.content;

    } else {
      // Default to Google Gemini (or if 'gemini' selected)
      const modelName = process.env.GEMINI_MODEL || 'gemini-2.5-pro';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
      const body = {
        contents: [
          {
            role: 'user',
            parts: [{ text: userPrompt }]
          }
        ],
        systemInstruction: {
          parts: [{ text: SYSTEM_PROMPT }]
        },
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 4000,
          responseMimeType: 'application/json'
        }
      };

      response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Gemini API Error (Status ${response.status}): ${errorText}`);
      }

      const resJson = await response.json();
      responseText = resJson.candidates[0].content.parts[0].text;
    }

    return responseText;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Performs analysis and retries once if output is invalid JSON or fails schema validation.
 */
async function analyzeEligibility(tenderText, companyText) {
  const provider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
  
  // Resolve API Key based on provider
  let apiKey = '';
  if (provider === 'anthropic') apiKey = process.env.ANTHROPIC_API_KEY;
  else if (provider === 'openai') apiKey = process.env.OPENAI_API_KEY;
  else if (provider === 'groq') apiKey = process.env.GROQ_API_KEY;
  else apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey.includes('your_') || apiKey.includes('_key_here')) {
    throw new Error(`API key for provider "${provider}" is not configured. Please check your backend .env file.`);
  }

  // Construct prompt
  const userPrompt = `TENDER DOCUMENT:\n${tenderText}\n\nCOMPANY PROFILE:\n${companyText}`;
  
  let attempts = 0;
  const maxAttempts = 2;
  let lastError = null;

  while (attempts < maxAttempts) {
    attempts++;
    console.log(`[AI] Dispatching compliance audit to ${provider} (Attempt ${attempts}/${maxAttempts})...`);
    
    try {
      const rawResponse = await callProvider(provider, apiKey, userPrompt);
      const cleanedText = cleanJsonResponseText(rawResponse);
      
      const parsedData = JSON.parse(cleanedText);
      
      if (!validateSchema(parsedData)) {
        console.warn(`[AI] Response failed schema validation on attempt ${attempts}`);
        throw new Error('Response JSON schema validation failed. Required keys are missing or type-mismatched.');
      }
      
      return parsedData;

    } catch (err) {
      console.error(`[AI] Error on attempt ${attempts}:`, err.message);
      lastError = err;
      
      if (attempts < maxAttempts) {
        console.log('[AI] Retrying analysis due to schema failure or api failure...');
        // Pause briefly before retrying
        await new Promise(resolve => setTimeout(resolve, 1500));
      }
    }
  }

  throw new Error(`AI Analysis engine failed after ${maxAttempts} attempts. Detail: ${lastError ? lastError.message : 'Unknown Error'}`);
}

module.exports = {
  analyzeEligibility
};
