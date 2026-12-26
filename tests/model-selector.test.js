import { describe, test, expect, beforeEach } from 'vitest';
import { fixtureModels } from './fixtures/models.js';
import { ModelSelector } from '../src/lib/recommendation/ModelSelector.js';

const tasks = [{ category: 'computer_vision', subcategory: 'image_classification' }];
const acc = value => ({ metric: 'top-1', value, source: 'fixture' });

// Mock model data with deployment options. Tiers are derived from sizeMB (<=500, <=4000, <=20000).
const deploymentFixture = {
  models: [
    { id: 'browser-model', name: 'Browser Model', sizeMB: 20, accuracy: acc(0.77), deploymentOptions: ['browser', 'mobile'], tasks },
    { id: 'edge-model', name: 'Edge Model', sizeMB: 50, accuracy: acc(0.85), deploymentOptions: ['edge', 'cloud'], tasks },
    { id: 'cloud-only', name: 'Cloud Only', sizeMB: 100, accuracy: acc(0.90), deploymentOptions: ['cloud', 'server'], tasks },
    { id: 'standard-browser', name: 'Standard Browser', sizeMB: 1300, accuracy: acc(0.88), deploymentOptions: ['browser'], tasks },
    { id: 'standard-cloud', name: 'Standard Cloud', sizeMB: 2500, accuracy: acc(0.92), deploymentOptions: ['cloud'], tasks },
    { id: 'advanced-server', name: 'Advanced Server', sizeMB: 9000, accuracy: acc(0.95), deploymentOptions: ['server'], tasks }
  ]
};

describe('ModelSelector - Deployment Filtering', () => {
  let modelSelector;

  beforeEach(() => {
    modelSelector = new ModelSelector(deploymentFixture);
  });

  describe('filterByDeployment', () => {
    test('returns all models when no deployment target specified', () => {
      const models = [
        { id: 'm1', deploymentOptions: ['browser'] },
        { id: 'm2', deploymentOptions: ['cloud'] }
      ];
      const result = modelSelector.filterByDeployment(models, null);
      expect(result.filtered).toHaveLength(2);
      expect(result.hidden).toBe(0);
    });

    test('filters to browser-only models', () => {
      const models = [
        { id: 'm1', deploymentOptions: ['browser', 'mobile'] },
        { id: 'm2', deploymentOptions: ['cloud', 'server'] },
        { id: 'm3', deploymentOptions: ['browser'] }
      ];
      const result = modelSelector.filterByDeployment(models, 'browser');
      expect(result.filtered).toHaveLength(2);
      expect(result.filtered.map(m => m.id)).toEqual(['m1', 'm3']);
      expect(result.hidden).toBe(1);
    });

    test('edge includes browser, edge, and mobile', () => {
      const models = [
        { id: 'm1', deploymentOptions: ['browser'] },
        { id: 'm2', deploymentOptions: ['edge'] },
        { id: 'm3', deploymentOptions: ['mobile'] },
        { id: 'm4', deploymentOptions: ['server'] }
      ];
      const result = modelSelector.filterByDeployment(models, 'edge');
      expect(result.filtered).toHaveLength(3);
      expect(result.hidden).toBe(1);
    });

    test('cloud includes everything', () => {
      const models = [
        { id: 'm1', deploymentOptions: ['browser'] },
        { id: 'm2', deploymentOptions: ['cloud'] },
        { id: 'm3', deploymentOptions: ['server'] },
        { id: 'm4', deploymentOptions: ['edge'] }
      ];
      const result = modelSelector.filterByDeployment(models, 'cloud');
      expect(result.filtered).toHaveLength(4);
      expect(result.hidden).toBe(0);
    });

    test('handles models with no deployment options', () => {
      const models = [
        { id: 'm1', deploymentOptions: ['browser'] },
        { id: 'm2' }
      ];
      const result = modelSelector.filterByDeployment(models, 'browser');
      expect(result.filtered).toHaveLength(1);
      expect(result.filtered[0].id).toBe('m1');
    });
  });

  describe('getTaskModelsGroupedByTier with deployment filter', () => {
    test('returns all models when deployment is null', () => {
      const result = modelSelector.getTaskModelsGroupedByTier(
        'computer_vision', 'image_classification', 0, null
      );
      expect(result.totalShown).toBe(6);
    });

    test('filters to browser models across all tiers', () => {
      const result = modelSelector.getTaskModelsGroupedByTier(
        'computer_vision', 'image_classification', 0, 'browser'
      );
      expect(result.lightweight.models).toHaveLength(1);
      expect(result.lightweight.models[0].id).toBe('browser-model');
      expect(result.standard.models).toHaveLength(1);
      expect(result.standard.models[0].id).toBe('standard-browser');
      expect(result.advanced.models).toHaveLength(0);
      expect(result.totalShown).toBe(2);
    });

    test('combines accuracy and deployment filters', () => {
      const result = modelSelector.getTaskModelsGroupedByTier(
        'computer_vision', 'image_classification', 85, 'browser'
      );
      // browser-model has 0.77 accuracy — filtered out by accuracy
      // standard-browser has 0.88 — passes both filters
      expect(result.lightweight.models).toHaveLength(0);
      expect(result.standard.models).toHaveLength(1);
      expect(result.standard.models[0].id).toBe('standard-browser');
      expect(result.totalShown).toBe(1);
    });

    test('returns empty results for impossible filter combination', () => {
      // No browser models in advanced tier
      const result = modelSelector.getTaskModelsGroupedByTier(
        'computer_vision', 'image_classification', 94, 'browser'
      );
      expect(result.totalShown).toBe(0);
    });
  });

  describe('getAvailableCategories', () => {
    test('returns categories with model counts', () => {
      const categories = modelSelector.getAvailableCategories();
      expect(categories.computer_vision).toBeDefined();
      expect(categories.computer_vision.image_classification).toBe(6);
    });

    test('excludes empty categories', () => {
      const emptySelector = new ModelSelector({ models: [] });
      const categories = emptySelector.getAvailableCategories();
      expect(categories).toEqual({});
    });
  });
});

