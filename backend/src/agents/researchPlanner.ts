import { z } from 'zod';
import type { AIProvider, AIUsage } from '../providers/aiProvider.js';
import type { IdentifiedCompany, ReportSectionName, ResearchQuestion } from '../types/index.js';

const questionItemSchema = z.preprocess(
  (val) => {
    if (!val || typeof val !== 'object') return val;
    const obj = val as Record<string, unknown>;
    const rawQueries =
      obj.searchQueries ?? obj.queries ?? obj.search_queries ?? obj.searchQuery;
    const searchQueries = Array.isArray(rawQueries)
      ? rawQueries.map(String).filter(Boolean).slice(0, 4)
      : typeof rawQueries === 'string'
        ? [rawQueries]
        : typeof obj.question === 'string'
          ? [obj.question]
          : [];
    return {
      ...obj,
      searchQueries,
    };
  },
  z.object({
    section: z.enum([
      'Company overview',
      'Products and services',
      'Business model and customers',
      'Founders and leadership',
      'Funding and financials',
      'Recent news',
      'Competitors',
      'Risks or red flags',
    ]),
    question: z.string(),
    searchQueries: z.array(z.string()).min(1).max(4),
    priority: z.enum(['high', 'medium']).nullish(),
  })
);

const planSchema = z.preprocess(
  (val) => {
    if (Array.isArray(val)) return { questions: val };
    if (val && typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      if (Array.isArray(obj.questions)) return obj;
      if (Array.isArray(obj.plan)) return { questions: obj.plan };
      if (Array.isArray(obj.researchPlan)) return { questions: obj.researchPlan };
      if (Array.isArray(obj.research_plan)) return { questions: obj.research_plan };
    }
    return val;
  },
  z.object({
    questions: z.array(questionItemSchema).min(1).max(20),
  })
);

export async function createResearchPlan(
  company: IdentifiedCompany,
  aiProvider: AIProvider
): Promise<{ questions: ResearchQuestion[]; usage: AIUsage }> {
  const currentYear = new Date().getFullYear();
  const prevYear = currentYear - 1;

  const systemPrompt = `You are a senior corporate research planner.
Create a targeted, structured research plan for the identified company.
Cover ALL 8 required report sections:
1. "Company overview" (founding, headquarters, mission, legal status, history/renaming/acquisition)
2. "Products and services" (core products, platforms, key offerings)
3. "Business model and customers" (revenue model, pricing/monetization, target customers, notable clients)
4. "Founders and leadership" (founders, CEO, key executives)
5. "Funding and financials" (funding rounds, investors, valuation, revenue or public market financials if public)
6. "Recent news" (news from the last 12 months: ${prevYear}-${currentYear})
7. "Competitors" (direct competitors, market alternatives, competitive positioning)
8. "Risks or red flags" (lawsuits, regulatory actions, layoffs, security breaches, controversies, customer complaints, financial distress)

Include 1-2 focused questions per section and 1-2 concrete web search queries per question.
Return strict JSON using these exact field names:
{
  "questions": [
    {
      "section": "Company overview",
      "question": "What is the history and headquarters of the company?",
      "searchQueries": ["Company Name official overview headquarters"],
      "priority": "high"
    }
  ]
}`;

  const userPrompt = `Identified Company:
- Official Name: ${company.officialName}
- Website: ${company.website}
- Country: ${company.country || 'Unknown'}
- Industry: ${company.industry || 'Unknown'}
- Description: ${company.description}`;

  const res = await aiProvider.generateJson({
    systemPrompt,
    userPrompt,
    schema: planSchema,
    temperature: 0.1,
  });

  const requiredSections: ReportSectionName[] = [
    'Company overview',
    'Products and services',
    'Business model and customers',
    'Founders and leadership',
    'Funding and financials',
    'Recent news',
    'Competitors',
    'Risks or red flags',
  ];

  const questions: ResearchQuestion[] = res.data.questions.map((q, idx) => ({
    id: `q-${idx + 1}`,
    section: q.section,
    question: q.question,
    searchQueries: q.searchQueries,
    priority: q.priority ?? 'high',
    completed: false,
  }));

  // Guarantee all 8 sections are represented
  for (const sec of requiredSections) {
    if (!questions.some((q) => q.section === sec)) {
      questions.push({
        id: `q-${questions.length + 1}`,
        section: sec,
        question: `What is verified public information about ${company.officialName} regarding ${sec.toLowerCase()}?`,
        searchQueries: [`"${company.officialName}" ${sec.toLowerCase()}`],
        priority: 'high',
        completed: false,
      });
    }
  }

  return { questions, usage: res.usage };
}
