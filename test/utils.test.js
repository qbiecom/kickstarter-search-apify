const assert = require('node:assert/strict');
const { test } = require('node:test');

const project = require('./fixtures/project.json');
const { cleanProject, isProjectExcluded, parseInput } = require('../src/utils');
const actorDefinition = require('../.actor/actor.json');
const outputSchema = require('../.actor/output_schema.json');
const datasetSchema = require('../.actor/dataset_schema.json');

test('describes the default dataset and cleaned project fields', () => {
    assert.equal(actorDefinition.outputSchema, './output_schema.json');
    assert.equal(actorDefinition.storages.dataset, './dataset_schema.json');
    assert.equal(outputSchema.properties.results.template, '{{links.apiDefaultDatasetUrl}}/items');

    for (const result of [cleanProject(project), cleanProject({ id: 1 })]) {
        for (const [field, schema] of Object.entries(datasetSchema.fields.properties)) {
            if (!(field in result)) continue;
            const types = Array.isArray(schema.type) ? schema.type : [schema.type];
            const type = result[field] === null ? 'null' : typeof result[field];
            assert.ok(types.includes(type), `${field} has unexpected type ${type}`);
        }
        for (const field of [
            'image', 'creatorId', 'creatorName', 'creatorAvatar', 'creatorUrl', 'locationId', 'locationName',
            'categoryId', 'categoryName', 'categorySlug', 'url', 'title', 'description', 'link', 'pubDate',
            'created_at_formatted', 'launched_at_formatted',
        ]) {
            assert.ok(datasetSchema.fields.properties[field], `${field} is missing from the dataset schema`);
        }
    }
});

test('maps a Kickstarter JSON project to actor output', () => {
    const result = cleanProject(project);

    assert.equal(result.id, project.id);
    assert.equal(result.image, project.photo.full);
    assert.equal(result.creatorId, project.creator.id);
    assert.equal(result.creatorName, project.creator.name);
    assert.equal(result.locationName, project.location.displayable_name);
    assert.equal(result.categorySlug, project.category.slug);
    assert.equal(result.url, project.urls.web.project);
    assert.equal(result.title, project.name);
    assert.equal(result.link, project.urls.web.project);
    assert.match(result.description, /A concise project description\./);
    assert.ok(result.created_at_formatted);
    assert.ok(result.launched_at_formatted);
    assert.equal(result.creator, undefined);
    assert.equal(result.location, undefined);
    assert.equal(result.category, undefined);
    assert.equal(result.urls, undefined);
    assert.equal(result.profile, undefined);
});

test('handles missing optional project fields', () => {
    const result = cleanProject({ id: 1 });

    assert.equal(result.image, null);
    assert.equal(result.creatorId, null);
    assert.equal(result.locationId, null);
    assert.equal(result.categoryId, null);
    assert.equal(result.url, null);
    assert.equal(result.title, null);
    assert.equal(result.description, '');
    assert.equal(result.pubDate, null);
    assert.equal(result.created_at_formatted, null);
    assert.equal(result.launched_at_formatted, null);
});

test('accepts a category slug', async () => {
    const result = await parseInput({ category: 'games/playing cards' });

    assert.deepEqual(result.category_id, [273]);
});

test('accepts a newly added category slug', async () => {
    const result = await parseInput({ category: 'games/ttrpg' });

    assert.deepEqual(result.category_id, [399]);
});

test('accepts numeric category IDs', async () => {
    const result = await parseInput({ category: 273 });

    assert.deepEqual(result.category_id, [273]);
});

test('excludes whole words case-insensitively from titles and descriptions', () => {
    assert.equal(isProjectExcluded({ name: 'Premium STL Miniatures' }, ['stl']), true);
    assert.equal(isProjectExcluded({ blurb: 'Includes printable STL files.' }, ['STL']), true);
    assert.equal(isProjectExcluded({ name: 'Castle Adventure' }, ['STL']), false);
    assert.equal(isProjectExcluded({ blurb: 'A 3D printable adventure.' }, ['3D printable']), true);
});
