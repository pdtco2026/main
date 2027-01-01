function renderStudyNotes(note, container, speak, key) {
  const element = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const section = (number, title, className) => {
    const block = element('section', 'note-section ' + className);
    block.append(element('p', 'note-number', number), element('h3', 'note-heading', title));
    container.append(block);
    return block;
  };
  const listen = (text) => {
    const button = element('button', 'note-listen', '▶ 듣기');
    button.type = 'button';
    button.setAttribute('aria-label', '영어 듣기');
    button.onclick = () => speak(text);
    return button;
  };
  const words = section('01', '단어와 예문', 'note-words');
  note.words.forEach((word) => {
    const card = element('article', 'note-card');
    const title = element('div', 'note-card-title');
    title.append(element('strong', '', word.term), element('span', 'note-meaning', word.meaning), listen(word.example));
    card.append(title, element('p', 'note-example', word.example), element('p', 'note-translation', word.translation));
    words.append(card);
  });
  const grammar = section('02', '주요 문법', 'note-grammar');
  note.grammar.forEach((rule) => {
    const card = element('article', 'note-card');
    card.append(element('h4', '', rule.title), element('p', 'note-explanation', rule.explanation));
    const example = element('div', 'note-example-row');
    example.append(element('p', 'note-example', rule.example), listen(rule.example));
    card.append(example, element('p', 'note-translation', rule.translation));
    grammar.append(card);
  });
  const story = section('03', '스토리 만들기', 'note-story');
  const card = element('article', 'note-card');
  card.append(element('h4', '', note.story.title));
  card.append(element('p', 'note-story-text', note.story.english));
  card.append(listen(note.story.english), element('p', 'note-translation', note.story.korean));
  story.append(card);
  const practice = element('div', 'note-practice');
  const label = element('label', '', '나의 영어 스토리');
  const input = element('textarea', '');
  input.rows = 5;
  input.placeholder = '영어로 3~5문장을 적어 보세요.';
  const storageKey = 'itc-story-draft-' + key;
  try { input.value = localStorage.getItem(storageKey) || ''; } catch {}
  const status = element('p', 'note-status', '');
  input.oninput = () => {
    try { localStorage.setItem(storageKey, input.value); status.textContent = '이 기기에 저장했어요.'; }
    catch { status.textContent = '이 브라우저에서는 저장할 수 없어요.'; }
  };
  label.append(input);
  practice.append(element('p', 'note-explanation', note.prompt), label, status);
  story.append(practice);
}
