/**
 * Keyword task classifier. Answers until the embedding classifier has loaded,
 * and instead of it when that fails.
 */

import tasksData from '../data/tasks.json';

const normalize = text => text.toLowerCase().replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();

const ngrams = (words, n) =>
  words.slice(0, Math.max(0, words.length - n + 1)).map((_, i) => words.slice(i, i + n).join(' '));

export class BrowserTaskClassifier {
  constructor() {
    this.taskTaxonomy = tasksData.taskTaxonomy;
    this.priorityOrder = tasksData.taskMappingRules.priorityOrder;
    this.keywordIndex = this.buildKeywordIndex();
  }

  /**
   * @param {string} taskDescription
   * @returns {Promise<{predictions: Array, subcategoryPredictions: Array, method: string, confidence: number}>}
   */
  async classify(taskDescription) {
    const text = normalize(taskDescription);

    const overlap = this.rank(this.scoreByOverlap(text));
    if (overlap.confidence > 0.5) return { ...overlap, method: 'keyword_overlap' };

    const exact = this.rank(this.scoreByPhrase(text));
    if (exact.predictions.length > 0) return { ...exact, method: 'keyword_phrase' };

    return {
      predictions: this.priorityOrder.slice(0, 3).map((category, i) => ({
        category,
        label: this.taskTaxonomy[category].label,
        score: 0.3 - i * 0.1
      })),
      subcategoryPredictions: [],
      method: 'fallback',
      confidence: 0.2
    };
  }

  /** Map of normalized keyword to the tasks it points at */
  buildKeywordIndex() {
    const index = new Map();
    for (const [category, { label, subcategories }] of Object.entries(this.taskTaxonomy)) {
      for (const [subcategory, task] of Object.entries(subcategories)) {
        const keywords = task.keywords || [];
        const names = [category.replace(/_/g, ' '), subcategory.replace(/_/g, ' '), label, task.label];
        for (const keyword of [...keywords, ...names]) {
          const key = normalize(keyword);
          if (!index.has(key)) index.set(key, []);
          index.get(key).push({
            category,
            subcategory,
            categoryLabel: label,
            label: task.label,
            // Longer phrases, and tasks with fewer keywords, are more specific
            weight: 0.5
              + Math.min(keyword.split(' ').length / 3, 1) * 0.3
              + (1 / Math.sqrt(keywords.length || 1)) * 0.2,
            listed: keywords.includes(keyword)
          });
        }
      }
    }
    return index;
  }

  /** Score every keyword by how much of it appears in the text */
  scoreByOverlap(text) {
    const hits = [];
    const textWords = new Set(text.split(' '));
    for (const [keyword, matches] of this.keywordIndex) {
      const words = new Set(keyword.split(' '));
      const shared = [...words].filter(word => textWords.has(word)).length;
      const jaccard = shared / (textWords.size + words.size - shared);
      const whole = text.includes(keyword) ? 0.5 : 0;
      const partial = words.size > 1 && [...words].some(word => text.includes(word)) ? 0.3 : 0;
      const similarity = jaccard * 0.5 + whole + partial;
      if (similarity > 0.1) {
        for (const match of matches) hits.push({ match, score: similarity * match.weight });
      }
    }
    return hits;
  }

  /** Score exact one, two and three word phrases */
  scoreByPhrase(text) {
    const words = text.split(' ');
    return [...words, ...ngrams(words, 2), ...ngrams(words, 3)].flatMap(phrase =>
      (this.keywordIndex.get(phrase) || []).map(match => ({
        match,
        score: match.weight * (match.listed ? 1.5 : 1)
      }))
    );
  }

  /** Average the hits per category and per task, best first */
  rank(hits) {
    const average = (keyOf, describe, limit) => {
      const groups = new Map();
      for (const { match, score } of hits) {
        const key = keyOf(match);
        const group = groups.get(key) ?? { ...describe(match), total: 0, count: 0 };
        group.total += score;
        group.count++;
        groups.set(key, group);
      }
      return [...groups.values()]
        .map(({ total, count, ...rest }) => ({ ...rest, score: total / count }))
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    };

    const predictions = average(m => m.category, m => ({ category: m.category, label: m.categoryLabel }), 3);
    const sum = predictions.reduce((total, p) => total + p.score, 0);
    for (const prediction of predictions) prediction.score /= sum;

    return {
      predictions,
      subcategoryPredictions: average(
        m => `${m.category}.${m.subcategory}`,
        m => ({ category: m.category, subcategory: m.subcategory, label: m.label }),
        5
      ),
      confidence: predictions[0]?.score ?? 0
    };
  }
}
