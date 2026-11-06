import {
  htmlToPlainText,
  resolveWatchDescription,
  toVideoPoolDescrib,
  VIDEO_POOL_DESCRIB_MAX_LENGTH,
} from './html-to-plain-text';

describe('htmlToPlainText', () => {
  it('should strip tags and decode common entities', () => {
    expect(htmlToPlainText('<p>hello&nbsp;&amp; world</p>')).toBe(
      'hello & world',
    );
  });

  it('should treat empty editor html as blank', () => {
    expect(htmlToPlainText('<p></p>')).toBe('');
    expect(htmlToPlainText('<p><br></p>')).toBe('');
  });
});

describe('toVideoPoolDescrib', () => {
  it('should keep short intro unchanged', () => {
    expect(toVideoPoolDescrib('<p>hello</p>')).toBe('hello');
  });

  it('should truncate long intro to VARCHAR(1000) so save does not fail', () => {
    const body = 'A'.repeat(VIDEO_POOL_DESCRIB_MAX_LENGTH + 200);
    const html = `<p>${body}</p>`;
    const describ = toVideoPoolDescrib(html);
    expect(describ.length).toBe(VIDEO_POOL_DESCRIB_MAX_LENGTH);
    expect(describ).toBe('A'.repeat(VIDEO_POOL_DESCRIB_MAX_LENGTH));
  });
});

describe('resolveWatchDescription', () => {
  it('should prefer intro html when it has text', () => {
    expect(
      resolveWatchDescription({
        intro: '<p>编辑页简介</p>',
        describ: '旧字段',
      }),
    ).toBe('<p>编辑页简介</p>');
  });

  it('should fall back to describ when intro is empty html', () => {
    expect(
      resolveWatchDescription({
        intro: '<p></p>',
        describ: '视频简介',
      }),
    ).toBe('视频简介');
  });

  it('should return empty string when both are blank', () => {
    expect(resolveWatchDescription({ intro: '', describ: '' })).toBe('');
  });
});
