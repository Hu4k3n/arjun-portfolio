import {
    aboutEducation,
    aboutExperience,
    formatDateRange,
    getTotalExperienceYears,
    ProfileCardInfo as profile,
    RESUME_URL,
} from '../../packages/utils/constant';

const [education] = aboutEducation;
const currentRole = aboutExperience.find((role) => !role.endDate);
const internship = aboutExperience.find((role) => role.org === 'SAP');

function fact(id, topics, answer, qualifiers = '') {
    return { id, topics, answer, qualifiers };
}

export function getPortfolioFacts() {
    return [
        fact('name', ['name', 'who'], `He is ${profile.name}.`),
        fact('email', ['email', 'e-mail', 'contact', 'reach', 'get in touch'], profile.email, 'how do address via'),
        fact('linkedin', ['linkedin'], profile.linkedIn, 'profile link url'),
        fact('github', ['github'], profile.github, 'profile link url'),
        fact('instagram', ['instagram'], profile.instagram, 'profile link url'),
        fact('youtube', ['youtube'], profile.youtube, 'channel profile link url'),
        fact('resume', ['resume', 'cv', 'curriculum vitae'], RESUME_URL, 'link url download find where'),
        fact('current-role', ['work', 'works', 'job', 'employer', 'role', 'company', 'occupation', 'cisco'],
            `Arjun is a ${currentRole.role} at ${currentRole.org}, working on Webex Contact Center.`,
            'who where do doing currently current now present cisco systems webex contact center software engineer'),
        fact('cisco-start', ['join', 'joined', 'started', 'since', 'start'],
            `Arjun joined ${currentRole.org} in ${currentRole.startDate.getFullYear()}.`,
            'when year cisco systems work working job start current'),
        fact('experience-years', ['years of experience', 'how long', 'how many years', 'years experience'],
            `The portfolio lists ${getTotalExperienceYears()}+ years of software engineering experience.`,
            'professional work working industry experience software engineering cisco been'),
        fact('sap', ['sap', 'intern', 'internship', 'selenium', 'java', 'automation testing'],
            `Arjun interned at SAP in ${internship.startDate.getFullYear()}. He wrote automation tests using Selenium and Java.`,
            'where when year interned summer work worked duration months two testing test automation java role did do'),
        fact('sap-duration', ['how long', 'how many months', 'duration'], 'His SAP internship lasted two months.', 'sap internship intern interned'),
        fact('college', ['college', 'school', 'university', 'nit', 'study', 'studied', 'education', 'nit calicut', 'alma mater'],
            `Arjun studied ${education.role} at ${education.org}.`,
            'where attend attended go calicut nit national institute technology'),
        fact('degree', ['degree', 'major', 'b tech', 'computer science', 'qualification'],
            `Arjun earned a ${education.role} from ${education.org}.`, 'study studied college university nit calicut'),
        fact('graduation', ['graduate', 'graduated', 'graduation', 'finish college', 'class of'],
            `Arjun graduated from ${education.org} in ${education.endDate.getFullYear()}.`, 'when year finish college university nit calicut'),
        fact('grade', ['grade', 'gpa', 'cgpa', 'grades', 'score'],
            `His listed grade at ${education.org} is ${education.detail.split(': ')[1]}.`, 'college university nit calicut'),
        fact('college-activities', ['college activities', 'extracurriculars', 'ieee', 'csea', 'ragam', 'tathva', 'design'],
            `At ${education.org}, Arjun was IEEE and CSEA Joint Secretary, IEEE Tech Consultant, and Head of Design for Ragam and Tathva.`,
            `college university activities nit calicut ${education.highlights.join(' ')}`),
        fact('stack', ['stack', 'tech stack', 'technologies', 'skills', 'languages', 'frameworks', 'react', 'typescript', 'javascript'],
            `Arjun’s listed stack is ${profile.stack.join(', ')}.`, 'technical programming frontend front end tools use uses know work works coding'),
        fact('location', ['location', 'live', 'lives', 'based', 'reside', 'resides', 'residing', 'located', 'living', 'city'],
            `Arjun is based in ${profile.location}.`, 'where currently current now located living bangalore bengaluru india'),
        fact('hometown', ['from', 'hometown', 'origin', 'originally', 'kerala'], `Arjun is from ${profile.hometown}.`, 'where india'),
        fact('award', ['award', 'awards', 'mvp', 'recognition', 'innovation', 'burnout'],
            'Arjun received the MVP Award for Best Innovation for an Agent Burnout proof of concept.',
            'cisco won win receive received best agent poc proof concept project work'),
        fact('login', ['login', 'sign in'], 'Arjun led the new Webex login flow for Webex Contact Center.', 'webex cisco systems flow project did build work worked'),
        fact('response-guard', ['response guard', 'grafana alerts'],
            'Arjun led Response Guard, which validates complex responses in real time and surfaces failures in Grafana.',
            'cisco webex architecture build project work worked grafana validation real time alerts'),
        fact('teams', ['microsoft teams', 'teams', 'agent state sync'],
            'Arjun worked on Microsoft Teams agent-state synchronization for Webex Contact Center.',
            'cisco webex integration sync project work worked agent state'),
        fact('supervisor', ['change agent state', 'supervisors', 'supervisor'],
            'Arjun worked on Change Agent State for Webex Contact Center supervisors.',
            'cisco webex tools project work worked'),
        fact('consult', ['multi consult', 'conference', 'conferences', 'multi party'],
            'Arjun worked on multi-consult for multi-party conferences in Webex Contact Center.',
            'cisco webex project work worked'),
        fact('accessibility', ['accessibility', 'voiceover', 'jaws', 'screen readers', 'a11y'],
            'Arjun improved UI accessibility at Cisco, including support for VoiceOver and JAWS.',
            'cisco webex ui project work worked build improve improvements'),
        fact('search', ['offline search', 'paginated search', 'pagination', 'search'],
            'Arjun designed a paginated-list search at Cisco that reduces API load through an offline fallback.',
            'cisco webex list api load offline fallback project work worked'),
        fact('dashboards', ['dashboards', 'dashboard', 'grafana', 'kpi', 'kpis'],
            'Arjun built Grafana dashboards for TH client network KPIs at Cisco.',
            'cisco webex th client network project work worked'),
        fact('work-history', ['work history', 'career', 'professional background', 'work experience', 'employment history'],
            aboutExperience.map(({ role, org, startDate, endDate }) =>
                `${role} at ${org} (${formatDateRange(startDate, endDate)})`).join('\n'),
            'previous past jobs roles experience'),
    ];
}

export const portfolioOverviews = [
    {
        topics: ['about arjun', 'about yourself', 'who is arjun', 'who are you', 'introduce yourself', 'background', 'overview', 'bio'],
        qualifiers: 'arjun syam professional portfolio yourself introduction',
        ids: ['current-role', 'college', 'stack', 'sap'],
    },
    {
        topics: ['projects', 'cisco projects', 'worked on', 'work on', 'webex projects', 'build at cisco'],
        qualifiers: 'work project cisco systems webex contact center did does build built do doing work worked on notable highlights',
        ids: ['login', 'response-guard', 'award', 'accessibility', 'search'],
    },
];