// Mock model data for testing. Tiers are derived from sizeMB (<=500, <=4000, <=20000).
const accuracyFixture = {
  models: [
    { id: 'model1', name: 'Model 1', accuracy: acc(0.75), sizeMB: 50, tasks },
    { id: 'model2', name: 'Model 2', accuracy: acc(0.82), sizeMB: 60, tasks },
    { id: 'model3', name: 'Model 3', accuracy: null, sizeMB: 40, tasks }, // Missing accuracy
    { id: 'model4', name: 'Model 4', accuracy: acc(0.88), sizeMB: 2000, tasks },
    { id: 'model5', name: 'Model 5', accuracy: acc(0.70), sizeMB: 1500, tasks },
    { id: 'model6', name: 'Model 6', accuracy: acc(0.95), sizeMB: 8000, tasks },
    { id: 'model7', name: 'Model 7', accuracy: acc(0.65), sizeMB: 6000, tasks }
  ]
};

describe('ModelSelector - Accuracy Filtering', () => {
  let modelSelector;

  beforeEach(() => {
    modelSelector = new ModelSelector(accuracyFixture);
  });

  describe('filterByAccuracy', () => {
    test('returns all models when threshold is 0', () => {
      const models = [
        { id: 'model1', accuracy: acc(0.75) },
        { id: 'model2', accuracy: acc(0.82) },
        { id: 'model3', accuracy: acc(0.65) }
      ];

      const result = modelSelector.filterByAccuracy(models, 0);

      expect(result.filtered).toHaveLength(3);
      expect(result.hidden).toBe(0);
      expect(result.total).toBe(3);
    });

    test('filters models below threshold', () => {
      const models = [
        { id: 'model1', accuracy: acc(0.75) },
        { id: 'model2', accuracy: acc(0.82) },
        { id: 'model3', accuracy: acc(0.65) }
      ];

      const result = modelSelector.filterByAccuracy(models, 75);

      expect(result.filtered).toHaveLength(2);
      expect(result.hidden).toBe(1);
      expect(result.filtered[0].id).toBe('model1');
      expect(result.filtered[1].id).toBe('model2');
    });

    test('treats missing accuracy as 0', () => {
      const models = [
        { id: 'model1', accuracy: acc(0.75) },
        { id: 'model2', accuracy: null },
        { id: 'model3', accuracy: undefined }
      ];

      const result = modelSelector.filterByAccuracy(models, 50);

      expect(result.filtered).toHaveLength(1);
      expect(result.hidden).toBe(2);
      expect(result.filtered[0].id).toBe('model1');
    });

    test('returns empty array when all models below threshold', () => {
      const models = [
        { id: 'model1', accuracy: acc(0.60) },
        { id: 'model2', accuracy: acc(0.65) },
        { id: 'model3', accuracy: acc(0.70) }
      ];

      const result = modelSelector.filterByAccuracy(models, 75);

      expect(result.filtered).toHaveLength(0);
      expect(result.hidden).toBe(3);
    });

    test('handles edge case of exact threshold match', () => {
      const models = [
        { id: 'model1', accuracy: acc(0.75) },
        { id: 'model2', accuracy: acc(0.7499) }
      ];

      const result = modelSelector.filterByAccuracy(models, 75);

      expect(result.filtered).toHaveLength(1);
      expect(result.filtered[0].id).toBe('model1');
    });

    test('handles maximum threshold (95%)', () => {
      const models = [
        { id: 'model1', accuracy: acc(0.95) },
        { id: 'model2', accuracy: acc(0.96) },
        { id: 'model3', accuracy: acc(0.90) }
      ];

      const result = modelSelector.filterByAccuracy(models, 95);

      expect(result.filtered).toHaveLength(2);
      expect(result.hidden).toBe(1);
    });
  });

  describe('getTaskModelsGroupedByTier', () => {
    test('returns all models when threshold is 0', () => {
      const result = modelSelector.getTaskModelsGroupedByTier(
        'computer_vision',
        'image_classification',
        0
      );

      expect(result.lightweight.models).toHaveLength(3);
      expect(result.standard.models).toHaveLength(2);
      expect(result.advanced.models).toHaveLength(2);
      expect(result.totalHidden).toBe(0);
      expect(result.totalShown).toBe(7);
    });

    test('filters models by accuracy threshold across all tiers', () => {
      const result = modelSelector.getTaskModelsGroupedByTier(
        'computer_vision',
        'image_classification',
        80
      );

      // Lightweight: model2 (0.82) only
      expect(result.lightweight.models).toHaveLength(1);
      expect(result.lightweight.models[0].id).toBe('model2');
      expect(result.lightweight.hidden).toBe(2);

      // Standard: model4 (0.88) only
      expect(result.standard.models).toHaveLength(1);
      expect(result.standard.models[0].id).toBe('model4');
      expect(result.standard.hidden).toBe(1);

      // Advanced: model6 (0.95) only
      expect(result.advanced.models).toHaveLength(1);
      expect(result.advanced.models[0].id).toBe('model6');
      expect(result.advanced.hidden).toBe(1);

      expect(result.totalHidden).toBe(4);
      expect(result.totalShown).toBe(3);
    });

    test('handles missing category gracefully', () => {
      const result = modelSelector.getTaskModelsGroupedByTier(
        'nonexistent',
        'category',
        0
      );

      expect(result.lightweight.models).toHaveLength(0);
      expect(result.standard.models).toHaveLength(0);
      expect(result.advanced.models).toHaveLength(0);
      expect(result.totalHidden).toBe(0);
      expect(result.totalShown).toBe(0);
    });

    test('maintains "smaller is better" ranking within filtered results', () => {
      const result = modelSelector.getTaskModelsGroupedByTier(
        'computer_vision',
        'image_classification',
        70
      );

      // Within lightweight tier, models should be sorted by size
      // model3 (40MB, null accuracy) filtered out
      // model1 (50MB, 0.75), model2 (60MB, 0.82)
      expect(result.lightweight.models[0].id).toBe('model1'); // 50MB
      expect(result.lightweight.models[1].id).toBe('model2'); // 60MB
    });

    test('returns all tiers empty when threshold filters everything', () => {
      const result = modelSelector.getTaskModelsGroupedByTier(
        'computer_vision',
        'image_classification',
        95
      );

      // Only model6 has 0.95 accuracy
      expect(result.lightweight.models).toHaveLength(0);
      expect(result.lightweight.hidden).toBe(3);
      expect(result.standard.models).toHaveLength(0);
      expect(result.standard.hidden).toBe(2);
      expect(result.advanced.models).toHaveLength(1);
      expect(result.advanced.hidden).toBe(1);
      expect(result.totalHidden).toBe(6);
      expect(result.totalShown).toBe(1);
    });
  });
});

describe('ModelSelector - Ranking', () => {
  const selector = new ModelSelector(fixtureModels);

  test('ranks by tier, then size, whatever order the data lists models in', () => {
    const models = selector.selectModels('computer_vision', 'image_classification', 5);
    expect(models.map(m => [m.tier, m.sizeMB, m.environmentalScore])).toEqual([
      ['lightweight', 20, 1],
      ['lightweight', 80, 1],
      ['standard', 1000, 2],
      ['advanced', 10000, 3],
      ['xlarge', 40000, 3]
    ]);
  });

  test('returns only models for the requested task, up to the limit', () => {
    const models = selector.selectModels('natural_language_processing', 'code_assistant', 3);
    expect(models).toHaveLength(3);
    expect(models.every(m => m.subcategory === 'code_assistant')).toBe(true);
  });

  test('returns nothing for an unknown task', () => {
    expect(selector.selectModels('nope', 'nope', 3)).toEqual([]);
  });
});
