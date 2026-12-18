import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const bio = JSON.parse(await readFile(new URL('../src/data/bio.json', import.meta.url), 'utf8'));
const load = (path) => readFile(new URL('../dist/' + path, import.meta.url), 'utf8');

test('generated profile JSON omits pending fields', async () => {
    const profile = JSON.parse(await load('profile.json'));
    if (bio.availability.note) assert.equal(Object.hasOwn(profile, 'availability'), false);
    const confirmedEducation = bio.education.filter((entry) => !entry.note).map(({ school, degree, years }) => ({ school, degree, years }));
    assert.deepEqual(profile.education, confirmedEducation);
    if (bio.skillsNote) assert.ok(profile.skills.every((s) => !Object.hasOwn(s, 'level') && !Object.hasOwn(s, 'years')));
    assert.deepEqual(profile.skills.map((s) => s.name), bio.skills.map((s) => s.name));
    assert.ok(profile.projects.length && profile.experience.length);
});

test('generated browser island props do not contain pending profile fields', async () => {
    for (const page of ['index.html', 'agents/index.html', 'resume/index.html']) {
        const html = await load(page);
        const tags = [...html.matchAll(/<astro-island\b[^>]*>/g)].map((m) => m[0]);
        const relevant = tags.filter((tag) => /component-url="[^"]*(AgentBridge|ResumeView)\./.test(tag));
        assert.ok(relevant.length, page);
        for (const tag of relevant) {
            const props = tag.match(/\bprops="([^"]*)"/)?.[1];
            assert.ok(props, page);
            if (bio.availability.note) assert.doesNotMatch(props, /&quot;availability&quot;/);
            if (bio.skillsNote) {
                assert.doesNotMatch(props, /&quot;level&quot;/);
                assert.doesNotMatch(props, /&quot;years&quot;/);
            }
        }
    }
});
