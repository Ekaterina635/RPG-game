const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

const logBox = () => document.getElementById('logBox');
const addLog = (text) => {
  const time = new Date().toLocaleTimeString();
  logBox().insertAdjacentHTML('afterbegin', `<div>[${time}] ${text}</div>`);
};

const ui = {
  name: document.getElementById('p-name'),
  hp: document.getElementById('p-hp'),
  str: document.getElementById('p-str'),
  def: document.getElementById('p-def'),
  lvl: document.getElementById('p-lvl'),
  exp: document.getElementById('p-exp'),
  inv: document.getElementById('inventory'),
  itemSelect: document.getElementById('itemSelect'),
  location: document.getElementById('location'),
  enemyBox: document.getElementById('enemyBox'),
  enemyName: document.getElementById('enemyName'),
  enemyHp: document.getElementById('enemyHp'),
  enemyStr: document.getElementById('enemyStr'),
  enemyDef: document.getElementById('enemyDef'),
  buttons: {
    attack: document.getElementById('attackBtn'),
    defend: document.getElementById('defendBtn'),
    useItem: document.getElementById('useItemBtn'),
    reset: document.getElementById('resetBtn'),
  }
};

const Game = {
  state: {
    location: 'Деревня',
    defending: false,
    enemy: null,
  },

  player: {
    name: 'Герой',
    maxHp: 30,
    hp: 30,
    str: 6,
    def: 2,
    lvl: 1,
    exp: 0,
    nextLvlExp: 20,
    inventory: [
      { id: 'potion_s', name: 'Малая лечебная', type: 'heal', value: 12, qty: 2 },
      { id: 'potion_m', name: 'Средняя лечебная', type: 'heal', value: 20, qty: 1 },
    ],

    heal(amount) {
      const before = this.hp;
      this.hp = clamp(this.hp + amount, 0, this.maxHp);
      return this.hp - before;
    },

    takeDamage(amount) {
      this.hp = clamp(this.hp - amount, 0, this.maxHp);
    },

    gainExp(amount) {
      this.exp += amount;
      addLog(`Вы получили ${amount} опыта.`);
      while (this.exp >= this.nextLvlExp) {
        this.exp -= this.nextLvlExp;
        this.levelUp();
      }
    },

    levelUp() {
      this.lvl += 1;
      this.maxHp += 6;
      this.hp = this.maxHp;
      this.str += 2;
      this.def += 1;
      this.nextLvlExp = Math.floor(this.nextLvlExp * 1.35);
      addLog(`✨ Уровень повышен! Теперь уровень ${this.lvl}. Параметры улучшены.`);
    },

    useItemById(id) {
      const it = this.inventory.find(i => i.id === id && i.qty > 0);
      if (!it) return false;
      if (it.type === 'heal') {
        const healed = this.heal(it.value);
        it.qty -= 1;
        addLog(`🧪 Вы использовали «${it.name}» и восстановили ${healed} HP.`);
        if (it.qty === 0) {
          this.inventory = this.inventory.filter(i => i.qty > 0);
        }
        return true;
      }
      return false;
    },
  },

  createEnemy(kind) {
    const pool = {
      'Гоблин': () => ({ name: 'Гоблин', maxHp: 14, hp: 14, str: 4, def: 1, exp: 8 }),
      'Орк': () => ({ name: 'Орк', maxHp: 24, hp: 24, str: 6, def: 2, exp: 15 }),
      'Дракон': () => ({ name: 'Дракон', maxHp: 60, hp: 60, str: 12, def: 4, exp: 50 }),
    };
    return pool[kind]();
  },

  rollEnemy(location) {
    if (location === 'Деревня') return null;
    const dice = Math.random();
    if (location === 'Лес') {
      if (dice < 0.6) return this.createEnemy('Гоблин');
      if (dice < 0.9) return this.createEnemy('Орк');
      return null; 
    }
    if (location === 'Подземелье') {
      if (dice < 0.5) return this.createEnemy('Орк');
      if (dice < 0.9) return this.createEnemy('Дракон');
      return this.createEnemy('Гоблин');
    }
    return null;
  },

  travel(to) {
    this.state.location = to;
    ui.location.textContent = to;
    addLog(`🚶 Вы переместились: ${to}.`);

    if (to === 'Деревня') {
      const healed = this.player.heal(999);
      if (healed > 0) addLog(`🏠 Вы отдохнули в деревне и восстановили ${healed} HP.`);
      this.clearEnemy();
      this.updateUI();
      return;
    }

    if (Math.random() < 0.2) {
      this.player.inventory.push({ id: 'potion_s', name: 'Малая лечебная', type: 'heal', value: 12, qty: 1 });
      addLog('🎒 Вы нашли «Малую лечебную».');
    }

    const enemy = this.rollEnemy(to);
    if (enemy) {
      this.spawnEnemy(enemy);
      addLog(`⚠️ На вас напал ${enemy.name}!`);
    } else {
      addLog('🤫 Здесь спокойно. Никто не напал.');
      this.clearEnemy();
    }
    this.updateUI();
  },

  playerAttack() {
    if (!this.state.enemy) return;
    const e = this.state.enemy;
    const variance = randInt(-1, 2);
    const damage = Math.max(1, this.player.str + variance - e.def);
    e.hp = clamp(e.hp - damage, 0, e.maxHp);
    addLog(`🗡️ Вы нанесли ${damage} урона (${e.name}).`);

    if (e.hp <= 0) {
      addLog(`🏆 ${e.name} повержен!`);
      this.player.gainExp(e.exp);
      this.clearEnemy();
      this.updateUI();
      return;
    }
    this.enemyTurn();
    this.updateUI();
  },

  playerDefend() {
    if (!this.state.enemy) return;
    this.state.defending = true;
    addLog('🛡️ Вы заняли оборонительную стойку (получаемый урон снижен).');
    this.enemyTurn();
    this.state.defending = false;
    this.updateUI();
  },

  enemyTurn() {
    const e = this.state.enemy;
    if (!e) return;
    const variance = randInt(-1, 2);
    let damage = Math.max(1, e.str + variance - this.player.def);
    if (this.state.defending) damage = Math.ceil(damage * 0.5);
    this.player.takeDamage(damage);
    addLog(`💥 ${e.name} атакует и наносит ${damage} урона.`);

    if (this.player.hp <= 0) {
      addLog('☠️ Вы пали в бою. Игра перезапущена.');
      this.reset();
    }
  },

  spawnEnemy(enemy) {
    this.state.enemy = enemy;
    ui.enemyBox.hidden = false;
    ui.buttons.attack.disabled = false;
    ui.buttons.defend.disabled = false;
    this.updateEnemyUI();
  },

  clearEnemy() {
    this.state.enemy = null;
    ui.enemyBox.hidden = true;
    ui.buttons.attack.disabled = true;
    ui.buttons.defend.disabled = true;
  },

  updateEnemyUI() {
    const e = this.state.enemy;
    if (!e) return;
    ui.enemyName.textContent = e.name;
    ui.enemyHp.textContent = `${e.hp}/${e.maxHp}`;
    ui.enemyStr.textContent = e.str;
    ui.enemyDef.textContent = e.def;
  },

  updateInventoryUI() {
    ui.inv.innerHTML = this.player.inventory.length
      ? this.player.inventory.map(i => `${i.name} x${i.qty}`).join(', ')
      : '— пусто —';

    ui.itemSelect.innerHTML = '';
    this.player.inventory.forEach(i => {
      const opt = document.createElement('option');
      opt.value = i.id;
      opt.textContent = `${i.name} (x${i.qty})`;
      ui.itemSelect.appendChild(opt);
    });
    ui.buttons.useItem.disabled = this.player.inventory.length === 0;
  },

  updatePlayerUI() {
    ui.name.textContent = this.player.name;
    ui.hp.textContent = `${this.player.hp}/${this.player.maxHp}`;
    ui.str.textContent = this.player.str;
    ui.def.textContent = this.player.def;
    ui.lvl.textContent = this.player.lvl;
    ui.exp.textContent = `${this.player.exp}/${this.player.nextLvlExp}`;
    this.updateInventoryUI();
  },

  updateUI() {
    this.updatePlayerUI();
    if (this.state.enemy) this.updateEnemyUI();
  },

  reset() {
    this.state.location = 'Деревня';
    this.state.defending = false;
    this.clearEnemy();

    this.player.name = 'Герой';
    this.player.maxHp = 30;
    this.player.hp = 30;
    this.player.str = 6;
    this.player.def = 2;
    this.player.lvl = 1;
    this.player.exp = 0;
    this.player.nextLvlExp = 20;
    this.player.inventory = [
      { id: 'potion_s', name: 'Малая лечебная', type: 'heal', value: 12, qty: 2 },
      { id: 'potion_m', name: 'Средняя лечебная', type: 'heal', value: 20, qty: 1 },
    ];

    ui.location.textContent = this.state.location;
    addLog('🔄 Игра сброшена. Вы готовы к бою...');
    this.updateUI();
  },
};

document.querySelectorAll('.loc-buttons .btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const to = btn.getAttribute('data-loc');
    Game.travel(to);
  });
});

ui.buttons.attack.addEventListener('click', () => Game.playerAttack());
ui.buttons.defend.addEventListener('click', () => Game.playerDefend());
ui.buttons.useItem.addEventListener('click', () => {
  const id = ui.itemSelect.value;
  if (id) {
    const ok = Game.player.useItemById(id);
    if (ok) {
      Game.updateUI();
    } else {
      addLog('⛔ Нечего использовать.');
    }
  }
});
ui.buttons.reset.addEventListener('click', () => Game.reset());

Game.reset();
