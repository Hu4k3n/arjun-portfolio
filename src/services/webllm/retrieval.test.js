import { ProfileCardInfo, RESUME_URL } from '../../packages/utils/constant';
import { countWords } from './guards';
import { resolveOverview, retrievePortfolioAnswer, UNKNOWN_ANSWER } from './retrieval';

const answer = (question) => retrievePortfolioAnswer(question).answer;

test.each([
    ['Where does he work?', /Software Engineer at Cisco Systems/],
    ['What does he do at Cisco?', /Software Engineer at Cisco Systems/],
    ['When did he join Cisco?', /2022/],
    ['How many years of experience does he have?', /years of software engineering experience/],
    ['What did he do at SAP?', /Selenium and Java/],
    ['How long was his SAP internship?', /two months/],
    ['Where did Arjun study?', /NIT Calicut/],
    ['When did he graduate from NIT Calicut?', /2022/],
    ['What was his CGPA?', /8\.22/],
    ['Which programming languages does he use?', /TypeScript/],
    ['Where is he based?', /Bangalore/],
    ['Where is he from?', /Kerala/],
    ['What did he build for accessibility at Cisco?', /VoiceOver and JAWS/],
    ['Tell me about Response Guard', /validates complex responses/],
    ['Where can I get his résumé?', RESUME_URL],
    ['How do I reach him?', ProfileCardInfo.email],
    ['What’s his GitHub profile?', ProfileCardInfo.github],
])('retrieves the relevant fact for %s', (question, expected) => {
    expect(answer(question)).toEqual(
        expected instanceof RegExp ? expect.stringMatching(expected) : expected,
    );
});

test.each([
    'What is his salary at Cisco?',
    'Does he work at Google?',
    'When was he born?',
    'Where is my order?',
    'What is the capital of France?',
    'What programming language does he dislike?',
])('returns a scoped fallback for %s', (question) => {
    expect(answer(question)).toBe(UNKNOWN_ANSWER);
});

test('answers multiple supported clauses and identifies missing information', () => {
    expect(answer('What is his email and GitHub?')).toBe(
        `${ProfileCardInfo.email}\n${ProfileCardInfo.github}`,
    );
    expect(answer('What is his email and his phone number?')).toBe(
        `${ProfileCardInfo.email}\nI couldn’t find the other detail in the portfolio.`,
    );
});

test('restricts overview selection to retrieved facts and falls back on invalid output', () => {
    const result = retrievePortfolioAnswer('What projects did he work on at Cisco?');
    expect(result.candidates).toHaveLength(5);
    expect(result.candidates[0]).toMatch(/login flow/);
    expect(result.candidates[1]).toMatch(/Response Guard/);
    expect(resolveOverview('4, 4', result)).toBe(result.candidates[3]);
    expect(countWords(resolveOverview('1, 2', result))).toBeLessThanOrEqual(30);
    expect(resolveOverview('0', result)).toBe(result.answer);
    expect(resolveOverview('6', result)).toBe(result.answer);
    expect(resolveOverview('2. A fabricated promotion.', result)).toBe(result.answer);
});
