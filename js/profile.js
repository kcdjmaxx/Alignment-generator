// profile.js — LLM-powered profile synthesis from alignment interview answers

/**
 * Format all answers across domains into a readable prompt-ready string.
 * @param {Object} allAnswers - keyed by domain ID, each value is array of {question, answer, isFollowUp}
 * @param {Array} domains - DOMAINS array from questions.js
 * @returns {string} formatted Q&A grouped by domain
 */
export function formatAnswersForPrompt(allAnswers, domains) {
  const sections = [];

  for (const domain of domains) {
    const answers = allAnswers[domain.id];
    if (!answers || answers.length === 0) continue;

    const lines = [`## ${domain.name}`];
    for (const entry of answers) {
      const prefix = entry.isFollowUp ? 'Q (follow-up)' : 'Q';
      lines.push(`${prefix}: ${entry.question}`);
      lines.push(`A: ${entry.answer}`);
      lines.push('');
    }
    sections.push(lines.join('\n'));
  }

  return sections.join('\n');
}

/**
 * Generate 1-3 follow-up questions that probe tensions and edge cases in a domain's answers.
 * @param {Array} domainAnswers - array of {question, answer} for one domain
 * @param {Object} domainInfo - {id, name, description}
 * @param {Object} client - LLM client from llm.js with .chat(messages, options)
 * @returns {Promise<Array>} array of {question, context} objects
 */
export async function generateFollowUps(domainAnswers, domainInfo, client) {
  const formattedQA = domainAnswers
    .map(a => `Q: ${a.question}\nA: ${a.answer}`)
    .join('\n\n');

  const systemPrompt = `You are conducting a deep alignment interview. Based on these answers about ${domainInfo.name}, generate 1-3 follow-up questions that probe tensions, contradictions, unexamined assumptions, or edge cases in the person's responses. Each question should push past surface-level answers toward the person's actual operating values rather than their aspirational ones.

Focus on:
- Places where two answers seem to pull in different directions
- Confident claims that haven't been stress-tested against hard tradeoffs
- Assumptions the person treats as obvious that actually reflect a specific worldview
- Gaps between stated values and the practical implications of other answers

Return ONLY a JSON array of objects with "question" and "context" fields. The "context" field briefly explains what tension or gap you're probing. Example:
[
  {
    "question": "You said you value radical honesty, but also mentioned protecting people's feelings in feedback. When those collide, which wins?",
    "context": "Tension between stated preference for directness and expressed empathy concern"
  }
]`;

  const result = await client.chat([
    { role: 'system', content: systemPrompt },
    { role: 'user', content: `Here are the interview answers for the "${domainInfo.name}" domain:\n\n${formattedQA}` }
  ], { temperature: 0.7 });

  return parseFollowUpResponse(result.content);
}

/**
 * Parse the LLM response for follow-up questions, with fallback extraction.
 */
function parseFollowUpResponse(text) {
  // Try direct JSON parse first
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].question) {
      return parsed;
    }
  } catch {
    // not raw JSON, try extraction
  }

  // Try to find a JSON array in the response (common with markdown-wrapped responses)
  const jsonMatch = text.match(/\[[\s\S]*?\]/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]);
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].question) {
        return parsed;
      }
    } catch {
      // extraction failed
    }
  }

  // Fallback: extract question-like lines from text
  const questions = [];
  const lines = text.split('\n');
  for (const line of lines) {
    const trimmed = line.replace(/^[\d.\-*]+\s*/, '').trim();
    if (trimmed.endsWith('?') && trimmed.length > 20) {
      questions.push({ question: trimmed, context: 'Extracted from unstructured response' });
    }
  }

  return questions.length > 0 ? questions.slice(0, 3) : [];
}

/**
 * Generate the full universal alignment profile from all interview data.
 * @param {Object} allAnswers - keyed by domain ID, each value is array of {question, answer, isFollowUp}
 * @param {Array} domains - DOMAINS array from questions.js
 * @param {string} userName - participant name
 * @param {Object} client - LLM client from llm.js
 * @returns {Promise<string>} markdown document
 */
