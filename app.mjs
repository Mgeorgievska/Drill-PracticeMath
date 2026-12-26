import {
  levels, types, parseRoot, correctRoots, equation, hint, explain,
  pickTask, newTest, recentDistinct, recommendation,
} from './math.mjs';

const app = document.querySelector('#app');
const storageKey = 'mathpractice-v1';
const state = JSON.parse(localStorage.getItem(storageKey) ?? 'null') ?? {
  unlocked: 0, records: [], sessions: [], seen: [], events: [], active: null,
};
const seen = new Set(state.seen);
let selectedLevel = 0;
let testUnavailable = false;

function save() {
  state.seen = [...seen];
  localStorage.setItem(storageKey, JSON.stringify(state));
}

function log(event, details = {}) {
  state.events.push({ event, at: Date.now(), ...details });
}

function render(content, focus = true) {
  app.innerHTML = content;
  if (focus) app.querySelector('h1')?.focus();
}

function button(text, action, classes = '') {
  return `<button type="button" class="${classes}" data-action="${action}">${text}</button>`;
}

function showHome(focus = true) {
  const cards = levels.map((level, index) => {
    const unlocked = index <= state.unlocked;
    return `<article class="panel card">
      <h2>${level.name}</h2><p>${level.example}</p><p class="muted">${level.description}</p>
      ${unlocked && !state.active ? button('Започни', `practice-${index}`) :
        `<button disabled>${unlocked ? 'Сесија во тек' : 'Заклучено'}</button>`}
    </article>`;
  }).join('');
  render(`<h1 tabindex="-1">Квадратни равенки</h1>
    <p class="muted">За следното ниво реши 8 од 10 различни задачи од прв обид, без помош.</p>
    ${state.active ? `<p>${button('Продолжи со тековната сесија', 'resume')}</p>` : ''}
    <section class="grid" aria-label="Нивоа на тежина">${cards}</section>
    <section class="panel test"><h2>Завршен тест</h2>
      <p class="muted">${state.unlocked >= 3 ? 'Реши 10 нови равенки самостојно. Резултатот се прикажува на крајот.' :
        'Достапен по совладување на напредното ниво.'}</p>
      ${state.unlocked >= 3 && !state.active ? button('Започни тест', 'test') : ''}
      ${testUnavailable ? '<p role="status">Во банката нема доволно нови равенки за уште еден тест.</p>' : ''}
    </section>`, focus);
}

function addPracticeTask(session, type) {
  const excluded = new Set(session.tasks.map(task => task.id));
  session.tasks.push(pickTask(session.level, excluded, seen, type));
}

function startPractice(level, type) {
  if (state.active || level > state.unlocked) return;
  const session = { mode: 'practice', level, targetType: type, index: 0, tasks: [], answers: [] };
  state.active = session;
  log('level_selected', { level });
  log('practice_started', { level, type });
  addPracticeTask(session, type);
  presentTask(session);
}

function startTest() {
  if (state.active || state.unlocked < 3) return;
  const tasks = newTest(seen);
  if (!tasks) {
    testUnavailable = true;
    showHome();
    return;
  }
  state.active = { mode: 'test', index: 0, tasks, answers: [] };
  log('test_started');
  presentTask(state.active);
}

function presentTask(session) {
  const task = session.tasks[session.index];
  seen.add(task.id);
  session.hinted = false;
  session.shownAt = Date.now();
  log('task_shown', { id: task.id, level: task.level, type: task.type, mode: session.mode });
  save();
  showSession();
}

