import type { PortfolioData, SkillEntry } from './portfolio-data';

// Source notes mark owner review that is still pending. They remain in
// bio.json for editing; neither the notes nor their provisional values
// should be serialized to public endpoints or browser islands.
type ReviewNote = { note?: string };
type PublicDetails = Pick<PortfolioData, 'availability' | 'education' | 'skills'>;
type ProfileSource = {
    availability?: NonNullable<PortfolioData['availability']> & ReviewNote;
    education: (PortfolioData['education'][number] & ReviewNote)[];
    skills: (Omit<SkillEntry, 'level'> & { level?: string } & ReviewNote)[];
    skillsNote?: string;
};

const isPending = (note?: string): boolean => Boolean(note?.trim());

function validLevel(level?: string): level is NonNullable<SkillEntry['level']> {
    return level === 'beginner' || level === 'intermediate' || level === 'advanced' || level === 'expert';
}

export function projectPublicDetails(source: ProfileSource): PublicDetails {
    const availability = source.availability;
    return {
        ...(availability && !isPending(availability.note) ? {
            availability: {
                status: availability.status,
                roles: availability.roles,
                location: availability.location,
            },
        } : {}),
        education: source.education
            .filter((entry) => !isPending(entry.note))
            .map(({ school, degree, years }) => ({ school, degree, years })),
        skills: source.skills.map(({ name, aliases, category, level, years, note }) => ({
            name, aliases, category,
            ...(!isPending(source.skillsNote) && !isPending(note) ? {
                ...(validLevel(level) ? { level } : {}),
                ...(typeof years === 'number' && Number.isFinite(years) && years >= 0 ? { years } : {}),
            } : {}),
        })),
    };
}
