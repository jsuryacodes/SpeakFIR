import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { onSilence, parseCommand, questionTurn, reviewReply, spokenRef, storySummary } from '../shared/handsfree.ts';

describe('voice commands', () => {
  test('English, Hinglish and Hindi', () => {
    const cases: [string, string][] = [
      ['Skip', 'skip'], ['next.', 'skip'], ['Next question, please', 'skip'], ['agla', 'skip'], ['अगला', 'skip'],
      ['Repeat', 'repeat'], ['say that again?', 'repeat'], ['dobara', 'repeat'], ['फिर से', 'repeat'],
      ['Go back', 'back'], ['peeche', 'back'], ['पीछे', 'back'],
      ['Stop!', 'stop'], ['ruko', 'stop'], ['रुको', 'stop'],
      ['Yes', 'yes'], ['Yes, everything is correct.', 'yes'], ['It’s correct', 'yes'], ['haan', 'yes'], ['हाँ', 'yes'], ['ji haan', 'yes'],
      ['Email the SP', 'email'], ['email the S.P.', 'email'], ['Download', 'download'], ['download the PDF', 'download'],
    ];
    for (const [said, cmd] of cases) assert.equal(parseCommand(said), cmd, said);
  });

  test('a command inside a longer answer is not a command', () => {
    for (const said of ['I went back home after that', 'the next day he called again', 'yes two men came on a bike', 'stop sign near the market'])
      assert.equal(parseCommand(said), null, said);
  });
});

describe('auto-advance on the questions screen', () => {
  test('silence asks once more, then skips; it never answers', () => {
    assert.equal(onSilence(0), 'reask');
    assert.equal(onSilence(1), 'skip');
    assert.deepEqual(questionTurn('', 0), { action: 'reask' });
    assert.deepEqual(questionTurn('   ', 1), { action: 'skip' });
  });

  test('steering words steer; everything else is the answer', () => {
    assert.deepEqual(questionTurn('agla', 0), { action: 'skip' });
    assert.deepEqual(questionTurn('repeat', 1), { action: 'repeat' });
    assert.deepEqual(questionTurn('go back', 0), { action: 'back' });
    assert.deepEqual(questionTurn('ruko', 0), { action: 'stop' });
    assert.deepEqual(questionTurn('Asha Rao', 0), { action: 'answer', text: 'Asha Rao' });
    assert.deepEqual(questionTurn('Yes', 0), { action: 'answer', text: 'Yes' });
    assert.deepEqual(questionTurn('no', 0), { action: 'answer', text: 'no' });
  });
});

describe('the review question', () => {
  test('only an explicit yes confirms', () => {
    assert.deepEqual(reviewReply('Yes, everything is correct'), { kind: 'yes' });
    assert.deepEqual(reviewReply('haan sahi hai'), { kind: 'yes' });
    assert.deepEqual(reviewReply('no'), { kind: 'which' });
    assert.deepEqual(reviewReply('hmm I am not sure'), { kind: 'which' });
    assert.deepEqual(reviewReply(''), { kind: 'which' });
  });

  test('a correction names its section', () => {
    assert.deepEqual(reviewReply('Change the place to near the temple'), { kind: 'edit', section: 'place', said: 'near the temple' });
    assert.deepEqual(reviewReply('place, near the temple'), { kind: 'edit', section: 'place', said: 'near the temple' });
    assert.deepEqual(reviewReply('No, the accused were two men, not three'), { kind: 'edit', section: 'accused', said: 'two men, not three' });
    assert.deepEqual(reviewReply('my phone number is 98450 12345'), { kind: 'edit', section: 'complainant', said: '98450 12345' });
    assert.deepEqual(reviewReply('time is around 10 pm'), { kind: 'edit', section: 'when', said: 'around 10 pm' });
    assert.deepEqual(reviewReply('jagah MG Road thi'), { kind: 'edit', section: 'place', said: 'MG Road thi' });
    assert.deepEqual(reviewReply('placed it there'), { kind: 'which' });
  });

  test('steering words still work', () => {
    assert.deepEqual(reviewReply('repeat'), { kind: 'command', command: 'repeat' });
    assert.deepEqual(reviewReply('stop'), { kind: 'command', command: 'stop' });
  });
});

describe('what is read aloud', () => {
  test('reference number, letter by letter', () => {
    assert.equal(spokenRef('SFIR-2026-482915'), 'S F I R, 2026, 4 8 2 9 1 5');
  });
  test('one-line summary of the story', () => {
    assert.equal(storySummary('Yesterday two men snatched my phone. Then they ran.'), 'Yesterday two men snatched my phone');
    const long = Array.from({ length: 30 }, (_, i) => `w${i}`).join(' ');
    assert.equal(storySummary(long), `${Array.from({ length: 20 }, (_, i) => `w${i}`).join(' ')}…`);
  });
});
