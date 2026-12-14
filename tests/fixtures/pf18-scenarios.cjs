// v0.18 competing-objective scenarios, built from a fresh state in the page (pass the core module; in the page, ?debug's __pf5.C is used).
// Each returns a save. 'playtest' is the owner's v0.17 screenshot: the Toy Workshop can be finished,
// two trucks are ready, a machine is empty and there are coins for its refill.
module.exports = {
  playtest: (C) => {
    C = C || __pf5.C; const s = C.createState({ seed: 7 });
    s.cells = s.cells.map(() => null);
    s.cells[31] = { k: 'gen', g: 'toolbox', lv: 2, n: 0 }; s.cells[33] = { k: 'gen', g: 'lumber', lv: 1, n: 2 };
    // the Plank Bundle is in (the frame is up and the van has come); the Twin Gears on the board finish it
    s.site = { id: 'toyshop', done: [true, false] }; s.framed = true; s.van = true;
    s.cells[10] = { k: 'item', c: 'gear', t: 3 };
    s.cells[12] = { k: 'item', c: 'gear', t: 2 }; s.cells[13] = { k: 'item', c: 'crate', t: 1 };
    s.orders = [{ id: 1, slot: 'truck', needs: [{ c: 'gear', t: 2 }], reward: 12, xp: 3 }, { id: 2, slot: 'van', needs: [{ c: 'crate', t: 1 }], reward: 6, xp: 2 }]; s.orderSeq = 2;
    s.coins = 34; Object.assign(s.stats, { manual: 6, merges: 6, taps: 8, supplied: 1, refills: 0, rescues: 0 });
    s.tut.done = { merge: 1, make: 1, build: 1, gift: 1, task: 1, 'task-site': 1 }; s.tut.intro = 1;
    return s;
  },
  // a later building: the Robot Line ready while the Workbench robot also has a part ready and a truck is ready
  robotLine: (C) => {
    C = C || __pf5.C; const s = C.createState({ seed: 11 });
    s.built = ['toyshop', 'power']; s.cells = s.cells.map(() => null);
    s.cells[30] = { k: 'gen', g: 'toolbox', lv: 2, n: 0 }; s.cells[32] = { k: 'gen', g: 'lumber', lv: 2, n: 0 }; s.cells[34] = { k: 'gen', g: 'charger', lv: 1, n: 0 };
    s.cells[24] = { k: 'mach', m: 'press', load: {} };
    s.cells[3] = { k: 'item', c: 'toy', t: 4 }; s.cells[4] = { k: 'item', c: 'power', t: 3 }; s.cells[5] = { k: 'item', c: 'gear', t: 4 }; s.cells[6] = { k: 'item', c: 'crate', t: 4 };
    s.cells[8] = { k: 'item', c: 'gear', t: 1 }; s.cells[9] = { k: 'item', c: 'gear', t: 1 };
    s.van = true; s.orders = [{ id: 3, slot: 'truck', needs: [{ c: 'gear', t: 1 }], reward: 8, xp: 2 }]; s.orderSeq = 3;
    s.coins = 120; Object.assign(s.stats, { manual: 40, merges: 40, taps: 30, supplied: 9, delivered: 3, refills: 2 });
    s.tut.done = { merge: 1, make: 1, build: 1, gift: 1, task: 1, 'task-site': 1, 'task-bench': 1, 'task-truck': 1, refill: 1, truck: 1, press: 1 }; s.tut.intro = 1;
    return s;
  }
};
