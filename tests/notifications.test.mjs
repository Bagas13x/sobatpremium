import assert from 'node:assert/strict';
import test from 'node:test';
import { withSobat } from '../lib/notifications.js';

test('notification copy ends with Sobat without duplicating the name', () => {
  assert.equal(withSobat('Berhasil disimpan', 'ok'), 'Sip, Berhasil disimpan, Sobat.');
  assert.equal(withSobat('Email belum terdaftar.', 'err'), 'Waduh, Email belum terdaftar, Sobat.');
  assert.equal(withSobat('Sip, Sobat!'), 'Sip, Sobat.');
  assert.equal(withSobat(''), 'Sip, Sobat.');
});