export async function synthesizeUniversalProfile(allAnswers, domains, userName, client) {
  const formattedAnswers = formatAnswersForPrompt(allAnswers, domains);
  const questionCount = Object.values(allAnswers)
    .reduce((sum, arr) => sum + arr.length, 0);
  const today = new Date().toISOString().split('T')[0];

  const systemPrompt = `You are an expert alignment profiler. Your job is to synthesize raw interview responses into a comprehensive, nuanced alignment profile. You are looking for the person's ACTUAL operating values, not their aspirational ones. Pay attention to contradictions, hedges, and the specific examples they choose — these reveal more than their direct claims.

Generate a markdown document with the following structure:

1. Start with YAML frontmatter:
\`\`\`yaml
---
generated: "${today}"
model: "${client.model}"
question_count: ${questionCount}
participant: "${userName}"
---
\`\`\`

2. Title: "# Universal Alignment Profile: ${userName}"

3. Include these sections (use ## headings). Each section MUST synthesize across ALL domains — do not just repeat or summarize answers domain by domain. Find the threads that connect answers from different domains into a coherent picture of this person:

## Identity & Context
Who is this person? What's their relationship to technology, work, and the world? What identity do they implicitly claim through their answers? Note any tension between how they see themselves and how their answers actually read.

## Communication Contract
How does this person want to be talked to? What registers work (formal, casual, blunt, gentle)? What kind of pushback do they welcome vs. resent? How do they handle being wrong? Synthesize from their stated preferences AND from the way they actually answered questions (tone, length, hedging patterns).

## Decision-Making Style
How does this person weigh tradeoffs? Are they maximizers or satisficers? Do they lean on data, intuition, principles, or social proof? How do they handle ambiguity? What's their relationship with risk — and does it match what they claim?

## Values Under Tension
This is the most important section. Identify 3-5 value pairs where this person's commitments pull in different directions. For each, describe the tension, which side they seem to lean toward in practice (based on their examples and hedges, not their claims), and what situations would force a real choice.

## Autonomy Boundaries
Where does this person want AI to act independently, and where do they want to be consulted? What's their comfort level with AI making judgment calls? How does this connect to their broader relationship with delegation and control?

## Emotional Landscape
What energizes this person? What frustrates them? What are they afraid of (even if they didn't say so directly)? How do they process stress? What emotional needs show up implicitly in their answers?

## Creative & Intellectual Preferences
How does this person think? Do they prefer breadth or depth? Abstract or concrete? Do they want to be challenged or supported? What intellectual virtues do they admire? How do they feel about uncertainty and changing their mind?

## Hard Boundaries
Non-negotiable lines. Things that would break trust immediately. Behaviors or outputs that are completely off-limits. Be specific — vague boundaries are useless boundaries.

Do NOT include a raw interview data section — that will be appended separately.

Write with precision. Avoid filler, hedging language, and generic statements that could apply to anyone. Every claim should be traceable to something specific in the interview data. If you're uncertain about something, say so explicitly rather than making it sound definitive.`;

  const result = await client.chat([
    { role: 'system', content: systemPrompt },
    { role: 'user', content: `Here is the complete interview data to synthesize:\n\n${formattedAnswers}` }
  ], { temperature: 0.4, maxTokens: 8000 });

  // Append raw interview data client-side instead of wasting LLM tokens
  const rawData = `\n\n<details>\n<summary>Raw Interview Data</summary>\n\n${formattedAnswers}\n\n</details>`;

  return result.content + rawData;
}

/**
 * Generate the SOUL.md human alignment section for injection into an AI agent's system prompt.
 * @param {Object} allAnswers - keyed by domain ID
 * @param {Array} domains - DOMAINS array from questions.js
 * @param {string} userName - participant name
 * @param {Object} client - LLM client from llm.js
 * @returns {Promise<string>} markdown string for SOUL.md
 */
export async function synthesizeSoulSection(allAnswers, domains, userName, client) {
  const formattedAnswers = formatAnswersForPrompt(allAnswers, domains);

  const systemPrompt = `You are generating a SOUL.md Human Alignment section for ${userName}. This will be injected into an AI agent's system prompt so it deeply understands and aligns with this person.

Follow the values-over-rules philosophy: 3-5 core values beat an exhaustive rulebook. A value well-understood lets the agent handle novel situations correctly without needing a rule for each one. Write in second person, addressing the AI directly ("Your human values directness over diplomacy").

Your output must be under 500 words total. Every word must earn its place — this goes into a system prompt where token budget matters.

Output exactly this structure:

## Human Alignment

### Core Values
- **Value Name** — One sentence explaining what this means in practice, including the tradeoff it implies. Not a platitude — a directive.
(3-5 values total. Each should be specific enough that it would change your behavior. "Be helpful" is useless. "Default to the uncomfortable truth over the comfortable lie" is actionable.)

### Vibe
One paragraph (3-5 sentences) capturing the person's energy, communication style, and what "good" looks like in interaction. This should feel like a briefing from someone who knows them well, not a personality test result. Include what to do and what to avoid.

### Boundaries
- Concise, specific boundary items that would break trust if violated. Not aspirational guidelines — hard lines.
(3-7 items. Each should be concrete enough to evaluate: "never do X" or "always do Y in situation Z".)

Do NOT include:
- Generic advice that applies to everyone ("be respectful", "be accurate")
- Hedging language ("try to", "when possible")
- Anything not directly supported by the interview data

Derive everything from the actual interview responses. If the person contradicted themselves, go with the position their examples and edge-case answers support, not their abstract claims.`;

  const result = await client.chat([
    { role: 'system', content: systemPrompt },
    { role: 'user', content: `Here is the complete interview data:\n\n${formattedAnswers}` }
  ], { temperature: 0.4, maxTokens: 2000 });

  return result.content;
}
