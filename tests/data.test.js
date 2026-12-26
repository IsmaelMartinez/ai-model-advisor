import { describe, test, expect } from 'vitest';
import Ajv from 'ajv';
import modelsData from '../src/lib/data/models.json';
import schema from '../src/lib/data/models.schema.json';
import tasksData from '../src/lib/data/tasks.json';
import { TIERS, tierForSize, TIER_MAX_SIZE_MB } from '../src/lib/data/constants.js';
import { describeSpecialization, formatSize, runsOn, sizeBarPercent, usefulDescription } from '../src/lib/format.js';
import { ModelSelector } from '../src/lib/recommendation/ModelSelector.js';

const BROWSER_COMPATIBLE_FRAMEWORKS = ['Transformers.js', 'TensorFlow.js', 'ONNX'];

const allModels = modelsData.models;

describe('Data Quality - models.json', () => {
  test('matches models.schema.json', () => {
    const validate = new Ajv({ allErrors: true }).compile(schema);

    const valid = validate(modelsData);

    expect(valid, JSON.stringify(validate.errors?.slice(0, 5), null, 2)).toBe(true);
  });

  test('ids and Hugging Face ids are unique', () => {
    for (const field of ['id', 'huggingFaceId']) {
      const values = allModels.map(m => m[field]);
      const duplicates = values.filter((v, i) => values.indexOf(v) !== i);
      expect(duplicates, `Duplicate ${field}`).toEqual([]);
    }
  });

  test('every task exists in tasks.json', () => {
    const unknown = allModels.flatMap(m =>
      m.tasks
        .filter(t => !tasksData.taskTaxonomy[t.category]?.subcategories?.[t.subcategory])
        .map(t => `${m.id}: ${t.category}/${t.subcategory}`)
    );
    expect(unknown).toEqual([]);
  });

  test('every task in tasks.json has at least one model', () => {
    const available = new ModelSelector(modelsData).getAvailableCategories();
    const empty = Object.entries(tasksData.taskTaxonomy).flatMap(([category, { subcategories }]) =>
      Object.keys(subcategories)
        .filter(subcategory => !available[category]?.[subcategory])
        .map(subcategory => `${category}/${subcategory}`)
    );
    // No suitable Hub models exist for anomaly detection yet (the two former entries were
    // placeholders that are not on the Hub). Remove it from this list once it is seeded or dropped.
    expect(empty).toEqual(['time_series/anomaly_detection']);
  });

  test('TIERS constant matches expected tiers', () => {
    expect(TIERS).toEqual(['lightweight', 'standard', 'advanced', 'xlarge']);
  });

  describe('Derived tier and environmental score', () => {
    const selector = new ModelSelector(modelsData);

    test('tier always agrees with size', () => {
      for (const model of selector.models) {
        expect(model.tier, model.id).toBe(tierForSize(model.sizeMB));
        const limit = TIER_MAX_SIZE_MB[model.tier] ?? Infinity;
        expect(model.sizeMB, model.id).toBeLessThanOrEqual(limit);
      }
    });
  });

  describe('Browser deployment', () => {
    test('requires a browser-compatible framework', () => {
      const violations = allModels
        .filter(m => m.deploymentOptions.includes('browser'))
        .filter(m => !m.frameworks.some(f => BROWSER_COMPATIBLE_FRAMEWORKS.includes(f)))
        .map(m => `${m.id} (frameworks: ${m.frameworks.join(', ')})`);
      expect(violations).toEqual([]);
    });

    test('browser runtime metadata only on browser-tagged models', () => {
      const violations = allModels
        .filter(m => m.runtime?.browser && !m.deploymentOptions.includes('browser'))
        .map(m => m.id);
      expect(violations).toEqual([]);
    });
  });
});

describe('Runtime Metadata', () => {
  test('models tagged "browser" in lightweight tier should have runtime metadata', () => {
    const missing = new ModelSelector(modelsData).models
      .filter(model => model.tier === 'lightweight' && model.deploymentOptions.includes('browser') && !model.runtime)
      .map(model => model.id);

    expect(missing, `Lightweight browser models without runtime metadata:\n${missing.join('\n')}`).toHaveLength(0);
  });

  test('runtime metadata should have valid structure', () => {
    for (const model of allModels.filter(m => m.runtime)) {
      const targets = Object.keys(model.runtime);
      expect(targets.length, `${model.id} runtime has no targets`).toBeGreaterThan(0);

      for (const [target, config] of Object.entries(model.runtime)) {
        expect(config.framework, `${model.id} runtime.${target} missing framework`).toBeDefined();
        expect(typeof config.tested, `${model.id} runtime.${target} missing tested flag`).toBe('boolean');
      }
    }
  });
});

