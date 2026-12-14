import { describe, expect, it } from 'vitest';
import { boardKey, memoryStorage, openBoards } from '@/core';
import { startFreshBoard } from '@/app/recovery';

describe('D8: recovery from the error screen', () => {
  it('adds an empty board next to the open one and keeps the old board as it was', () => {
    const st = memoryStorage();
    const first = { nodes: [{ id: 'client', type: 'client' }, { id: 'a', type: 'app' }] };
    const boards = openBoards(st, () => first);
    const oldId = boards.current.id;
    expect(startFreshBoard(st)).toBeTruthy();
    const again = openBoards(st, () => ({}));
    expect(again.list()).toHaveLength(2);
    expect(again.current.id).not.toBe(oldId);
    expect(again.load()).toEqual({});
    expect(JSON.parse(st.getItem(boardKey(oldId))!)).toEqual(first);
  });
  it('says so when there is no storage', () => {
    expect(startFreshBoard(null)).toBeNull();
  });
});
