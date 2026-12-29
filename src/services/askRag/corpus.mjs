export function buildCorpus({ profile, education, experience }) {
    const profileSource = { section: 'home', label: 'Profile' };
    const records = [
        { id: 'bio', title: 'About Arjun', text: `Arjun Syam is a ${profile.title}.`, aliases: ['bio', 'background', 'who'], source: profileSource },
        { id: 'location', title: 'Location', text: `Arjun is from ${profile.hometown} and lives in ${profile.location}.`, aliases: ['based', 'hometown', 'residence'], source: profileSource },
        { id: 'stack', title: 'Technical skills', text: `Arjun’s listed stack is ${profile.stack.join(', ')}.`, aliases: ['programming languages', 'tech stack', 'frameworks'], source: profileSource },
    ];

    for (const field of ['email', 'linkedIn', 'github', 'instagram', 'youtube', 'resume']) {
        const label = { linkedIn: 'LinkedIn', github: 'GitHub', youtube: 'YouTube', resume: 'Résumé' }[field] ?? field;
        records.push({
            id: field,
            title: label,
            text: `Arjun’s ${label} is ${profile[field]}.`,
            aliases: field === 'resume' ? ['cv', 'resume'] : [field.toLowerCase()],
            source: profileSource,
        });
    }

    for (const entry of education) {
        const { id, role, org, startYear, endYear, detail, highlights } = entry;
        const source = { section: 'about', entryId: id, label: org };
        records.push(
            {
                id, title: `Education at ${org}`, text: `Arjun graduated from ${org} in ${endYear} with a ${role}. He attended from ${startYear} to ${endYear}. ${detail}.`,
                aliases: ['college', 'school', 'study', 'studied', 'graduation', 'degree', 'GPA', 'CGPA'], source,
            },
            {
                id: `${id}.activities`, title: `College activities at ${org}`, text: highlights.join('. ') + '.',
                aliases: ['extracurriculars', 'student organizations', 'leadership'], source,
            },
        );
    }

    for (const entry of experience) {
        const { id, role, org, startYear, endYear, detail, highlights, projects, answer } = entry;
        const source = { section: 'about', entryId: id, label: org };
        const dates = endYear === null ? `since ${startYear}` : `in ${startYear}`;
        records.push({
            id, title: `${role} at ${org}`,
            text: [`Arjun ${endYear === null ? 'works' : 'worked'} as a ${role} at ${org} ${dates}.`,
                projects ? detail.split('. ')[0] + '.' : detail, ...highlights].join(' '),
            answer: answer ?? `Arjun ${endYear === null ? 'works' : 'worked'} as a ${role} at ${org}.`,
            aliases: endYear === null ? ['employer', 'job', 'current role', 'career', 'joined'] : ['internship', 'previous work', 'career'],
            source,
        });
        for (const project of projects ?? []) {
            records.push({
                id: `${id}.${project.id}`, title: `${project.topics[0]} at ${org}`,
                text: project.text, answer: project.text, aliases: [...project.topics, org], source,
            });
        }
    }
    return records;
}

export function embeddingText({ title, aliases, text }) {
    return [title, text, ...aliases].join('\n');
}
