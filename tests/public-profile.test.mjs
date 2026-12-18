import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { projectPublicDetails } from '../src/lib/public-profile.ts';
import { scoreRole } from '../src/lib/matching/score.ts';
import { buildResume } from '../src/lib/resume/build.ts';

const bio = JSON.parse(await readFile(new URL('../src/data/bio.json', import.meta.url), 'utf8'));
const fixture = {
    availability: { status: 'available', roles: ['Engineer'], location: 'Remote', note: 'Review pending' },
    education: [
        { school: 'Pending school', degree: 'Pending degree', years: 'Pending years', note: 'Review pending' },
        { school: 'Confirmed school', degree: 'Confirmed degree', years: '2020–2024' },
    ],
    skills: [
        { name: 'Angular', level: 'expert', years: 6, aliases: ['angularjs'], category: 'Frontend' },
        { name: 'React', level: 'advanced', years: 4, aliases: [], category: 'Frontend', note: 'Review pending' },
    ],
    skillsNote: 'Review pending',
};

test('withholds pending fields and keeps confirmed education and skill names', () => {
    const details = projectPublicDetails(fixture);
    assert.equal(Object.hasOwn(details, 'availability'), false);
    assert.deepEqual(details.education, [fixture.education[1]]);
    assert.deepEqual(details.skills, fixture.skills.map(({ name, aliases, category }) => ({ name, aliases, category })));
    assert.doesNotMatch(JSON.stringify(details), /Review pending|Pending degree|available/);
});

test('confirmed availability and ratings are restored when notes are cleared', () => {
    const { note, ...confirmedAvailability } = fixture.availability;
    const details = projectPublicDetails({ ...fixture, availability: confirmedAvailability, skillsNote: '' });
    assert.deepEqual(details.availability, confirmedAvailability);
    assert.equal(details.skills[0].level, 'expert');
    assert.equal(details.skills[0].years, 6);
    assert.equal(Object.hasOwn(details.skills[1], 'years'), false);
});

test('current biography exports no fields still marked for review', () => {
    const details = projectPublicDetails(bio);
    if (bio.availability.note) assert.equal(Object.hasOwn(details, 'availability'), false);
    if (bio.skillsNote) assert.ok(details.skills.every((skill) => !Object.hasOwn(skill, 'years') && !Object.hasOwn(skill, 'level')));
    assert.equal(details.education.length, bio.education.filter((entry) => !entry.note).length);
    assert.equal(details.skills.length, bio.skills.length);
});

test('unknown proficiency yields overlap, not a guessed rating or fit', () => {
    const details = projectPublicDetails(fixture);
    const data = { ...details, projects: [], experience: [] };
    const report = scoreRole('Angular React Python', 'Frontend Engineer', data);
    assert.equal(report.score, 67);
    assert.match(report.verdict, /Skill overlap.*not overall fit/);
    assert.ok(report.matched.every((m) => !Object.hasOwn(m, 'level') && !Object.hasOwn(m, 'years')));
    assert.equal(report.gaps[0].requirement, 'python');
});

test('confirmed proficiency still weights the role score', () => {
    const data = { ...projectPublicDetails({ ...fixture, skillsNote: '', skills: [fixture.skills[0]] }), projects: [], experience: [] };
    const report = scoreRole('Angular', 'Engineer', data);
    assert.equal(report.score, 100);
    assert.equal(report.matched[0].level, 'expert');
    assert.equal(report.matched[0].years, 6);
});

test('resume uses only public education and preserves skill names and certifications', () => {
    const details = projectPublicDetails(fixture);
    const data = {
        ...details, projects: [], experience: [], name: bio.name, email: bio.email,
        location: bio.location, website: bio.website, social: bio.social,
        resumeSummaries: bio.resume.summaryByRole, certifications: bio.certifications,
    };
    const resume = buildResume(data);
    assert.deepEqual(resume.education, [fixture.education[1]]);
    assert.deepEqual(resume.skills[0].items, ['Angular', 'React']);
    assert.deepEqual(resume.certifications, bio.certifications);
});
