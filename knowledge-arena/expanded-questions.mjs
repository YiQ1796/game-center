import { EXPANDED_BLOCKS } from './expanded-question-data.mjs?v=060';

// The bank is append-only. Never reorder rows in an existing block: IDs and
// compact peer history positions must remain stable across compatible releases.
const sources = Object.freeze({
  'intel-build': 'https://www.intel.com/content/www/us/en/gaming/resources/how-to-build-a-gaming-pc.html',
  viz: 'https://www.viz.com/copyrights-page',
  ghibli: 'https://www.ghibli.jp/works/',
  oscars: 'https://awardsdatabase.oscars.org/'
});
export const EXPANDED_QUESTIONS = Object.freeze(EXPANDED_BLOCKS.flatMap(
  ([block, category, difficulty, sourceKey, content]) =>
    content.trim().split('\n').map((line, index) => {
      const fields = line.split('|').map(value => value.trim());
      const id = 'ka060-' + block + '-' + String(index + 1).padStart(3, '0');
      if (fields.length !== 6 || fields.some(value => !value)) {
        throw new Error('Invalid question row: ' + id);
      }
      const [prompt, answer, ...rest] = fields;
      const [first, second, third, explanation] = rest;
      const distractors = [first, second, third];
      if (new Set([answer, ...distractors]).size !== 4) {
        throw new Error('Duplicate answer choice: ' + id);
      }
      let source = sources[sourceKey] || '';
      if (block === 'oscars') {
        source = 'https://www.oscars.org/oscars/ceremonies/' + prompt.slice(0, 4);
      }
      if (block === 'pc' && prompt.startsWith('USB Type-C')) {
        source = 'https://www.usb.org/usb-type-cr-cable-and-connector-specification';
      }
      return Object.freeze({id, category, prompt, answer,
        distractors: Object.freeze(distractors), difficulty, explanation, source});
    })
));
