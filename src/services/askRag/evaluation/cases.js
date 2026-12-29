export const cases = [
    { question: 'Where does Arjun work?', oracle: ['cisco'], expected: [/cisco/i] },
    { question: 'When did he graduate from college?', oracle: ['nit-calicut'], expected: [/2022/] },
    { question: 'What tools did he use for automation testing at SAP?', oracle: ['sap'], expected: [/selenium/i, /java/i] },
    {
        question: 'How did he make Webex easier to use with a screen reader?',
        oracle: ['cisco.accessibility'],
        expected: [/voiceover/i, /jaws/i],
    },
    {
        question: 'What did he build to surface failures in Grafana?',
        oracle: ['cisco.response-guard'],
        expected: [/response guard/i],
    },
    {
        question: 'Where did he study, and where does he work now?',
        oracle: ['nit-calicut', 'cisco'],
        expected: [/nit calicut/i, /cisco/i],
    },
    { question: 'What was his salary at Cisco?', oracle: [], expected: [], unsupported: true },
];