describe('Edge Maturity Labels', () => {
  const validMaturityLevels = ['excellent', 'good', 'limited', 'emerging'];

  test('every subcategory should have an edgeMaturity field', () => {
    for (const [category, categoryData] of Object.entries(tasksData.taskTaxonomy)) {
      for (const [subcategory, subcategoryData] of Object.entries(categoryData.subcategories)) {
        expect(
          subcategoryData.edgeMaturity,
          `${category}/${subcategory} missing edgeMaturity`
        ).toBeDefined();
        expect(
          validMaturityLevels,
          `${category}/${subcategory} has invalid edgeMaturity: ${subcategoryData.edgeMaturity}`
        ).toContain(subcategoryData.edgeMaturity);
      }
    }
  });

  test('every subcategory should have edgeNotes', () => {
    for (const [category, categoryData] of Object.entries(tasksData.taskTaxonomy)) {
      for (const [subcategory, subcategoryData] of Object.entries(categoryData.subcategories)) {
        expect(
          subcategoryData.edgeNotes,
          `${category}/${subcategory} missing edgeNotes`
        ).toBeDefined();
        expect(subcategoryData.edgeNotes.length).toBeGreaterThan(10);
      }
    }
  });
});

describe('Browser coverage', () => {
  const modelSelector = new ModelSelector(modelsData);

  

  test('browser filter returns fewer models than unfiltered', () => {
    const all = modelSelector.getTaskModelsGroupedByTier('computer_vision', 'image_classification', 0, null);
    const browser = modelSelector.getTaskModelsGroupedByTier('computer_vision', 'image_classification', 0, 'browser');

    expect(browser.totalShown).toBeLessThan(all.totalShown);
    expect(browser.totalShown).toBeGreaterThan(0);
  });

  test('browser filter works across NLP categories', () => {
    const result = modelSelector.getTaskModelsGroupedByTier('natural_language_processing', 'text_classification', 0, 'browser');
    expect(result.totalShown).toBeGreaterThan(0);
  });

  test('all deployment targets return results for common categories', () => {
    const targets = [null, 'browser', 'edge', 'cloud'];
    for (const target of targets) {
      const result = modelSelector.getTaskModelsGroupedByTier('computer_vision', 'image_classification', 0, target);
      expect(result.totalShown).toBeGreaterThan(0);
    }
  });
});

describe('Display helpers', () => {
  test('sizes switch from MB to GB', () => {
    expect([21, 999, 1500, 68573].map(formatSize)).toEqual(['21 MB', '999 MB', '1.5 GB', '68.6 GB']);
  });

  test('size bars are logarithmic and stay within the track', () => {
    expect([1, 10, 1000, 100000, 5e6].map(sizeBarPercent)).toEqual([2, 20, 60, 100, 100]);
  });

  test('names the lightest hardware a model is tagged for', () => {
    expect(runsOn({ deploymentOptions: ['browser', 'mobile', 'server'] })).toBe('Browser and phone');
    expect(runsOn({ deploymentOptions: ['edge', 'cloud', 'server'] })).toBe('Laptop or edge device');
    expect(runsOn({ deploymentOptions: ['server'] })).toBe('Large server');
  });

  test('drops descriptions that only repeat the name', () => {
    expect(usefulDescription({ name: 'Vit', description: 'Vit model for image classification' })).toBeNull();
    expect(usefulDescription({ name: 'Vit', description: 'Fast and small' })).toBe('Fast and small');
  });

  test('explains specializations', () => {
    expect(describeSpecialization({ specialization: 'language:english' })).toBe('English only');
    expect(describeSpecialization({ specialization: 'task:face-age' })).toBe('Face age');
    expect(describeSpecialization({ name: 'Speaker Diarization 3.1', specialization: 'task:speaker-diarization' })).toBeNull();
    expect(describeSpecialization({})).toBeNull();
  });
});
