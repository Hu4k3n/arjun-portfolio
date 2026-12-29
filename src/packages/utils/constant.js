import portfolio from '../../data/portfolio.json';

/**
 * Display range from start/end Dates (year only).
 * Pass null/undefined endDate for "Present".
 */
export const formatDateRange = (startDate, endDate) => {
    const start = startDate.getFullYear();
    if (!endDate) return `${start} — Present`;
    const end = endDate.getFullYear();
    return start === end ? `${start}` : `${start} — ${end}`;
};

function toDisplayEntry({ startYear, endYear, ...entry }) {
    return {
        ...entry,
        startDate: new Date(startYear, 0, 1),
        endDate: endYear === null ? null : new Date(endYear, 0, 1),
    };
}

export const aboutEducation = portfolio.education.map(toDisplayEntry);
export const aboutExperience = portfolio.experience.map(toDisplayEntry);

/**
 * Total professional experience in whole years, summed across roles.
 * Ongoing roles (`endDate: null`) use the current year as the end.
 */
export const getTotalExperienceYears = (experiences = aboutExperience) => {
    const currentYear = new Date().getFullYear();
    return experiences.reduce((sum, exp) => {
        const endYear = exp.endDate ? exp.endDate.getFullYear() : currentYear;
        return sum + Math.max(0, endYear - exp.startDate.getFullYear());
    }, 0);
};

export const ProfileCardInfo = portfolio.profile;

export const Buttons = {
    play: "Play",
    musicOn: "Music: On",
    musicOff: "Music: Off",
    resume: "See my Resume",
    exit: "Exit",
}

export const RESUME_URL = portfolio.profile.resume;
