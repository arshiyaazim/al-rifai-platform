// Golden fixtures for the three real-world order shapes the Owner supplied on
// 2026-12-04. These are parser-only tests (no database, no WhatsApp).
import assert from 'node:assert/strict';
import test from 'node:test';
import {parseEscortOrder} from '../../lib/escort-intake-candidate.mjs';

const glbs = `👉Mv.GLBS Might
Commodity : Maize
Lighter Program :
(01).Celesta M# 01321170935 Capacity :  2000 m.t for Kutubdia, Destination : Meghna`;

const southBengal = `1) Mv South Bengal 1
Capacity 1400Mts.
Rupshi A/c Nourish
01611387891

At-O/A
Mv Efe Mersin`;

const multiLighter = `1) Mv Mostafa Hakim/1800Mts.
Rupshi A/c Crown
01636029985
2) Mv Cristiano Ronaldo/1100Mts.
Rupshi A/c Jafpa
01856606335
3) Mv Sunny 5/1800Mts
Rupshi A/c Nourish
01823662758

At-Kutubdia
Mv Aliki Force`;

test('parses the emoji-prefixed mother vessel, M# mobile and inline capacity', () => {
  const blocks = parseEscortOrder(glbs, {messageDate: '2026-12-04'});
  assert.equal(blocks.length, 1);
  const fields = blocks[0].fields;
  assert.equal(fields.motherVessel, 'GLBS Might');
  assert.equal(fields.lighterVessel, 'Celesta');
  assert.equal(fields.capacity, '2000 m.t');
  assert.equal(fields.destination, 'Meghna');
  assert.equal(fields.cargo, 'Maize');
  assert.equal(blocks[0].masterMobile, '+8801321170935');
});

test('parses one lighter before the At-O/A mother separator', () => {
  const blocks = parseEscortOrder(southBengal, {messageDate: '2026-12-04'});
  assert.equal(blocks.length, 1);
  const fields = blocks[0].fields;
  assert.equal(fields.motherVessel, 'Efe Mersin');
  assert.equal(fields.lighterVessel, 'South Bengal 1');
  assert.equal(fields.capacity, '1400Mts.');
  assert.equal(fields.importer, 'Nourish');
  assert.equal(fields.masterMobile, '01611387891');
});

test('parses one mother with three numbered lighters and splits capacity', () => {
  const blocks = parseEscortOrder(multiLighter, {messageDate: '2026-12-04'});
  assert.equal(blocks.length, 3);
  const lighters = blocks.map((block) => block.fields.lighterVessel);
  assert.deepEqual(lighters, ['Mostafa Hakim', 'Cristiano Ronaldo', 'Sunny 5']);
  for (const block of blocks) {
    assert.equal(block.fields.motherVessel, 'Aliki Force');
  }
  assert.equal(blocks[0].fields.capacity, '1800 MTS');
  assert.equal(blocks[1].fields.capacity, '1100 MTS');
  assert.equal(blocks[2].fields.capacity, '1800 MTS');
});

test('parses the same message when the mirror stores escaped newlines', () => {
  // The WhatsApp mirror stores some rows with the two characters \\n instead
  // of real line breaks; the parser must normalise them before the line grammar.
  const escaped = glbs.replace(/\n/g, '\\n');
  const blocks = parseEscortOrder(escaped, {messageDate: '2026-12-04'});
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].fields.motherVessel, 'GLBS Might');
  assert.equal(blocks[0].fields.lighterVessel, 'Celesta');
  assert.equal(blocks[0].fields.capacity, '2000 m.t');
  assert.equal(blocks[0].fields.destination, 'Meghna');
});