function showSession() {
  const session = state.active;
  if (!session) return showHome();
  const task = session.tasks[session.index];
  const answer = session.answers[session.index];
  const practice = session.mode === 'practice';
  const heading = practice ? `${levels[session.level].name} ниво` : 'Завршен тест';
  const help = practice ? `<div class="field-help">
    ${button('Потребна ти е помош?', 'hint', 'secondary')}
    ${session.hinted ? `<p class="notice" role="status">${hint(task)}</p>` : ''}
  </div>` : '';
  const form = `<form id="roots" novalidate>
    <div class="fields">
      <label>x₁ <input name="first" required maxlength="64" autocomplete="off" aria-describedby="format input-error"></label>
      <label>x₂ <input name="second" required maxlength="64" autocomplete="off" aria-describedby="format input-error"></label>
    </div>
    <p id="format" class="muted field-help">Внеси број како −2, 0,5 или 1/2. За двоен корен внеси иста вредност во двете полиња.</p>
    <p id="input-error" role="alert"></p>
    <button>${practice ? 'Провери одговор' : 'Поднеси и продолжи'}</button>
    ${help}
  </form>`;
  const completed = session.index === 9;
  const feedback = answer ? `
    <div class="notice ${answer.correct ? 'good' : 'bad'}" role="status">
      <h2>${answer.correct ? 'Точен одговор!' : 'Неточен одговор'}</h2>
      ${answer.correct ? `<p>x₁ = ${task.roots[0]}, x₂ = ${task.roots[1]}</p>` : solutionList(task)}
    </div>
    ${answer.unlock ? `<p class="notice good">Отклучено е ${['', 'средното ниво', 'напредното ниво', 'завршното тестирање'][answer.unlock]}.</p>` : ''}
    ${button(completed ? 'Заврши ја сесијата' : answer.correct ? 'Следна задача' : 'Реши слична задача →', 'next')}
  ` : '';
  render(`<section class="panel narrow stack">
    <div class="toolbar"><h1 tabindex="-1">${heading}</h1><span>Задача ${session.index + 1} од 10</span></div>
    <progress max="10" value="${session.answers.length}" aria-label="Поднесени одговори"></progress>
    <p class="equation">${equation(task)}</p>
    ${answer ? feedback : form}
  </section>`);
}

function solutionList(task) {
  return `<ol>${explain(task).map(line => `<li>${line}</li>`).join('')}</ol>`;
}

function levelRecords(level) {
  return state.records.filter(record => record.level === level);
}

function countIndependent(records) {
  return records.filter(record => record.eligible).length;
}

function submit(event) {
  if (event.target.id !== 'roots') return;
  event.preventDefault();
  const session = state.active;
  if (!session || session.answers[session.index]) return;
  const data = new FormData(event.target);
  const first = parseRoot(data.get('first'));
  const second = parseRoot(data.get('second'));
  if (first === null || second === null) {
    app.querySelector('#input-error').textContent = 'Внеси валиден број во двете полиња. Именителот на дропката мора да биде различен од нула.';
    event.target.elements[first === null ? 'first' : 'second'].focus();
    return;
  }
  const task = session.tasks[session.index];
  const practice = session.mode === 'practice';
  const correct = correctRoots(task, first, second);
  const answer = {
    id: task.id, type: task.type, level: task.level, correct,
    attempt: 1, hinted: session.hinted, eligible: correct && !session.hinted,
    durationMs: Math.max(0, Date.now() - session.shownAt),
  };
  session.answers.push(answer);
  log('answer_submitted', { ...answer, mode: session.mode });
  if (practice) {
    const previous = recentDistinct(levelRecords(task.level));
    state.records.push(answer);
    const recent = recentDistinct(levelRecords(task.level));
    if (recent.length === 10 && state.unlocked === task.level && countIndependent(recent) >= 8) {
      state.unlocked++;
      answer.unlock = state.unlocked;
      log('level_unlocked', { level: state.unlocked });
    }
    if (recent.length === 10 && countIndependent(recent) < 6 &&
        (previous.length < 10 || countIndependent(previous) >= 6)) {
      log('practice_warning', { level: task.level, type: recommendation(recent) });
    }
    if (!correct) log('explanation_shown', { id: task.id });
    save();
    showSession();
  } else {
    advance();
  }
}

function advance() {
  const session = state.active;
  const answer = session?.answers[session.index];
  if (!answer) return;
  if (session.index < 9) {
    session.index++;
    if (session.mode === 'practice') addPracticeTask(session, answer.correct ? session.targetType : answer.type);
    presentTask(session);
    return;
  }
  state.active = null;
  const correct = session.answers.filter(entry => entry.correct).length;
  if (session.mode === 'test') {
    log('test_finished', { correct });
    state.lastTest = session;
    save();
    showTestResult();
  } else {
    const independent = countIndependent(session.answers);
    state.sessions.push({ level: session.level, independent });
    log('practice_finished', { level: session.level, independent });
    save();
    render(`<section class="panel narrow"><h1 tabindex="-1">Завршена сесија</h1>
      <p>${correct} од 10 точни одговори. ${independent} од 10 од прв обид без помош.</p>
      ${recommendationBlock(session.level, recommendation(session.answers))}
      <div class="actions">${button('Вежбај повторно', `practice-${session.level}`)}
      ${button('Мојот напредок', 'progress', 'secondary')}${button('Почетна', 'home', 'secondary')}</div>
    </section>`);
  }
}

