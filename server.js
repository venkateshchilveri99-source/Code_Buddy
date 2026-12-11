require('dotenv').config();
const express = require('express');
const app = express();
app.set('trust proxy', 1); // needed behind Render/Railway/Heroku proxies
app.get('/health', (req, res) => res.send('ok'));
app.use(express.json({ limit: '1mb' }));
app.use(express.static('public'));

// Simple per-IP rate limit: 30 requests / minute
const hits = new Map();
app.use('/api', (req, res, next) => {
  const now = Date.now();
  const a = (hits.get(req.ip) || []).filter(t => now - t < 60000);
  if (a.length >= 30) return res.status(429).json({ error: 'Too many requests. Please wait a minute.' });
  a.push(now); hits.set(req.ip, a); next();
});

const XL = { en: 'English', hi: 'Hindi (Devanagari script)', mr: 'Marathi (Devanagari script)', te: 'Telugu (Telugu script)' };
const MODE = {
  simple: 'SIMPLE MODE: beginner-friendly words. Explain EVERY line of code one by one, give easy real-life examples, and define every difficult term in plain language.',
  detailed: 'DETAILED MODE: explain the complete logic, syntax and keywords, how the program executes, memory/concepts where relevant, and time & space complexity when applicable.'
};
const JSONQ = 'Respond with ONLY valid JSON, no markdown fences, no extra text.';

function build(b) {
  const { task, language, level, mode, xl, code = '', target, request = '', topic = '', seed = '' } = b;
  const system = `You are an expert, patient programming tutor.
Programming language: ${language}. Learner level: ${level}.
Write ALL explanations in ${XL[xl] || 'English'}. Code, identifiers, keywords and code blocks stay in their original programming language; only prose is translated.
${MODE[mode] || MODE.simple}
Use Markdown. Put code in fenced blocks with the language tag.`;
  const c = '```\n' + code + '\n```';
  const T = {
    explain: `Explain this ${language} code:\n${c}`,
    fix: `Find every syntax, logic and runtime error in this ${language} code. List each error (with line) and why it happens, then give the FULL corrected code in ONE fenced block at the end.\n${c}`,
    generate: `Write ${language} code for: ${request}\nGive one complete fenced code block with helpful comments, then explain it.`,
    convert: `Convert this ${language} code to ${target}. Give the full converted code in ONE fenced block, then list key differences.\n${c}`,
    output: `Predict the exact output of this ${language} code (you cannot execute it, so reason carefully). Show the output in a block, state any assumptions (e.g. inputs), and mention if it would fail to compile/run.\n${c}`,
    steps: `Explain the step-by-step execution of this ${language} code, tracing variable values at each step (use a table where helpful).\n${c}`,
    practice: `Create 5 practice questions on ${topic || language} for a ${level} learner in ${language}, increasing in difficulty, each with a hint. Do not give answers.`,
    quiz: `${JSONQ} Create a 5-question multiple-choice quiz on ${topic || language} (${language}, ${level}). Schema: {"questions":[{"q":"","options":["","","",""],"answer":0,"explanation":""}]} where answer is the index of the correct option.`,
    challenge: `${JSONQ} Create one programming challenge in ${language} for a ${level} learner${topic ? ' about ' + topic : ''}. Variation seed: ${seed}. Schema: {"title":"","problem":"","examples":"","hint":"","solution":"full solution code"}`
  };
  if (!T[task] && task !== 'chat') return null;
  if (task === 'chat') {
    const h = (b.history || []).slice(-10).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content).slice(0, 6000) }));
    const last = b.message + (code.trim() ? `\n\nMy current ${language} code:\n${c}` : '');
    return { system, messages: [...h, { role: 'user', content: last }] };
  }
  return { system, messages: [{ role: 'user', content: T[task] }] };
}

app.post('/api/ai', async (req, res) => {
  if (!process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: 'Server is missing ANTHROPIC_API_KEY. Add it to your .env file and restart.' });
  const p = build(req.body || {});
  if (!p) return res.status(400).json({ error: 'Unknown task.' });
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 4000, system: p.system, messages: p.messages })
    });
    const d = await r.json();
    if (!r.ok) return res.status(r.status === 401 ? 500 : r.status).json({ error: r.status === 401 ? 'Invalid API key on the server.' : (d.error && d.error.message) || 'AI request failed.' });
    res.json({ text: (d.content || []).filter(x => x.type === 'text').map(x => x.text).join('\n') });
  } catch (e) { res.status(502).json({ error: 'Could not reach the AI service. Check your internet connection.' }); }
});

app.listen(process.env.PORT || 3000, () => console.log('AI Code Tutor running on http://localhost:' + (process.env.PORT || 3000)));
