import { z } from 'zod';
import type { AIProvider, AIUsage } from '../providers/aiProvider.js';
import type { IdentifiedCompany, ReportSectionName, ResearchQuestion } from '../types/index.js';

const planSchema = z.object({
  questions: z
    .array(
      z.object({
        section: z.enum([
          'Company overview',
          'Products and services',
          'Business model and customers',
          'Founders and leadership',
          'Funding and financials',
          'Recent news',
        ]),
        question: z.string(),
        searchQueries: z.array(z.string()).min(1).max(3),
        priority: z.enum(['high', 'medium']).default('high'),
      })
    )
    .min(6)
    .max(12),
});

export async function createResearchPlan(
  company: IdentifiedCompany,
  aiProvider: AIProvider
): Promise<{ questions: ResearchQuestion[]; usage: AIUsage }> {
  const currentYear = new Date().getFullYear();
  const prevYear = currentYear - 1;

  const systemPrompt = `You are a senior corporate research planner.
Create a targeted, structured research plan for the identified company.
Cover ALL 6 required report sections:
1. "Company overview" (founding, headquarters, mission, legal status, history/renaming/acquisition)
2. "Products and services" (core products, platforms, key offerings)
3. "Business model and customers" (revenue model, pricing/monetization, target customers, notable clients)
4. "Founders and leadership" (founders, CEO, key executives)
5. "Funding and financials" (funding rounds, investors, valuation, revenue or public market financials if public)
6. "Recent news" (news from the last 12 months: ${prevYear}-${currentYear})

Include 1-2 focused questions per section and 1-2 concrete web search queries per question.
Return strict JSON: { "questions": [...] }`;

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
  ];

  const questions: ResearchQuestion[] = res.data.questions.map((q, idx) => ({
    id: `q-${idx + 1}`,
    section: q.section,
    question: q.question,
    searchQueries: q.searchQueries,
    priority: q.priority ?? 'high',
    completed: false,
  }));

  // Guarantee all 6 sections are represented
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