function recommendationBlock(level, type) {
  if (!type) return '';
  const action = state.active ? '' :
    `<p>${button('Вежбај слични задачи', `target-${level}-${type}`, 'secondary')}</p>`;
  return `<p>Препорака: ${types[type].toLowerCase()}.</p>${action}`;
}

function showTestResult() {
  const session = state.lastTest;
  const correct = session.answers.filter(answer => answer.correct).length;
  const errors = session.answers.flatMap((answer, index) => answer.correct ? [] : [{
    ...answer, task: session.tasks[index],
  }]);
  const recommendations = correct < 8 ? levels.map((_, level) =>
    recommendationBlock(level, recommendation(errors.filter(answer => answer.level === level)))).join('') : '';
  render(`<section class="panel narrow"><h1 tabindex="-1">Резултати од тестот</h1>
    <p class="metric">${correct * 10}%</p>
    <p class="notice ${correct >= 8 ? 'good' : 'warning'}">${correct >= 8 ? 'Целта на учење е постигната!' : 'Потребни се најмалку 8 точни одговори за постигнување на целта.'}</p>
    <p>${correct} точни и ${10 - correct} неточни одговори.</p>
    ${recommendations}
    <div class="actions">${button('Мојот напредок', 'progress', 'secondary')}${button('Почетна', 'home', 'secondary')}</div>
    ${errors.length ? `<details><summary>Преглед на грешките</summary>
      ${errors.map(({ task }) => `<h3>${equation(task)}</h3>${solutionList(task)}`).join('')}
    </details>` : ''}
  </section>`);
}

function showProgress(focus = true) {
  const recent = recentDistinct(levelRecords(selectedLevel));
  const counted = countIndependent(recent);
  const sessions = state.sessions.filter(session => session.level === selectedLevel);
  const last = sessions.at(-1);
  const previous = sessions.at(-2);
  const difference = previous ? (last.independent - previous.independent) * 10 : 0;
  const type = recommendation(recent);
  const metric = recent.length < 10 ? `Во тек: ${recent.length}/10 решени задачи` : `${counted * 10}%`;
  render(`<h1 tabindex="-1">Мојот напредок</h1>
    <p><label for="level">Ниво</label><select id="level">${levels.slice(0, state.unlocked + 1).map((level, index) =>
      `<option value="${index}"${index === selectedLevel ? ' selected' : ''}>${level.name}</option>`).join('')}</select></p>
    <div class="grid">
      <section class="panel"><h2>Успешност од прв обид без помош</h2><p class="metric">${metric}</p></section>
      <section class="panel"><h2>Промена на успешноста</h2><p class="metric">${previous ? `${difference > 0 ? '+' : ''}${difference} п.п.` : 'Недоволно податоци'}</p></section>
    </div>
    ${recent.length === 10 && counted < 6 ? `<section class="panel test"><h2>Потребно е дополнително вежбање</h2>
      ${recommendationBlock(selectedLevel, type)}</section>` : ''}
    ${sessions.length ? `<section class="panel test"><h2>Успешност низ сесиите</h2><ol>
      ${sessions.map(session => `<li>${session.independent * 10}%</li>`).join('')}</ol></section>` : ''}
    ${state.lastTest ? `<p class="test">${button('Последен резултат од тестот', 'last-test', 'secondary')}</p>` : ''}`, focus);
}

document.addEventListener('submit', submit);
document.addEventListener('change', event => {
  if (event.target.id === 'level') {
    selectedLevel = Number(event.target.value);
    showProgress(false);
    app.querySelector('#level').focus();
  }
});
document.addEventListener('click', event => {
  const action = event.target.closest('button[data-action]')?.dataset.action;
  if (!action) return;
  const [kind, level, type] = action.split('-');
  switch (kind) {
    case 'home': showHome(); break;
    case 'progress': showProgress(); break;
    case 'resume': showSession(); break;
    case 'practice': startPractice(Number(level)); break;
    case 'target': startPractice(Number(level), type); break;
    case 'test': startTest(); break;
    case 'last': showTestResult(); break;
    case 'next': advance(); break;
    case 'hint': {
      const session = state.active;
      if (session.mode !== 'practice' || session.hinted) break;
      session.hinted = true;
      log('hint_opened', { id: session.tasks[session.index].id });
      save();
      const note = document.createElement('p');
      note.className = 'notice';
      note.setAttribute('role', 'status');
      note.textContent = hint(session.tasks[session.index]);
      event.target.closest('div.field-help').append(note);
      break;
    }
  }
});

showHome(false);
